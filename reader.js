/* ==========================================================================
   MESA CEGA — Leitor Local de Cartas (100% no aparelho, sem API)
   Detecta cartas na foto, corrige perspectiva e classifica valor + naipe
   por correlação com modelos/templates locais (rank + suit).
   API: window.LocalCardReader.read(fonte, quantidadeEsperada)
        -> { cards: ['As','Kd',...], confidence: [0.92,...] }
   ========================================================================== */
(function (global) {
    'use strict';

    // Carta canônica do warp: 270x378 preserva o detalhe do índice em fotos de
    // celular (cartas com ~200-260px de largura no original) antes de normalizar.
    const CW = 270, CH = 378;
    const CS = CW / 180;                   // fator de escala em relação ao grid 180x252
    const TW = 24, TH = 24;                // grade de comparação dos templates
    const CARD_RATIO = 1.414;              // altura / largura de uma carta
    const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', 'T', 'J', 'Q', 'K', 'A'];
    const SUITS = ['s', 'h', 'd', 'c'];
    const RANK_TEXT = { T: '10' };
    const FONTS = ['Arial', 'Verdana', 'Tahoma', 'Trebuchet MS', 'Georgia', 'Times New Roman', 'Segoe UI', 'Impact', 'Arial Narrow'];

    let templates = null;

    // ---------- utilidades ----------
    function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
    function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
    function lerpPt(a, b, t) { return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }; }

    function otsuThreshold(hist, total) {
        let sum = 0;
        for (let i = 0; i < 256; i++) sum += i * hist[i];
        let sumB = 0, wB = 0, best = 0, thr = 128;
        for (let t = 0; t < 256; t++) {
            wB += hist[t];
            if (!wB) continue;
            const wF = total - wB;
            if (!wF) break;
            sumB += t * hist[t];
            const mB = sumB / wB, mF = (sum - sumB) / wF;
            const between = wB * wF * (mB - mF) * (mB - mF);
            if (between > best) { best = between; thr = t; }
        }
        return thr;
    }

    function blur3(src, w, h) {
        const out = new Float32Array(w * h);
        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                let s = 0;
                for (let dy = -1; dy <= 1; dy++) {
                    const yy = y + dy;
                    if (yy < 0 || yy >= h) continue;
                    for (let dx = -1; dx <= 1; dx++) {
                        const xx = x + dx;
                        if (xx < 0 || xx >= w) continue;
                        s += src[yy * w + xx];
                    }
                }
                out[y * w + x] = s / 9;
            }
        }
        return out;
    }

    function normVec(v) {
        let s = 0;
        for (let i = 0; i < v.length; i++) s += v[i] * v[i];
        s = Math.sqrt(s) || 1;
        const o = new Float32Array(v.length);
        for (let i = 0; i < v.length; i++) o[i] = v[i] / s;
        return o;
    }

    function cosine(a, b) {
        let s = 0;
        for (let i = 0; i < a.length; i++) s += a[i] * b[i];
        return s;
    }

    /* Normaliza uma região binária (mask/w×h, bbox x0,y0,bw,bh) para grade TW×TH
       preservando proporção, com padding de 1px, e aplica blur 3x3. */
    function normalizeRegion(mask, w, h, x0, y0, bw, bh, outW, outH) {
        const pad = 1.5;
        const scale = Math.min((outW - pad * 2) / bw, (outH - pad * 2) / bh);
        const dw = bw * scale, dh = bh * scale;
        const offX = (outW - dw) / 2, offY = (outH - dh) / 2;
        const raw = new Float32Array(outW * outH);
        for (let oy = 0; oy < outH; oy++) {
            for (let ox = 0; ox < outW; ox++) {
                const sx = x0 + (ox + 0.5 - offX) / scale;
                const sy = y0 + (oy + 0.5 - offY) / scale;
                if (sx < x0 || sy < y0 || sx >= x0 + bw || sy >= y0 + bh) continue;
                const ix = Math.min(w - 1, Math.floor(sx));
                const iy = Math.min(h - 1, Math.floor(sy));
                if (mask[iy * w + ix]) raw[oy * outW + ox] = 1;
            }
        }
        return normVec(blur3(raw, outW, outH));
    }

    // ---------- templates locais (gerados no aparelho) ----------
    function drawSuitPath(ctx, suit, cx, cy, s) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.beginPath();
        if (suit === 'd') {
            ctx.moveTo(0, -0.52 * s);
            ctx.lineTo(0.40 * s, 0);
            ctx.lineTo(0, 0.52 * s);
            ctx.lineTo(-0.40 * s, 0);
            ctx.closePath();
        } else if (suit === 'h') {
            ctx.moveTo(0, 0.46 * s);
            ctx.bezierCurveTo(-0.9 * s, -0.06 * s, -0.55 * s, -0.62 * s, 0, -0.2 * s);
            ctx.bezierCurveTo(0.55 * s, -0.62 * s, 0.9 * s, -0.06 * s, 0, 0.46 * s);
            ctx.closePath();
        } else if (suit === 's') {
            ctx.moveTo(0, -0.54 * s);
            ctx.bezierCurveTo(0.28 * s, -0.26 * s, 0.54 * s, -0.03 * s, 0.54 * s, 0.16 * s);
            ctx.bezierCurveTo(0.54 * s, 0.38 * s, 0.28 * s, 0.45 * s, 0.11 * s, 0.3 * s);
            ctx.bezierCurveTo(0.13 * s, 0.44 * s, 0.2 * s, 0.52 * s, 0.3 * s, 0.56 * s);
            ctx.lineTo(-0.3 * s, 0.56 * s);
            ctx.bezierCurveTo(-0.2 * s, 0.52 * s, -0.13 * s, 0.44 * s, -0.11 * s, 0.3 * s);
            ctx.bezierCurveTo(-0.28 * s, 0.45 * s, -0.54 * s, 0.38 * s, -0.54 * s, 0.16 * s);
            ctx.bezierCurveTo(-0.54 * s, -0.03 * s, -0.28 * s, -0.26 * s, 0, -0.54 * s);
            ctx.closePath();
        } else {
            const r = 0.27 * s;
            ctx.arc(0, -0.2 * s, r, 0, Math.PI * 2);
            ctx.moveTo(-0.27 * s + r, 0.09 * s);
            ctx.arc(-0.27 * s, 0.09 * s, r, 0, Math.PI * 2);
            ctx.moveTo(0.27 * s + r, 0.09 * s);
            ctx.arc(0.27 * s, 0.09 * s, r, 0, Math.PI * 2);
            ctx.moveTo(-0.09 * s, 0.24 * s);
            ctx.bezierCurveTo(-0.07 * s, 0.38 * s, -0.13 * s, 0.48 * s, -0.26 * s, 0.55 * s);
            ctx.lineTo(0.26 * s, 0.55 * s);
            ctx.bezierCurveTo(0.13 * s, 0.48 * s, 0.07 * s, 0.38 * s, 0.09 * s, 0.24 * s);
            ctx.closePath();
        }
        ctx.fill();
        ctx.restore();
    }

    function canvasInk(canvas, threshold = 140) {
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        const { width: w, height: h } = canvas;
        const d = ctx.getImageData(0, 0, w, h).data;
        const mask = new Uint8Array(w * h);
        for (let i = 0, p = 0; i < w * h; i++, p += 4) {
            const lum = d[p] * 0.299 + d[p + 1] * 0.587 + d[p + 2] * 0.114;
            if (d[p + 3] > 100 && lum < threshold) mask[i] = 1;
        }
        return mask;
    }

    function inkBBox(mask, w, h) {
        let x0 = w, y0 = h, x1 = -1, y1 = -1;
        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                if (!mask[y * w + x]) continue;
                if (x < x0) x0 = x; if (x > x1) x1 = x;
                if (y < y0) y0 = y; if (y > y1) y1 = y;
            }
        }
        if (x1 < 0) return null;
        return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
    }

    /* Perfil de silhueta de um glifo (aspecto, preenchimento e, em 8 faixas
       horizontais, densidade e centro de massa em x). Ajuda a separar naipes
       (espada x paus, losango x paus) e valores sob desfoque, onde a correlação
       pixel a pixel perde precisão. */
    const FEAT_BANDS = 8;
    const FEAT_W = [4.0, 1.0, 1.0, 0.6, 1.0, 0.6, 1.0, 0.6, 1.0, 0.6, 1.0, 0.6, 1.0, 0.6, 1.0, 0.6, 1.0, 0.6];
    function regionFeatures(mask, stride, x0, y0, bw, bh) {
        const feat = [Math.log(bw / bh)];
        const rowCount = new Float32Array(bh);
        const rowSumX = new Float32Array(bh);
        let total = 0;
        for (let y = 0; y < bh; y++) {
            let c = 0, sx = 0;
            const row = (y0 + y) * stride + x0;
            for (let x = 0; x < bw; x++) if (mask[row + x]) { c++; sx += x; }
            rowCount[y] = c; rowSumX[y] = sx; total += c;
        }
        feat.push(total / (bw * bh));
        for (let b = 0; b < FEAT_BANDS; b++) {
            const ya = Math.floor(b * bh / FEAT_BANDS), yb = Math.max(ya + 1, Math.floor((b + 1) * bh / FEAT_BANDS));
            let c = 0, sx = 0;
            for (let y = ya; y < yb; y++) { c += rowCount[y]; sx += rowSumX[y]; }
            feat.push(c / ((yb - ya) * bw));
            feat.push(c ? (sx / c) / Math.max(1, bw - 1) : 0.5);
        }
        return feat;
    }

    function featureSimilarity(a, b) {
        let s = 0, wsum = 0;
        for (let i = 0; i < a.length; i++) {
            const w = i < FEAT_W.length ? FEAT_W[i] : 1;
            const d = a[i] - b[i];
            s += w * d * d; wsum += w;
        }
        return Math.max(0, 1 - Math.sqrt(s / wsum) * 2.2);
    }

    function buildTemplates() {
        if (templates) return templates;
        const rankList = [];
        const suitList = [];

        const cv = document.createElement('canvas');
        cv.width = 180; cv.height = 150;
        const ctx = cv.getContext('2d', { willReadFrequently: true });

        for (const font of FONTS) {
            for (const rank of RANKS) {
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(0, 0, cv.width, cv.height);
                ctx.fillStyle = '#000000';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.font = `bold 104px "${font}", sans-serif`;
                ctx.fillText(RANK_TEXT[rank] || rank, cv.width / 2, cv.height / 2 + 2);
                const mask = canvasInk(cv);
                const bb = inkBBox(mask, cv.width, cv.height);
                if (!bb) continue;
                rankList.push({
                    rank, font,
                    vec: normalizeRegion(mask, cv.width, cv.height, bb.x, bb.y, bb.w, bb.h, TW, TH),
                    feat: regionFeatures(mask, cv.width, bb.x, bb.y, bb.w, bb.h)
                });
            }
        }

        const sv = document.createElement('canvas');
        sv.width = 140; sv.height = 140;
        const sctx = sv.getContext('2d', { willReadFrequently: true });
        for (const suit of SUITS) {
            sctx.fillStyle = '#ffffff';
            sctx.fillRect(0, 0, sv.width, sv.height);
            sctx.fillStyle = '#000000';
            drawSuitPath(sctx, suit, 70, 70, 112);
            const mask = canvasInk(sv);
            const bb = inkBBox(mask, sv.width, sv.height);
            if (!bb) continue;
            suitList.push({
                suit,
                vec: normalizeRegion(mask, sv.width, sv.height, bb.x, bb.y, bb.w, bb.h, TW, TH),
                feat: regionFeatures(mask, sv.width, bb.x, bb.y, bb.w, bb.h)
            });
        }
        templates = { ranks: rankList, suits: suitList };
        return templates;
    }

    // ---------- classificação do canto (índice) ----------
    /* img: { data: Uint8ClampedArray RGBA, w: CW, h: CH } já com warp.
       rot180: tenta a carta rotacionada 180°.
       O índice é extraído por componentes conexos: o valor é o agrupamento de tinta
       mais acima no canto (suporta "10" com dois dígitos) e a naipe é o componente logo
       abaixo, centralizado com o valor. Pips grandes/ilustrações que entram na janela
       são ignorados por não estarem colados ao valor. */
    function extractIndexPatch(img, rot180) {
        const W = img.w, H = img.h, data = img.data;
        const RX0 = Math.round(2 * CS), RY0 = Math.round(2 * CS);
        const rw = Math.round(86 * CS), rh = Math.round(114 * CS); // janela do índice (canto ou 180°)
        const A2 = CS * CS;
        const gray = new Float32Array(rw * rh);
        const hist = new Int32Array(256);
        for (let py = 0; py < rh; py++) {
            for (let px = 0; px < rw; px++) {
                let sx = RX0 + px, sy = RY0 + py;
                if (rot180) { sx = W - 1 - sx; sy = H - 1 - sy; }
                sx = clamp(sx, 0, W - 1); sy = clamp(sy, 0, H - 1);
                const p = (sy * W + sx) * 4;
                const g = (data[p] * 0.299 + data[p + 1] * 0.587 + data[p + 2] * 0.114) | 0;
                gray[py * rw + px] = g;
                hist[g]++;
            }
        }
        // Otsu dentro da janela; se o contraste for baixo, falha.
        let minG = 255, maxG = 0;
        for (let i = 0; i < 256; i++) { if (hist[i]) { if (i < minG) minG = i; if (i > maxG) maxG = i; } }
        if (maxG - minG < 45) return null;
        let thr = otsuThreshold(hist, rw * rh);
        // teto um pouco mais folgado: preserva os cantos finos de ouros sob desfoque
        thr = Math.min(thr, minG + (maxG - minG) * 0.70);

        const ink = new Uint8Array(rw * rh);
        let inkCount = 0;
        for (let i = 0; i < rw * rh; i++) {
            if (gray[i] < thr) { ink[i] = 1; inkCount++; }
        }
        if (inkCount < 20 * A2 || inkCount > rw * rh * 0.6) return null;

        // Componentes conexos (8-conexos)
        const labels = new Int32Array(rw * rh).fill(-1);
        const comps = [];
        const stack = new Int32Array(rw * rh);
        for (let i = 0; i < rw * rh; i++) {
            if (!ink[i] || labels[i] >= 0) continue;
            const id = comps.length;
            let sp = 0;
            stack[sp++] = i; labels[i] = id;
            let n = 0, x0 = rw, x1 = -1, y0 = rh, y1 = -1;
            const pix = [];
            while (sp > 0) {
                const idx = stack[--sp];
                const x = idx % rw, y = (idx / rw) | 0;
                pix.push(idx); n++;
                if (x < x0) x0 = x; if (x > x1) x1 = x;
                if (y < y0) y0 = y; if (y > y1) y1 = y;
                for (let dy = -1; dy <= 1; dy++) {
                    const ny = y + dy;
                    if (ny < 0 || ny >= rh) continue;
                    for (let dx = -1; dx <= 1; dx++) {
                        if (!dx && !dy) continue;
                        const nx = x + dx;
                        if (nx < 0 || nx >= rw) continue;
                        const ni = ny * rw + nx;
                        if (ink[ni] && labels[ni] < 0) { labels[ni] = id; stack[sp++] = ni; }
                    }
                }
            }
            comps.push({ id, n, x0, x1, y0, y1, w: x1 - x0 + 1, h: y1 - y0 + 1, pix });
        }
        if (comps.length < 2) return null;

        // Descarta ruído e traços de moldura/borda que atravessam a janela
        const valid = comps.filter(c => c.n >= 5 * A2 && c.w <= rw * 0.82 && c.h <= rh * 0.82);
        if (valid.length < 2) return null;

        // 1) Valor: componente mais acima; junta dígitos vizinhos (ex.: "10")
        const byTop = valid.slice().sort((a, b) => a.y0 - b.y0 || a.x0 - b.x0 || b.n - a.n);
        const seed = byTop[0];
        let u = { x0: seed.x0, x1: seed.x1, y0: seed.y0, y1: seed.y1 };
        const rankIds = new Set([seed.id]);
        let grew = true;
        while (grew) {
            grew = false;
            for (const c of valid) {
                if (rankIds.has(c.id)) continue;
                if (c.n < Math.max(6 * A2, seed.n * 0.12)) continue;
                const uh = u.y1 - u.y0 + 1;
                const vOverlap = Math.min(c.y1, u.y1) - Math.max(c.y0, u.y0);
                if (vOverlap < Math.min(c.h, uh) * 0.68) continue;
                const hr = c.h / uh;
                if (hr < 0.68 || hr > 1.45) continue;
                const gap = c.x0 > u.x1 ? c.x0 - u.x1 : (u.x0 > c.x1 ? u.x0 - c.x1 : 0);
                // a erosão da máscara afasta um pouco os dígitos de "10"
                if (gap > Math.max(3 * CS, uh * 0.42)) continue;
                const nx0 = Math.min(u.x0, c.x0), nx1 = Math.max(u.x1, c.x1);
                const ny0 = Math.min(u.y0, c.y0), ny1 = Math.max(u.y1, c.y1);
                const nh = ny1 - ny0 + 1, nw = nx1 - nx0 + 1;
                // um valor (1 ou 2 dígitos) nunca é largo assim; impede engolir um pip
                if (nw > nh * 2.6 + 2 * CS || nh > uh * 1.2 + 2 * CS) continue;
                rankIds.add(c.id);
                u = { x0: nx0, x1: nx1, y0: ny0, y1: ny1 };
                grew = true;
            }
        }
        const rankH = u.y1 - u.y0 + 1, rankW = u.x1 - u.x0 + 1;
        if (rankH < 8 * CS || rankW < 4 * CS || rankH > rh * 0.66) return null;
        const rankCx = (u.x0 + u.x1) / 2;

        // 2) Naipe: componente logo abaixo do valor (sem sobrepor o valor),
        // centralizado com ele e com tamanho compatível (fragmentos do valor são ignorados).
        let suit = null, bestCost = Infinity;
        for (const c of valid) {
            if (rankIds.has(c.id)) continue;
            if (c.y0 < u.y1 - 2 * CS) continue;
            const vgap = Math.max(0, c.y0 - u.y1);
            if (vgap > rankH * 1.0 + 6 * CS) continue;
            const ccx = (c.x0 + c.x1) / 2;
            const dx = Math.abs(ccx - rankCx);
            if (dx > rankW * 0.5 + c.w * 0.25 + 3 * CS) continue;
            if (c.h > rankH * 2.2 + 2 * CS || c.w > rankW * 2.4 + 8 * CS) continue;
            if (c.h < Math.max(5 * CS, rankH * 0.2) || c.w < 4 * CS || c.n < Math.max(8 * A2, seed.n * 0.2)) continue;
            const cost = vgap + dx * 1.6;
            if (cost < bestCost) { bestCost = cost; suit = c; }
        }
        if (!suit) return null;

        const rankMask = new Uint8Array(rankW * rankH);
        for (const c of valid) {
            if (!rankIds.has(c.id)) continue;
            for (const idx of c.pix) {
                const x = (idx % rw) - u.x0, y = ((idx / rw) | 0) - u.y0;
                rankMask[y * rankW + x] = 1;
            }
        }
        const sw = suit.w, sh = suit.h;
        const suitMask = new Uint8Array(sw * sh);
        for (const idx of suit.pix) {
            const x = (idx % rw) - suit.x0, y = ((idx / rw) | 0) - suit.y0;
            suitMask[y * sw + x] = 1;
        }
        return {
            rankVec: normalizeRegion(rankMask, rankW, rankH, 0, 0, rankW, rankH, TW, TH),
            suitVec: normalizeRegion(suitMask, sw, sh, 0, 0, sw, sh, TW, TH),
            rankFeat: regionFeatures(rankMask, rankW, 0, 0, rankW, rankH),
            suitFeat: regionFeatures(suitMask, sw, 0, 0, sw, sh)
        };
    }

    function classifyOrientation(img, tpl) {
        const patch = extractIndexPatch(img, false);
        if (!patch) return null;
        let bestRank = null, bestRankScore = -1;
        for (const t of tpl.ranks) {
            const s = cosine(patch.rankVec, t.vec);
            if (s > bestRankScore) { bestRankScore = s; bestRank = t.rank; }
        }
        let bestSuit = null, bestSuitScore = -1;
        for (const t of tpl.suits) {
            const s = cosine(patch.suitVec, t.vec);
            if (s > bestSuitScore) { bestSuitScore = s; bestSuit = t.suit; }
        }
        return { rank: bestRank, suit: bestSuit, rankScore: bestRankScore, suitScore: bestSuitScore };
    }

    function classifyWarped(img) {
        const tpl = buildTemplates();
        // Os dois cantos da carta (topo-esquerdo e inferior-direito girado 180°)
        // mostram o mesmo índice na vertical: ler os dois e somar a evidência
        // reduz erros de naipe/valor causados por ruído ou desfoque em um canto.
        const patches = [];
        for (const rot of [0, 1]) {
            const patch = extractIndexPatch(img, rot === 1);
            if (patch) patches.push(patch);
        }
        if (!patches.length) return null;

        const rankScores = {};
        for (const r of RANKS) rankScores[r] = 0;
        const suitScores = {};
        for (const s of SUITS) suitScores[s] = { cos: 0, feat: 0, score: 0 };
        for (const patch of patches) {
            const bestRank = {};
            for (const t of tpl.ranks) {
                const s = cosine(patch.rankVec, t.vec);
                if (!(t.rank in bestRank) || s > bestRank[t.rank]) bestRank[t.rank] = s;
            }
            for (const r of RANKS) rankScores[r] += (bestRank[r] || 0) / patches.length;
            const bestSuit = {};
            for (const t of tpl.suits) {
                const cs = cosine(patch.suitVec, t.vec);
                const fs = featureSimilarity(patch.suitFeat, t.feat);
                const s = cs * 0.74 + fs * 0.26;
                if (!(t.suit in bestSuit) || s > bestSuit[t.suit].score) bestSuit[t.suit] = { cos: cs, feat: fs, score: s };
            }
            for (const st of SUITS) {
                const v = bestSuit[st] || { cos: 0, feat: 0, score: 0 };
                suitScores[st].cos += v.cos / patches.length;
                suitScores[st].feat += v.feat / patches.length;
                suitScores[st].score += v.score / patches.length;
            }
        }
        let rank = null, rankScore = -1;
        for (const r of RANKS) {
            if (rankScores[r] > rankScore) { rankScore = rankScores[r]; rank = r; }
        }
        let suit = null, suitScore = -1;
        for (const st of SUITS) {
            if (suitScores[st].score > suitScore) { suitScore = suitScores[st].score; suit = st; }
        }
        if (!rank || !suit) return null;
        const score = rankScore * 0.55 + suitScore * 0.45;
        const candidates = [{ code: rank + suit, rank, suit, rankScore, suitScore, suitCos: suitScores[suit].cos, suitFeat: suitScores[suit].feat, score, rot: false }];
        candidates.sort((x, y) => y.score - x.score);
        return candidates[0];
    }

    // ---------- warp (homografia) ----------
    function solveHomography(quad) {
        // quad: [TL, TR, BR, BL] em coordenadas da origem -> (0,0),(CW,0),(CW,CH),(0,CH)
        const dst = [{ x: 0, y: 0 }, { x: CW, y: 0 }, { x: CW, y: CH }, { x: 0, y: CH }];
        const A = [];
        for (let i = 0; i < 4; i++) {
            const u = dst[i].x, v = dst[i].y, x = quad[i].x, y = quad[i].y;
            A.push([u, v, 1, 0, 0, 0, -u * x, -v * x, x]);
            A.push([0, 0, 0, u, v, 1, -u * y, -v * y, y]);
        }
        for (let col = 0; col < 8; col++) {
            let piv = col;
            for (let r = col + 1; r < 8; r++) if (Math.abs(A[r][col]) > Math.abs(A[piv][col])) piv = r;
            if (Math.abs(A[piv][col]) < 1e-9) return null;
            [A[col], A[piv]] = [A[piv], A[col]];
            const div = A[col][col];
            for (let c = col; c < 9; c++) A[col][c] /= div;
            for (let r = 0; r < 8; r++) {
                if (r === col) continue;
                const f = A[r][col];
                if (!f) continue;
                for (let c = col; c < 9; c++) A[r][c] -= f * A[col][c];
            }
        }
        return A.map(row => row[8]);
    }

    function normalizeQuad(quad) {
        // garante que a aresta "topo" seja o lado curto da carta (retrato)
        const top = (dist(quad[0], quad[1]) + dist(quad[3], quad[2])) / 2;
        const side = (dist(quad[1], quad[2]) + dist(quad[0], quad[3])) / 2;
        if (top > side * 1.03) return [quad[1], quad[2], quad[3], quad[0]];
        return quad;
    }

    function warpCard(src, quad) {
        const h = solveHomography(quad);
        if (!h) return null;
        const sw = src.w, sh = src.h, sd = src.data;
        const out = new Uint8ClampedArray(CW * CH * 4);
        for (let v = 0; v < CH; v++) {
            for (let u = 0; u < CW; u++) {
                const uu = u + 0.5, vv = v + 0.5;
                const den = h[6] * uu + h[7] * vv + 1;
                if (Math.abs(den) < 1e-6) continue;
                const x = (h[0] * uu + h[1] * vv + h[2]) / den;
                const y = (h[3] * uu + h[4] * vv + h[5]) / den;
                const x0 = Math.floor(x), y0 = Math.floor(y);
                if (x0 < 0 || y0 < 0 || x0 >= sw - 1 || y0 >= sh - 1) continue;
                const fx = x - x0, fy = y - y0;
                const p00 = (y0 * sw + x0) * 4, p10 = p00 + 4, p01 = p00 + sw * 4, p11 = p01 + 4;
                const o = (v * CW + u) * 4;
                for (let c = 0; c < 3; c++) {
                    const top = sd[p00 + c] * (1 - fx) + sd[p10 + c] * fx;
                    const bot = sd[p01 + c] * (1 - fx) + sd[p11 + c] * fx;
                    out[o + c] = top * (1 - fy) + bot * fy;
                }
                out[o + 3] = 255;
            }
        }
        return { data: out, w: CW, h: CH };
    }

    // ---------- segmentação e detecção de cartas ----------
    function boxMorph(src, w, h, r, dilate) {
        const tmp = new Uint8Array(w * h);
        const out = new Uint8Array(w * h);
        const pref = new Int32Array(Math.max(w, h) + 1);
        for (let y = 0; y < h; y++) {
            pref[0] = 0;
            for (let x = 0; x < w; x++) pref[x + 1] = pref[x] + src[y * w + x];
            for (let x = 0; x < w; x++) {
                const a = Math.max(0, x - r), b = Math.min(w - 1, x + r);
                const c = pref[b + 1] - pref[a];
                tmp[y * w + x] = dilate ? (c > 0 ? 1 : 0) : (c === b - a + 1 ? 1 : 0);
            }
        }
        for (let x = 0; x < w; x++) {
            pref[0] = 0;
            for (let y = 0; y < h; y++) pref[y + 1] = pref[y] + tmp[y * w + x];
            for (let y = 0; y < h; y++) {
                const a = Math.max(0, y - r), b = Math.min(h - 1, y + r);
                const c = pref[b + 1] - pref[a];
                out[y * w + x] = dilate ? (c > 0 ? 1 : 0) : (c === b - a + 1 ? 1 : 0);
            }
        }
        return out;
    }

    function findComponents(mask, w, h) {
        const seen = new Uint8Array(w * h);
        const stack = new Int32Array(w * h);
        const comps = [];
        for (let i = 0; i < w * h; i++) {
            if (!mask[i] || seen[i]) continue;
            let sp = 0;
            stack[sp++] = i;
            seen[i] = 1;
            const pixels = [];
            while (sp > 0) {
                const idx = stack[--sp];
                pixels.push(idx);
                const x = idx % w, y = (idx / w) | 0;
                if (x > 0 && mask[idx - 1] && !seen[idx - 1]) { seen[idx - 1] = 1; stack[sp++] = idx - 1; }
                if (x < w - 1 && mask[idx + 1] && !seen[idx + 1]) { seen[idx + 1] = 1; stack[sp++] = idx + 1; }
                if (y > 0 && mask[idx - w] && !seen[idx - w]) { seen[idx - w] = 1; stack[sp++] = idx - w; }
                if (y < h - 1 && mask[idx + w] && !seen[idx + w]) { seen[idx + w] = 1; stack[sp++] = idx + w; }
            }
            comps.push(pixels);
        }
        return comps;
    }

    // Fecho convexo (monotone chain) de uma lista de pontos [x, y]
    function convexHull(pts) {
        if (pts.length < 3) return pts.slice();
        const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
        const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
        const lower = [];
        for (const q of p) {
            while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop();
            lower.push(q);
        }
        const upper = [];
        for (let i = p.length - 1; i >= 0; i--) {
            const q = p[i];
            while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop();
            upper.push(q);
        }
        lower.pop(); upper.pop();
        return lower.concat(upper);
    }

    function boundaryPoints(pixels, w, h, mask) {
        const pts = [];
        for (let k = 0; k < pixels.length; k++) {
            const idx = pixels[k];
            const x = idx % w, y = (idx / w) | 0;
            const edge = x === 0 || !mask[idx - 1] || x === w - 1 || !mask[idx + 1] ||
                y === 0 || !mask[idx - w] || y === h - 1 || !mask[idx + w];
            if (edge) pts.push([x, y]);
        }
        return pts;
    }

    // Retângulo de área mínima que envolve o fecho convexo (rotating calipers).
    // Cantos arredondados não encolhem o retângulo (as arestas continuam tangentes),
    // então o quadrilátero resultante é o contorno real da carta, mesmo rotacionada.
    function rectQuad(pts) {
        const hull = convexHull(pts);
        if (hull.length < 3) return null;
        let best = null;
        for (let i = 0; i < hull.length; i++) {
            const a = hull[i], b = hull[(i + 1) % hull.length];
            let ex = b[0] - a[0], ey = b[1] - a[1];
            const len = Math.hypot(ex, ey);
            if (len < 1e-6) continue;
            ex /= len; ey /= len;
            let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
            for (const q of hull) {
                const u = q[0] * ex + q[1] * ey;
                const v = -q[0] * ey + q[1] * ex;
                if (u < minU) minU = u; if (u > maxU) maxU = u;
                if (v < minV) minV = v; if (v > maxV) maxV = v;
            }
            const w = maxU - minU, h = maxV - minV, area = w * h;
            if (!best || area < best.area - 1e-6) best = { area, ex, ey, minU, maxU, minV, maxV, w, h };
        }
        if (!best) return null;
        const cu = (best.minU + best.maxU) / 2, cv = (best.minV + best.maxV) / 2;
        // centro = ex*cu + v*cv, com v = (-ey, ex)
        const cx = best.ex * cu - best.ey * cv;
        const cy = best.ey * cu + best.ex * cv;
        // eixos do retângulo: u = (ex, ey) meia-extensão w/2; v = (-ey, ex) meia-extensão h/2
        let ux = best.ex, uy = best.ey, hw = best.w / 2, hh = best.h / 2;
        // garante que u seja o eixo mais horizontal (topo da carta/fileira)
        if (Math.abs(uy) > Math.abs(ux)) {
            const tx = -uy, ty = ux; ux = tx; uy = ty;
            const t = hw; hw = hh; hh = t;
        }
        // u aponta para a direita; v (perpendicular) aponta para baixo
        if (ux < 0) { ux = -ux; uy = -uy; }
        let vx = -uy, vy = ux;
        if (vy < 0) { vx = -vx; vy = -vy; }
        const mk = (su, sv) => ({ x: cx + ux * hw * su + vx * hh * sv, y: cy + uy * hw * su + vy * hh * sv });
        return [mk(-1, -1), mk(1, -1), mk(1, 1), mk(-1, 1)];
    }

    function describeComponent(pixels, w, h, mask) {
        const n = pixels.length;
        let minx = 1e9, maxx = -1, miny = 1e9, maxy = -1;
        for (let k = 0; k < n; k++) {
            const idx = pixels[k];
            const x = idx % w, y = (idx / w) | 0;
            if (x < minx) minx = x; if (x > maxx) maxx = x;
            if (y < miny) miny = y; if (y > maxy) maxy = y;
        }
        const bw = maxx - minx + 1, bh = maxy - miny + 1;
        const pts = boundaryPoints(pixels, w, h, mask);
        const quad = rectQuad(pts);
        let qa = 0;
        if (quad) {
            for (let k = 0; k < 4; k++) {
                const p = quad[k], q = quad[(k + 1) % 4];
                qa += p.x * q.y - q.x * p.y;
            }
            qa = Math.abs(qa) / 2;
        }
        return { pixels, area: n, minx, maxx, miny, maxy, bw, bh, quad, quadArea: qa, fill: n / (bw * bh) };
    }

    // Convex hull (monotone chain) dos pixels de borda do componente. Um bloco de cartas
    // encostadas/sobrepostas tem preenchimento alto; formas em "escada" (duas cartas
    // soldadas só pelo canto) têm hull grande e vazio, e são descartadas.
    function hullFill(pixels, w, h, mask) {
        const pts = boundaryPoints(pixels, w, h, mask);
        const hull = convexHull(pts);
        let area = 0;
        for (let i = 0; i < hull.length; i++) {
            const p = hull[i], q = hull[(i + 1) % hull.length];
            area += p[0] * q[1] - q[0] * p[1];
        }
        area = Math.abs(area) / 2;
        return area > 0 ? pixels.length / area : 0;
    }

    function refineBounds(counts, k) {
        const len = counts.length;
        const bounds = [0];
        for (let i = 1; i < k; i++) {
            const ideal = Math.round((i / k) * len);
            const seg = len / k;
            const win = Math.max(4, Math.round(seg * 0.22));
            const lo = Math.max(1, Math.min(ideal - win, Math.round(bounds[i - 1] + seg * 0.5)));
            const hi = Math.min(len - 2, Math.max(ideal + win, Math.round(len - (k - i) * seg * 0.5)));
            let bestPos = clamp(ideal, lo, hi), bestVal = Infinity;
            for (let p = lo; p <= hi; p++) {
                const v = counts[p - 1] + counts[p] + counts[p + 1];
                if (v < bestVal) { bestVal = v; bestPos = p; }
            }
            bounds.push(bestPos);
        }
        bounds.push(len);
        return bounds;
    }

    const ACCEPT_RANK = 0.58, ACCEPT_SUIT = 0.58, ACCEPT_SCORE = 0.655;

    function acceptedResult(res) {
        return Boolean(res && res.rankScore >= ACCEPT_RANK && res.suitScore >= ACCEPT_SUIT && res.score >= ACCEPT_SCORE);
    }

    // decodifica o índice a partir do quadrilátero em coordenadas do mapa de trabalho (work),
    // amostrando do mapa em alta resolução (hiSrc) para preservar os detalhes do índice.
    function readQuad(hiSrc, quad, k) {
        const q = k && k !== 1 ? quad.map(p => ({ x: p.x * k, y: p.y * k })) : quad;
        const warped = warpCard(hiSrc, normalizeQuad(q));
        if (!warped) return null;
        return classifyWarped(warped);
    }

    function readSlices(hiSrc, comp, bounds, horizontal, longSide, k) {
        const n = bounds.length - 1;
        const [q0, q1, q2, q3] = comp.quad; // TL, TR, BR, BL
        const results = [];
        for (let i = 0; i < n; i++) {
            const f0 = bounds[i] / longSide, f1 = bounds[i + 1] / longSide;
            let sub;
            if (horizontal) {
                sub = [
                    lerpPt(q0, q1, f0), lerpPt(q0, q1, f1),
                    lerpPt(q3, q2, f1), lerpPt(q3, q2, f0)
                ];
            } else {
                sub = [
                    lerpPt(q0, q3, f0), lerpPt(q1, q2, f0),
                    lerpPt(q1, q2, f1), lerpPt(q0, q3, f1)
                ];
            }
            const res = readQuad(hiSrc, sub, k);
            if (!acceptedResult(res)) return null;
            results.push(res);
        }
        return results;
    }

    function readComponent(workSrc, hiSrc, comp, k) {
        // 1) tenta a região inteira como uma carta
        const whole = readQuad(hiSrc, comp.quad, k);
        if (acceptedResult(whole)) {
            return { results: [whole], usedSplit: false };
        }
        // 2) tenta dividir em cartas encostadas/sobrepostas (fileira/coluna)
        const horizontal = comp.bw >= comp.bh;
        const longSide = horizontal ? comp.bw : comp.bh;
        const shortSide = horizontal ? comp.bh : comp.bw;
        const parts = Math.round((longSide / shortSide) * CARD_RATIO);
        if (parts < 2 || parts > 6 || shortSide < 24) return { results: [], usedSplit: false };

        // Hipótese A: divisão uniforme (funciona bem para cartas sobrepostas em leque,
        // onde cada faixa visível tem a mesma largura). Hipótese B: vales do perfil de
        // projeção (cartas encostadas com pequenas folgas). Tenta A e depois B.
        const uniform = [0];
        for (let i = 1; i < parts; i++) uniform.push(Math.round((i / parts) * longSide));
        uniform.push(longSide);

        const counts = new Int32Array(longSide);
        for (const idx of comp.pixels) {
            const x = idx % workSrc.w, y = (idx / workSrc.w) | 0;
            counts[horizontal ? x - comp.minx : y - comp.miny]++;
        }
        const refined = refineBounds(counts, parts);

        const hypotheses = [uniform];
        if (refined.some((b, i) => Math.abs(b - uniform[i]) > 2)) hypotheses.push(refined);
        for (const bounds of hypotheses) {
            const results = readSlices(hiSrc, comp, bounds, horizontal, longSide, k);
            if (results) return { results, usedSplit: true };
        }
        return { results: [], usedSplit: false };
    }

    function readFromCanvas(source, expectedCount) {
        const t0 = performance.now();
        const srcW = source.videoWidth || source.width || 0;
        const srcH = source.videoHeight || source.height || 0;
        if (!srcW || !srcH) return { cards: [], confidence: [], ms: 0 };

        const maxDim = 780;
        const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
        const w = Math.max(2, Math.round(srcW * scale));
        const h = Math.max(2, Math.round(srcH * scale));
        const work = document.createElement('canvas');
        work.width = w; work.height = h;
        const wctx = work.getContext('2d', { willReadFrequently: true });
        wctx.drawImage(source, 0, 0, w, h);
        const imgData = wctx.getImageData(0, 0, w, h);
        const d = imgData.data, N = w * h;

        // Mapa em alta resolução só para amostrar o índice das cartas localizadas:
        // a segmentação roda no mapa reduzido (rápido) e o warp lê do mapa grande.
        const maxHi = 2000;
        const hiScale = Math.min(1, maxHi / Math.max(srcW, srcH));
        const hiW = Math.max(2, Math.round(srcW * hiScale));
        const hiH = Math.max(2, Math.round(srcH * hiScale));
        let hiSrc;
        let kHi;
        if (hiW > w + 4) {
            const hiCv = document.createElement('canvas');
            hiCv.width = hiW; hiCv.height = hiH;
            const hctx = hiCv.getContext('2d', { willReadFrequently: true });
            hctx.drawImage(source, 0, 0, hiW, hiH);
            hiSrc = { w: hiW, h: hiH, data: hctx.getImageData(0, 0, hiW, hiH).data };
            kHi = hiW / w;
        } else {
            hiSrc = { w, h, data: d };
            kHi = 1;
        }
        const workSrc = { w, h, data: d };

        // sinal de "brancura" = menor canal RGB (cartas claras vs feltro escuro)
        const signal = new Uint8Array(N);
        const hist = new Int32Array(256);
        for (let i = 0, p = 0; i < N; i++, p += 4) {
            const v = Math.min(d[p], d[p + 1], d[p + 2]);
            signal[i] = v;
            hist[v]++;
        }
        let thr = otsuThreshold(hist, N);
        thr = clamp(thr, 62, 205);
        let mask = new Uint8Array(N);
        for (let i = 0; i < N; i++) mask[i] = signal[i] > thr ? 1 : 0;

        // Erosão curta: quebra pontes finas de anti-aliasing entre cartas quase encostadas
        // sem separar cartas que realmente se sobrepõem (essas são divididas por projeção).
        mask = boxMorph(mask, w, h, 2, false);

        const rawComps = findComponents(mask, w, h);
        const minArea = Math.max(500, N * 0.0022);
        const maxArea = N * 0.5;
        const comps = [];
        for (const pixels of rawComps) {
            if (pixels.length < minArea || pixels.length > maxArea) continue;
            const c = describeComponent(pixels, w, h, mask);
            if (!c.quad) continue;
            if (c.bw < 26 || c.bh < 26) continue;
            if (c.fill < 0.33) continue;
            if (hullFill(pixels, w, h, mask) < 0.66) continue;
            comps.push(c);
        }
        comps.sort((a, b) => b.area - a.area);

        const found = [];
        const maxResults = expectedCount > 0 ? expectedCount : 6;
        for (const comp of comps) {
            if (found.length >= maxResults) break;
            // evita reprocessar componentes que são apenas pedaços internos de uma carta já lida
            let overlap = false;
            for (const f of found) {
                if (comp.minx >= f.box.minx && comp.maxx <= f.box.maxx &&
                    comp.miny >= f.box.miny && comp.maxy <= f.box.maxy) { overlap = true; break; }
            }
            if (overlap) continue;
            const { results } = readComponent(workSrc, hiSrc, comp, kHi);
            if (!results.length) continue;
            const cx = (comp.minx + comp.maxx) / 2, cy = (comp.miny + comp.maxy) / 2;
            for (const r of results) {
                found.push({
                    code: r.code,
                    confidence: r.score,
                    rankScore: r.rankScore,
                    suitScore: r.suitScore,
                    cx, cy,
                    box: { minx: comp.minx, maxx: comp.maxx, miny: comp.miny, maxy: comp.maxy }
                });
                if (found.length >= maxResults) break;
            }
        }
        found.sort((a, b) => a.cx - b.cx || a.cy - b.cy);
        const unique = [];
        const seenCodes = new Set();
        for (const f of found) {
            if (seenCodes.has(f.code)) continue;
            seenCodes.add(f.code);
            unique.push(f);
        }
        return {
            cards: unique.map(f => f.code),
            confidence: unique.map(f => Number(f.confidence.toFixed(3))),
            details: unique,
            ms: Math.round(performance.now() - t0)
        };
    }

    // Aquece os templates antecipadamente (chamado no carregamento do app)
    function warmup() {
        try { buildTemplates(); } catch (e) { console.warn('Leitor local: falha ao gerar templates', e); }
        return typeof templates !== 'undefined' && templates !== null;
    }

    global.LocalCardReader = { read: readFromCanvas, warmup };
})(window);

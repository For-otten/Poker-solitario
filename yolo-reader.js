/* ==========================================================================
   MESA CEGA — Leitor YOLO local (100% no aparelho, sem API)
   Envia a foto normalizada (640x640, letterbox cinza) ao worker ONNX e
   devolve as cartas reconhecidas pelo modelo YOLO.
   API: window.YoloCardReader.read(canvas, quantidadeEsperada, cartasMesa)
        -> { cards: ['As','Kd',...], confidence: [0.98,...], ms }
   ========================================================================== */
(function (global) {
    'use strict';

    const SCRIPT_URL = document.currentScript && document.currentScript.src
        ? document.currentScript.src
        : global.location.href;
    const WORKER_URL = new URL('./yolo-worker.js', SCRIPT_URL).href;

    let worker = null;
    let readyPromise = null;
    let ready = false;
    let seq = 0;
    const pending = new Map();

    function failPending(err) {
        for (const p of pending.values()) {
            clearTimeout(p.timer);
            p.reject(err);
        }
        pending.clear();
    }

    function ensureWorker() {
        if (readyPromise) return readyPromise;
        readyPromise = new Promise((resolve, reject) => {
            let settled = false;
            let timer = null;
            const fail = (err) => {
                clearTimeout(timer);
                if (!settled) reject(err);
                settled = true;
                ready = false;
                readyPromise = null;
                try { if (worker) worker.terminate(); } catch (e) {}
                worker = null;
                failPending(err);
            };
            timer = setTimeout(() => fail(new Error('Tempo esgotado ao carregar o leitor YOLO')), 120000);
            try {
                worker = new Worker(WORKER_URL, { type: 'module' });
            } catch (err) {
                fail(err);
                return;
            }
            worker.onerror = () => fail(new Error('Falha ao carregar o leitor YOLO'));
            worker.onmessage = (ev) => {
                const d = ev.data || {};
                if (d.ready) {
                    if (settled) return;
                    settled = true;
                    ready = true;
                    clearTimeout(timer);
                    resolve();
                    return;
                }
                if (d.failed && d.id === undefined) {
                    fail(new Error('Falha ao carregar o leitor YOLO'));
                    return;
                }
                if (typeof d.id === 'number' && pending.has(d.id)) {
                    const p = pending.get(d.id);
                    pending.delete(d.id);
                    clearTimeout(p.timer);
                    if (d.failed) p.reject(new Error('Leitura YOLO falhou'));
                    else p.resolve(d);
                }
            };
        });
        return readyPromise;
    }

    function prepare(canvas) {
        const out = document.createElement('canvas');
        out.width = 640;
        out.height = 640;
        const ctx = out.getContext('2d', { willReadFrequently: true });
        const scale = 640 / Math.max(canvas.width, canvas.height);
        const w = Math.round(canvas.width * scale);
        const h = Math.round(canvas.height * scale);
        ctx.fillStyle = '#727272';
        ctx.fillRect(0, 0, 640, 640);
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(canvas, Math.floor((640 - w) / 2), Math.floor((640 - h) / 2), w, h);
        return ctx.getImageData(0, 0, 640, 640).data;
    }

    async function read(canvas, expectedCount, board) {
        await ensureWorker();
        const rgba = prepare(canvas);
        const id = ++seq;
        const activeWorker = worker;
        if (!activeWorker) throw new Error('Leitor YOLO indisponível');
        return new Promise((resolve, reject) => {
            const timer = setTimeout(() => {
                pending.delete(id);
                reject(new Error('Tempo esgotado na leitura YOLO'));
            }, 45000);
            pending.set(id, { resolve, reject, timer });
            activeWorker.postMessage({
                id,
                rgba,
                board: Array.isArray(board) ? board : [],
                expected: expectedCount
            }, [rgba.buffer]);
        });
    }

    // Carrega o worker e o modelo ONNX antecipadamente (chamado no boot do app)
    function warmup() {
        ensureWorker().catch(() => {});
        return true;
    }

    global.YoloCardReader = {
        read,
        warmup,
        isReady: () => ready
    };
})(window);

/* ==========================================================================
   MESA CEGA — Efeitos de vitória (confete + fichas) e overlay do vencedor
   API: window.FX.celebrate({ title, hand, amount, sub })
        window.FX.dismissWin()
        window.FX.confetti()
   ========================================================================== */
(function (global) {
    'use strict';

    const canvas = document.getElementById('fx-canvas');
    const ctx = canvas.getContext('2d');
    const overlay = document.getElementById('win-overlay');
    const plaque = document.getElementById('win-plaque');
    const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const COLORS = ['#f2d795', '#d9b46c', '#c59a52', '#f6f0e2', '#2fa377', '#4fd1a0', '#b3242b', '#e3b341'];
    const CHIP_COLORS = [
        { fill: '#d9b46c', edge: '#8a6526', hole: '#1d1608' },
        { fill: '#b3242b', edge: '#6f1418', hole: '#f8e7bd' },
        { fill: '#1f7a5a', edge: '#0d3d2c', hole: '#f8e7bd' },
        { fill: '#e9e4d6', edge: '#9c9688', hole: '#1d1608' }
    ];

    let dpr = 1, W = 0, H = 0;
    let particles = [];
    let rafId = null;
    let lastT = 0;
    let emitUntil = 0;
    let hideTimer = null;

    function resize() {
        dpr = Math.min(2, window.devicePixelRatio || 1);
        W = window.innerWidth;
        H = window.innerHeight;
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    window.addEventListener('resize', resize);
    resize();

    function makeParticle(x, y, vx, vy, kind) {
        const life = 2.4 + Math.random() * 1.8;
        if (kind === 'chip') {
            const c = CHIP_COLORS[(Math.random() * CHIP_COLORS.length) | 0];
            return {
                kind, x, y, vx, vy, life, age: 0,
                r: 5 + Math.random() * 4, rot: Math.random() * Math.PI * 2,
                vr: (Math.random() - 0.5) * 9, tilt: Math.random() * Math.PI * 2,
                vt: 4 + Math.random() * 6, chip: c,
                g: 0.3 + Math.random() * 0.08, drag: 0.988, sway: Math.random() * 6.28
            };
        }
        return {
            kind: 'rect', x, y, vx, vy, life, age: 0,
            w: 5 + Math.random() * 5, h: 9 + Math.random() * 7,
            rot: Math.random() * Math.PI * 2, vr: (Math.random() - 0.5) * 12,
            color: COLORS[(Math.random() * COLORS.length) | 0],
            g: 0.24 + Math.random() * 0.1, drag: 0.99, sway: Math.random() * 6.28
        };
    }

    function burstLeft() {
        const n = 55;
        for (let i = 0; i < n; i++) {
            const a = -Math.PI / 2.85 + (Math.random() - 0.5) * 0.72;
            const p = 11 + Math.random() * 12;
            particles.push(makeParticle(W * 0.06, H * 0.94, Math.cos(a) * p + 2 + Math.random() * 2.5, Math.sin(a) * p, i % 5 === 0 ? 'chip' : 'rect'));
        }
    }
    function burstRight() {
        const n = 55;
        for (let i = 0; i < n; i++) {
            const a = -Math.PI + Math.PI / 2.85 + (Math.random() - 0.5) * 0.72;
            const p = 11 + Math.random() * 12;
            particles.push(makeParticle(W * 0.94, H * 0.94, Math.cos(a) * p - 2 - Math.random() * 2.5, Math.sin(a) * p, i % 5 === 0 ? 'chip' : 'rect'));
        }
    }
    function rain(n) {
        for (let i = 0; i < n; i++) {
            particles.push(makeParticle(Math.random() * W, -20 - Math.random() * 90, (Math.random() - 0.5) * 1.6, 1.6 + Math.random() * 2.4, i % 9 === 0 ? 'chip' : 'rect'));
        }
    }

    function drawChip(p) {
        const squash = Math.abs(Math.cos(p.tilt));
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.scale(1, Math.max(0.18, squash));
        ctx.beginPath();
        ctx.arc(0, 0, p.r, 0, Math.PI * 2);
        ctx.fillStyle = p.chip.fill;
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = p.chip.edge;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, p.r * 0.62, 0, Math.PI * 2);
        ctx.lineWidth = 1.3;
        ctx.strokeStyle = 'rgba(255,255,255,.55)';
        ctx.setLineDash([2.4, 2.6]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(0, 0, p.r * 0.32, 0, Math.PI * 2);
        ctx.fillStyle = p.chip.hole;
        ctx.fill();
        ctx.restore();
    }

    function drawRect(p) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(p.tilt)));
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.fillStyle = 'rgba(255,255,255,.18)';
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * 0.28);
        ctx.restore();
    }

    function frame(t) {
        if (!lastT) lastT = t;
        const dt = Math.min(34, t - lastT) / 16.667;
        lastT = t;
        ctx.clearRect(0, 0, W, H);

        if (t < emitUntil) {
            for (let i = 0; i < 3; i++) {
                particles.push(makeParticle(Math.random() * W, -14, (Math.random() - 0.5) * 1.8, 1.5 + Math.random() * 2.2, Math.random() < 0.16 ? 'chip' : 'rect'));
            }
        }

        const next = [];
        for (const p of particles) {
            p.age += dt / 60;
            p.vy += p.g * dt;
            p.vx *= Math.pow(p.drag, dt);
            p.x += (p.vx + Math.sin(p.age * 3 + p.sway) * 0.45) * dt;
            p.y += p.vy * dt;
            p.rot += p.vr * dt / 60;
            p.tilt += p.vt * dt / 60;
            if (p.age < p.life && p.y < H + 40) {
                const fade = p.age > p.life - 0.5 ? Math.max(0, (p.life - p.age) / 0.5) : 1;
                ctx.globalAlpha = fade;
                if (p.kind === 'chip') drawChip(p); else drawRect(p);
                ctx.globalAlpha = 1;
                next.push(p);
            }
        }
        particles = next;
        if (particles.length) {
            rafId = requestAnimationFrame(frame);
        } else {
            running = false;
            rafId = null;
            lastT = 0;
            ctx.clearRect(0, 0, W, H);
        }
    }

    let running = false;
    function confetti() {
        if (prefersReduced) return;
        resize();
        particles = [];
        burstLeft();
        burstRight();
        rain(42);
        emitUntil = performance.now() + 1250;
        if (!running) {
            running = true;
            lastT = 0;
            rafId = requestAnimationFrame(frame);
        }
    }

    function celebrate(opts = {}) {
        if (!overlay) return;
        document.getElementById('win-title').textContent = opts.title || 'Vitória';
        document.getElementById('win-hand').textContent = opts.hand || '';
        document.getElementById('win-amount').textContent = opts.amount || '';
        document.getElementById('win-sub').textContent = opts.sub || '';
        overlay.setAttribute('aria-hidden', 'false');
        if (plaque) {
            plaque.style.animation = 'none';
            void plaque.offsetWidth;
            plaque.style.animation = '';
        }
        clearTimeout(hideTimer);
        hideTimer = setTimeout(dismissWin, 5600);
        confetti();
    }

    function dismissWin() {
        if (!overlay) return;
        clearTimeout(hideTimer);
        overlay.setAttribute('aria-hidden', 'true');
    }

    if (plaque) plaque.addEventListener('click', dismissWin);

    global.dismissWinOverlay = dismissWin;
    global.FX = { celebrate, dismissWin, confetti };
})(window);

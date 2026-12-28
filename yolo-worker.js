// MESA CEGA — Leitor de cartas YOLO local (ONNX Runtime Web, 100% no aparelho)
// Modelo "LGD Gen 3" e lógica de decodificação derivados de poker-cego (AGPL-3.0-only).
// SPDX-License-Identifier: AGPL-3.0-only
import * as ort from "./vendor/ort/ort.wasm.min.mjs";

ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = new URL("./vendor/ort/", import.meta.url).href;

const LABELS = [
    "10C", "10D", "10H", "10S", "2C", "2D", "2H", "2S", "3C", "3D", "3H", "3S",
    "4C", "4D", "4H", "4S", "5C", "5D", "5H", "5S", "6C", "6D", "6H", "6S",
    "7C", "7D", "7H", "7S", "8C", "8D", "8H", "8S", "9C", "9D", "9H", "9S",
    "AC", "AD", "AH", "AS", "JC", "JD", "JH", "JS", "KC", "KD", "KH", "KS",
    "QC", "QD", "QH", "QS"
];

function decode(data, anchors, board, expected) {
    const best = new Map();
    for (let i = 0; i < anchors; i++) {
        let top = 0.32, runner = 0, cls = -1;
        for (let j = 0; j < 52; j++) {
            const p = data[(4 + j) * anchors + i];
            if (p > top) {
                runner = cls >= 0 ? top : 0;
                top = p;
                cls = j;
            } else if (p > runner) {
                runner = p;
            }
        }
        if (cls < 0) continue;
        const name = LABELS[cls].replace("10", "T");
        const code = name[0] + name[1].toLowerCase();
        if (board.includes(code)) continue;
        const x = data[i];
        const y = data[i + anchors];
        const radius = Math.hypot(data[i + 2 * anchors], data[i + 3 * anchors]);
        if (!best.has(code) || best.get(code).top < top) {
            best.set(code, { code, x, y, radius, top, runner });
        }
    }
    // Uma carta pode mostrar os dois índices: recusa previsões conflitantes no
    // mesmo ponto, acertos fracos e quadros com cartas a mais ou a menos.
    const hits = [...best.values()].sort((a, b) => a.x - b.x);
    if (hits.length !== expected || hits.some((a, i) => a.top < 0.54 || a.top - a.runner < 0.2 ||
        hits.some((b, j) => j !== i && Math.hypot(a.x - b.x, a.y - b.y) < 0.45 * Math.min(a.radius, b.radius)))) {
        return null;
    }
    return {
        cards: hits.map(h => h.code),
        confidence: hits.map(h => Number(h.top.toFixed(3)))
    };
}

async function init() {
    const res = await fetch(new URL("./models/cards-yolo.onnx", import.meta.url), { cache: "force-cache" });
    if (!res.ok) throw new Error("model");
    const model = new Uint8Array(await res.arrayBuffer());
    return ort.InferenceSession.create(model, { executionProviders: ["wasm"] });
}

const ready = init();
ready.then(() => self.postMessage({ ready: true }), () => self.postMessage({ failed: true }));

self.onmessage = async ({ data: { id, rgba, board, expected } }) => {
    try {
        const session = await ready;
        const size = 640 * 640;
        const rgb = new Float32Array(3 * size);
        for (let i = 0; i < size; i++) {
            rgb[i] = rgba[4 * i] / 255;
            rgb[size + i] = rgba[4 * i + 1] / 255;
            rgb[2 * size + i] = rgba[4 * i + 2] / 255;
        }
        const t0 = performance.now();
        const output = await session.run({
            [session.inputNames[0]]: new ort.Tensor("float32", rgb, [1, 3, 640, 640])
        });
        const t = output[session.outputNames[0]];
        const result = decode(t.data, t.dims[2], board || [], expected);
        self.postMessage({
            id,
            cards: result ? result.cards : null,
            confidence: result ? result.confidence : [],
            ms: Math.round(performance.now() - t0)
        });
    } catch {
        self.postMessage({ id, failed: true });
    }
};

# Modelo local de leitura de cartas

`cards-yolo.onnx` é o modelo YOLO "LGD Gen 3" (52 classes de baralho, entrada 640×640)
usado pelo leitor local do Poker Cego, derivado de `poker-cego.lunarchinchilla512.chatgpt.site/reader/`
e licenciado sob **AGPL-3.0-only**. O decoder fica em `../yolo-worker.js` e a inferência
roda 100% no navegador via ONNX Runtime Web (`../vendor/ort/`), sem envio de imagens.

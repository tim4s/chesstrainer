// Startet Stockfish im Hintergrund. Die Adresse der WASM-Datei kommt im #-Teil der Worker-Adresse an.
WebAssembly.instantiateStreaming = async (antwort, umfeld) => WebAssembly.instantiate(await (await antwort).arrayBuffer(), umfeld); // unabhängig vom Dateityp, den der Server meldet
importScripts("stockfish.js");

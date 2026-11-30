/*
 * Bolo-Once Gujarati speech-to-text worker.
 * Runs Shruti Gujarati and the Cactus/needle WebAssembly runtime locally.
 * Audio is never uploaded to the Bolo-Once API.
 * Upstream browser integration pattern: udgamlabs/shruti, Apache-2.0.
 */
"use strict";

const ENGINE_JS_URL = "https://raw.githubusercontent.com/udgamlabs/shruti/68a8d77e88e58ed1201cc20a9c4adc5d9750723f/examples/browser/needle/needle.js";
const ENGINE_WASM_URL = "https://raw.githubusercontent.com/udgamlabs/shruti/68a8d77e88e58ed1201cc20a9c4adc5d9750723f/examples/browser/needle/needle.wasm";
const MODEL_URL = "https://huggingface.co/udgamlabs/shruti-gujarati/resolve/main/shruti-gujarati.cact";
const MODEL_SHA256 = "23fd52c8edb36b24383c70b82d6dd21bfa7b070ca1606b15510e75bbf3822e1f";
const MODEL_BYTES = 29742045;
const ASSET_CACHE = "bolo-once-shruti-gujarati-v1";
const MODEL_MAGIC = [0x84, 0x2a, 0xe1, 0x05];
const SAMPLE_RATE = 16000;

let engine = null;
let modelLoaded = false;
let loadPromise = null;

function send(message) {
  self.postMessage(message);
}

function describeError(error) {
  return String((error && error.message) || error || "Unknown speech-engine error");
}

function isModelFile(bytes) {
  return Boolean(bytes && bytes.length >= 1024 && MODEL_MAGIC.every((value, index) => bytes[index] === value));
}

function hexFromBuffer(buffer) {
  return Array.from(new Uint8Array(buffer), (value) => value.toString(16).padStart(2, "0")).join("");
}

async function sha256(bytes) {
  if (!self.crypto || !self.crypto.subtle) return null;
  return hexFromBuffer(await self.crypto.subtle.digest("SHA-256", bytes));
}

async function openAssetCache() {
  try {
    return self.caches ? await self.caches.open(ASSET_CACHE) : null;
  } catch (_error) {
    return null;
  }
}

async function readCachedAsset(cache, url, stage, expectedBytes = 0, expectedHash = "") {
  if (!cache) return null;
  let cached;
  try {
    cached = await cache.match(url);
  } catch (_error) {
    return null;
  }
  if (!cached) return null;

  const bytes = new Uint8Array(await cached.arrayBuffer());
  let valid = (!expectedBytes || bytes.length === expectedBytes);
  if (stage === "model") valid = valid && isModelFile(bytes);
  if (valid && expectedHash) {
    const actual = await sha256(bytes);
    if (actual) valid = actual === expectedHash;
  }
  if (!valid) {
    try { await cache.delete(url); } catch (_error) { /* cache is optional */ }
    return null;
  }
  send({ type: "asset-progress", stage, loaded: bytes.length, total: bytes.length, cached: true });
  return bytes;
}

async function fetchAsset(url, stage, expectedBytes = 0, expectedHash = "") {
  const cache = await openAssetCache();
  const cached = await readCachedAsset(cache, url, stage, expectedBytes, expectedHash);
  if (cached) return cached;

  send({ type: "status", message: `Downloading ${stage === "model" ? "Gujarati speech model" : "speech runtime"}…` });
  const response = await fetch(url, { mode: "cors", credentials: "omit", cache: "no-cache" });
  if (!response.ok) throw new Error(`${stage} download failed (HTTP ${response.status}). Check your internet connection and retry.`);

  let bytes;
  if (response.body && typeof response.body.getReader === "function") {
    const reader = response.body.getReader();
    const chunks = [];
    let total = 0;
    let lastReport = 0;
    while (true) {
      const item = await reader.read();
      if (item.done) break;
      chunks.push(item.value);
      total += item.value.length;
      if (Date.now() - lastReport > 100) {
        lastReport = Date.now();
        send({ type: "asset-progress", stage, loaded: total, total: expectedBytes || total, cached: false });
      }
    }
    bytes = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.length;
    }
  } else {
    bytes = new Uint8Array(await response.arrayBuffer());
  }

  if (expectedBytes && bytes.length !== expectedBytes) {
    throw new Error(`${stage} file size did not match. Expected ${expectedBytes.toLocaleString()} bytes but received ${bytes.length.toLocaleString()}. Retry the download.`);
  }
  if (stage === "model" && !isModelFile(bytes)) {
    throw new Error("The downloaded Gujarati model file is invalid. Clear this browser's site data and retry.");
  }
  if (expectedHash) {
    const actualHash = await sha256(bytes);
    if (actualHash && actualHash !== expectedHash) {
      throw new Error("The Gujarati model checksum did not match. The file was not loaded.");
    }
  }

  if (cache) {
    try {
      await cache.put(url, new Response(bytes, { headers: { "content-type": "application/octet-stream" } }));
    } catch (_error) {
      // Storage may be unavailable or full. The current page can still use the in-memory bytes.
    }
  }
  send({ type: "asset-progress", stage, loaded: bytes.length, total: bytes.length, cached: false });
  return bytes;
}

async function loadEngine() {
  if (engine) return engine;
  send({ type: "status", message: "Starting the on-device Gujarati speech engine…" });
  const [jsBytes, wasmBytes] = await Promise.all([
    fetchAsset(ENGINE_JS_URL, "engine-js"),
    fetchAsset(ENGINE_WASM_URL, "engine-wasm"),
  ]);

  const scriptText = new TextDecoder().decode(jsBytes);
  const scriptUrl = URL.createObjectURL(new Blob([scriptText], { type: "text/javascript" }));
  try {
    importScripts(scriptUrl);
  } finally {
    URL.revokeObjectURL(scriptUrl);
  }
  if (typeof createNeedle !== "function") {
    throw new Error("The speech runtime loaded, but its createNeedle function was not found.");
  }

  const wasmBuffer = wasmBytes.buffer.slice(wasmBytes.byteOffset, wasmBytes.byteOffset + wasmBytes.byteLength);
  engine = await createNeedle({
    wasmBinary: wasmBuffer,
    print: () => {},
    printErr: (message) => send({ type: "engine-log", message: String(message).slice(0, 240) }),
  });
  if (!engine || typeof engine._malloc !== "function" || !engine.HEAPU8 || typeof engine.HEAPU8.set !== "function") {
    engine = null;
    throw new Error("The speech runtime did not expose the expected WebAssembly memory. Please retry in Chrome or Edge.");
  }
  return engine;
}

function lastEngineError() {
  try {
    const pointer = engine && engine._needle_last_error ? engine._needle_last_error() : 0;
    return pointer && engine.UTF8ToString(pointer) ? engine.UTF8ToString(pointer) : "The speech engine reported an unspecified error.";
  } catch (_error) {
    return "The speech engine reported an unspecified error.";
  }
}

function allocate(size) {
  const pointer = engine._malloc(size);
  if (!pointer) throw new Error("The speech engine ran out of memory. Close other tabs and retry with a shorter recording.");
  return pointer;
}

/*
 * Cactus' browser runtime exposes HEAPU8 on the module object. Copy float audio
 * as its raw bytes through HEAPU8, exactly as the
 * upstream Shruti browser worker does. This avoids the previous undefined.set bug.
 */
function copyBytesIntoWasm(bytes) {
  if (!(bytes instanceof Uint8Array)) bytes = new Uint8Array(bytes);
  const pointer = allocate(Math.max(4, bytes.byteLength));
  const heap = engine.HEAPU8; // Read after malloc: memory growth replaces Emscripten views.
  if (!heap || typeof heap.set !== "function") {
    engine._free(pointer);
    throw new Error("The speech engine's byte-memory view is unavailable. Reload the page and retry.");
  }
  heap.set(bytes, pointer);
  return pointer;
}

async function loadGujaratiModel() {
  if (modelLoaded) return;
  if (loadPromise) return loadPromise;
  loadPromise = (async () => {
    send({ type: "status", message: "Preparing the speech runtime and checking the Gujarati model…" });
    const [modelBytes] = await Promise.all([
      fetchAsset(MODEL_URL, "model", MODEL_BYTES, MODEL_SHA256),
      loadEngine(),
    ]);
    if (!isModelFile(modelBytes)) throw new Error("The Gujarati model header is invalid.");

    const modelPointer = copyBytesIntoWasm(modelBytes);
    let result;
    try {
      result = engine._needle_load(modelPointer, BigInt(modelBytes.length));
    } finally {
      engine._free(modelPointer);
    }
    if (result < 0) throw new Error(lastEngineError());
    if (!(engine._needle_models() & 2)) throw new Error("The loaded file does not contain a Gujarati speech model.");
    modelLoaded = true;
    send({ type: "ready", source: "local-model", cached: true });
  })();

  try {
    await loadPromise;
  } catch (error) {
    loadPromise = null;
    throw error;
  }
}

function transcribe(pcm, id) {
  if (!engine || !modelLoaded) throw new Error("Load the Gujarati speech model before recording.");
  if (!(pcm instanceof Float32Array)) pcm = new Float32Array(pcm);
  if (pcm.length < SAMPLE_RATE * 0.3) throw new Error("That recording is too short. Record at least one second of speech.");
  if (pcm.length > SAMPLE_RATE * 90) throw new Error("Please keep each recording under 90 seconds.");

  const sampleBytes = new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength);
  const audioPointer = copyBytesIntoWasm(sampleBytes);
  const outputCapacity = Math.max(1 << 16, Math.ceil(pcm.length / SAMPLE_RATE) * 4096 + (1 << 14));
  let outputPointer = 0;
  const startedAt = performance.now();
  try {
    outputPointer = allocate(outputCapacity);
    // The Gujarati model detects Gujarati/English code-mixing automatically; language=0 means auto-detect.
    const written = engine._needle_transcribe(audioPointer, pcm.length, 0, 0, 0, outputPointer, outputCapacity);
    if (written < 0) throw new Error(lastEngineError());
    const raw = engine.UTF8ToString(outputPointer);
    let result;
    try { result = JSON.parse(raw); }
    catch (_error) { throw new Error("The speech engine returned an unreadable result. Please try a shorter clip."); }
    const text = String(result.text || "").trim();
    send({
      type: "transcript",
      id,
      text,
      language: result.language || "gu",
      elapsedMs: Math.round(performance.now() - startedAt),
    });
  } finally {
    if (outputPointer) engine._free(outputPointer);
    engine._free(audioPointer);
  }
}

self.onmessage = async (event) => {
  const message = event.data || {};
  try {
    if (message.type === "load") {
      await loadGujaratiModel();
    } else if (message.type === "transcribe") {
      transcribe(message.pcm, message.id);
    }
  } catch (error) {
    send({
      type: "error",
      stage: message.type || "worker",
      id: message.id,
      message: describeError(error),
      stack: error && error.stack ? String(error.stack).slice(0, 1600) : "",
    });
  }
};

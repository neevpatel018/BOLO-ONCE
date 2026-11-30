const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

async function main() {
  const workerPath = path.join(__dirname, '..', 'static', 'asr-worker.js');
  const workerSource = fs.readFileSync(workerPath, 'utf8').replace(
    'const MODEL_BYTES = 29742045;',
    'const MODEL_BYTES = 1024;'
  );
  const messages = [];
  const modelBytes = new Uint8Array(1024);
  modelBytes.set([0x84, 0x2a, 0xe1, 0x05]);
  const wasmBytes = new Uint8Array([0, 97, 115, 109]);
  let nextPointer = 8;

  const module = {
    HEAPU8: new Uint8Array(new ArrayBuffer(2 * 1024 * 1024)),
    _malloc(size) {
      const pointer = nextPointer;
      nextPointer += size + 32;
      assert.ok(nextPointer < this.HEAPU8.length, 'mock WASM memory should have room');
      return pointer;
    },
    _free() {},
    _needle_load() { return 0; },
    _needle_models() { return 2; },
    _needle_last_error() { return 0; },
    UTF8ToString(pointer) {
      let end = pointer;
      while (this.HEAPU8[end] !== 0 && end < this.HEAPU8.length) end += 1;
      return new TextDecoder().decode(this.HEAPU8.subarray(pointer, end));
    },
    _needle_transcribe(audioPointer, sampleCount, _language, _keywords, _timestamps, outputPointer) {
      const audioBytes = this.HEAPU8.subarray(audioPointer, audioPointer + sampleCount * 4);
      assert.equal(audioBytes.byteLength, sampleCount * 4, 'float PCM should be copied as its complete byte span');
      const transcript = new TextEncoder().encode(JSON.stringify({ text: 'ગુજરાતી પરીક્ષણ સફળ', language: 'gu' }) + '\0');
      this.HEAPU8.set(transcript, outputPointer);
      return transcript.length;
    },
  };

  const context = {
    TextEncoder,
    TextDecoder,
    Blob,
    Response,
    BigInt,
    Uint8Array,
    Float32Array,
    ArrayBuffer,
    Date,
    Math,
    JSON,
    performance: { now: () => 10 },
    URL: { createObjectURL: () => 'blob:mock-engine', revokeObjectURL() {} },
    fetch: async (url) => {
      if (String(url).includes('shruti-gujarati.cact')) return new Response(modelBytes);
      if (String(url).endsWith('needle.wasm')) return new Response(wasmBytes);
      return new Response('/* mock Cactus runtime script */');
    },
    importScripts() {
      context.createNeedle = async ({ wasmBinary }) => {
        assert.ok(wasmBinary instanceof ArrayBuffer);
        return module;
      };
    },
  };
  context.self = {
    postMessage(message) { messages.push(message); },
    location: { href: 'http://localhost/static/asr-worker.js' },
    caches: null,
    crypto: null,
  };
  vm.runInNewContext(workerSource, context, { filename: 'asr-worker.js' });

  await context.self.onmessage({ data: { type: 'load' } });
  assert.ok(messages.some((message) => message.type === 'ready'), 'worker should report ready after model load');

  const pcm = new Float32Array(16000);
  pcm[0] = 0.25;
  await context.self.onmessage({ data: { type: 'transcribe', id: 42, pcm } });
  const result = messages.find((message) => message.type === 'transcript' && message.id === 42);
  assert.ok(result, 'worker should return a transcript');
  assert.equal(result.text, 'ગુજરાતી પરીક્ષણ સફળ');
  assert.equal(result.language, 'gu');
  console.log('Speech worker mock test passed: model load, HEAPU8 audio copy, UTF-8 transcript.');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

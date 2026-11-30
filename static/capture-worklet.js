// Captures mono float audio blocks. Audio remains in the browser and is never sent to a server.
class BoloCaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buffer = new Float32Array(4096);
    this.used = 0;
    this.active = true;
    this.port.onmessage = (event) => {
      if (event.data === "stop") {
        this.flush();
        this.active = false;
      }
    };
  }

  flush() {
    if (!this.used) return;
    const chunk = this.buffer.slice(0, this.used);
    this.port.postMessage(chunk, [chunk.buffer]);
    this.used = 0;
  }

  process(inputs) {
    const channels = inputs[0];
    if (this.active && channels && channels.length) {
      const frames = channels[0].length;
      for (let index = 0; index < frames; index += 1) {
        let sample = 0;
        for (let channel = 0; channel < channels.length; channel += 1) {
          sample += channels[channel][index] || 0;
        }
        sample /= channels.length;
        this.buffer[this.used] = sample;
        this.used += 1;
        if (this.used === this.buffer.length) {
          const full = this.buffer;
          this.port.postMessage(full, [full.buffer]);
          this.buffer = new Float32Array(4096);
          this.used = 0;
        }
      }
    }
    return this.active;
  }
}

registerProcessor("bolo-capture", BoloCaptureProcessor);

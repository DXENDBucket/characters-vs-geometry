const { Worker } = require("node:worker_threads");
const path = require("node:path");

class SteamWorkerClient {
  pending = new Map();
  nextId = 0;
  closed = false;
  constructor(onEvent, onFailure) {
    this.worker = new Worker(path.join(__dirname, "steam-host-worker.cjs"));
    this.worker.on("message", value => {
      if (this.closed) return;
      if (value.event) { onEvent(value.peer, value.event); return; }
      const pending = this.pending.get(value.id);
      if (!pending) return;
      this.pending.delete(value.id); clearTimeout(pending.timer);
      if (value.error) pending.reject(Error(value.error)); else pending.resolve(value.result);
    });
    this.worker.on("error", error => { if (!this.closed) { this.close(); onFailure(error); } });
    this.worker.on("exit", code => { if (!this.closed) { this.close(); onFailure(Error(`Room worker exited (${code})`)); } });
  }
  request(peer, action, data) {
    if (this.closed || this.pending.size >= 256) return Promise.reject(Error("Room worker unavailable"));
    return new Promise((resolve, reject) => {
      const id = ++this.nextId;
      const timer = setTimeout(() => { this.pending.delete(id); reject(Error("Room worker timed out")); }, 30000);
      this.pending.set(id, { resolve, reject, timer });
      this.worker.postMessage({ id, peer, action, data });
    });
  }
  close() {
    if (this.closed) return;
    this.closed = true;
    for (const pending of this.pending.values()) { clearTimeout(pending.timer); pending.reject(Error("Room closed")); }
    this.pending.clear(); void this.worker.terminate();
  }
}
module.exports = { SteamWorkerClient };

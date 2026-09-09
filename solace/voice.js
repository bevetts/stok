/* Natural audio lifecycle: one player, abortable requests, bounded waits. */
(function (root) {
  class SolaceVoice {
    constructor(endpoint, anonKey) {
      this.endpoint = endpoint;
      this.anonKey = anonKey;
      this.audio = new Audio();
      this.generation = 0;
    }
    // Called during the Start/Preview tap, before any asynchronous data loading.
    unlock() {
      this.audio.src = 'data:audio/wav;base64,UklGRiUAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQEAAACA';
      this.audio.play().catch(() => {});
    }
    cancel() {
      this.generation++;
      this.controller?.abort();
      this.finish?.(true);
      this.audio.pause();
      this.audio.removeAttribute('src');
      this.audio.load();
    }
    async play(text, voice, token) {
      this.cancel();
      const generation = this.generation;
      const controller = new AbortController();
      this.controller = controller;
      const timer = setTimeout(() => controller.abort(), 22000);
      let url;
      try {
        const response = await fetch(this.endpoint, {
          method: 'POST', signal: controller.signal,
          headers: { Authorization: `Bearer ${this.anonKey}`, apikey: this.anonKey, 'Content-Type': 'application/json', 'x-solace-voice-token': token },
          body: JSON.stringify({ text, voice }),
        });
        if (!response.ok) throw new Error('Voice unavailable');
        const blob = await response.blob();
        if (generation !== this.generation) return true; // cancelled, never fall back
        clearTimeout(timer);
        url = URL.createObjectURL(blob);
        return await new Promise((resolve) => {
          let settled = false;
          const finish = (ok) => {
            if (settled) return;
            settled = true;
            clearTimeout(deadline);
            this.audio.onended = this.audio.onerror = null;
            this.audio.pause();
            this.finish = null;
            resolve(ok);
          };
          const deadline = setTimeout(() => finish(false), Math.max(15000, text.length * 150));
          this.finish = finish;
          this.audio.onended = () => finish(true);
          this.audio.onerror = () => finish(false);
          this.audio.src = url;
          this.audio.play().catch(() => finish(false));
        });
      } catch {
        return generation !== this.generation;
      } finally {
        clearTimeout(timer);
        if (url) URL.revokeObjectURL(url);
      }
    }
  }
  root.SolaceVoice = SolaceVoice;
})(typeof window !== 'undefined' ? window : globalThis);

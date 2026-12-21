// Run Mini Dash's Heart voice locally, off the UI thread. Only model assets are fetched.
let model, prepared, revision = 0;
const synthesize = text => model.generate(text, {voice: "af_heart", speed: 1});
async function generate({data: {id, text, ahead}}) {
  const run = revision;
  try {
    if (!model) {
      const {KokoroTTS} = await import("https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/dist/kokoro.web.js");
      model = await KokoroTTS.from_pretrained("onnx-community/Kokoro-82M-v1.0-ONNX", {
        dtype: "q8", device: "wasm",
        progress_callback(event) {
          if (event.status === "progress" && event.file?.endsWith(".onnx")) {
            self.postMessage({id, progress: Math.floor(event.progress)});
          }
        }
      });
    }
    if (run !== revision) return;
    const cached = prepared;
    prepared = null;
    const {audio, sampling_rate} = cached?.text === text ? cached.clip : await synthesize(text);
    if (run !== revision) return;
    self.postMessage({id, audio, sampling_rate}, [audio.buffer]);
    // Prepare only the following sentence while this one plays.
    if (ahead && !pending) {
      const clip = await synthesize(ahead).catch(() => null);
      if (clip && run === revision) prepared = {text: ahead, clip};
    }
  } catch {
    self.postMessage({id, error: true});
  }
}

// Finish the current inference before beginning another when Next is tapped.
let running = false, pending;
self.onmessage = async event => {
  if (event.data.cancel) {
    ++revision;
    pending = prepared = null;
    return;
  }
  pending = event;
  if (running) return;
  running = true;
  try {
    while (pending) {
      const next = pending;
      pending = null;
      await generate(next);
    }
  } finally { running = false; }
};

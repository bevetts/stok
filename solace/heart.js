// One model, one active utterance. No persistent copies of names or calendar audio.
function createHeartVoice(getContext, makeWorker = () => new Worker("heart-worker.js?v=morning21c", {type:"module"})) {
  let worker, current, serial = 0, ready = false, idle;
  const preview = "Good morning. Let's see what the day has in store for you.";
  let sample;
  function reset() {
    worker?.terminate();
    worker = null;
    ready = false;
  }
  function stop() {
    current?.finish(false);
    worker?.postMessage({cancel: true});
  }
  function say(text, status = () => {}, ahead) {
    if (current) stop();
    clearTimeout(idle);
    return new Promise(resolve => {
      const job = current = {id: ++serial};
      let timer, source;
      function finish(ok, message) {
        if (current !== job) return;
        current = null;
        clearTimeout(timer);
        if (source) {
          source.onended = null;
          try { source.stop(); } catch {}
          source.disconnect();
        }
        idle = setTimeout(reset, 180000);
        if (message) status(message);
        resolve(ok);
      }
      job.finish = finish;
      function fail() {
        if (current !== job) return;
        reset();
        finish(false, "Voice unavailable. Check your connection and retry.");
      }
      function locked() {
        finish(false, "Audio paused. Tap to play.");
      }
      let ctx;
      function play({audio, sampling_rate: rate}) {
        if (current !== job) return;
        if (!audio?.length || !Number.isFinite(rate) || rate < 8000 || rate > 96000) return fail();
        if (ctx.state !== "running") return locked();
        try {
          clearTimeout(timer);
          const clip = ctx.createBuffer(1, audio.length, rate);
          clip.copyToChannel(audio, 0);
          source = ctx.createBufferSource();
          source.buffer = clip;
          source.connect(ctx.destination);
          source.onended = () => finish(true, "");
          source.start();
          status("Playing");
          timer = setTimeout(locked, clip.duration * 1000 + 4000);
        } catch { locked(); }
      }
      try {
        // Called directly in the tap handler, before any data refresh or model download.
        ctx = getContext();
        if (!ctx) return locked();
        timer = setTimeout(locked, 2500);
        const unlock = ctx.state === "running" ? Promise.resolve() : ctx.resume();
        unlock.then(() => {
          if (current !== job) return;
          if (ctx.state !== "running") return locked();
          if (text === preview && sample) return play(sample);
          clearTimeout(timer);
          timer = setTimeout(fail, ready ? 35000 : 150000);
          status(ready ? "Preparing audio…" : "Loading Heart · ~100 MB on first use");
          const active = worker ||= makeWorker();
          active.onerror = active.onmessageerror = () => { if (worker === active) fail(); };
          active.onmessage = ({data}) => {
            if (current !== job || data.id !== job.id || worker !== active) return;
            if (Number.isFinite(data.progress)) {
              status(data.progress >= 100 ? "Preparing Heart…" : "Downloading Heart · " + data.progress + "%");
              return;
            }
            if (data.error) return fail();
            ready = true;
            if (text === preview) sample = data;
            play(data);
          };
          active.postMessage({id: job.id, text, ahead});
        }, locked).catch(fail);
      } catch { locked(); }
    });
  }
  return {say, stop, preview: status => say(preview, status)};
}

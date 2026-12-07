/* Prerecorded narration, played only after an explicit visitor gesture. */
export function createRecording(config, root) {
  if (!config?.src || !Array.isArray(config.cues) || !config.cues.length ||
      config.cues.some((t, i) => !Number.isFinite(t) || t < 0 || (i && t <= config.cues[i - 1]))) return null;
  const audio = document.createElement('audio');
  audio.preload = 'none';
  audio.hidden = true;
  audio.src = new URL(config.src, root).href;
  document.body.append(audio);
  let pendingSeek = null;
  let active = false, version = 0, timer = null, lastTime = 0, lastProgress = 0;
  const player = {
    onTime: null, onEnd: null, onError: null,
    get time() { return audio.currentTime; },
    play(at) {
      const id = ++version;
      active = true;
      lastTime = audio.currentTime;
      lastProgress = Date.now();
      clearInterval(timer);
      timer = setInterval(() => {
        if (!active) return;
        if (audio.currentTime !== lastTime) {
          lastTime = audio.currentTime; lastProgress = Date.now();
        } else if (Date.now() - lastProgress > 15000) fail();
      }, 1000);
      try {
        if (at !== undefined) {
          pendingSeek = at;
          if (audio.readyState >= 1) { audio.currentTime = at; pendingSeek = null; }
        }
        // Keep play() in the click handler for mobile browser permission.
        const promise = audio.play();
        promise?.catch(() => { if (id === version && active) fail(); });
      } catch { fail(); }
    },
    pause() {
      active = false; version++;
      clearInterval(timer); timer = null;
      audio.pause();
    },
  };
  function fail() {
    if (!active) return;
    player.pause();
    player.onError?.();
  }
  audio.addEventListener('loadedmetadata', () => {
    if (active && pendingSeek !== null) {
      try { audio.currentTime = pendingSeek; pendingSeek = null; } catch { fail(); }
    }
  });
  audio.addEventListener('timeupdate', () => { if (active) player.onTime?.(audio.currentTime); });
  audio.addEventListener('ended', () => {
    if (!active) return;
    player.pause(); player.onEnd?.();
  });
  audio.addEventListener('error', fail);
  return player;
}

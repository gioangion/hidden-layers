/*
 * Hidden Layers — voice.
 * Chooses the most natural English voice the device offers and speaks
 * one line at a time (short utterances avoid browser cut-offs and let
 * the text reveal follow the voice).
 */

const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;

export const speechSupported = !!(synth && 'SpeechSynthesisUtterance' in window);

// Higher score = more natural. Names come from Apple, Google, Microsoft and Android voices.
function scoreVoice(v, langPref) {
  const name = v.name.toLowerCase();
  const lang = (v.lang || '').toLowerCase().replace('_', '-');
  if (!lang.startsWith(langPref)) return -1;
  let s = 0;
  if (/natural|neural|online/.test(name)) s += 60;            // Microsoft Edge neural voices
  if (/premium|enhanced|siri/.test(name)) s += 50;             // Apple high-quality voices
  if (/google/.test(name)) s += 30;                            // Chrome / Android network voices
  if (/(sonia|libby|ryan|aria|jenny|guy|emma|brian|ava|andrew)/.test(name)) s += 15;
  if (/(serena|kate|daniel|stephanie|moira|fiona|karen|samantha|ava|allison|susan|martha|arthur)/.test(name)) s += 12;
  if (lang === 'en-gb') s += 6;
  else if (lang === 'en-us') s += 4;
  else if (lang === 'en-ie' || lang === 'en-au') s += 3;
  if (/compact|espeak|robot|novelty|bad news|bells|boing|bubbles|cellos|whisper|zarvox|trinoids|albert|bahh|fred|junior|ralph|jester|organ|superstar|wobble|grandma|grandpa|rocko|shelley|flo|eddy|reed|sandy/.test(name)) s -= 80;
  if (v.default) s += 1;
  return s;
}

export function loadVoices(timeout = 2500) {
  return new Promise(resolve => {
    if (!speechSupported) return resolve([]);
    const have = synth.getVoices();
    if (have.length) return resolve(have);
    const done = () => resolve(synth.getVoices());
    synth.addEventListener('voiceschanged', done, { once: true });
    setTimeout(done, timeout);
  });
}

export async function pickVoice(langPref = 'en') {
  const voices = await loadVoices();
  let best = null, bestScore = -1;
  for (const v of voices) {
    const s = scoreVoice(v, langPref);
    if (s > bestScore) { best = v; bestScore = s; }
  }
  return best;
}

/** Speak a single line. Resolves when finished (or cancelled). */
export function speakLine(text, { voice, rate = 0.8, pitch = 0.95, lang = 'en-GB', onstart } = {}) {
  return new Promise(resolve => {
    const u = new SpeechSynthesisUtterance(text);
    if (voice) { u.voice = voice; u.lang = voice.lang; } else { u.lang = lang; }
    u.rate = rate;
    u.pitch = pitch;
    u.volume = 1;
    let settled = false;
    const finish = reason => { if (!settled) { settled = true; clearTimeout(guard); resolve(reason); } };
    u.onstart = () => onstart && onstart();
    u.onend = () => finish('end');
    u.onerror = e => finish(e.error === 'interrupted' || e.error === 'canceled' ? 'cancel' : 'error');
    // Some engines never fire onend; never let the poem stall.
    const guard = setTimeout(() => finish('timeout'), 4000 + text.length * 160 / rate);
    synth.speak(u);
  });
}

export function silence() {
  if (speechSupported) synth.cancel();
}

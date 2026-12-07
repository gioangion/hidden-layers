/*
 * Hidden Layers — experience engine.
 *
 * A page declares what it is with attributes on <body>:
 *   data-page="home"          the threshold of the whole project
 *   data-tag="01"             a physical NFC tag; resolved through content/tags.json
 * For previews, query parameters also work:  ?tag=01  or  ?artwork=<id>&experience=<key>
 *
 * Content lives in /content as JSON, so the physical tags never need reprogramming.
 */

import { createTexture } from './texture.js';
import { speechSupported, pickVoice, speakLine, silence } from './voice.js';
import { createRecording } from './recording.js';

const ROOT = new URL('../../', import.meta.url);           // site root, wherever it is hosted
const DEFAULT_PALETTE = {
  ground: '#8c7183', shadow: '#0b090b', light: '#ece6dc',
  accent1: '#3fb6ad', accent2: '#e2c043', accent3: '#a8213a',
};

const $ = (sel, el = document) => el.querySelector(sel);
const el = (tag, attrs = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else if (k === 'html') n.innerHTML = v;
    else n.setAttribute(k, v);
  }
  for (const kid of kids) if (kid) n.append(kid);
  return n;
};
const sleep = ms => new Promise(r => setTimeout(r, ms));
const show = (node, delay = 0) => setTimeout(() => node && node.classList.add('is-shown'), delay);

async function getJSON(path) {
  const res = await fetch(new URL(path, ROOT), { cache: 'no-cache' });
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return res.json();
}

const ICONS = {
  voice: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6"/><path d="M18 6.5a7.8 7.8 0 0 1 0 11"/></svg>',
  mute:  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/></svg>',
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6.5v11M15 6.5v11"/></svg>',
  play:  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 6l10 6-10 6z"/></svg>',
};

/* ———————————————————————————— boot ———————————————————————————— */

async function boot() {
  const body = document.body;
  const params = new URLSearchParams(location.search);
  const tagId = params.get('tag') || body.dataset.tag;
  const artworkId = params.get('artwork');
  const page = body.dataset.page;

  const canvas = el('canvas', { id: 'field', 'aria-hidden': 'true' });
  const stage = el('main', { class: 'stage', id: 'stage' });
  body.prepend(canvas, el('div', { class: 'veil', 'aria-hidden': 'true' }), stage);

  if (page === 'home' && !tagId && !artworkId) return home(canvas, stage);

  let artwork, experienceKey;
  try {
    if (artworkId) {
      experienceKey = params.get('experience');
    } else {
      const tags = await getJSON('content/tags.json');
      const entry = tags[tagId];
      if (!entry) throw new Error(`unknown tag ${tagId}`);
      experienceKey = entry.experience;
      artwork = await getJSON(`content/artworks/${entry.artwork}.json`);
    }
    if (!artwork) artwork = await getJSON(`content/artworks/${artworkId}.json`);
  } catch (err) {
    console.warn(err);
    return hidden(canvas, stage);
  }

  const experiences = artwork.experiences || {};
  experienceKey = experienceKey && experiences[experienceKey] ? experienceKey : Object.keys(experiences)[0];
  const experience = experiences[experienceKey];
  document.title = `${artwork.title} — Hidden Layers`;
  if (artwork.lang) document.documentElement.lang = artwork.lang;

  const renderer = RENDERERS[experience && experience.type];
  if (!renderer) return hidden(canvas, stage);
  renderer({ canvas, stage, artwork, experience });
}

/* ———————————————————————— quiet pages ———————————————————————— */

function awaken(canvas, palette, texOpts) {
  const tex = createTexture(canvas, palette, texOpts);
  requestAnimationFrame(() => document.body.classList.add('is-awake'));
  return tex;
}

function home(canvas, stage) {
  const tex = awaken(canvas, DEFAULT_PALETTE, { chaos: 0.55, scratches: 0.5 });
  tex.set({ chaos: 0.45, hope: 0.2 });
  const title = el('h1', { class: 'title' });
  'Hidden Layers'.split(' ').forEach(w => {
    title.append(el('span', { class: 'word', text: w }), ' ');
  });
  const whisper = el('p', { class: 'whisper', text: 'Some surfaces keep more than they show. Find the work, and listen closely.' });
  stage.append(el('div', { class: 'threshold' }, title, whisper));
  [...title.children].forEach((w, i) => show(w, 1200 + i * 900));
  show(whisper, 4200);
}

function hidden(canvas, stage) {
  const tex = awaken(canvas, DEFAULT_PALETTE, { chaos: 0.3, scratches: 0.4 });
  tex.set({ chaos: 0.25, hope: 0.05 });
  const p = el('p', { class: 'whisper', text: 'This layer is still hidden.' });
  stage.append(el('div', { class: 'threshold' }, p));
  show(p, 1500);
}

/* ————————————————————————— renderers —————————————————————————
 * Each experience type is a function. Future types — "sound",
 * "image", "fragment", "sequence" — are added here, and selected
 * from the artwork JSON. */

const RENDERERS = {
  poem: renderPoem,
};

function renderPoem({ canvas, stage, artwork, experience }) {
  const palette = { ...DEFAULT_PALETTE, ...(artwork.palette || {}) };
  for (const [k, v] of Object.entries({ ground: palette.ground, shadow: palette.shadow, light: palette.light,
    a1: palette.accent1, a2: palette.accent2, a3: palette.accent3 })) {
    document.documentElement.style.setProperty(`--${k}`, v);
  }
  const t = artwork.texture || {};
  const tex = awaken(canvas, palette, { chaos: t.chaos ?? 0.85, scratches: t.scratches ?? 0.6 });
  const calm = t.calm ?? 0.35;

  const reading = { lineInterval: 3600, stanzaInterval: 6000, ...(experience.reading || {}) };
  const voiceCfg = { lang: 'en', rate: 0.78, pitch: 0.94, linePause: 1100, stanzaPause: 2600, ...(experience.voice || {}) };

  const recording = createRecording(experience.recording, ROOT);
  const canListen = !!recording || speechSupported;

  /* —— threshold —— */
  const title = el('h1', { class: 'title' });
  artwork.title.split(' ').forEach(w => title.append(el('span', { class: 'word', text: w }), ' '));
  const kicker = el('p', { class: 'kicker', text: 'Hidden Layers' });
  const byline = el('p', { class: 'byline', text: [artwork.artist, artwork.year].filter(Boolean).join(' · ') });

  const readBtn = el('button', { class: 'choice', type: 'button', text: 'read' });
  const listenBtn = el('button', { class: 'choice', type: 'button', text: 'listen' });
  const choices = el('div', { class: 'choices' }, readBtn);
  if (canListen) choices.append(el('span', { class: 'sep', 'aria-hidden': 'true' }), listenBtn);

  const threshold = el('header', { class: 'threshold' }, kicker, title, byline, choices);

  /* —— poem —— */
  const poem = el('article', { class: 'poem', 'aria-label': artwork.title });
  const lines = [];
  experience.stanzas.forEach((stanza, si) => {
    const s = el('p', { class: 'stanza' });
    stanza.forEach((text, li) => {
      const line = el('span', { class: 'line', text });
      s.append(line);
      lines.push({ text, node: line, stanza: si, stanzaNode: s, lastInStanza: li === stanza.length - 1 });
    });
    poem.append(s);
  });
  poem.hidden = true;

  /* —— controls —— */
  const voiceBtn = el('button', { class: 'ctl', type: 'button', 'aria-pressed': 'false', 'aria-label': 'Listen to the poem', html: ICONS.voice });
  const pauseBtn = el('button', { class: 'ctl', type: 'button', 'aria-label': 'Pause', html: ICONS.pause, hidden: '' });
  const controls = el('nav', { class: 'controls', 'aria-label': 'Audio' }, pauseBtn);
  if (canListen) controls.append(voiceBtn);
  const status = el('p', { class: 'status', 'aria-live': 'polite' });

  const again = el('button', { class: 'choice', type: 'button', text: 'again' });
  const end = el('footer', { class: 'end' }, again, el('span', { class: 'mark', text: 'Hidden Layers' }));

  stage.append(threshold, poem);
  document.body.append(status, controls, end);

  // the threshold arrives slowly
  show(kicker, 1600);
  [...title.children].forEach((w, i) => show(w, 2600 + i * 650));
  show(byline, 2600 + title.children.length * 650 + 900);
  show(choices, 2600 + title.children.length * 650 + 3000);

  /* —— state —— */
  let voice = null;
  const voiceReady = speechSupported ? pickVoice(voiceCfg.lang).then(v => (voice = v)) : Promise.resolve(null);
  let mode = 'read';       // 'read' | 'listen'
  let paused = false;
  let cursor = 0;
  let run = 0;             // increments to cancel the running sequence
  let wakeLock = null;
  let finished = false;
  let started = false;
  let ready = false;
  let recordingFailed = false;
  const useRecording = () => recording && !recordingFailed;

  function syncRecording(time) {
    if (mode !== 'listen' || paused || finished || poem.hidden) return;
    const cues = experience.recording.cues;
    let active = -1;
    cues.forEach((cue, i) => { if (time >= cue) { reveal(i); active = i; } });
    if (active >= 0) cursor = active;
    lines.forEach((line, i) => line.node.classList.toggle('is-speaking', i === active));
  }
  function recordingFallback() {
    if (recordingFailed || mode !== 'listen' || finished) return;
    recordingFailed = true;
    stop();
    setMode(speechSupported ? 'listen' : 'read', true);
    flash(speechSupported ? 'using the device voice' : 'reading in silence');
    if (!paused && ready) sequence();
  }
  if (recording) {
    recording.onTime = syncRecording;
    recording.onError = recordingFallback;
    recording.onEnd = () => {
      if (mode !== 'listen' || paused || finished || !useRecording()) return;
      lines.forEach((_, i) => reveal(i));
      lines.forEach(l => l.node.classList.remove('is-speaking'));
      cursor = lines.length;
      finish();
    };
  }

  const wait = (ms, id) => new Promise(r => {
    const tm = setTimeout(r, ms);
    waiters.add({ tm, r, id });
  });
  const waiters = new Set();
  const cancelWaits = () => { for (const w of waiters) { clearTimeout(w.tm); w.r(); } waiters.clear(); };

  function reveal(i) {
    const L = lines[i];
    if (!L || L.node.classList.contains('is-shown')) return;
    L.node.classList.add('is-shown');
    lines.forEach(o => { if (o.stanza < L.stanza) o.stanzaNode.classList.add('is-past'); });
    const progress = (i + 1) / lines.length;
    tex.set({ chaos: calm + (1 - progress) * 0.35, hope: Math.pow(progress, 1.6) });
    tex.pulse(0.6);
  }

  async function sequence() {
    if (paused || finished) return;
    if (mode === 'listen' && useRecording()) {
      syncRecording(recording.time);
      return;
    }
    const id = ++run;
    if (mode === 'listen') { await voiceReady; if (id !== run) return; }
    while (cursor < lines.length) {
      const L = lines[cursor];
      if (mode === 'listen') {
        L.node.classList.add('is-speaking');
        const result = await speakLine(L.text, {
          voice, rate: voiceCfg.rate, pitch: voiceCfg.pitch,
          onstart: () => reveal(cursor),
        });
        L.node.classList.remove('is-speaking');
        if (id !== run) return;
        reveal(cursor);
        if (result === 'error' || result === 'timeout') { silence(); setMode('read', true); sequence(); return; }
        await wait(L.lastInStanza ? voiceCfg.stanzaPause : voiceCfg.linePause, id);
      } else {
        reveal(cursor);
        await wait(L.lastInStanza ? reading.stanzaInterval : reading.lineInterval, id);
      }
      if (id !== run) return;
      cursor++;
    }
    finish();
  }

  function stop() { run++; cancelWaits(); silence(); recording?.pause(); lines.forEach(l => l.node.classList.remove('is-speaking')); }

  async function finish() {
    if (finished) return;
    finished = true;
    releaseWake();
    controls.classList.remove('is-shown');
    pauseBtn.hidden = true;
    await sleep(2500);
    lines.forEach(l => l.stanzaNode.classList.remove('is-past'));   // nothing is ever lost
    tex.set({ chaos: calm * 0.7, hope: 1 });
    show(end, 3500);
  }

  function setMode(next, quiet) {
    mode = next;
    voiceBtn.setAttribute('aria-pressed', String(next === 'listen'));
    voiceBtn.setAttribute('aria-label', next === 'listen' ? 'Stop the voice and keep reading' : 'Listen to the poem');
    voiceBtn.innerHTML = next === 'listen' ? ICONS.mute : ICONS.voice;
    pauseBtn.hidden = next !== 'listen';
    if (!quiet) flash(next === 'listen' ? 'listening' : 'reading in silence');
  }

  let flashTimer;
  function flash(text) {
    status.textContent = text;
    status.classList.add('is-shown');
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => status.classList.remove('is-shown'), 2600);
  }

  async function requestWake() {
    try { if ('wakeLock' in navigator) wakeLock = await navigator.wakeLock.request('screen'); } catch { /* optional */ }
  }
  function releaseWake() { try { wakeLock && wakeLock.release(); } catch { /* ignore */ } wakeLock = null; }

  function unlockSpeech() {
    // iOS only allows speech that begins inside a tap; a silent utterance opens the door.
    try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch { /* ignore */ }
  }

  async function begin(chosen) {
    if (started) return;
    started = true;
    setMode(chosen, true);
    if (chosen === 'listen') {
      unlockSpeech();
      if (useRecording()) recording.play(0);
    }
    threshold.classList.add('is-gone');
    choices.classList.remove('is-shown');
    tex.set({ chaos: calm + 0.35, hope: 0 });
    requestWake();
    // Start audio inside the tap; its silent introduction covers the transition.
    await sleep(3200);
    threshold.hidden = true;
    poem.hidden = false;
    show(controls, 1200);
    await sleep(600);
    ready = true;
    sequence();
  }

  readBtn.addEventListener('click', () => begin('read'));
  listenBtn.addEventListener('click', () => begin('listen'));

  voiceBtn.addEventListener('click', async () => {
    if (finished) return;
    stop();
    paused = false;
    pauseBtn.innerHTML = ICONS.pause; pauseBtn.setAttribute('aria-label', 'Pause');
    if (mode === 'listen') { setMode('read'); sequence(); }
    else {
      unlockSpeech();
      setMode('listen');
      if (useRecording()) recording.play(experience.recording.cues[cursor]);
      sequence();
    }
  });

  pauseBtn.addEventListener('click', () => {
    if (finished) return;
    if (!paused) {
      paused = true; stop();
      pauseBtn.innerHTML = ICONS.play; pauseBtn.setAttribute('aria-label', 'Resume');
      flash('paused');
    } else {
      paused = false;
      pauseBtn.innerHTML = ICONS.pause; pauseBtn.setAttribute('aria-label', 'Pause');
      flash('');
      if (mode === 'listen' && useRecording()) recording.play();
      sequence();
    }
  });

  // While reading in silence, a tap brings the next line sooner.
  stage.addEventListener('click', () => {
    if (poem.hidden || finished || mode !== 'read' || paused) return;
    if (cursor < lines.length - 1) { stop(); cursor++; sequence(); }
  });

  again.addEventListener('click', () => {
    end.classList.remove('is-shown');
    stop();
    lines.forEach(l => { l.node.classList.remove('is-shown'); l.stanzaNode.classList.remove('is-past'); });
    cursor = 0; finished = false; paused = false;
    pauseBtn.innerHTML = ICONS.pause; pauseBtn.setAttribute('aria-label', 'Pause');
    setMode(mode, true);
    if (mode === 'listen') {
      unlockSpeech();
      if (useRecording()) recording.play(0);
    }
    tex.set({ chaos: calm + 0.35, hope: 0 });
    requestWake();
    setTimeout(() => { show(controls); sequence(); }, 3000);
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && started && mode === 'listen' && !paused && !finished) pauseBtn.click();
    if (!document.hidden && wakeLock === null && !finished && !poem.hidden) requestWake();
  });
}

boot();

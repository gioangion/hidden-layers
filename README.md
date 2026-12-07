# Hidden Layers

Digital layers hidden behind physical artworks by Giovanni Angioni.
NFC tags behind paintings and ceramics open quiet, full-screen experiences on a visitor's phone.

Static site served by GitHub Pages. It has no build step, no dependencies, no external requests and no API keys.

## How a tag works

Each physical tag stores one **permanent** URL:

```
https://gioangion.github.io/hidden-layers/t/01/
```

The tag page reads `content/tags.json` to find what it should reveal:

```json
"01": { "artwork": "the-geography-of-silence", "experience": "poem" }
```

**To change what a tag shows, edit `content/tags.json` or the artwork's JSON and commit. You never need to reprogram the tag.**
Changes are live within a few minutes. GitHub Pages caches for up to 10 minutes.

## Structure

```
index.html                    threshold page for the project
404.html                      "This layer is still hidden."
t/01/index.html               NFC tag 01 (a 1-line stub, never needs editing)
content/tags.json             tag → artwork + experience
content/artworks/*.json       one file per artwork: title, palette, texture, experiences
assets/js/app.js              engine + renderers (one per experience type)
assets/js/texture.js          WebGL living texture, coloured by each artwork's palette
assets/js/voice.js            speech synthesis: natural voice selection, line-by-line delivery
assets/css/hidden-layers.css  typography and transitions
assets/fonts/                 Cormorant Garamond (SIL Open Font License, self-hosted)
```

## Adding a new tag

1. Copy `t/01/` to `t/02/` and change `data-tag="01"` to `data-tag="02"` in the copy.
2. Add `"02": { ... }` to `content/tags.json`.
3. Write the URL `https://gioangion.github.io/hidden-layers/t/02/` onto the new tag.

It is a good idea to create a few spare tag folders (`t/02` … `t/10`) in advance. Then a new tag can be written and
placed before its content exists. Until it has an entry, it shows "This layer is still hidden."

## Adding a new artwork

Create `content/artworks/<id>.json` and use `the-geography-of-silence.json` as a model.
Every artwork has its own `palette`, which recolours the living texture, and its own `texture` settings.

## Experience types

`experiences` in an artwork file can hold several entries, so different tags behind the same work can reveal different layers.
At present the only type is `poem`. New types (`sound`, `image`, `fragment`, `sequence`, …) are added as renderer functions in
`RENDERERS` in `assets/js/app.js` and selected through `"type"` in the JSON.

## Preview without a tag

- `/t/01/?tag=02` previews what tag 02 would show
- `/?artwork=the-geography-of-silence&experience=poem` previews an artwork directly

## Prerecorded narration

The Geography of Silence uses a self-hosted WAV recording generated in Google AI Studio
on 7 December 2026, with Gemini 3.8 Flash TTS and the Bodi preset. It was generated
without selecting an API key or enabling a paid service. Direction: mature British male,
low and slightly textured, intimate, contemplative, ending in quiet acceptance.

The artwork JSON’s optional `recording` object contains a site-root-relative `src`
and an ordered `cues` array with one timestamp (seconds) for each poem line.
The file includes 4.2 seconds of initial silence to cover the opening transition;
all cues include that introduction. Cue timing was estimated from speech pauses.

Audio loads only after choosing listen. Pause/resume preserves the position;
switching from reading to listening begins at the current line. Leaving the tab
pauses playback. An unavailable or stalled recording falls back to browser speech,
then to silent reading if speech fails. Read mode and all NFC URLs remain unchanged.
No visitor-facing API, external audio service, or paid subscription is required.

To replace narration, update the WAV and its cues together. The NFC tag stub and
`content/tags.json` do not need to change. Check playback on actual iOS and Android
devices after changing audio; desktop responsive tests do not emulate their audio policies.

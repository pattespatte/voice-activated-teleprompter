# Voice-Activated Teleprompter

*Based on [original code by Julien Lecomte](https://github.com/jlecomte/voice-activated-teleprompter)*

**[Live demo](https://pattespatte.github.io/voice-activated-teleprompter/)**

Julien's intro:

> This web-based single-page application (SPA) is a voice-activated teleprompter, i.e., it automatically scrolls the text you are reading as you are reading it. It is built using [Vite](https://vitejs.dev/), [React](https://react.dev/), [Redux](https://redux.js.org/), and [TypeScript](https://www.typescriptlang.org/). I routinely use it with my [Elgato Prompter](https://www.elgato.com/us/en/p/prompter) to create [my own YouTube videos](https://www.youtube.com/@darkskygeek). Such software already exists, but it is either rather expensive, or not robust enough. For example, the free online software created by Teleprompter Mirror [[link](https://telepromptermirror.com/telepromptersoftware.htm)] easily gets confused if you go off script or mispronounce too many words, and as a result, it will stop auto-scrolling. This is why I built this app.

**Note:** It supports English, French, German, Italian, Brazilian Portuguese, Spanish, and Swedish speech recognition. The app automatically detects your browser language and defaults accordingly, but you can manually select your preferred language using the dropdown in the toolbar. It was tested only in the Chrome web browser and may not work in other web browsers!

**Instructions:** Once you've opened the live demo, click on the `Edit` button in the toolbar. Paste your script into the content area and click on the `Edit` button again to validate. Then, click on the `Play` button in the toolbar and start reading your script. If you need to take a break, you can click on the `Stop` button at any time, and then later resume the transcription by clicking on the `Play` button again. You can also click on individual words in your script to reset the transcription to a specific index in case you need to re-read a section of your script.

## Install as an app (PWA)

The live demo is a Progressive Web App: on Chrome/Edge use the install icon in the address bar (or the browser menu's "Install app"), and on iOS Safari use Share → "Add to Home Screen". It then launches fullscreen like a native app and can be reopened offline — the app shell is cached by the service worker, and online visits always load the latest deploy. Note that speech recognition itself still needs a network connection in Chrome, so offline launches are for viewing/manual scrolling only. While playing, a screen wake lock keeps the display on so the phone does not sleep mid-song; it is released when you stop.

## The added features

![voice-activated-teleprompter-with-new-features](./voice-activated-teleprompter-with-new-features.webp)

Changes made to the original version of [Voice-Activated Teleprompter](https://github.com/jlecomte/voice-activated-teleprompter):

- A more mobile friendly layout
- TypeScript rewrite
- Markdown support for teleprompter content
- [ChordPro](https://www.chordpro.org/chordpro/chordpro-chords/) notation support (e.g., `[G]`, `[C]`) positioned above lyrics.
  The reading view shows the song title, section headers (verse/chorus/bridge), and lyrics;
  all other frontmatter (`subtitle`, `key`, `composer`, `comment`, etc.) is collected into a
  dismissable ℹ metadata popover in the top-right corner.
- Unidirectional scrolling (prevents jumping back on recognition errors)
- Keyboard shortcut for play/pause (P key)
- File upload support for importing scripts
- Load content directly from a URL — either via the "Load from URL" button, or
  automatically by appending `?content=<url>` to the page URL (e.g.
  `/?content=https://example.com/song.pro`). Markdown (`.md`/`.markdown`) and
  ChordPro files (`.pro`, `.cho`, `.chordpro`, `.chopro`, `.crd`, `.chord`) are
  detected from the URL extension and checked for ChordPro syntax. The link is
  shareable and bookmarkable; load failures surface a dismissable error banner.
- Swedish language support
- PostCSS with PurgeCSS for optimized builds
- Redux store exposed on `window.__store__` for silent testing via browser console

You can also try the original app live [here](https://jlecomte.github.io/voice-activated-teleprompter/dist/).

## Silent Testing

The Redux store is exposed on `window.__store__` so you can test scrolling and highlighting without speaking.

1. Run `bun run dev`
2. Paste your content and press P to start the teleprompter
3. Open browser DevTools console

Jump to a specific word:

```js
window.__store__.dispatch({ type: 'content/setFinalTranscriptIndex', payload: 15 })
```

Auto-advance through the entire script (every 500ms):

```js
let i = 0; const iv = setInterval(() => {
  const { textElements } = window.__store__.getState().content
  const tokens = textElements.filter(t => t.type === 'TOKEN')
  if (i >= tokens.length) { clearInterval(iv); return }
  window.__store__.dispatch({ type: 'content/setFinalTranscriptIndex', payload: tokens[i].index })
  i++
}, 500)
```

Stop the auto-advance:

```js
clearInterval(iv)
```

Note: Web Speech API requires a secure context (HTTPS or localhost). Speech recognition will not work when opening the built HTML file directly from `file://`. The test script above can be used to simulate scrolling in that case.

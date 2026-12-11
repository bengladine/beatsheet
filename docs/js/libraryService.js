// LibraryService.html: draws and plays grooves for the practice app Practime's library lists (screens/library.js and
// library/public.js there): one hidden <iframe> for a whole list, instead of a player per groove.
// Messages are only taken from the pages in HOSTS (js/hostMessages.js), and answers only go back to that page:
//   { type: 'drumsheet-render', id, q }  → { type: 'drumsheet-rendered', id, svg }  (the first 2 bars, groovePreview.js)
//   { type: 'drumsheet-listen', id, q }  plays it, stopping what played; { type: 'drumsheet-listen', id: null } stops
//                                        → { type: 'drumsheet-listening', id }  (null once stopped)
// When it can draw and play, it says { type: 'drumsheet-service-ready' } to the page that opened it.
import { GrooveUtils } from './groove_utils.js?v=1796929587';
import './groove_display.js?v=1796929587'; // loads abc2svg (notation), jsmidgen and MIDI.js (sound)
import { HOSTS } from './hostMessages.js?v=1796929587';
import { hiddenPlayer, previewSvg } from './groovePreview.js?v=1796929587';

const isReady = () =>
  typeof window.Abc !== 'undefined' &&
  typeof window.Midi !== 'undefined' &&
  !!(window.MIDI && window.MIDI.Player);
let player = null;
let playing = null;
// the drum sounds load after the page: wait for them (up to ~5 s) before the first ▶
const soundsReady = () => !!(window.MIDI && window.MIDI.Player && window.MIDI.Player.ctx);
function whenSounds(fn, tries = 100) {
  if (soundsReady() || !tries) return fn();
  setTimeout(() => whenSounds(fn, tries - 1), 50);
}

function answer(e, msg) {
  if (e.source) e.source.postMessage(msg, e.origin);
}

window.addEventListener('message', (e) => {
  if (!HOSTS.includes(e.origin) || !e.data || !isReady()) return;
  const { type, id, q } = e.data;
  if (type === 'drumsheet-render' && typeof q === 'string')
    return answer(e, { type: 'drumsheet-rendered', id, svg: previewSvg(GrooveUtils, q) });
  if (type === 'drumsheet-listen') {
    player = player || hiddenPlayer(GrooveUtils);
    if (!(id && typeof q === 'string')) {
      player.stop();
      playing = null;
      return answer(e, { type: 'drumsheet-listening', id: null });
    }
    playing = id;
    whenSounds(() => {
      if (playing !== id) return; // stopped or another one asked for meanwhile
      try {
        player.play(q);
      } catch (err) {
        playing = null;
      }
      answer(e, { type: 'drumsheet-listening', id: playing });
    });
  }
});

// tell the page once everything is loaded (the libraries come in as separate scripts)
(function waitUntilReady() {
  if (!isReady()) return setTimeout(waitUntilReady, 50);
  player = player || hiddenPlayer(GrooveUtils);
  player.warm();
  if (window.parent !== window)
    for (const origin of HOSTS)
      window.parent.postMessage({ type: 'drumsheet-service-ready' }, origin);
})();

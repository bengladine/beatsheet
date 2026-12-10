// A small strip of sheet music for a groove, and a hidden player to hear one without loading it in the editor.
// Used by the Library dialog (js/library.js) and by LibraryService.html, which draws and plays grooves for the
// practice app Practime (its library lists ask over postMessage, js/libraryService.js).
// GrooveUtils is passed in (the editor puts it on window; the service page imports it), so this file stays light.
import { pickBars } from './barSelect.js?v=1796913877';

export const PREVIEW_BARS = 2; // a preview shows at most this many bars

const barsIn = (q) => +((String(q).match(/(?:^|&)Measures=(\d+)/) || [])[1] || 1);

// the groove's first PREVIEW_BARS bars (a query without '?')
export function previewQuery(q) {
  let s = String(q).replace(/^\?/, '');
  if (barsIn(s) > PREVIEW_BARS) s = pickBars(s, [1, 2]).replace(/^\?/, '');
  return s;
}

// its notation as an <svg> string ('' if it can't be drawn): no title or legend, about 1 ms and 5 KB
let drawGU = null;
export function previewSvg(GrooveUtils, q) {
  try {
    drawGU = drawGU || new GrooveUtils();
    const gd = drawGU.getGrooveDataFromUrlString('?' + previewQuery(q));
    gd.title = gd.author = gd.comments = '';
    gd.showLegend = false;
    const svg = drawGU.renderABCtoSVG(drawGU.createABCFromGrooveData(gd, 600)).svg || '';
    // no fixed size (it has a viewBox): the strip decides its height, the width follows
    return svg.replace(/<svg\b[^>]*>/, (tag) => tag.replace(/\s(width|height)="[^"]*"/g, ''));
  } catch (e) {
    return '';
  }
}

// One hidden player (its own GrooveUtils, so the editor's sheet and buttons are untouched). All players on a page
// share one MIDI player: whoever uses this stops the editor's playback first.
export function hiddenPlayer(GrooveUtils) {
  let gu = null;
  const grooveOf = (q) => gu.getGrooveDataFromUrlString('?' + String(q).replace(/^\?/, ''));
  const make = (q) => {
    if (gu) return;
    const box = document.createElement('div');
    box.id = 'benHiddenPlayer';
    box.style.display = 'none';
    document.body.appendChild(box);
    gu = new GrooveUtils();
    gu.AddMidiPlayerToPage(box.id, grooveOf(q).notesPerMeasure, false);
    gu.oneTimeInitializeMidi(); // loads the drum sounds, if nothing did yet
  };
  return {
    // set up early, so the sounds are there by the first ▶
    warm() {
      make('TimeSig=4/4&Div=16&Measures=1');
    },
    play(q) {
      make(q);
      gu.stopMIDI_playback();
      const gd = grooveOf(q);
      gu.setGrooveData(gd);
      gu.setTempo(gd.tempo);
      gu.setSwing(gd.swingPercent);
      gu.startMIDI_playback();
    },
    stop() {
      if (gu) gu.stopMIDI_playback();
    },
  };
}

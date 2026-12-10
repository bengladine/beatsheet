// js/groovePreview.js: the small notation strip and the hidden player used by the Library and by
// LibraryService.html (Practime's library). GrooveUtils is passed in, so a stand-in records what is asked of it.
import { beforeEach, describe, expect, it, vi } from 'vitest';

// a fresh module per test: it keeps one drawing GrooveUtils per page
let hiddenPlayer, previewSvg;
beforeEach(async () => {
  vi.resetModules();
  ({ hiddenPlayer, previewSvg } = await import('../../js/groovePreview.js'));
  document.getElementById('benHiddenPlayer')?.remove();
});

function fakeGrooveUtils(
  log,
  svg = '<svg width="600" height="120" viewBox="0 0 600 120"><g width="3"/></svg>'
) {
  return class {
    getGrooveDataFromUrlString(q) {
      log.push(['parse', q]);
      return {
        title: 'T',
        author: 'A',
        comments: 'C',
        showLegend: true,
        notesPerMeasure: 16,
        tempo: 90,
        swingPercent: 0,
      };
    }
    createABCFromGrooveData(gd, width) {
      log.push(['abc', { ...gd }, width]);
      return 'abc';
    }
    renderABCtoSVG() {
      if (log.fail) throw new Error('bad groove');
      return { svg };
    }
    AddMidiPlayerToPage(id) {
      log.push(['player', id]);
    }
    oneTimeInitializeMidi() {
      log.push(['init']);
    }
    stopMIDI_playback() {
      log.push(['stop']);
    }
    setGrooveData(gd) {
      log.push(['groove', gd.tempo]);
    }
    setTempo(t) {
      log.push(['tempo', t]);
    }
    setSwing(s) {
      log.push(['swing', s]);
    }
    startMIDI_playback() {
      log.push(['start']);
    }
  };
}

describe('groovePreview: the strip', () => {
  it('draws only the first 2 bars, without title, author, comments or legend', () => {
    const log = [];
    previewSvg(fakeGrooveUtils(log), '?TimeSig=4/4&Div=8&Measures=1&H=|xxxxxxxx|');
    const abc = log.find((x) => x[0] === 'abc');
    expect(abc[1]).toMatchObject({ title: '', author: '', comments: '', showLegend: false });
    expect(log.find((x) => x[0] === 'parse')[1]).toBe('?TimeSig=4/4&Div=8&Measures=1&H=|xxxxxxxx|');
  });
  it("drops the outer svg's fixed size (the strip sets the height), not the inner ones", () => {
    const out = previewSvg(fakeGrooveUtils([]), 'TimeSig=4/4&Div=8&Measures=1');
    expect(out).toBe('<svg viewBox="0 0 600 120"><g width="3"/></svg>');
  });
  it("gives '' for a groove that can't be drawn", () => {
    const log = [];
    log.fail = true;
    expect(previewSvg(fakeGrooveUtils(log), 'nonsense')).toBe('');
  });
});

describe('groovePreview: the hidden player', () => {
  it('sets up once, stops what played, then plays the groove at its own tempo', () => {
    const log = [];
    const p = hiddenPlayer(fakeGrooveUtils(log));
    p.play('TimeSig=4/4&Div=8&Measures=1');
    p.play('?TimeSig=4/4&Div=8&Measures=1');
    expect(log.filter((x) => x[0] === 'player')).toHaveLength(1);
    expect(log.filter((x) => x[0] === 'init')).toHaveLength(1);
    const second = log.slice(log.lastIndexOf(log.filter((x) => x[0] === 'stop').at(-1)));
    expect(second.map((x) => x[0])).toEqual(['stop', 'parse', 'groove', 'tempo', 'swing', 'start']);
    expect(document.getElementById('benHiddenPlayer').style.display).toBe('none');
  });
  it('stop before anything played does nothing', () => {
    const log = [];
    hiddenPlayer(fakeGrooveUtils(log)).stop();
    expect(log).toEqual([]);
  });
});

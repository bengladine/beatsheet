import { describe, it, expect, beforeEach, vi } from 'vitest';
import { newGrooveWriter, buildFullPageDOM } from '../helpers/loadGrooveWriter.js';

// 1/32 notes and triplets/sextuplets in one groove: 24 cells per beat (Div=96).
describe('1/32 notes and triplets in one groove', () => {
  let gw;
  const EMPTY48 = '|' + '-'.repeat(48) + '|';
  const EMPTY16 = '|' + '-'.repeat(16) + '|';
  // triplets, 16ths, sextuplets, 32nds: a note on every cell
  const FILL =
    '|' + 'o-------'.repeat(3) + 'o-----'.repeat(4) + 'o---'.repeat(6) + 'o--'.repeat(8) + '|';
  const link = (div, grid, snare, empty) =>
    `?TimeSig=4/4&Div=${div}&Tempo=80&Measures=1${grid}&H=${empty}&S=${snare}&K=${empty}`;
  const url = () => decodeURIComponent(gw.benGetURL());
  const abcOf = () => {
    const gd = gw.grooveDataFromClickableUI();
    return gw.myGrooveUtils.createABCFromGrooveData(gd, 800).split('V:Hands stem=up\n').pop();
  };

  beforeEach(async () => {
    document.body.innerHTML = '';
    globalThis.alert = vi.fn();
    gw = await newGrooveWriter();
    buildFullPageDOM(gw, 1);
  });

  it('every beat of a bar takes its own grid, without a warning', () => {
    gw.loadNewGroove(link(16, '', EMPTY16, EMPTY16));
    ['8t', '16', '16t', '32'].forEach((level, b) => gw.setBeatResolution(0, b, level));
    expect(url()).toContain('Div=96');
    expect(url()).toContain('Grid=8t.16.16t.32');
    expect(globalThis.alert).not.toHaveBeenCalled();
  });

  it('keeps the notes of the other beats', () => {
    gw.loadNewGroove(link(12, '', '|ooo---------|', '|------------|'));
    gw.setBeatResolution(0, 3, '32');
    expect(url()).toContain('S=|' + 'o-------'.repeat(3) + '-'.repeat(72) + '|');
  });

  it('goes back to a coarser grid', () => {
    gw.loadNewGroove(
      link(96, '&Grid=8t.8t.8t.32', '|' + '-'.repeat(96) + '|', '|' + '-'.repeat(96) + '|')
    );
    gw.setAllBeats(0, '8t');
    expect(url()).toContain('Div=12');
  });

  it('a link with a Grid= finer than its Div= keeps that grid', () => {
    gw.loadNewGroove(link(48, '&Grid=8t.16.16t.32', '|o' + '-'.repeat(47) + '|', EMPTY48));
    expect(url()).toContain('Grid=8t.16.16t.32');
    expect(url()).toContain('S=|o' + '-'.repeat(95) + '|');
  });

  it('the notes survive a round trip', () => {
    const empty = '|' + '-'.repeat(96) + '|';
    gw.loadNewGroove(link(96, '&Grid=8t.16.16t.32', FILL, empty));
    expect(url()).toContain('S=' + FILL);
    expect(url()).toContain('Grid=8t.16.16t.32');
  });

  it('draws each beat with its own note values', () => {
    const empty = '|' + '-'.repeat(96) + '|';
    gw.loadNewGroove(link(96, '&Grid=8t.16.16t.32', FILL, empty));
    expect(abcOf()).toContain('(3:3:3c4c4c4 c2c2c2c2 (6:6:6c2c2c2c2c2c2 c1c1c1c1c1c1c1c1 |');
  });

  it('a beat of 24 cells lasts exactly a quarter note in the MIDI', () => {
    gw.loadNewGroove(link(96, '&Grid=8t.16.16t.32', FILL, '|' + '-'.repeat(96) + '|'));
    const times = [];
    let now = 0;
    const track = {
      events: [1, 2, 3, 4],
      addNoteOn: (ch, note, delay) => times.push((now += delay)),
      addNoteOff: (ch, note, delay) => (now += delay),
    };
    const gd = gw.grooveDataFromClickableUI();
    const none = new Array(96).fill(false);
    gw.myGrooveUtils.MIDI_from_HH_Snare_Kick_Arrays(
      track,
      none,
      gd.snare_array,
      none,
      null,
      'our_MIDI',
      0,
      96,
      96,
      0,
      4,
      4
    );
    expect(times).toEqual([
      0, 43, 85, 128, 160, 192, 224, 256, 277, 299, 320, 341, 363, 384, 400, 416, 432, 448, 464,
      480, 496,
    ]);
    expect(now).toBe(511); // the last blank note ends one tick early, as in every groove
  });

  it('permutations stay off: they have no patterns for this grid', () => {
    gw.loadNewGroove(link(96, '&Grid=8t.16.16t.32', FILL, '|' + '-'.repeat(96) + '|'));
    gw.permutationPopupClick('kick_16ths');
    expect(globalThis.alert).toHaveBeenCalled();
  });
});

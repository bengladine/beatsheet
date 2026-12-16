import { describe, it, expect, beforeEach } from 'vitest';
import { newGrooveUtils, installMidiGlobal } from '../helpers/legacyLoader.js';
import { mergeLeftKickIntoKick } from '../../js/noteArrays.js';

// The left kick (a second bass drum, for the left foot): its own lane, K2= in a link,
// 'E' (mi, the bottom line) on the sheet, below the right foot's kick on F (fa).
describe('left kick (K2)', () => {
  let gu;
  beforeEach(async () => {
    await installMidiGlobal();
    gu = await newGrooveUtils();
  });

  const QS =
    '?TimeSig=4/4&Div=16&Tempo=80&Measures=1' +
    '&H=|x-x-x-x-x-x-x-x-|' +
    '&S=|----o-------o---|' +
    '&K=|o-------X-------|';

  it('an older link (no K2) has an empty left kick, and its link stays the same', () => {
    const gd = gu.getGrooveDataFromUrlString(QS);
    expect(gd.kick2_array.slice(0, 16).every((n) => n === false)).toBe(true);
    const out = gu.getUrlStringFromGrooveData(gd);
    expect(out).not.toContain('K2=');
    expect(out).toContain('K=|o-------X-------|');
  });

  it('reads K2 and keeps it through a link round trip', () => {
    const gd = gu.getGrooveDataFromUrlString(QS + '&K2=|-o-o-o-o-o-o-o-o|');
    expect(gd.kick2_array[1]).toBe('E');
    expect(gd.kick2_array[0]).toBe(false);
    expect(gd.kick_array[0]).toBe('F');
    expect(gu.getUrlStringFromGrooveData(gd)).toContain('K2=|-o-o-o-o-o-o-o-o|');
  });

  it('draws the left kick on E, in a chord with the kick and the hi-hat foot', () => {
    const abc = gu.createABCFromGrooveData(
      gu.getGrooveDataFromUrlString(QS + '&K2=|o-o-----o-------|'),
      900
    );
    // alone on the & of 1, with the right kick on 1, with kick + hi-hat foot on 3
    expect(abc).toMatch(/E\d/);
    expect(abc).toContain('FE');
    expect(abc).toContain('F^d,E');
  });

  it('plays the left kick as a kick', () => {
    const notes = [];
    const track = {
      addNoteOn: (ch, note) => notes.push(note),
      addNoteOff: () => {},
      addEvent: () => {},
      setTempo: () => {},
      events: [1, 2, 3, 4],
    };
    const rest = new Array(16).fill(false);
    const left = rest.slice();
    left[4] = 'E';
    gu.MIDI_from_HH_Snare_Kick_Arrays(
      track,
      rest,
      rest,
      rest,
      [rest, rest, rest, rest, left],
      'general_MIDI',
      0,
      16,
      16,
      0,
      4,
      4
    );
    expect(notes).toEqual([35]);
  });
});

describe('mergeLeftKickIntoKick', () => {
  it('leaves the kick as it is without a left kick', () => {
    const k = ['F', false];
    expect(mergeLeftKickIntoKick(k, [false, false])).toBe(k);
    expect(mergeLeftKickIntoKick(k, undefined)).toBe(k);
  });
  it('puts the left kick in one chord with the kick and the hi-hat foot', () => {
    expect(mergeLeftKickIntoKick(['F', '[F^d,]', '^d,', false], ['E', 'E', 'E', 'E'])).toEqual([
      '[FE]',
      '[F^d,E]',
      '[^d,E]',
      'E',
    ]);
  });
});

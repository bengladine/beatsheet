import { describe, it, expect, beforeEach } from 'vitest';
import { newGrooveUtils, installMidiGlobal } from '../helpers/legacyLoader.js';

// The snare rim click (stick on the rim only): 'r' in the S= line of a link,
// '^e' in ABC (drawn as a circled x on the snare line), MIDI note 106 (Rim.mp3
// in the soundfont), or side stick (37) in General MIDI files.
describe('snare rim click', () => {
  let gu;
  beforeEach(async () => {
    await installMidiGlobal();
    gu = await newGrooveUtils();
  });

  const QS =
    '?TimeSig=4/4&Div=16&Tempo=80&Measures=1' +
    '&H=|x-x-x-x-x-x-x-x-|' +
    '&S=|----o--r--r-o---|' +
    '&K=|o-------o-------|';

  it('reads r on the snare line as a rim click', () => {
    const gd = gu.getGrooveDataFromUrlString(QS);
    expect(gd.snare_array[7]).toBe('^e');
    expect(gd.snare_array[10]).toBe('^e');
    expect(gd.snare_array[4]).toBe('c');
  });

  it('keeps r (and cross stick x) through a link round trip', () => {
    const qs = QS.replace('|----o--r--r-o---|', '|----o--r--r-o-x-|');
    const out = gu.getUrlStringFromGrooveData(gu.getGrooveDataFromUrlString(qs));
    expect(out).toContain('S=|----o--r--r-o-x-|');
  });

  it('still reads r on the hi-hat line as a ride', () => {
    const gd = gu.getGrooveDataFromUrlString(
      QS.replace('|x-x-x-x-x-x-x-x-|', '|r---------------|')
    );
    expect(gd.hh_array[0]).toBe("^A'");
  });

  it('draws the rim click with its own circled-x notehead', () => {
    const abc = gu.createABCFromGrooveData(gu.getGrooveDataFromUrlString(QS), 900);
    expect(abc).toContain('<g id="Rimhead">');
    expect(abc).toContain('%%map drum ^e heads=Rimhead print=c');
    expect(abc).toMatch(/\^e[^']/);
  });

  it('keeps ride bells as ride bells on the sheet (no notehead map shares their note)', () => {
    const abc = gu.createABCFromGrooveData(
      gu.getGrooveDataFromUrlString(QS.replace('|x-x-x-x-x-x-x-x-|', '|b-b-b-b-b-b-b-b-|')),
      900
    );
    expect(abc).toContain("^B'");
    // In ABC, B' is the same pitch as b: a map on ^b (or ^B') other than the ride bell's would take it over
    const maps = abc.match(/%%map drum \S+/g).map((m) => m.slice(11));
    const sameNote = maps.filter((k) => k === "^B'" || k === '^b');
    expect(sameNote).toEqual(["^B'"]);
  });

  function snareNotesPlayed(outputType) {
    const notes = [];
    const track = {
      addNoteOn: (ch, note) => notes.push(note),
      addNoteOff: () => {},
      addEvent: () => {},
      setTempo: () => {},
      events: [1, 2, 3, 4], // past the tempo/header events, so no count-in setup
    };
    const rest = new Array(16).fill(false);
    const snare = rest.slice();
    snare[2] = '^e';
    gu.MIDI_from_HH_Snare_Kick_Arrays(
      track,
      rest,
      snare,
      rest,
      [rest, rest, rest, rest],
      outputType,
      0,
      16,
      16,
      0,
      4,
      4
    );
    return notes;
  }

  it('plays the Rim sample (note 106)', () => {
    expect(snareNotesPlayed('Custom')).toEqual([106]);
  });

  it('exports side stick (37) to General MIDI, which has no rim click', () => {
    expect(snareNotesPlayed('general_MIDI')).toEqual([37]);
  });
});

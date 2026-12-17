import { describe, it, expect, beforeEach, vi } from 'vitest';
import { newGrooveWriter, buildGridDOM } from '../helpers/loadGrooveWriter.js';

// --- Cross-module global shims -------------------------------------------------
//
// groove_writer.js's source references several bare `constant_ABC_*` /
// `constant_OUR_MIDI_*` identifiers that are declared as top-level `var`s in
// groove_utils.js. In the shipped app all scripts are classic (non-module)
// <script> tags sharing one global scope, so those vars are visible everywhere.
// Under Vitest's ES-module transform (see vitest.config.js) each file gets its
// own module scope, so the *value* never reaches the global object and a bare
// reference throws ReferenceError the first time one of these code paths runs
// (e.g. reading a sticking's ABC state, or playing a note on click). This is a
// test-environment gap, not a product bug, so we shim the handful of constants
// these tests actually exercise directly onto globalThis (values copied
// verbatim from js/groove_utils.js).
globalThis.constant_ABC_STICK_R = '"R"x';
globalThis.constant_ABC_STICK_L = '"L"x';
globalThis.constant_ABC_STICK_BOTH = '"R/L"x';
globalThis.constant_ABC_STICK_COUNT = '"count"x';
globalThis.constant_ABC_STICK_OFF = '""x';
globalThis.constant_ABC_KI_Normal = 'F';
globalThis.constant_ABC_KI_SandK = '[F^d,]';
globalThis.constant_ABC_KI_Splash = '^d,';
globalThis.constant_OUR_MIDI_KICK_NORMAL = 36;
globalThis.constant_OUR_MIDI_VELOCITY_NORMAL = 100;
// A real click also tries to play a sound through the MIDI.js runtime, which
// doesn't exist under jsdom. An empty MIDI global (no .WebAudio/.AudioTag)
// makes play_single_note_for_note_setting() a no-op, same as it would be in a
// real browser before the MIDI soundfont finishes loading.
if (!globalThis.MIDI) globalThis.MIDI = {};

// jsdom does not implement scrollIntoView; addMeasureButtonClick calls it on
// the "add measure" button after re-laying out the grid.
if (!Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = vi.fn();
}

// Build the extra chrome that changeDivisionWithNotes/updateSheetMusic reach
// into directly via document.getElementById(...).innerHTML/.value with no null
// guard (confirmed by probing: missing any one of these throws). ids taken
// from index.html: #measureContainer (the grid re-layout target),
// #PermutationOptions, #ABCsource, #timeSigLabel, plus a per-instance
// #swingOutput<N> element that GrooveUtils.swingEnabled() writes to.
function buildMeasureFixture(gw, measures = 1) {
  const container = document.createElement('div');
  container.id = 'measureContainer';
  let html = '';
  for (let m = 1; m <= measures; m++) {
    html += gw.HTMLforStaffContainer(m, (m - 1) * gw.notesPerMeasure());
  }
  container.innerHTML = html;
  document.body.appendChild(container);

  const chrome = document.createElement('div');
  chrome.innerHTML =
    '<div id="PermutationOptions"></div>' +
    '<textarea id="ABCsource"></textarea>' +
    '<div id="timeSigLabel"></div>' +
    '<input id="tuneTitle" value="">' +
    '<input id="tuneAuthor" value="">' +
    '<input id="tuneComments" value="">' +
    '<input id="showLegend" type="checkbox">' +
    '<div id="swingOutput' +
    gw.myGrooveUtils.grooveUtilsUniqueIndex +
    '"></div>';
  document.body.appendChild(chrome);

  return container;
}

let gw;

describe('addMeasureButtonClick / closeMeasureButtonClick', () => {
  beforeEach(async () => {
    document.body.innerHTML = '';
    gw = await newGrooveWriter();
    buildMeasureFixture(gw, 1);
    gw.updateCurrentURL = vi.fn();
    gw.displayNewSVG = vi.fn();
  });

  // Drumsheet: "+" opens a small menu (copy of the last bar / empty bar / cancel); the
  // choice then goes through addBar(). Removing goes through deleteBar().
  it('"+" opens the add-bar menu (copy, empty, cancel) without adding a bar yet', () => {
    gw.addMeasureButtonClick({});

    const menu = document.getElementById('benAddBarMenu');
    expect(menu).toBeTruthy();
    expect(Array.from(menu.querySelectorAll('button')).map((b) => b.textContent.trim())).toEqual([
      'Copy of last bar',
      'Empty bar',
      'Cancel',
    ]);
    expect(gw.numberOfMeasures()).toBe(1);
  });

  it('adds a measure and grows the grid', () => {
    expect(gw.numberOfMeasures()).toBe(1);

    gw.addMeasureButtonClick({});
    gw.addBar('copy');

    expect(document.getElementById('benAddBarMenu')).toBeNull(); // the menu closes
    expect(gw.numberOfMeasures()).toBe(2);
    expect(
      document.getElementById('measureContainer').querySelectorAll('.staff-container')
    ).toHaveLength(2);

    const gd = gw.grooveDataFromClickableUI();
    expect(gd.numberOfMeasures).toBe(2);
    expect(gd.hh_array).toHaveLength(2 * gw.notesPerMeasure()); // 32 notes for 2 measures of 16ths
  });

  it('"Copy of last bar" copies its notes into the new bar, and keeps the existing notes', () => {
    // Turn kick on at note 0 of measure 1 (off -> "normal" on the first click).
    gw.noteLeftClick(null, 'kick', 0);
    expect(gw.grooveDataFromClickableUI().kick_array[0]).toBe('F'); // constant_ABC_KI_Normal

    gw.addBar('copy');

    const gd = gw.grooveDataFromClickableUI();
    expect(gd.kick_array[0]).toBe('F'); // measure 1 is kept
    expect(gd.kick_array[gw.notesPerMeasure()]).toBe('F'); // measure 2 is a copy of it
    expect(gd.kick_array[1]).toBe(false);
    expect(gd.kick_array[gw.notesPerMeasure() + 1]).toBe(false);
  });

  it('"Empty bar" adds a bar without notes', () => {
    gw.noteLeftClick(null, 'kick', 0);

    gw.addBar('empty');

    const gd = gw.grooveDataFromClickableUI();
    expect(gw.numberOfMeasures()).toBe(2);
    expect(gd.kick_array[0]).toBe('F');
    expect(gd.kick_array[gw.notesPerMeasure()]).toBe(false);
  });

  it('removes a measure', () => {
    gw.addBar('copy'); // 1 -> 2, so there's something to remove
    expect(gw.numberOfMeasures()).toBe(2);

    gw.closeMeasureButtonClick(2); // 1-indexed: remove the 2nd measure

    expect(gw.numberOfMeasures()).toBe(1);
    expect(
      document.getElementById('measureContainer').querySelectorAll('.staff-container')
    ).toHaveLength(1);
    expect(gw.grooveDataFromClickableUI().hh_array).toHaveLength(gw.notesPerMeasure());
  });

  // Groove Scribe had no lower-bound guard here: closing the only measure left 0 measures
  // and the next redraw threw. Drumsheet clears that bar instead.
  it('closing the only measure clears it instead of removing it', () => {
    gw.noteLeftClick(null, 'kick', 0);
    expect(gw.numberOfMeasures()).toBe(1);

    expect(() => gw.closeMeasureButtonClick(1)).not.toThrow();

    expect(gw.numberOfMeasures()).toBe(1);
    expect(gw.grooveDataFromClickableUI().kick_array[0]).toBe(false);
  });
});

// Drumsheet: toms, cymbals and stickings open per bar (buttons in each bar's toolbar). The old
// all-bar switches (showHideToms, stickingsShowHide, …) now open or close the rows in every bar.
// What a link carries no longer depends on what is open: toms and stickings are saved when the
// groove has notes in them.
describe('showHideToms (every bar)', () => {
  beforeEach(async () => {
    document.body.innerHTML = '';
    gw = await newGrooveWriter();
    buildGridDOM(gw, 1);
    gw.updateCurrentURL = vi.fn();
    gw.displayNewSVG = vi.fn();
  });

  it('is hidden by default, and an empty groove has no toms', () => {
    expect(gw.grooveDataFromClickableUI().showToms).toBe(false);
    expect(document.querySelector('.toms-container').style.visibility).not.toBe('visible');
  });

  it('toggles the rows when called without force; opening alone adds no toms to the groove', () => {
    gw.showHideToms(false, false, true);
    expect(document.querySelector('.toms-container').style.visibility).toBe('visible');
    expect(gw.grooveDataFromClickableUI().showToms).toBe(false);

    gw.showHideToms(false, false, true);
    expect(document.querySelector('.toms-container').style.visibility).toBe('hidden');
  });

  it('a tom note puts toms in the groove, and keeps its rows open', () => {
    gw.showHideToms(true, true, true);
    gw.noteLeftClick({ target: {}, preventDefault() {}, stopPropagation() {} }, 'tom1', 0);
    expect(gw.grooveDataFromClickableUI().showToms).toBe(true);

    gw.showHideToms(true, false, true);
    expect(document.querySelector('.toms-container').style.visibility).toBe('visible');
  });
});

describe('stickingsShowHide / stickingsShowHideToggle (every bar)', () => {
  beforeEach(async () => {
    document.body.innerHTML = '';
    gw = await newGrooveWriter();
    buildGridDOM(gw, 1);
    document.body.innerHTML += '<textarea id="ABCsource"></textarea>';
    gw.updateCurrentURL = vi.fn();
    gw.displayNewSVG = vi.fn();
  });

  it('is hidden by default', () => {
    expect(gw.grooveDataFromClickableUI().showStickings).toBe(false);
    expect(document.querySelector('.stickings-container').style.display).not.toBe('block');
  });

  it('stickingsShowHide forces the rows open/closed', () => {
    gw.stickingsShowHide(true, true, true);
    expect(document.querySelector('.stickings-container').style.display).toBe('block');

    gw.stickingsShowHide(true, false, true);
    expect(document.querySelector('.stickings-container').style.display).toBe('none');
  });

  it('stickingsShowHideToggle flips the rows each call', () => {
    gw.stickingsShowHideToggle();
    expect(document.querySelector('.stickings-container').style.display).toBe('block');

    gw.stickingsShowHideToggle();
    expect(document.querySelector('.stickings-container').style.display).toBe('none');
  });

  it('a sticking puts stickings in the groove', () => {
    gw.stickingsShowHide(true, true, true);
    gw.noteLeftClick({ target: {}, preventDefault() {}, stopPropagation() {} }, 'sticking', 0);
    expect(gw.grooveDataFromClickableUI().showStickings).toBe(true);
  });
});

// Drumsheet: toms, cymbals, stickings, the left kick and the hi-hat foot open per bar (the
// Instruments button in each bar's toolbar). A row that holds notes always shows in its bar.
describe('toggleBarRows (one bar)', () => {
  beforeEach(async () => {
    document.body.innerHTML = '';
    gw = await newGrooveWriter();
    buildMeasureFixture(gw, 1);
    gw.updateCurrentURL = vi.fn();
    gw.displayNewSVG = vi.fn();
    gw.addBar('empty');
  });

  it('opens the rows in that bar only', () => {
    gw.toggleBarRows(1, 'toms');
    const bar1 = document.getElementById('staff-container1');
    const bar2 = document.getElementById('staff-container2');
    expect(bar1.querySelector('.toms-container').style.visibility).not.toBe('visible');
    expect(bar2.querySelector('.toms-container').style.visibility).toBe('visible');

    gw.toggleBarRows(1, 'toms');
    expect(bar2.querySelector('.toms-container').style.visibility).toBe('hidden');
  });

  it('the left kick and hi-hat foot rows are closed by default and open per bar', () => {
    const bar1 = document.getElementById('staff-container1');
    const bar2 = document.getElementById('staff-container2');
    expect(bar1.querySelector('.ben-kick2-container').style.display).toBe('none');
    expect(bar1.querySelector('.ben-foot-container').style.display).toBe('none');
    gw.toggleBarRows(0, 'kick2');
    gw.toggleBarRows(1, 'foot');
    expect(bar1.querySelector('.ben-kick2-container').style.display).toBe('');
    expect(bar2.querySelector('.ben-kick2-container').style.display).toBe('none');
    expect(bar1.querySelector('.ben-foot-container').style.display).toBe('none');
    expect(bar2.querySelector('.ben-foot-container').style.display).toBe('');
  });

  it('a row with notes stays open in its bar', () => {
    gw.toggleBarRows(0, 'kick2');
    gw.noteLeftClick({ target: {}, preventDefault() {}, stopPropagation() {} }, 'kick2', 2);
    gw.toggleBarRows(0, 'kick2');
    expect(gw.barRowShown(0, 'kick2')).toBe(true);
    gw.noteLeftClick({ target: {}, preventDefault() {}, stopPropagation() {} }, 'kick2', 2);
    gw.toggleBarRows(0, 'kick2');
    expect(gw.barRowShown(0, 'kick2')).toBe(false);
  });

  it('the Instruments menu ticks rows for its bar and copies them to every bar', () => {
    gw.instrumentsMenu(null, 1);
    const menu = document.getElementById('benRowsMenu');
    expect(menu.querySelector('.ben-rows-head').textContent).toBe('Rows in bar 2');
    const box = (k) => menu.querySelector('input[data-kind="' + k + '"]');
    expect(box('foot').checked).toBe(false);
    box('foot').checked = true;
    box('foot').onchange();
    expect(gw.barRowShown(1, 'foot')).toBe(true);
    expect(gw.barRowShown(0, 'foot')).toBe(false);
    expect(document.querySelector('#staff-container2 .ben-inst-cnt').textContent).toBe('1');
    expect(document.querySelector('#staff-container1 .ben-inst-cnt')).toBeNull();
    // Same rows in every bar: on copies bar 2's rows to every bar and keeps them in step
    const same = menu.querySelector('.ben-rows-every input');
    same.checked = true;
    same.onchange();
    expect(gw.sameRowsEveryBarOn()).toBe(true);
    expect(gw.barRowShown(0, 'foot')).toBe(true);
    box('toms').checked = true;
    box('toms').onchange();
    expect([gw.barRowShown(0, 'toms'), gw.barRowShown(1, 'toms')]).toEqual([true, true]);
    // off: every bar gets its own rows back (bar 1 had none, bar 2 had the hi-hat foot)
    same.checked = false;
    same.onchange();
    expect(gw.sameRowsEveryBarOn()).toBe(false);
    expect([gw.barRowShown(0, 'foot'), gw.barRowShown(1, 'foot')]).toEqual([false, true]);
    expect([gw.barRowShown(0, 'toms'), gw.barRowShown(1, 'toms')]).toEqual([false, false]);
  });

  it('a bar added while Same rows in every bar is on gets the same rows', () => {
    gw.toggleBarRows(0, 'kick2');
    gw.sameRowsEveryBar(true, 0);
    gw.addBar('empty');
    expect(gw.barRowShown(2, 'kick2')).toBe(true);
  });

  it('opens one tom, or the crash or ride alone', () => {
    const bar1 = document.getElementById('staff-container1');
    gw.toggleBarRows(0, 't2');
    const vis = (t) => bar1.querySelector('#tom' + t + '-container').style.display;
    expect([1, 2, 3, 4].map(vis)).toEqual(['none', 'block', 'none', 'none']);
    expect(gw.barRowShown(0, 'toms')).toBe(true);
    // the group: ticking opens the four, unticking closes them
    gw.setBarRows(0, 'toms', true);
    expect([1, 2, 3, 4].map(vis)).toEqual(['block', 'block', 'block', 'block']);
    gw.setBarRows(0, 'toms', false);
    expect(gw.barRowShown(0, 'toms')).toBe(false);
    gw.toggleBarRows(0, 'ride');
    expect([gw.barRowShown(0, 'ride'), gw.barRowShown(0, 'crash'), gw.barRowShown(0, 'cym')]).toEqual([true, false, true]);
    expect(bar1.querySelector('.ben-cym-ride')).not.toBeNull();
    expect(bar1.querySelector('.ben-cym-crash')).toBeNull();
    gw.toggleBarRows(0, 'crash');
    const rows = [...bar1.querySelectorAll('.ben-cym-crash, .ben-cym-ride')].map((r) => (r.classList.contains('ben-cym-crash') ? 'crash' : 'ride'));
    expect(rows).toEqual(['crash', 'ride']);
  });

  it('the Instruments menu has a chip per tom and per cymbal', () => {
    gw.instrumentsMenu(null, 0);
    const menu = document.getElementById('benRowsMenu');
    const chip = (k) => menu.querySelector('.ben-rows-chip[data-kind="' + k + '"]');
    expect(['t1', 't2', 't3', 't4', 'crash', 'ride'].every((k) => chip(k))).toBe(true);
    chip('t3').onclick();
    expect(gw.barRowShown(0, 't3')).toBe(true);
    expect(gw.barRowShown(0, 't1')).toBe(false);
    const toms = menu.querySelector('input[data-kind="toms"]');
    expect(toms.indeterminate).toBe(true);
    toms.onchange();
    expect(['t1', 't2', 't3', 't4'].every((k) => gw.barRowShown(0, k))).toBe(true);
  });

  it('reverses the stickings of one bar, or of every bar', () => {
    const npm = 16;
    gw.noteLabelClick({ preventDefault() {}, stopPropagation() {} }, 'stickings', 1);
    gw.noteLabelPopupClick('stickings', 'all_right');
    gw.noteLabelClick({ preventDefault() {}, stopPropagation() {} }, 'stickings', 2);
    gw.noteLabelPopupClick('stickings', 'all_right');
    gw.noteLabelClick({ preventDefault() {}, stopPropagation() {} }, 'stickings', 2);
    gw.noteLabelPopupClick('stickings', 'reverse');
    const st = (i) => document.getElementById('sticking_right' + i).style.color + '|' + document.getElementById('sticking_left' + i).style.color;
    const R = st(0);
    const L = st(npm);
    expect(st(1)).toBe(R);
    expect(L).not.toBe(R);
    gw.stickingsReverseRL(); // every bar
    expect([st(0), st(npm + 1)]).toEqual([L, R]);
    gw.instrumentsMenu(null, 1); // bar 2 only
    const rev = document.querySelector('#benRowsMenu .ben-rows-reverse');
    expect(rev.style.display).toBe('');
    rev.onclick();
    expect([st(0), st(npm + 1)]).toEqual([L, L]);
  });

  it('a row with notes cannot be unticked, and the menu says why', () => {
    gw.toggleBarRows(0, 'kick2');
    gw.noteLeftClick({ target: {}, preventDefault() {}, stopPropagation() {} }, 'kick2', 2);
    gw.instrumentsMenu(null, 0);
    const menu = document.getElementById('benRowsMenu');
    const box = menu.querySelector('input[data-kind="kick2"]');
    box.checked = false;
    box.onchange();
    expect(gw.barRowShown(0, 'kick2')).toBe(true);
    expect(menu.querySelector('input[data-kind="kick2"]').checked).toBe(true);
    expect(menu.querySelector('.ben-rows-note').textContent).toMatch(/has notes/);
  });
});

// Drumsheet: the kick and the hi-hat foot have a row each; they are still one note in the
// groove (o, x or X in the K= of a link), so each row's click leaves the other one alone.
describe('kick and hi-hat foot rows', () => {
  const click = (type, id) =>
    gw.noteLeftClick({ target: {}, preventDefault() {}, stopPropagation() {} }, type, id);
  beforeEach(async () => {
    document.body.innerHTML = '';
    gw = await newGrooveWriter();
    buildMeasureFixture(gw, 1);
    gw.updateCurrentURL = vi.fn();
    gw.displayNewSVG = vi.fn();
  });

  it('a click on the kick keeps the hi-hat foot, and the other way round', () => {
    click('hhfoot', 0);
    expect(gw.grooveDataFromClickableUI().kick_array[0]).toBe('^d,');
    click('kick', 0);
    expect(gw.grooveDataFromClickableUI().kick_array[0]).toBe('[F^d,]');
    click('hhfoot', 0);
    expect(gw.grooveDataFromClickableUI().kick_array[0]).toBe('F');
    click('kick', 0);
    expect(gw.grooveDataFromClickableUI().kick_array[0]).toBe(false);
  });

  it('a hi-hat foot note opens its row', () => {
    click('hhfoot', 4);
    expect(gw.barRowShown(0, 'foot')).toBe(true);
  });

  it('the left kick is its own lane', () => {
    click('kick2', 3);
    const gd = gw.grooveDataFromClickableUI();
    expect(gd.kick2_array[3]).toBe('E');
    expect(gd.kick_array[3]).toBe(false);
  });
});

describe('stickingsReverseRL', () => {
  beforeEach(async () => {
    document.body.innerHTML = '';
    gw = await newGrooveWriter();
    buildGridDOM(gw, 1);
    // noteLeftClick always runs the full updateSheetMusic() pipeline -- needs #ABCsource.
    document.body.innerHTML += '<textarea id="ABCsource"></textarea>';
    gw.updateCurrentURL = vi.fn();
    gw.displayNewSVG = vi.fn();
    // grooveDataFromClickableUI only populates sticking_array while stickings
    // are visible (isStickingsVisible()), so show them first.
    gw.stickingsShowHide(true, true, true);
  });

  it('swaps R for L and L for R, leaving other states untouched', () => {
    // sticking_rotate_state cycles off -> right -> left -> both -> count -> off
    // on each left-click, so one click sets "right" and two clicks set "left".
    gw.noteLeftClick(null, 'sticking', 0); // -> R
    gw.noteLeftClick(null, 'sticking', 1); // -> R
    gw.noteLeftClick(null, 'sticking', 1); // -> L
    gw.noteLeftClick(null, 'sticking', 2); // -> R
    gw.noteLeftClick(null, 'sticking', 2); // -> R
    gw.noteLeftClick(null, 'sticking', 2); // -> both (unaffected by reverse)

    let gd = gw.grooveDataFromClickableUI();
    expect(gd.sticking_array[0]).toBe('"R"x');
    expect(gd.sticking_array[1]).toBe('"L"x');
    expect(gd.sticking_array[2]).toBe('"R/L"x');

    gw.stickingsReverseRL();

    gd = gw.grooveDataFromClickableUI();
    expect(gd.sticking_array[0]).toBe('"L"x'); // R -> L
    expect(gd.sticking_array[1]).toBe('"R"x'); // L -> R
    expect(gd.sticking_array[2]).toBe('"R/L"x'); // both is untouched by the reverse
  });
});

describe('refresh_ABC', () => {
  beforeEach(async () => {
    document.body.innerHTML = '';
    gw = await newGrooveWriter();
    buildGridDOM(gw, 1);
    document.body.innerHTML += '<textarea id="ABCsource"></textarea>';
    gw.updateCurrentURL = vi.fn();
    gw.displayNewSVG = vi.fn();
  });

  it('regenerates the ABC notation into #ABCsource and re-renders via displayNewSVG', () => {
    expect(document.getElementById('ABCsource').value).toBe('');

    gw.refresh_ABC();

    const abc = document.getElementById('ABCsource').value;
    expect(abc).toContain('%abc'); // abc2svg header marker
    expect(abc).toContain('X:6'); // tune-number boilerplate emitted by GrooveUtils
    expect(gw.displayNewSVG).toHaveBeenCalledTimes(1);
  });
});

describe('ShowHideABCResults', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="ABC_Results"></div>';
  });

  it('toggles the ABC results panel between "block" and "none"', async () => {
    gw = await newGrooveWriter();
    const panel = document.getElementById('ABC_Results');
    expect(panel.style.display).toBe(''); // no inline style initially

    // Anything other than "block" is treated as hidden, so the first call shows it.
    const ret1 = gw.ShowHideABCResults();
    expect(panel.style.display).toBe('block');
    expect(ret1).toBe(false); // always returns false ("don't follow the link")

    gw.ShowHideABCResults();
    expect(panel.style.display).toBe('none');

    gw.ShowHideABCResults();
    expect(panel.style.display).toBe('block');
  });
});

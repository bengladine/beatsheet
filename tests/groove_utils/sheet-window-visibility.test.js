import { describe, it, expect, beforeAll, beforeEach, afterEach, vi } from 'vitest';
import { installMidiGlobal } from '../helpers/legacyLoader.js';

// The sheet music in its own window (groove_writer.js) covers the editor page, and browsers then report the page
// as hidden. Playback lives in the page, so the page must not pause it, nor let unmute.js suspend the audio
// context, while that window is on screen: pressing Play there played nothing, and closing the window then
// played every queued note late.
function makeMidiMock() {
  return {
    Player: {
      loadFile: vi.fn((url, cb) => cb && cb()),
      pause: vi.fn(),
      resume: vi.fn(),
      stop: vi.fn(),
      start: vi.fn(),
      loop: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      playing: false,
      currentTime: 0,
      endTime: 0,
      ctx: { resume: vi.fn() },
    },
    loadPlugin: vi.fn((opts) => opts && opts.callback && opts.callback()),
    programChange: vi.fn(),
    WebAudio: {},
    AudioTag: {},
  };
}

// a stand-in for the sheet window: its own document with its own visibility
function makeWindow() {
  const doc = new EventTarget();
  doc.hidden = false;
  return { closed: false, document: doc };
}

let pageHidden = false;
function setPageHidden(h) {
  pageHidden = h;
  document.dispatchEvent(new Event('visibilitychange'));
}
function setWindowHidden(w, h) {
  w.document.hidden = h;
  w.document.dispatchEvent(new Event('visibilitychange'));
}

const DESKTOP_UA = navigator.userAgent;
let userAgent = DESKTOP_UA;
const PHONE_UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/130.0 Mobile Safari/537.36';

// phones and tablets pause in the background; a computer plays on (last test)
describe('playback while the sheet is in its own window', () => {
  let GrooveUtils, gu, unmuteCalls;
  const open = [];

  beforeAll(async () => {
    Object.defineProperty(navigator, 'userAgent', { configurable: true, get: () => userAgent });
    userAgent = PHONE_UA;
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => pageHidden });
    globalThis.MIDI = makeMidiMock();
    unmuteCalls = [];
    globalThis.unmute = vi.fn((ctx, background) => {
      const ctl = { background, dispose: vi.fn() };
      unmuteCalls.push(ctl);
      return ctl;
    });
    await installMidiGlobal();
    vi.resetModules();
    ({ GrooveUtils } = await import('../../js/groove_utils.js'));
    gu = new GrooveUtils();
    // the play button the MIDI callbacks wire up
    document.body.innerHTML = '<div id="midiPlayImage' + gu.grooveUtilsUniqueIndex + '"></div>';
    gu.oneTimeInitializeMidi();
  });
  beforeEach(() => {
    pageHidden = false;
    globalThis.MIDI.Player.playing = false;
    gu.isMIDIPaused = false;
    globalThis.MIDI.Player.pause.mockClear();
  });
  afterEach(() => {
    while (open.length) GrooveUtils.removePlaybackWindow(open.pop());
    pageHidden = false;
    userAgent = PHONE_UA;
  });
  const play = () => {
    gu.startMIDI_playback();
    globalThis.MIDI.Player.playing = true;
  };
  const addWindow = () => {
    const w = makeWindow();
    open.push(w);
    GrooveUtils.addPlaybackWindow(w);
    return w;
  };

  it('on a computer a hidden page plays on, and unmute.js leaves the audio running', () => {
    userAgent = DESKTOP_UA;
    play();
    setPageHidden(true);
    expect(globalThis.MIDI.Player.pause).not.toHaveBeenCalled();
    const w = addWindow();
    open.pop();
    GrooveUtils.removePlaybackWindow(w);
    expect(unmuteCalls.at(-1).background).toBe(true);
    // back to the phone's controller for the tests below
    userAgent = PHONE_UA;
    pageHidden = false;
    addWindow();
    GrooveUtils.removePlaybackWindow(open.pop());
    expect(unmuteCalls.at(-1).background).toBe(false);
  });

  it('without the window, a hidden page pauses playback', () => {
    play();
    setPageHidden(true);
    expect(globalThis.MIDI.Player.pause).toHaveBeenCalledTimes(1);
  });

  it('keeps playing while the page is covered by the visible sheet window', () => {
    addWindow();
    play();
    setPageHidden(true);
    expect(globalThis.MIDI.Player.pause).not.toHaveBeenCalled();
  });

  it('pauses once the sheet window is hidden too', () => {
    const w = addWindow();
    play();
    setPageHidden(true);
    setWindowHidden(w, true);
    expect(globalThis.MIDI.Player.pause).toHaveBeenCalledTimes(1);
  });

  it('pauses when the window closes while the page is hidden', () => {
    const w = addWindow();
    play();
    setPageHidden(true);
    open.pop();
    GrooveUtils.removePlaybackWindow(w);
    expect(globalThis.MIDI.Player.pause).toHaveBeenCalledTimes(1);
  });

  it('a hidden or closed window does not keep the app visible', () => {
    const w = addWindow();
    w.closed = true;
    play();
    setPageHidden(true);
    expect(globalThis.MIDI.Player.pause).toHaveBeenCalledTimes(1);
  });

  it('lets unmute.js keep the audio running in the background only while the window is open', () => {
    expect(unmuteCalls.at(-1).background).toBe(false);
    const before = unmuteCalls.length;
    const w = addWindow();
    expect(unmuteCalls).toHaveLength(before + 1);
    expect(unmuteCalls.at(-2).dispose).toHaveBeenCalled();
    expect(unmuteCalls.at(-1).background).toBe(true);
    // the same window again changes nothing
    GrooveUtils.addPlaybackWindow(w);
    expect(unmuteCalls).toHaveLength(before + 1);
    open.pop();
    GrooveUtils.removePlaybackWindow(w);
    expect(unmuteCalls.at(-2).dispose).toHaveBeenCalled();
    expect(unmuteCalls.at(-1).background).toBe(false);
  });

  it('resuming after a pause resumes the audio context too (it may have been suspended meanwhile)', () => {
    play();
    gu.pauseMIDI_playback();
    globalThis.MIDI.Player.playing = false;
    globalThis.MIDI.Player.ctx.resume.mockClear();
    gu.startMIDI_playback();
    expect(globalThis.MIDI.Player.resume).toHaveBeenCalled();
    expect(globalThis.MIDI.Player.ctx.resume).toHaveBeenCalled();
  });
});

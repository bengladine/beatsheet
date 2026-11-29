import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { newGrooveUtils, installMidiGlobal } from '../helpers/legacyLoader.js';
import { HOSTS, postToHost } from '../../js/hostMessages.js';

// Drumsheet inside another page tells that page when the groove plays or stops
// ({ type: 'drumsheet-play', playing }), only to the origins in hostMessages.js, and only when it IS inside a page.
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

describe('host messages', () => {
  let parent, realParent;

  beforeEach(() => {
    realParent = Object.getOwnPropertyDescriptor(window, 'parent');
    parent = { postMessage: vi.fn() };
    Object.defineProperty(window, 'parent', { value: parent, configurable: true });
  });
  afterEach(() => {
    if (realParent) Object.defineProperty(window, 'parent', realParent);
    else delete window.parent;
    delete globalThis.MIDI;
    vi.restoreAllMocks();
  });

  it('postToHost sends to every listed origin and nowhere else', () => {
    postToHost({ type: 'x' });
    expect(parent.postMessage.mock.calls.map((c) => c[1])).toEqual(HOSTS);
    expect(HOSTS).toContain('https://bengladine.github.io');
  });

  it('postToHost does nothing when Drumsheet is the page itself', () => {
    Object.defineProperty(window, 'parent', { value: window, configurable: true });
    const spy = vi.spyOn(window, 'postMessage');
    postToHost({ type: 'x' });
    expect(spy).not.toHaveBeenCalled();
  });

  describe('the player', () => {
    let gu;
    beforeEach(async () => {
      globalThis.MIDI = makeMidiMock();
      await installMidiGlobal();
      vi.resetModules();
      gu = await newGrooveUtils();
    });
    const sent = () =>
      parent.postMessage.mock.calls.filter((c) => c[1] === HOSTS[0]).map((c) => c[0]);

    it('says it plays on start, and stopped on stop', () => {
      gu.startMIDI_playback();
      globalThis.MIDI.Player.playing = true;
      gu.stopMIDI_playback();
      expect(sent()).toEqual([
        { type: 'drumsheet-play', playing: true },
        { type: 'drumsheet-play', playing: false },
      ]);
    });

    it('says paused on pause', () => {
      gu.startMIDI_playback();
      gu.pauseMIDI_playback();
      expect(sent()[1]).toEqual({ type: 'drumsheet-play', playing: false, paused: true });
    });

    it('says nothing when stop is pressed while nothing plays', () => {
      gu.stopMIDI_playback();
      expect(sent()).toEqual([]);
    });
  });
});

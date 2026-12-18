// Phones: the phone editor (js/phone_view.js, the "new view") in place of the classic bar-by-bar editor and sheet.
//
// The main app stays the owner of the groove. Every edit in the phone editor is applied to it, so Undo/Redo,
// My grooves, the Library, Share, Download, Print, Practise, Clear all, the player, metronome, swing, tempo and
// the saved link all keep working as before. Every change made elsewhere (Undo, a groove from the Library or
// My grooves, Clear all, the grid menu) is loaded back into the phone editor.
//
// The classic editor is one tap away: ☰ → Editor view → Classic editor (remembered on this phone). A permutation
// exercise or a view-only link always uses the classic editor.

const PHONE = window.matchMedia('(max-width: 720px), (max-height: 520px)');
const KEY = 'benPhoneEditor'; // 'classic' or 'new' (the default)
// the parts of a link that hold the notes; the phone editor writes these, the rest (tempo, title...) stays
const NOTE_KEYS = [
  'TimeSig',
  'Div',
  'Measures',
  'Meters',
  'Grid',
  'H',
  'S',
  'K',
  'K2',
  'T1',
  'T2',
  'T3',
  'T4',
  'Stickings',
];
// a note state in the phone editor -> the MIDI note the main app plays for it (js/constants.js)
const MIDI = {
  hh: [0, 42, 46, 108, 105, 77, 76, 42],
  cr: [0, 49, 57, 52],
  rd: [0, 51, 53],
  sn: [0, 38, 22, 21, 37, 104, 107, 103, 106],
  kk: [0, 35],
  k2: [0, 35],
  hf: [0, 44],
  t1: [0, 48],
  t2: [0, 47],
  t3: [0, 45],
  t4: [0, 43],
};
// rows -> the main app's mute buttons (crash and ride share the hi-hat line)
const MUTE = {
  hh: 'hh',
  cr: 'hh',
  rd: 'hh',
  sn: 'snare',
  kk: 'kick',
  k2: 'kick',
  hf: 'kick',
  t1: 'tom1',
  t2: 'tom2',
  t3: 'tom3',
  t4: 'tom4',
};

function parts(url) {
  const q = String(url || ''),
    i = q.indexOf('?');
  return (i >= 0 ? q.slice(i + 1) : q)
    .split('&')
    .filter(Boolean)
    .map((kv) => {
      const j = kv.indexOf('=');
      return j < 0 ? [kv, ''] : [kv.slice(0, j), kv.slice(j + 1)];
    });
}
const norm = (v) => {
  try {
    return decodeURIComponent(v);
  } catch (e) {
    return v;
  }
};
// the main app's link with the notes of the phone editor
export function mergeQuery(mainURL, notesQuery) {
  const keep = parts(mainURL).filter(([k]) => NOTE_KEYS.indexOf(k) < 0);
  return '?' + [...keep, ...parts(notesQuery)].map(([k, v]) => k + '=' + v).join('&');
}
// what the notes of a link are (to tell a real change from the echo of our own edit)
export function noteSig(url) {
  const P = {};
  parts(url).forEach(([k, v]) => (P[k] = norm(v)));
  return NOTE_KEYS.map((k) => k + '=' + (P[k] || '')).join('&');
}

export function setupPhoneView(gw) {
  if (!gw || !gw.benApplyURL) return;
  const html = document.documentElement;
  let view = null,
    root = null,
    active = false,
    applying = false,
    lastSig = '',
    pending = [], // the groove after each edit not yet applied to the main app
    playTimer = 0,
    structural = false,
    loading = null;
  const muted = {};
  const pref = () => {
    try {
      return localStorage.getItem(KEY);
    } catch (e) {
      return null;
    }
  };
  const wanted = () => PHONE.matches && pref() !== 'classic' && !gw.benClassicNeeded();
  const h = (id) => {
    const el = document.getElementById(id);
    return el ? el.offsetHeight : 0;
  };

  function reapplyMutes() {
    const on = {};
    Object.keys(muted).forEach((r) => {
      if (muted[r] && MUTE[r]) on[MUTE[r]] = true;
    });
    const n = gw.numberOfMeasures ? gw.numberOfMeasures() : 0;
    ['hh', 'snare', 'kick', 'tom1', 'tom2', 'tom3', 'tom4'].forEach((name) => {
      for (let m = 1; m <= n; m++) {
        if (!on[name] && !document.getElementById('unmute' + name + 'Button' + m)) continue;
        try {
          gw.muteInstrument(name, m, !!on[name]);
        } catch (e) {
          /* a bar without that row */
        }
      }
    });
  }

  // Apply the phone editor's edits to the main app. That takes a moment on a phone, so it happens when it is
  // needed: before anything outside the editor is touched (a menu, Undo, Play, Share...), when the page is left, and
  // while the groove plays (so you hear the edit). Every edit stays an undo step of its own.
  function flush() {
    clearTimeout(playTimer);
    playTimer = 0;
    if (!pending.length || !view) return;
    const qs = pending;
    pending = [];
    const base = gw.benGetURL();
    for (let i = 0; i < qs.length - 1; i++)
      if (qs[i] !== qs[i + 1]) gw.AddFullURLToUndoStack(mergeQuery(base, qs[i]));
    const url = mergeQuery(base, qs[qs.length - 1]);
    applying = true;
    try {
      gw.benApplyURL(url, !structural);
    } finally {
      applying = false;
    }
    structural = false;
    lastSig = noteSig(gw.benGetURL());
    if (Object.keys(muted).some((r) => muted[r])) reapplyMutes();
  }

  const host = {
    url: () => gw.benGetURL(),
    title: () => (document.getElementById('tuneTitle') || {}).value || '',
    setTitle(v) {
      const t = document.getElementById('tuneTitle');
      if (!t || t.value === v) return;
      flush();
      t.value = v;
      gw.refresh_ABC();
    },
    changed(isStructural) {
      structural = structural || isStructural;
      pending.push(view.query());
      if (gw.myGrooveUtils.isPlaying()) {
        clearTimeout(playTimer);
        playTimer = setTimeout(flush, 300);
      }
    },
    togglePlay() {
      flush();
      gw.myGrooveUtils.startOrStopMIDI_playback();
    },
    preview(r, v) {
      const n = MIDI[r] && MIDI[r][v];
      if (!n) return;
      [].concat(n).forEach((x) => gw.benPreviewNote(x));
    },
    mute(r, on) {
      flush();
      muted[r] = on;
      reapplyMutes();
    },
    toggleLoop(bi) {
      flush();
      gw.toggleLoopBar(bi);
    },
    playFrom(bi) {
      flush();
      gw.playFromBar(bi);
    },
    playState: () => gw.benPlayState(),
    // what sits above and below the phone editor: the top bar, the player and the bottom buttons
    // (on its side the top bar scrolls away, so the editor gets the whole screen under the player)
    chromeHeight: () => {
      const side = window.innerHeight <= 520 && window.innerWidth > window.innerHeight;
      // on its side the top bar's buttons sit on the player row and the bottom buttons are a fixed dock (phone_view.css)
      if (document.documentElement.classList.contains('rd'))
        return h('TopNav') + (side ? 0 : h('midiPlayer') + h('rdTabs') + 8) + h('bottomButtonRow') + (side ? 4 : 14);
      return (side ? 0 : h('TopNav')) + h('midiPlayer') + h('bottomButtonRow') + (side ? 4 : 14);
    },
    // on its side with little room: hide the bottom buttons (their actions are in the menu); true when it changed
    dock(on) {
      const cl = document.documentElement.classList;
      if (cl.contains('ben-pv-nodock') !== on) return false;
      cl.toggle('ben-pv-nodock', !on);
      return true;
    },
    setEditor(v) {
      try {
        localStorage.setItem(KEY, v);
      } catch (e) {
        /* private mode: just for now */
      }
      if (view) view.openPanel(false);
      update();
      if (v === 'classic') window.scrollTo(0, 0);
    },
  };

  gw.benOnChange = function (url) {
    if (applying || !active || !view) return;
    const s = noteSig(url);
    if (s === lastSig) return;
    lastSig = s;
    pending = [];
    structural = false;
    view.load(url, true);
  };
  gw.benOnPlayPos = function (p) {
    if (!active || !view) return;
    if (p) view.playPos(p.bar, p.frac);
    else view.playStop();
  };

  // anything outside the phone editor (a menu, Undo, Share, Play...) sees its latest edit
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (pending.length && root && !root.contains(e.target)) flush();
    },
    true
  );
  document.addEventListener(
    'keydown',
    (e) => pending.length && !(root && root.contains(e.target)) && flush(),
    true
  );
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', flush);

  function activate() {
    if (!root) {
      root = document.createElement('div');
      root.id = 'benPV';
      const before = document.getElementById('musicalInput');
      before.parentNode.insertBefore(root, before);
    }
    html.classList.add('ben-pv');
    active = true;
    if (view) {
      view.load(gw.benGetURL(), true);
      view.renderAll();
    } else if (window.benPhoneView) {
      view = window.benPhoneView(root, host);
    } else {
      if (!loading)
        loading = import('./phone_view.js?v=1797593736').then(() => {
          if (active && !view) view = window.benPhoneView(root, host);
          lastSig = noteSig(gw.benGetURL());
        });
      return;
    }
    lastSig = noteSig(gw.benGetURL());
  }
  function deactivate() {
    flush();
    active = false;
    html.classList.remove('ben-pv', 'ben-pv-nodock');
    gw.benRefit(); // the classic grid was not measured while it was hidden
    if (view) view.playStop();
  }
  function update() {
    if (wanted()) activate();
    else if (active) deactivate();
    window.benPhoneEditor = {
      active,
      open: () => view && view.openPanel(true),
      setEditor: host.setEditor,
      available: PHONE.matches,
      flush,
    };
  }
  PHONE.addEventListener('change', update);
  update();
  window.benPhoneViewUpdate = update; // a permutation or the view/edit switch can call this
  return {
    update,
    flush,
    host,
    get view() {
      return view;
    },
  };
}

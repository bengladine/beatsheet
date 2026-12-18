// Drumsheet: the Library. Grooves and fills shared by drummers, for everyone to load, play and change.
// It is the same library as in the practice app Practime (practime.app, screens/library.js there): one Firestore
// collection, library/<id>, in Practime's Firebase project (practice-app-503d7), with its rules (firestore.rules
// there). Drumsheet shows the drum grooves in it and shares grooves into it; Practime users see them too.
// - Browsing and loading need no account (the rules let anyone read what isn't hidden by reports).
// - Sharing, "helped me" and reporting need a Google sign-in to that project. Signing in to Drumsheet with Google
//   does that too (js/account.js passes the Google sign-in on: linkGoogle); otherwise one click here. It only puts
//   your id on what you share and keeps votes and reports at one per person: it gives no access to Practime itself.
// This module (and Firebase) is only loaded when someone opens the Library or signs in with Google.
// An item: { type: 'item', kind: 'groove', instrument: 'drums', item: { kind: 'groove', name, groove, bpm },
//   title, desc, level, tags (first 'groove' or 'fill'), author (a first name or empty), uid, shelf, helped,
//   fit: { easy, right, hard }, reports, created, updated } — the shape Practime's rules accept.

import { hiddenPlayer, previewQuery, previewSvg as drawPreview } from './groovePreview.js?v=1797593736';

export { previewQuery };

const V = '11.0.2';
const BASE = 'https://www.gstatic.com/firebasejs/' + V + '/';
// Practime's Firebase web config: public by design, like every Firebase web app's (the rules decide what's allowed)
const PRACTIME = {
  apiKey: 'AIzaSyC-mvZX-T9acf5BYKBWCynijWOK9gkcqws',
  authDomain: 'practice-app-503d7.firebaseapp.com',
  projectId: 'practice-app-503d7',
  storageBucket: 'practice-app-503d7.firebasestorage.app',
  messagingSenderId: '692430198464',
  appId: '1:692430198464:web:e7304626a3379a30bdbf25',
};
const OWNER = 'drumhof.gent@gmail.com'; // may see the library before it opens for everyone (as in Practime)
// the same numbers as Practime's core/library.js
const HIDE_AT = 3;
const PROVEN_AT = 5;
const FIT_MIN = 5;
const MAX_BARS = 32;
const LEVELS = ['easy', 'medium', 'hard'];
const LEVEL_NAMES = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };

// ---------------- what is worked out from an item (pure, tested) ----------------
// 👍 are counted in helped, 👎 in down (missing on older items = 0); Proven: a curator put it there, or the score
// (👍 − 👎) reached PROVEN_AT. It is not a gate: everything not hidden is public, Proven just comes first.
export const scoreOf = (x) => (x.helped || 0) - (x.down || 0);
export const isProven = (x) => x.shelf === 'proven' || scoreOf(x) >= PROVEN_AT;
// the list order: Proven first, then the best score, then the newest (as in Practime's core/library.js)
export const byBest = (a, b) =>
  (isProven(b) ? 1 : 0) - (isProven(a) ? 1 : 0) ||
  scoreOf(b) - scoreOf(a) ||
  (b.created || 0) - (a.created || 0);
// your vote before → after ('up' | 'down' | null): how the counters change
export const voteDelta = (prev, v) => ({
  helped: (v === 'up') - (prev === 'up'),
  down: (v === 'down') - (prev === 'down'),
});
// Items can carry translations: i18n: { en: { title, desc }, fr: … } (as in Practime's core/library.js).
// Drumsheet is in English, so the English words when there are some, else the words as written.
export function inEnglish(x) {
  const t = x && x.i18n && x.i18n.en;
  if (!t) return x;
  return Object.assign({}, x, {
    title: t.title || x.title,
    desc: t.desc != null ? t.desc : x.desc,
  });
}
export const isHidden = (x) => !!x.hidden || (x.reports || 0) >= HIDE_AT;
export function levelOf(x) {
  let i = Math.max(0, LEVELS.indexOf(x.level));
  const f = Object.assign({ easy: 0, right: 0, hard: 0 }, x.fit);
  const n = f.easy + f.right + f.hard;
  if (n >= FIT_MIN) {
    if (f.easy * 2 > n) i--;
    else if (f.hard * 2 > n) i++;
  }
  return LEVELS[Math.max(0, Math.min(2, i))];
}
export const isGrooveQuery = (q) =>
  typeof q === 'string' && /(^|&)(H|S|K|T\d|Measures|TimeSig)=/.test(q);
// a drum groove Drumsheet can load (the library also holds scales, routines, theory… for other instruments)
export const isDrumGroove = (x) =>
  !!x &&
  x.type === 'item' &&
  !!x.item &&
  isGrooveQuery(String(x.item.groove || '').replace(/^\?/, ''));
export const isFill = (x) => (x.tags || []).includes('fill');
export const barsOf = (q) => +((String(q).match(/(?:^|&)Measures=(\d+)/) || [])[1] || 1);
export const tagsFrom = (text, first) =>
  [
    ...new Set(
      [first]
        .concat(String(text || '').split(/[,;\n]+/))
        .map((t) =>
          String(t || '')
            .trim()
            .toLowerCase()
            .replace(/^#/, '')
            .slice(0, 24)
        )
        .filter(Boolean)
    ),
  ].slice(0, 6);
// the record to share (without uid, counters and dates: added when it is written)
export function recordFor(q, f) {
  const groove = String(q).replace(/^\?/, '');
  const tempo = +((groove.match(/(?:^|&)Tempo=(\d+)/) || [])[1] || 80);
  const title = String(f.title || '')
    .trim()
    .slice(0, 80);
  return {
    type: 'item',
    kind: 'groove',
    instrument: 'drums',
    item: { kind: 'groove', name: title, groove, bpm: tempo },
    title,
    desc: String(f.desc || '')
      .trim()
      .slice(0, 1000),
    level: LEVELS.includes(f.level) ? f.level : 'medium',
    tags: tagsFrom(f.tags, f.fill ? 'fill' : 'groove').filter(
      (t, i) => i === 0 || (t !== 'groove' && t !== 'fill')
    ),
    author: String(f.author || '')
      .trim()
      .slice(0, 40),
    shelf: 'new',
  };
}

// ---------------- Firebase (Practime's project, as a second app next to Drumsheet's own) ----------------
let A, F, auth, db;
let starting = null;
function init() {
  if (!starting)
    starting = (async () => {
      const appMod = await import(BASE + 'firebase-app.js');
      A = await import(BASE + 'firebase-auth.js');
      F = await import(BASE + 'firebase-firestore.js');
      const app = appMod.initializeApp(PRACTIME, 'practime');
      auth = A.getAuth(app);
      db = F.getFirestore(app);
      // testing on this computer against the Firebase emulators (Practime's repo: firebase emulators:start)
      let emu = '';
      try {
        emu = /^(localhost|127\.0\.0\.1)$/.test(location.hostname)
          ? localStorage.getItem('benLibEmulator') || ''
          : '';
      } catch (e) {
        /* ignore */
      }
      if (emu) {
        F.connectFirestoreEmulator(db, '127.0.0.1', 8080);
        A.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
      }
      await auth.authStateReady();
      A.onAuthStateChanged(auth, (u) => {
        try {
          if (u) localStorage.setItem('benLibSignedIn', '1');
          else localStorage.removeItem('benLibSignedIn');
        } catch (e) {
          /* ignore */
        }
        if (dlg) render();
        if (dlg && items !== null) refresh(); // signed in or out: other queries are allowed
      });
    })().catch((e) => {
      starting = null;
      throw e;
    });
  return starting;
}
const me = () => (auth && auth.currentUser) || null;
const isOwner = () => !!me() && String(me().email || '').toLowerCase() === OWNER;

// Drumsheet's Google sign-in, passed on (js/account.js): the same Google account, signed in here too.
// Needs Drumsheet's OAuth client id on the safelist of Practime's Google sign-in (Firebase console); without
// it this fails quietly and the Library asks for its own sign-in.
export async function linkGoogle(idToken, accessToken) {
  try {
    await init();
    if (me()) return;
    await A.signInWithCredential(
      auth,
      A.GoogleAuthProvider.credential(idToken || null, accessToken || null)
    );
  } catch (e) {
    console.warn('Library sign-in:', e && (e.code || e.message));
  }
}
// signing out of Drumsheet signs out of the Library too
export async function signOut() {
  let was = false;
  try {
    was = localStorage.getItem('benLibSignedIn') === '1';
  } catch (e) {
    /* ignore */
  }
  if (!was && !auth) return;
  await init();
  await A.signOut(auth);
}
// called straight from a click (no await before the popup, or the browser blocks it)
function signInHere() {
  const p = new A.GoogleAuthProvider();
  p.setCustomParameters({ prompt: 'select_account' });
  return A.signInWithPopup(auth, p).catch((e) => {
    if (e && (e.code === 'auth/popup-closed-by-user' || e.code === 'auth/cancelled-popup-request'))
      return;
    note('Sign-in failed: ' + (e.code || e.message), true);
  });
}

const col = () => F.collection(db, 'library');
const ref = (id, ...more) => F.doc(db, 'library', id, ...more);
async function loadAll() {
  // The rules only allow queries they can prove: everything not hidden (for anyone, once the library is open),
  // plus your own when signed in (also when hidden after reports, so you see what happened).
  const qs = [F.query(col(), F.where('hidden', '==', false))];
  if (me()) qs.push(F.query(col(), F.where('uid', '==', me().uid)));
  const byId = {};
  for (const q of qs)
    (await F.getDocs(q)).forEach((d) => (byId[d.id] = Object.assign({ id: d.id }, d.data())));
  return Object.values(byId).filter(isDrumGroove).map(inEnglish);
}
async function isOpen() {
  try {
    const d = await F.getDoc(F.doc(db, 'libraryConfig', 'main'));
    return d.exists() && !!d.data().open;
  } catch (e) {
    return false;
  }
}

// ---------------- the dialog ----------------
let dlg = null;
let items = null; // null = loading
let openNow = null; // is the library open for everyone yet
let loadError = '';
const view = { sort: 'best', what: 'all', level: '', q: '', sharing: false, limit: 0 };
const PAGE = 60; // rows drawn at a time: "Show more" adds the next ones
const voted = {}; // id -> your vote ('up' | 'down' | null), once known
const form = { title: '', fill: false, level: 'medium', desc: '', tags: '', author: '' };

function esc(t) {
  return String(t).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );
}
function note(msg, isError) {
  if (!dlg) return;
  const box = dlg.querySelector('.ben-lib-note');
  box.textContent = msg || '';
  box.className = 'ben-lib-note ben-my-msg' + (isError ? ' ben-my-err' : '');
  if (msg && !isError)
    setTimeout(() => {
      if (box.textContent === msg) box.textContent = '';
    }, 3000);
}
function currentQuery() {
  const gw = window.myGrooveWriter;
  return String(
    (gw && gw.currentGrooveQuery && gw.currentGrooveQuery()) || location.search || ''
  )
    .replace(/^\?/, '')
    .replace(/%7C/gi, '|');
}

function build() {
  dlg = document.createElement('div');
  dlg.id = 'benLibraryDialog';
  dlg.innerHTML =
    '<div class="ben-dlg-card ben-my-card ben-lib-card" role="dialog" aria-label="Library">' +
    '<div class="ben-dlg-title"><i class="fa fa-book"></i> Library</div>' +
    '<div class="ben-lib-body"></div>' +
    '<div class="ben-lib-note"></div>' +
    '<div class="ben-dlg-buttons ben-my-foot"><button class="ben-lib-sharebtn"><i class="fa fa-share"></i> Share this groove</button>' +
    '<span style="flex:1"></span><button class="ben-dlg-cancel">Close</button></div></div>';
  document.body.appendChild(dlg);
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) close();
  });
  dlg.querySelector('.ben-dlg-cancel').onclick = close;
  dlg.querySelector('.ben-lib-sharebtn').onclick = () => {
    view.sharing = !view.sharing;
    if (view.sharing) startShare();
    render();
  };
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && dlg && dlg.style.display === 'flex') close();
  });
}
function close() {
  dlg.style.display = 'none';
  stopPlaying();
  toCache(); // with your votes, shares and removals since loading
}

export async function open_() {
  if (!dlg) build();
  dlg.style.display = 'flex';
  render();
  try {
    await init();
  } catch (e) {
    loadError = 'Could not load the library. No internet?';
    return render();
  }
  await refresh();
}
export { open_ as open };

// The list is kept on this device (localStorage) for FRESH_MS: opening the Library again shows it at once and
// reads Firestore only when it is older than that, or after you sign in or out (your own items are part of it).
const CACHE_KEY = 'benLibraryCache';
const FRESH_MS = 5 * 60 * 1000;
let loadedAt = 0;
let loadedFor = null; // the uid the list was loaded for ('' signed out)
function fromCache() {
  try {
    const c = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
    if (c && Array.isArray(c.items) && c.uid === (me() ? me().uid : '')) {
      items = c.items;
      loadedAt = c.at || 0;
      loadedFor = c.uid;
      openNow = c.open;
    }
  } catch (e) {
    // no cache (private mode, damaged): load as usual
  }
}
function toCache() {
  try {
    if (items && loadedFor !== null)
      localStorage.setItem(
        CACHE_KEY,
        JSON.stringify({ at: loadedAt, uid: loadedFor, open: openNow, items })
      );
  } catch (e) {
    // too big or not allowed: it just loads again next time
  }
}
async function refresh() {
  const uid = me() ? me().uid : '';
  if (!items) fromCache();
  if (items && loadedFor === uid && Date.now() - loadedAt < FRESH_MS) return render();
  loadError = '';
  render();
  try {
    openNow = await isOpen();
    items = await loadAll();
    loadedAt = Date.now();
    loadedFor = uid;
    toCache();
  } catch (e) {
    items = items || [];
    loadError = 'Could not load the library: ' + (e.code || e.message);
  }
  render();
}

function render() {
  if (!dlg) return;
  const body = dlg.querySelector('.ben-lib-body');
  const shareBtn = dlg.querySelector('.ben-lib-sharebtn');
  const visible = openNow || isOwner();
  shareBtn.style.display = visible ? '' : 'none';
  shareBtn.innerHTML = view.sharing
    ? '<i class="fa fa-list"></i> Back to the list'
    : editing
      ? '<i class="fa fa-pencil"></i> Save your changes'
      : '<i class="fa fa-share"></i> Share this groove';
  if (view.sharing && visible) return renderShare(body);
  if (loadError)
    return (body.innerHTML = '<div class="ben-my-empty ben-my-err">' + esc(loadError) + '</div>');
  if (items === null || openNow === null)
    return (body.innerHTML = '<div class="ben-my-empty">Loading…</div>');
  if (!visible)
    return (body.innerHTML =
      '<div class="ben-my-empty">The library opens soon: grooves and fills shared by drummers, for everyone.</div>');

  const words = view.q.trim().toLowerCase();
  const match = (x) =>
    (view.what === 'all' || (view.what === 'fill') === isFill(x)) &&
    (!view.level || levelOf(x) === view.level) &&
    (!words ||
      (x.title + ' ' + (x.tags || []).join(' ') + ' ' + (x.desc || '') + ' ' + (x.author || ''))
        .toLowerCase()
        .includes(words));
  const shown = items
    .filter(match)
    .sort(view.sort === 'new' ? (a, b) => (b.created || 0) - (a.created || 0) : byBest);
  const limit = view.limit || PAGE;
  const oldList = body.querySelector('.ben-lib-list');
  const scrolled = oldList ? oldList.scrollTop : 0; // kept: a vote or ▶ redraws the list
  const seg = (name, opts, cur) =>
    '<span class="ben-lib-seg" data-seg="' +
    name +
    '">' +
    opts
      .map(
        ([k, t]) =>
          '<button data-v="' + k + '"' + (cur === k ? ' class="on"' : '') + '>' + t + '</button>'
      )
      .join('') +
    '</span>';
  body.innerHTML =
    '<div class="ben-lib-intro">Grooves and fills shared by drummers. Load one to play it or make it your own. ' +
    'Also in <a href="https://practime.app/en/library/" target="_blank" rel="noopener">Practime</a>, each with its own page to practise it.' +
    (openNow ? '' : ' <b>Only you see this until you open the library in Practime.</b>') +
    '</div>' +
    '<div class="ben-lib-bar">' +
    seg(
      'sort',
      [
        ['best', 'Best first'],
        ['new', 'Newest first'],
      ],
      view.sort
    ) +
    seg(
      'what',
      [
        ['all', 'All'],
        ['groove', 'Grooves'],
        ['fill', 'Fills'],
      ],
      view.what
    ) +
    '</div>' +
    '<div class="ben-lib-find"><select class="ben-my-name ben-lib-level" aria-label="Level">' +
    [['', 'Any level']]
      .concat(LEVELS.map((k) => [k, LEVEL_NAMES[k]]))
      .map(
        ([k, t]) =>
          '<option value="' +
          k +
          '"' +
          (view.level === k ? ' selected' : '') +
          '>' +
          t +
          '</option>'
      )
      .join('') +
    '</select>' +
    '<input type="search" class="ben-my-name ben-lib-q" placeholder="Search: rock, shuffle, 16ths…" value="' +
    esc(view.q) +
    '"></div>' +
    '<div class="ben-my-list ben-lib-list">' +
    (shown.length
      ? shown.slice(0, limit).map(row).join('') +
        (shown.length > limit
          ? '<button class="ben-lib-more">Show more (' + (shown.length - limit) + ')</button>'
          : '')
      : '<div class="ben-my-empty">Nothing here yet. Share yours!</div>') +
    '</div>' +
    (shown.length
      ? '<div class="ben-my-where">Proven comes first: picked by a teacher, or ' +
        PROVEN_AT +
        ' more 👍 than 👎.</div>'
      : '');
  const list = body.querySelector('.ben-lib-list');
  list.scrollTop = scrolled;
  // another sort, filter or search: back to the top and the first PAGE rows
  const newView = () => {
    view.limit = 0;
    list.scrollTop = 0;
  };
  const more = body.querySelector('.ben-lib-more');
  if (more)
    more.onclick = () => {
      view.limit = limit + PAGE;
      render();
    };
  body.querySelectorAll('.ben-lib-seg button').forEach((b) => {
    b.onclick = () => {
      view[b.parentNode.dataset.seg] = b.dataset.v;
      newView();
      render();
    };
  });
  body.querySelector('.ben-lib-level').onchange = (e) => {
    view.level = e.target.value;
    newView();
    render();
  };
  const q = body.querySelector('.ben-lib-q');
  q.oninput = () => {
    view.q = q.value;
    newView();
    const pos = q.selectionStart;
    render();
    const q2 = dlg.querySelector('.ben-lib-q');
    q2.focus();
    q2.setSelectionRange(pos, pos);
  };
  watchPreviews(body.querySelector('.ben-lib-list'));
  body.querySelectorAll('.ben-my-item').forEach((r) => {
    const x = items.find((y) => y.id === r.dataset.id);
    r.querySelector('.ben-my-load').onclick = () => {
      if (editing) stopEditing(); // another groove in the editor: no longer changing that one
      load(x);
    };
    r.querySelector('.ben-lib-play').onclick = () => togglePlay(x);
    r.querySelectorAll('.ben-lib-thumb').forEach((b) => (b.onclick = () => thumb(x, b.dataset.v)));
    const ed = r.querySelector('.ben-lib-edit');
    if (ed) ed.onclick = () => editItem(x);
    const d = r.querySelector('.ben-my-del');
    if (d) d.onclick = () => removeItem(x);
    const f = r.querySelector('.ben-lib-flag');
    if (f) f.onclick = () => reportItem(x);
  });
}
function row(x) {
  const mine = !!me() && x.uid === me().uid;
  const meta = [
    isFill(x) ? 'Fill' : 'Groove',
    barsOf(x.item.groove) + (barsOf(x.item.groove) === 1 ? ' bar' : ' bars'),
    LEVEL_NAMES[levelOf(x)],
  ];
  if (x.author) meta.push('by ' + x.author);
  if (isHidden(x)) meta.push('hidden after reports');
  const v = voted[x.id];
  const thumbBtn = (k, sym, label, n) =>
    '<button class="ben-lib-thumb' +
    (v === k ? ' on' : '') +
    '" data-v="' +
    k +
    '" title="' +
    label +
    '"' +
    (v === k ? ' aria-pressed="true"' : '') +
    '>' +
    sym +
    ' ' +
    n +
    '</button>';
  return (
    '<div class="ben-my-item" data-id="' +
    esc(x.id) +
    '">' +
    '<button class="ben-lib-play' +
    (playingId === x.id ? ' on' : '') +
    '" title="' +
    (playingId === x.id ? 'Stop' : 'Listen') +
    '" aria-label="' +
    (playingId === x.id ? 'Stop' : 'Listen') +
    '"><i class="fa fa-' +
    (playingId === x.id ? 'stop' : 'play') +
    '"></i></button>' +
    '<button class="ben-my-load" title="' +
    esc(x.desc || 'Load this groove') +
    '">' +
    (isProven(x) ? '<span class="ben-lib-proven">Proven</span>' : '') +
    esc(x.title) +
    '<small>' +
    esc(meta.join(' · ')) +
    '</small>' +
    '<span class="ben-lib-prev" data-id="' +
    esc(x.id) +
    '">' +
    (previews.get(x.id) || '') +
    '</span></button>' +
    (mine
      ? '<span class="ben-lib-count" title="What others thought of it">👍 ' +
        (x.helped || 0) +
        ' · 👎 ' +
        (x.down || 0) +
        '</span>' +
        '<button class="ben-lib-edit" title="Change it: open it in the editor, then save it here again"><i class="fa fa-pencil"></i></button>' +
        '<button class="ben-my-del" title="Take out of the library"><i class="fa fa-trash"></i></button>'
      : thumbBtn('up', '👍', 'Good', x.helped || 0) +
        thumbBtn('down', '👎', 'Not good', x.down || 0) +
        '<button class="ben-lib-flag" title="Report (copied, offensive, not a groove…)"><i class="fa fa-flag-o"></i></button>') +
    '</div>'
  );
}

// ---------------- a small strip of sheet music per row, and ▶ to hear it ----------------
// Drawn with the editor's own notation code (a separate GrooveUtils, so the editor's sheet is untouched), only once a
// row scrolls into view, and kept per item so votes and filters don't draw it again. About 1 ms and 5 KB each.
const previews = new Map(); // id -> svg
let watcher = null;
function previewSvg(x) {
  if (!previews.has(x.id))
    previews.set(x.id, window.GrooveUtils ? drawPreview(window.GrooveUtils, x.item.groove) : '');
  return previews.get(x.id);
}
function watchPreviews(list) {
  if (watcher) watcher.disconnect();
  if (!list) return;
  const draw = (el) => {
    const x = items && items.find((y) => y.id === el.dataset.id);
    if (x && !el.innerHTML) el.innerHTML = previewSvg(x);
  };
  if (!('IntersectionObserver' in window))
    return list.querySelectorAll('.ben-lib-prev').forEach(draw);
  watcher = new IntersectionObserver(
    (seen) =>
      seen.forEach((e) => {
        if (!e.isIntersecting) return;
        draw(e.target);
        watcher.unobserve(e.target);
      }),
    { root: list, rootMargin: '200px 0px' }
  );
  list.querySelectorAll('.ben-lib-prev').forEach((el) => {
    if (!el.innerHTML) watcher.observe(el);
  });
}

// ▶ plays a groove without loading it: its own hidden player (a second GrooveUtils), one at a time. The editor's
// playback is stopped first (they share one MIDI player), and closing the Library or loading a groove stops it.
let player = null;
let playingId = null;
function stopPlaying() {
  if (player) player.stop();
  if (playingId === null) return;
  playingId = null;
  render();
}
function togglePlay(x) {
  if (playingId === x.id) return stopPlaying();
  if (!window.GrooveUtils) return;
  try {
    const editor = window.myGrooveWriter && window.myGrooveWriter.myGrooveUtils;
    if (editor) editor.stopMIDI_playback(); // also when paused: else its resume would play this groove
    player = player || hiddenPlayer(window.GrooveUtils);
    player.play(x.item.groove);
    playingId = x.id;
    window.benCount && window.benCount('library-listen');
  } catch (e) {
    playingId = null;
    note('Could not play it: ' + e.message, true);
  }
  render();
}

function load(x) {
  const q = String(x.item.groove).replace(/^\?/, '');
  if (!isGrooveQuery(q) || !window.myGrooveWriter) return;
  stopPlaying();
  window.myGrooveWriter.loadNewGroove('?' + q);
  window.benCount && window.benCount('library-load');
  close();
}

// not signed in yet: the Google sign-in first (one click; started from the click itself, so no popup blocker), then do it
function signInThen(fn) {
  if (me()) return false;
  signInHere().then(() => {
    if (me()) fn();
  });
  return true;
}
// 👍 / 👎: tap again to take it back, the other one to switch (as in Practime's core/library.js: the vote and both
// counters in one transaction; the vote that makes the score PROVEN_AT also puts it on Proven)
const busy = new Set(); // ids with a vote on its way: a second tap waits for it
async function thumb(x, k) {
  if (signInThen(() => thumb(x, k))) return;
  if (busy.has(x.id)) return;
  busy.add(x.id);
  try {
    if (!(x.id in voted)) {
      const d = await F.getDoc(ref(x.id, 'votes', me().uid));
      voted[x.id] = d.exists() ? d.data().v || 'up' : null;
    }
    // the vote you want: tapping your own vote again takes it back
    const next = voted[x.id] === k ? null : k;
    // your vote before is read in the transaction itself, not taken from this page (another device or tab may have
    // changed it); nothing is written when it already is what you want
    const now = await F.runTransaction(db, async (t) => {
      const mineRef = ref(x.id, 'votes', me().uid);
      const [item, mineNow] = await Promise.all([t.get(ref(x.id)), t.get(mineRef)]);
      const cur = item.data();
      const prev = mineNow.exists() ? mineNow.data().v || 'up' : null;
      const out = { helped: cur.helped || 0, down: cur.down || 0, shelf: cur.shelf, vote: prev };
      if (prev === next) return out;
      const d = voteDelta(prev, next);
      const patch = {};
      out.helped += d.helped;
      out.down += d.down;
      out.vote = next;
      if (d.helped) patch.helped = out.helped;
      if (d.down) patch.down = out.down;
      if (out.helped - out.down >= PROVEN_AT && cur.shelf !== 'proven')
        patch.shelf = out.shelf = 'proven';
      if (next) t.set(mineRef, { created: Date.now(), v: next });
      else t.delete(mineRef);
      t.update(ref(x.id), patch);
      return out;
    });
    voted[x.id] = now.vote;
    delete now.vote;
    Object.assign(x, now);
    note(next ? 'Thanks! That helps others find the good ones.' : 'Vote taken back');
    render();
  } catch (e) {
    note('Could not save: ' + (e.code || e.message), true);
  } finally {
    busy.delete(x.id);
  }
}
async function reportItem(x) {
  if (signInThen(() => reportItem(x))) return;
  const reason = prompt(
    'Why report "' + x.title + '"? (e.g. not a groove, copied from someone else, offensive)'
  );
  if (reason === null) return;
  try {
    // as in Practime: the report that makes HIDE_AT also hides it (a transaction, so the count is fresh)
    await F.runTransaction(db, async (t) => {
      const reports = ((await t.get(ref(x.id))).data().reports || 0) + 1;
      t.set(ref(x.id, 'reports', me().uid), {
        reason: String(reason).slice(0, 300),
        at: Date.now(),
      });
      t.update(ref(x.id), { reports, hidden: reports >= HIDE_AT });
    });
    note('Thanks, reported. After a few reports it is hidden until it has been checked.');
  } catch (e) {
    note(
      e.code === 'permission-denied'
        ? 'You already reported this one.'
        : 'Could not report: ' + (e.code || e.message),
      true
    );
  }
}
async function removeItem(x) {
  if (
    !confirm(
      'Take "' + x.title + '" out of the library? Whoever already loaded it keeps their copy.'
    )
  )
    return;
  try {
    await F.deleteDoc(ref(x.id));
    items = items.filter((y) => y.id !== x.id);
    note('Taken out of the library');
    render();
  } catch (e) {
    note('Could not delete: ' + (e.code || e.message), true);
  }
}

// ---------------- changing your own ----------------
// ✏️ on your own groove: it opens in the editor and a bar at the top says you're changing it. "Save in the library"
// opens the Share form filled in with it; saving overwrites the same item (its id, 👍/👎 and links stay).
// Most grooves in the library have translations (i18n, set by the owner in Practime); here you see and change the
// English one, the original words stay. The other languages: 🌐 Vertalingen in Practime.
let editing = null; // { id }: the library groove open in the editor to change
function editItem(x) {
  if (signInThen(() => editItem(x))) return;
  editing = { id: x.id };
  Object.assign(form, {
    title: x.title,
    desc: x.desc || '',
    tags: (x.tags || []).filter((t) => t !== 'groove' && t !== 'fill').join(', '),
    level: LEVELS.includes(x.level) ? x.level : 'medium',
    fill: isFill(x),
    author: x.author || '',
  });
  load(x); // into the editor, closes the Library
  editBar(x.title);
}
function editBar(title) {
  let bar = document.getElementById('benLibEditBar');
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'benLibEditBar';
    document.body.appendChild(bar);
  }
  bar.innerHTML =
    '<i class="fa fa-pencil"></i><span>Changing <b>' +
    esc(title) +
    '</b> from the library</span>' +
    '<button class="ben-lib-editsave">Save in the library</button>' +
    '<button class="ben-lib-editstop" title="Stop: the library keeps it as it was" aria-label="Stop changing">✕</button>';
  bar.querySelector('.ben-lib-editsave').onclick = () => {
    view.sharing = true;
    open_();
  };
  bar.querySelector('.ben-lib-editstop').onclick = stopEditing;
}
function stopEditing() {
  editing = null;
  Object.assign(form, { title: '', desc: '', tags: '' });
  const bar = document.getElementById('benLibEditBar');
  if (bar) bar.remove();
  if (dlg && dlg.style.display === 'flex') render();
}
async function saveEdit(q, btn) {
  const x = (items || []).find((y) => y.id === editing.id);
  if (!x) return note('It is no longer in the library.', true);
  const rec = recordFor(q, form);
  const patch = {
    level: rec.level,
    tags: rec.tags,
    author: rec.author,
    item: Object.assign({}, x.item, { groove: rec.item.groove, bpm: rec.item.bpm }),
    updated: Date.now(),
  };
  const en = x.i18n && x.i18n.en;
  // translated: the English words change, the original ones stay (only the owner may change translations)
  const i18n =
    en && isOwner()
      ? Object.assign({}, x.i18n, { en: { title: rec.title, desc: rec.desc } })
      : null;
  if (!i18n) Object.assign(patch, { title: rec.title, desc: rec.desc });
  await F.updateDoc(ref(x.id), patch);
  if (i18n) await F.updateDoc(ref(x.id), { i18n });
  Object.assign(x, patch, { title: rec.title, desc: rec.desc }, i18n ? { i18n } : {});
  const others = Object.keys(x.i18n || {}).filter((l) => l !== 'en').length;
  stopEditing();
  view.sharing = false;
  btn.disabled = false;
  render();
  note(
    'Saved.' +
      (i18n && others
        ? ' Other languages may need the same change: 🌐 Vertalingen in Practime.'
        : '')
  );
}

// ---------------- sharing ----------------
const SHARES_A_DAY = 10; // as in Practime's firestore.rules (libraryQuota)
let sharedToday = 0;
function startShare() {
  const t = ((document.getElementById('tuneTitle') || {}).value || '').trim();
  if (!form.title) form.title = t;
}
function renderShare(body) {
  const q = currentQuery();
  const bars = barsOf(q);
  const u = me();
  const seg = (name, opts, cur) =>
    '<span class="ben-lib-seg" data-f="' +
    name +
    '">' +
    opts
      .map(
        ([k, t]) =>
          '<button type="button" data-v="' +
          k +
          '"' +
          (String(cur) === k ? ' class="on"' : '') +
          '>' +
          t +
          '</button>'
      )
      .join('') +
    '</span>';
  body.innerHTML =
    (editing
      ? '<div class="ben-lib-intro">Save the groove that is open now over the one in the library. ' +
        'Its 👍 and 👎 and links stay. <button type="button" class="ben-lib-editcancel">Stop changing it</button></div>'
      : '<div class="ben-lib-intro">Share the groove that is open now. Everyone can find it, load it and change their own copy. ' +
        'Only share what you wrote yourself.</div>') +
    (bars > MAX_BARS
      ? '<div class="ben-my-empty ben-my-err">The library takes grooves of at most ' +
        MAX_BARS +
        ' bars. This one has ' +
        bars +
        '.</div>'
      : '') +
    '<div class="ben-my-account ben-lib-acct">' +
    (u
      ? '<div class="ben-my-row"><span class="ben-my-who"><i class="fa fa-user-circle"></i> Sharing as ' +
        esc(u.email || u.displayName || '') +
        '</span>' +
        '<button type="button" class="ben-lib-signout">Sign out</button></div>'
      : '<div class="ben-my-row"><button type="button" class="ben-my-signin ben-lib-signin"><span class="ben-g">G</span> Sign in with Google to share</button></div>' +
        '<span class="ben-my-why">Only so what you share has your name on it and you can take it back. ' +
        'This uses Practime\'s sign-in (the library lives there). <a href="../privacy.html#library" target="_blank">Privacy</a></span>') +
    '</div>' +
    '<form class="ben-lib-form"' +
    (u && bars <= MAX_BARS ? '' : ' hidden') +
    '>' +
    '<label><span>Title</span><input class="ben-my-name" name="title" maxlength="80" required minlength="3" placeholder="e.g. Funky 16th groove, Tom fill around the kit" value="' +
    esc(form.title) +
    '"></label>' +
    '<div class="ben-lib-row"><span>What is it?</span>' +
    seg(
      'fill',
      [
        ['false', 'Groove'],
        ['true', 'Fill'],
      ],
      form.fill
    ) +
    '</div>' +
    '<div class="ben-lib-row"><span>Level</span>' +
    seg(
      'level',
      LEVELS.map((k) => [k, LEVEL_NAMES[k]]),
      form.level
    ) +
    '</div>' +
    '<label><span>Why it works <small>(optional)</small></span><textarea class="ben-my-name" name="desc" rows="2" maxlength="1000" placeholder="What is it good for? A tip for practising it?">' +
    esc(form.desc) +
    '</textarea></label>' +
    '<label><span>Tags <small>(optional, with commas)</small></span><input class="ben-my-name" name="tags" placeholder="e.g. rock, funk, ghost notes" value="' +
    esc(form.tags) +
    '"></label>' +
    '<label><span>Your first name <small>(optional, shown with it)</small></span><input class="ben-my-name" name="author" maxlength="40" value="' +
    esc(form.author || (u && u.displayName ? u.displayName.split(' ')[0] : '')) +
    '"></label>' +
    '<button type="submit" class="ben-my-savebtn">' +
    (editing ? 'Save changes' : 'Share in the library') +
    '</button>' +
    '</form>';
  const f = body.querySelector('.ben-lib-form');
  const field = (k) => f.elements.namedItem(k); // not f.title: that is the form's own title attribute
  ['title', 'desc', 'tags', 'author'].forEach(
    (k) => (field(k).oninput = () => (form[k] = field(k).value))
  );
  form.author = field('author').value;
  body.querySelectorAll('.ben-lib-seg button').forEach((b) => {
    b.onclick = () => {
      const k = b.parentNode.dataset.f;
      form[k] = k === 'fill' ? b.dataset.v === 'true' : b.dataset.v;
      render();
    };
  });
  const ec = body.querySelector('.ben-lib-editcancel');
  if (ec)
    ec.onclick = () => {
      view.sharing = false;
      stopEditing();
    };
  const si = body.querySelector('.ben-lib-signin');
  if (si) si.onclick = signInHere;
  const so = body.querySelector('.ben-lib-signout');
  if (so) so.onclick = () => A.signOut(auth);
  f.onsubmit = async (e) => {
    e.preventDefault();
    if (!me()) return;
    if (form.title.trim().length < 3) return note('A title of at least 3 letters', true);
    if (!isGrooveQuery(q) || bars > MAX_BARS) return note('This groove cannot be shared.', true);
    const btn = f.querySelector('button[type=submit]');
    btn.disabled = true;
    if (editing)
      return saveEdit(q, btn).catch((err) => {
        btn.disabled = false;
        note('Could not save: ' + (err.code || err.message), true);
      });
    try {
      const r = F.doc(col());
      const rec = recordFor(q, form);
      Object.assign(rec, {
        uid: me().uid,
        helped: 0,
        fit: { easy: 0, right: 0, hard: 0 },
        reports: 0,
        hidden: false,
        created: Date.now(),
        updated: Date.now(),
      });
      // counted in libraryQuota/<you> in the same write: Practime's rules allow SHARES_A_DAY a day
      const quota = F.doc(db, 'libraryQuota', me().uid);
      const day = Math.floor(Date.now() / 86400000);
      try {
        await F.runTransaction(db, async (t) => {
          const was = await t.get(quota);
          sharedToday = (was.exists() && was.data().day === day ? was.data().n : 0) + 1;
          t.set(r, rec);
          t.set(quota, { day, n: sharedToday });
        });
      } catch (err) {
        if (err.code === 'permission-denied' && sharedToday > SHARES_A_DAY) {
          btn.disabled = false;
          return note(
            'You already shared ' + SHARES_A_DAY + ' grooves today. You can share again tomorrow.',
            true
          );
        }
        throw err;
      }
      items = (items || []).concat([Object.assign({ id: r.id }, rec)]);
      Object.assign(form, { title: '', desc: '', tags: '' });
      view.sharing = false;
      view.sort = 'new'; // so your groove shows at the top
      window.benCount && window.benCount('library-share');
      render();
      note('Shared! Thank you.');
    } catch (err) {
      btn.disabled = false;
      note('Could not share: ' + (err.code || err.message), true);
    }
  };
}

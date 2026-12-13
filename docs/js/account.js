// Drumsheet: optional accounts (Google sign-in) with grooves saved online (Firebase Firestore, EU).
// This module is only loaded when someone signs in, or was signed in before, so visitors
// without an account make no requests to Google at all.
import { firebaseConfig } from './firebase-config.js?v=1797182828';

const V = '11.0.2';
const BASE = 'https://www.gstatic.com/firebasejs/' + V + '/';

let app, auth, db, A, F;
let currentUser = null;
const listeners = [];

export function isConfigured() {
  return !!(firebaseConfig && firebaseConfig.apiKey);
}

// started once, even when several parts of the page ask at the same time
let starting = null;
function init() {
  if (!starting)
    starting = start().catch((e) => {
      starting = null;
      throw e;
    });
  return starting;
}

async function start() {
  if (!isConfigured()) throw new Error('Accounts are not set up yet.');
  const appMod = await import(BASE + 'firebase-app.js');
  A = await import(BASE + 'firebase-auth.js');
  F = await import(BASE + 'firebase-firestore.js');
  app = appMod.initializeApp(firebaseConfig);
  auth = A.getAuth(app);
  db = F.getFirestore(app);
  await new Promise((resolve) => {
    let first = true;
    A.onAuthStateChanged(auth, (u) => {
      currentUser = u;
      try {
        if (u) localStorage.setItem('benSignedIn', '1');
        else localStorage.removeItem('benSignedIn');
      } catch (e) {
        /* ignore */
      }
      listeners.forEach((fn) => fn(u));
      // other parts of the page (the Suggestions badge) listen for this without loading this module
      window.dispatchEvent(new CustomEvent('benaccount'));
      if (first) {
        first = false;
        resolve();
      }
    });
  });
}

// start quietly if this browser was signed in last time
export async function restore() {
  let was = false;
  try {
    was = localStorage.getItem('benSignedIn') === '1';
  } catch (e) {
    /* ignore */
  }
  if (!was || !isConfigured()) return null;
  try {
    await init();
  } catch (e) {
    console.warn('Drumsheet account:', e);
  }
  return currentUser;
}

export function user() {
  return currentUser;
}

export function onChange(fn) {
  listeners.push(fn);
}

export async function signIn() {
  await init();
  const provider = new A.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    const result = await A.signInWithPopup(auth, provider);
    passOnToLibrary(result);
  } catch (e) {
    if (e && e.code === 'auth/popup-blocked') {
      await A.signInWithRedirect(auth, provider);
      return null;
    }
    if (e && (e.code === 'auth/popup-closed-by-user' || e.code === 'auth/cancelled-popup-request')) return null;
    throw e;
  }
  return currentUser;
}

// --- email + password accounts (Firebase stores only a secure hash; nobody can read passwords) ---
export async function signUpEmail(email, password) {
  await init();
  const cred = await A.createUserWithEmailAndPassword(auth, email, password);
  try {
    await A.sendEmailVerification(cred.user);
  } catch (e) {
    /* not fatal */
  }
  return cred.user;
}

export async function signInEmail(email, password) {
  await init();
  const cred = await A.signInWithEmailAndPassword(auth, email, password);
  return cred.user;
}

export async function resetPassword(email) {
  await init();
  await A.sendPasswordResetEmail(auth, email);
}

export async function resendVerification() {
  if (currentUser) await A.sendEmailVerification(currentUser);
}

export async function reloadUser() {
  if (currentUser) await currentUser.reload();
  return auth && auth.currentUser;
}

// which way this user signs in: 'password' or 'google.com'
export function method() {
  if (!currentUser) return null;
  const p = currentUser.providerData.map((x) => x.providerId);
  return p.includes('password') ? 'password' : p[0] || null;
}

async function reauth(askPassword) {
  if (method() === 'password') {
    const pw = await askPassword('Enter your current password to confirm');
    if (!pw) throw new Error('Cancelled');
    await A.reauthenticateWithCredential(currentUser, A.EmailAuthProvider.credential(currentUser.email, pw));
  } else {
    await A.reauthenticateWithPopup(currentUser, new A.GoogleAuthProvider());
  }
}

export async function changePassword(currentPw, newPw) {
  await A.reauthenticateWithCredential(currentUser, A.EmailAuthProvider.credential(currentUser.email, currentPw));
  await A.updatePassword(currentUser, newPw);
}

// readable messages for the most common errors
export function message(e) {
  const c = (e && e.code) || '';
  const m = {
    'auth/invalid-credential': 'Wrong email or password.',
    'auth/wrong-password': 'Wrong password.',
    'auth/user-not-found': 'No account with this email.',
    'auth/email-already-in-use': 'There is already an account with this email. Sign in instead, or use "Forgot password".',
    'auth/invalid-email': 'That email address does not look right.',
    'auth/weak-password': 'Choose a longer password (at least 8 characters).',
    'auth/password-does-not-meet-requirements': 'Choose a stronger password (at least 8 characters).',
    'auth/too-many-requests': 'Too many attempts. Wait a few minutes and try again.',
    'auth/network-request-failed': 'No connection. Check your internet and try again.',
    'auth/requires-recent-login': 'Please sign in again and retry.',
    'auth/missing-password': 'Enter a password.',
  };
  return m[c] || (e && e.message) || String(e);
}

export async function signOut() {
  if (!auth) return;
  await A.signOut(auth);
  import('./library.js?v=1797182828')
    .then((m) => m.signOut())
    .catch(() => {});
}

// the Library (js/library.js) lives in Practime's Firebase project: the same Google sign-in, passed on, signs you
// in there too, so sharing a groove needs no second sign-in (fails quietly if that project doesn't accept it)
function passOnToLibrary(result) {
  try {
    const c = A.GoogleAuthProvider.credentialFromResult(result);
    if (c && (c.idToken || c.accessToken))
      import('./library.js?v=1797182828')
        .then((m) => m.linkGoogle(c.idToken, c.accessToken))
        .catch(() => {});
  } catch (e) {
    /* not fatal: the Library asks for its own sign-in */
  }
}

function grooveCol() {
  return F.collection(db, 'users', currentUser.uid, 'grooves');
}

export async function list() {
  const snap = await F.getDocs(grooveCol());
  const out = [];
  snap.forEach((d) => out.push(Object.assign({ id: d.id }, d.data())));
  out.sort((a, b) => (b.saved || 0) - (a.saved || 0));
  return out;
}

export async function save(item) {
  await F.setDoc(F.doc(grooveCol(), item.id), {
    name: String(item.name).slice(0, 80),
    q: String(item.q),
    saved: Math.floor(item.saved || Date.now()),
  });
}

export async function remove(id) {
  await F.deleteDoc(F.doc(grooveCol(), id));
}

// editor settings that follow the account: one small record, users/{uid}/settings/prefs
function prefsDoc() {
  return F.doc(db, 'users', currentUser.uid, 'settings', 'prefs');
}

// the saved settings, or null when there are none yet
export async function getPrefs() {
  const snap = await F.getDoc(prefsDoc());
  return snap.exists() ? snap.data() : null;
}

export async function savePrefs(prefs) {
  await F.setDoc(prefsDoc(), { snareTap: String(prefs.snareTap), updated: Date.now() });
}

// --- Suggestions board (js/suggestions.js). Anyone can read suggestions; signed-in users post
// (shown right away, at most MONTHLY_SUGGESTIONS a month) and upvote. Admins are listed in
// admins/{uid}, set by hand in the Firebase console. No names are stored with a suggestion or a vote.
function sugCol() {
  return F.collection(db, 'suggestions');
}
function sugDoc(id) {
  return F.doc(db, 'suggestions', id);
}
function voteDoc(id) {
  return F.doc(db, 'suggestions', id, 'votes', currentUser.uid);
}
// how many suggestions you posted this month: { month, count }, checked by the rules on every post
function limitDoc() {
  return F.doc(db, 'suggestLimits', currentUser.uid);
}
export const MONTHLY_SUGGESTIONS = 3;
// the month as one number, the same way the rules count it (UTC, months 1-12)
function monthNow() {
  const d = new Date();
  return d.getUTCFullYear() * 12 + d.getUTCMonth() + 1;
}
async function postedThisMonth() {
  const snap = await F.getDoc(limitDoc());
  const x = snap.exists() ? snap.data() : null;
  return x && x.month === monthNow() ? x.count || 0 : 0;
}

// how many more you may post this month (admins: no limit)
export async function suggestionsLeft() {
  if (!currentUser) return 0;
  if (await isAdmin()) return Infinity;
  return Math.max(0, MONTHLY_SUGGESTIONS - (await postedThisMonth()));
}

// load Firebase without signing in (only when someone opens the suggestions)
export async function connect() {
  await init();
  return currentUser;
}

let adminCache = { uid: null, yes: false };
export async function isAdmin() {
  if (!currentUser) return false;
  if (adminCache.uid !== currentUser.uid) {
    let yes = false;
    try {
      yes = (await F.getDoc(F.doc(db, 'admins', currentUser.uid))).exists();
    } catch (e) {
      yes = false;
    }
    adminCache = { uid: currentUser.uid, yes };
  }
  return adminCache.yes;
}

function sugFromSnap(d) {
  const x = d.data();
  return {
    id: d.id,
    title: x.title,
    body: x.body || '',
    status: x.status || 'open',
    approved: !!x.approved,
    votes: x.votes || 0,
    reply: x.reply || '',
    created: x.created && x.created.toMillis ? x.created.toMillis() : 0,
    mine: !!currentUser && x.uid === currentUser.uid,
    voted: false,
  };
}

// approved suggestions for everyone, plus your own waiting ones; an admin sees all
export async function listSuggestions() {
  const admin = await isAdmin();
  const queries = admin ? [sugCol()] : [F.query(sugCol(), F.where('approved', '==', true))];
  if (currentUser && !admin) queries.push(F.query(sugCol(), F.where('uid', '==', currentUser.uid)));
  const byId = new Map();
  for (const q of queries) {
    const snap = await F.getDocs(q);
    snap.forEach((d) => byId.set(d.id, sugFromSnap(d)));
  }
  const out = [...byId.values()];
  if (currentUser) {
    await Promise.all(
      out
        .filter((s) => s.approved)
        .map(async (s) => {
          s.voted = (await F.getDoc(voteDoc(s.id))).exists();
        })
    );
  }
  return out;
}

// for the badge on the Suggestions tab: when each approved suggestion was posted (to count the
// ones newer than your last look)
export async function approvedDates() {
  const snap = await F.getDocs(F.query(sugCol(), F.where('approved', '==', true)));
  const out = [];
  snap.forEach((d) => {
    const c = d.data().created;
    out.push(c && c.toMillis ? c.toMillis() : 0);
  });
  return out;
}

// posts right away; the suggestion and your monthly counter are written together, so the rules can
// refuse a 4th one in a month. Throws an error with code 'limit' when the month is used up.
export async function addSuggestion(title, body) {
  const admin = await isAdmin();
  const ref = F.doc(sugCol());
  const b = F.writeBatch(db);
  if (!admin) {
    const count = (await postedThisMonth()) + 1;
    if (count > MONTHLY_SUGGESTIONS) {
      throw Object.assign(new Error('Monthly suggestion limit reached'), { code: 'limit' });
    }
    b.set(limitDoc(), { month: monthNow(), count });
  }
  b.set(ref, {
    title: String(title).trim().slice(0, 120),
    body: String(body || '')
      .trim()
      .slice(0, 1000),
    uid: currentUser.uid,
    status: 'open',
    approved: true,
    votes: 0,
    reply: '',
    created: F.serverTimestamp(),
  });
  await b.commit();
  return ref.id;
}

// vote and the counter change together, so the count always matches the votes (the rules check it)
export async function setVote(id, on) {
  const b = F.writeBatch(db);
  if (on) b.set(voteDoc(id), { created: F.serverTimestamp() });
  else b.delete(voteDoc(id));
  b.update(sugDoc(id), { votes: F.increment(on ? 1 : -1) });
  await b.commit();
}

// admin: change status, reply, edit the text, or approve an older suggestion (from when they
// waited for approval)
export async function updateSuggestion(id, fields) {
  const ok = {};
  ['title', 'body', 'status', 'approved', 'reply'].forEach((k) => {
    if (k in fields) ok[k] = fields[k];
  });
  await F.updateDoc(sugDoc(id), ok);
}

// admin: any suggestion; others: only their own, while nobody voted for it
export async function deleteSuggestion(id) {
  await F.deleteDoc(sugDoc(id));
}

// on account deletion: take back your votes and remove your suggestions nobody else voted for
async function removeSuggestionData() {
  const all = await listSuggestions();
  for (const s of all) {
    if (s.voted) {
      await setVote(s.id, false);
      s.votes--;
    }
    if (s.mine && (!s.approved || s.votes === 0)) await deleteSuggestion(s.id);
  }
}

// delete all grooves and settings, then the account itself (Google asks to confirm if the sign-in is old)
export async function deleteAccount(askPassword) {
  if (!currentUser) return;
  // confirm who it is first, so grooves are never deleted while the account stays
  await reauth(askPassword);
  const items = await list();
  for (const g of items) await remove(g.id);
  try {
    await F.deleteDoc(prefsDoc());
  } catch (e) {
    // no settings record (or rules without settings yet): nothing to delete
  }
  try {
    await removeSuggestionData();
  } catch (e) {
    // suggestions not set up (rules not deployed yet): nothing to remove
  }
  await A.deleteUser(auth.currentUser);
}

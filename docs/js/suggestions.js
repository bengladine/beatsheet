// Drumsheet: Suggestions board. A side panel where people see what others asked for, post their own
// ideas and upvote the ones they want (signed in). New suggestions show up right away, at most three a
// month per person; an admin sets the status (Open, Planned, Working on it, Done, Not planned) and can add a short reply.
// The data lives in Firestore via js/account.js. This module is only loaded when someone opens
// the panel or is signed in (for the badge), so other visitors make no requests to Google.

const BUG_FORM = 'https://forms.gle/rgXMxauXFDep4EJq6';
const STATUS = {
  open: 'Open',
  planned: 'Planned',
  progress: 'Working on it',
  done: 'Done',
  declined: 'Not planned',
};
// finished ones go to the bottom of the list
const CLOSED = ['done', 'declined'];

let api = null; // the account module (or a stand-in for tests)
let panel = null;
let items = [];
let admin = false;
let sort = 'top';
let busy = false;
let hooked = false;
let left = Infinity; // how many more this person may post this month

async function loadApi() {
  if (!api) api = await import('./account.js?v=1797183354');
  return api;
}

// internal: lets tests stand in for the account module
export function _setApi(fake) {
  api = fake;
}

function esc(t) {
  return String(t).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );
}

function signedIn() {
  return !!(api && api.user && api.user());
}

function build() {
  panel = document.createElement('div');
  panel.id = 'benSuggest';
  panel.innerHTML =
    '<div class="ben-sg-back"></div>' +
    '<aside class="ben-sg-panel" role="dialog" aria-label="Suggestions">' +
    '<div class="ben-sg-head"><span><i class="fa fa-lightbulb-o"></i> Suggestions</span>' +
    '<button class="ben-sg-x" aria-label="Close">&times;</button></div>' +
    '<div class="ben-sg-scroll">' +
    '<p class="ben-sg-intro">What should Drumsheet do next? Post your idea or vote for the ones you want. ' +
    'Every suggestion is read, and the most-wanted ones are built first.</p>' +
    '<div class="ben-sg-add"></div>' +
    '<div class="ben-sg-bar"><span class="ben-sg-count"></span>' +
    '<span class="ben-sg-sort"><button data-sort="top" class="on">Most votes</button><button data-sort="new">Newest</button></span></div>' +
    '<div class="ben-sg-list"></div>' +
    '</div>' +
    '<div class="ben-sg-foot"><a href="' +
    BUG_FORM +
    '" target="_blank" rel="noopener"><i class="fa fa-bug"></i> Found a bug? Report it here</a></div>' +
    '</aside>';
  document.body.appendChild(panel);
  panel.querySelector('.ben-sg-back').onclick = close;
  panel.querySelector('.ben-sg-x').onclick = close;
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && panel.classList.contains('open')) close();
  });
  panel.querySelectorAll('.ben-sg-sort button').forEach((b) => {
    b.onclick = () => {
      sort = b.dataset.sort;
      panel
        .querySelectorAll('.ben-sg-sort button')
        .forEach((x) => x.classList.toggle('on', x === b));
      renderList();
    };
  });
  panel.querySelector('.ben-sg-list').addEventListener('click', onListClick);
  panel.querySelector('.ben-sg-list').addEventListener('change', onListChange);
}

// --- red badge on the Suggestions tab, only for signed-in people (Firebase is loaded for them
// anyway; visitors without an account never get it, so they make no requests to Google).
// Suggestions posted since they last opened the panel (kept in this browser).
const SEEN_KEY = 'benSuggestSeen';
function lastSeen() {
  try {
    return parseInt(localStorage.getItem(SEEN_KEY) || '0', 10) || 0;
  } catch (e) {
    return Date.now(); // no storage: never nag
  }
}
function markSeen() {
  try {
    localStorage.setItem(SEEN_KEY, String(Date.now()));
  } catch (e) {
    /* ignore */
  }
}
function setBadge(n, label) {
  const tab = document.getElementById('benSuggestTab');
  if (!tab) return;
  let dot = tab.querySelector('.ben-sg-dot');
  if (!tab.dataset.title) tab.dataset.title = tab.title;
  if (!n) {
    if (dot) dot.remove();
    tab.removeAttribute('aria-label');
    tab.title = tab.dataset.title;
    return;
  }
  if (!dot) {
    dot = document.createElement('span');
    dot.className = 'ben-sg-dot';
    tab.appendChild(dot);
  }
  dot.textContent = n > 9 ? '9+' : String(n);
  tab.setAttribute('aria-label', 'Suggestions: ' + n + ' ' + label);
  tab.title = 'Suggestions: ' + n + ' ' + label;
}

let badgeRun = 0;
export async function updateBadge() {
  const run = ++badgeRun;
  try {
    await loadApi();
    if (!signedIn()) return setBadge(0);
    const seen = lastSeen();
    const n = (await api.approvedDates()).filter((t) => t > seen).length;
    if (run === badgeRun) setBadge(n, 'new');
  } catch (e) {
    // suggestions not reachable (offline, rules not deployed): just no badge
    if (run === badgeRun) setBadge(0);
  }
}

export async function open() {
  if (!panel) build();
  panel.style.display = 'block';
  requestAnimationFrame(() => panel.classList.add('open'));
  if (window.benCount) window.benCount('suggestions-open');
  await refresh();
  markSeen();
  badgeRun++; // a count still on its way is out of date now
  setBadge(0);
}

export function close() {
  if (!panel) return;
  panel.classList.remove('open');
  setTimeout(() => {
    if (!panel.classList.contains('open')) panel.style.display = 'none';
  }, 250);
}

async function refresh() {
  const list = panel.querySelector('.ben-sg-list');
  if (!items.length) list.innerHTML = '<div class="ben-sg-empty">Loading…</div>';
  try {
    await loadApi();
    if (api.connect) await api.connect();
    if (!hooked && api.onChange) {
      hooked = true;
      api.onChange(() => {
        if (panel && panel.classList.contains('open')) refresh();
      });
    }
    admin = await api.isAdmin();
    items = await api.listSuggestions();
    left = signedIn() && api.suggestionsLeft ? await api.suggestionsLeft() : Infinity;
  } catch (e) {
    console.warn('Drumsheet suggestions:', e);
    list.innerHTML =
      '<div class="ben-sg-empty">Could not load the suggestions right now. Check your connection and try again.</div>';
    renderAdd();
    return;
  }
  renderAdd();
  renderList();
}

function renderAdd() {
  const box = panel.querySelector('.ben-sg-add');
  if (!signedIn()) {
    box.innerHTML =
      '<button class="ben-sg-signin"><i class="fa fa-user"></i> Sign in to post or vote</button>' +
      '<div class="ben-sg-note">Free, with Google or email. Your name is never shown with a suggestion.</div>';
    box.querySelector('.ben-sg-signin').onclick = () => {
      close();
      if (window.myGrooveWriter && window.myGrooveWriter.showMyGrooves)
        window.myGrooveWriter.showMyGrooves();
    };
    return;
  }
  if (left <= 0) {
    box.innerHTML =
      '<div class="ben-sg-note">You posted ' +
      (api.MONTHLY_SUGGESTIONS || 3) +
      ' suggestions this month, the most for one month. You can post again from ' +
      nextMonth() +
      '. Until then, vote for the ideas you want.</div>';
    return;
  }
  if (box.querySelector('form')) {
    showLeft(box);
    return; // keep what is being typed
  }
  box.innerHTML =
    '<form class="ben-sg-form">' +
    '<input class="ben-sg-title" maxlength="120" placeholder="Your idea in a few words" required>' +
    '<div class="ben-sg-similar"></div>' +
    '<textarea class="ben-sg-body" maxlength="1000" rows="3" placeholder="More details (optional): what would you use it for?"></textarea>' +
    '<div class="ben-sg-formfoot"><span class="ben-sg-msg"></span><span class="ben-sg-left"></span><button type="submit" class="ben-sg-post">Post suggestion</button></div>' +
    '</form>';
  showLeft(box);
  const form = box.querySelector('form');
  const title = form.querySelector('.ben-sg-title');
  title.addEventListener('input', () => showSimilar(title.value));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = form.querySelector('.ben-sg-msg');
    const t = title.value.trim();
    if (t.length < 3) {
      msg.textContent = 'Write a few more words.';
      return;
    }
    const u = api.user();
    if (u && u.emailVerified === false) {
      msg.textContent = 'Confirm your email address first (see the email we sent), then try again.';
      return;
    }
    const btn = form.querySelector('.ben-sg-post');
    btn.disabled = true;
    msg.textContent = 'Posting…';
    try {
      await api.addSuggestion(t, form.querySelector('.ben-sg-body').value);
      form.reset();
      showSimilar('');
      msg.textContent = 'Thanks! It is posted.';
      if (window.benCount) window.benCount('suggestion-posted');
      left--;
      items = await api.listSuggestions();
      renderList();
      showLeft(box);
      if (left <= 0) setTimeout(renderAdd, 2500);
    } catch (err) {
      console.warn('Drumsheet suggestions:', err);
      if (err && err.code === 'limit') {
        left = 0;
        renderAdd();
        return;
      }
      msg.textContent = 'Could not post it. Try again later.';
    }
    btn.disabled = false;
  });
}

function showLeft(box) {
  const el = box.querySelector('.ben-sg-left');
  if (!el) return;
  el.textContent =
    left === Infinity ? '' : left === 1 ? '1 left this month' : left + ' left this month';
}
function nextMonth() {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth() + 1, 1).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'long',
  });
}

// while typing a title: show existing suggestions that look the same, to vote for instead
function words(t) {
  return String(t)
    .toLowerCase()
    .split(/[^a-z0-9à-ÿ]+/)
    .filter((w) => w.length > 3);
}
function showSimilar(text) {
  const box = panel.querySelector('.ben-sg-similar');
  const w = words(text);
  if (!w.length) {
    box.innerHTML = '';
    return;
  }
  const hits = items
    .filter((s) => s.approved)
    .map((s) => {
      const sw = words(s.title + ' ' + s.body);
      return { s, n: w.filter((x) => sw.some((y) => y.startsWith(x) || x.startsWith(y))).length };
    })
    .filter((h) => h.n > 0)
    .sort((a, b) => b.n - a.n)
    .slice(0, 3);
  box.innerHTML = hits.length
    ? '<div class="ben-sg-simhead">Already suggested? Vote for it instead:</div>' +
      hits
        .map(
          (h) =>
            '<button type="button" class="ben-sg-simitem" data-id="' +
            h.s.id +
            '">' +
            esc(h.s.title) +
            '</button>'
        )
        .join('')
    : '';
  box.querySelectorAll('.ben-sg-simitem').forEach((b) => {
    b.onclick = () => {
      const el = panel.querySelector('.ben-sg-item[data-id="' + b.dataset.id + '"]');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.classList.add('flash');
        setTimeout(() => el.classList.remove('flash'), 1200);
      }
    };
  });
}

function sorted() {
  const rank = (s) => (CLOSED.includes(s.status) ? 1 : 0);
  return items.slice().sort((a, b) => {
    if (a.approved !== b.approved) return a.approved ? 1 : -1; // waiting ones on top (author/admin only)
    if (rank(a) !== rank(b)) return rank(a) - rank(b);
    if (sort === 'top' && b.votes !== a.votes) return b.votes - a.votes;
    return b.created - a.created;
  });
}

function renderList() {
  const list = panel.querySelector('.ben-sg-list');
  const shown = sorted();
  const live = items.filter((s) => s.approved).length;
  panel.querySelector('.ben-sg-count').textContent =
    live === 1 ? '1 suggestion' : live + ' suggestions';
  if (!shown.length) {
    list.innerHTML = '<div class="ben-sg-empty">No suggestions yet. Be the first!</div>';
    return;
  }
  let lastClosed = false;
  list.innerHTML = shown
    .map((s) => {
      const isClosed = s.approved && CLOSED.includes(s.status);
      const head = isClosed && !lastClosed ? '<div class="ben-sg-divider">Finished</div>' : '';
      lastClosed = isClosed;
      return head + itemHtml(s);
    })
    .join('');
}

function itemHtml(s) {
  const canVote = s.approved && !CLOSED.includes(s.status);
  const vote =
    '<button class="ben-sg-vote' +
    (s.voted ? ' on' : '') +
    '"' +
    (canVote ? '' : ' disabled') +
    ' title="' +
    (canVote ? (s.voted ? 'Remove your vote' : 'Vote for this') : 'Voting is closed') +
    '" aria-pressed="' +
    s.voted +
    '"><i class="fa fa-caret-up"></i><span>' +
    s.votes +
    '</span></button>';
  const badge = !s.approved
    ? '<span class="ben-sg-badge wait">Waiting for approval</span>'
    : '<span class="ben-sg-badge st-' +
      s.status +
      '">' +
      (STATUS[s.status] || s.status) +
      '</span>';
  let adminHtml = '';
  if (admin) {
    adminHtml =
      '<div class="ben-sg-admin">' +
      (s.approved ? '' : '<button class="ben-sg-approve">Approve</button>') +
      '<select class="ben-sg-status">' +
      Object.keys(STATUS)
        .map(
          (k) =>
            '<option value="' +
            k +
            '"' +
            (k === s.status ? ' selected' : '') +
            '>' +
            STATUS[k] +
            '</option>'
        )
        .join('') +
      '</select>' +
      '<button class="ben-sg-reply-btn">' +
      (s.reply ? 'Edit reply' : 'Reply') +
      '</button>' +
      '<button class="ben-sg-del" title="Delete"><i class="fa fa-trash-o"></i></button>' +
      '</div>';
  } else if (s.mine && (!s.approved || s.votes === 0)) {
    adminHtml = '<div class="ben-sg-admin"><button class="ben-sg-del">Delete</button></div>';
  }
  return (
    '<div class="ben-sg-item' +
    (s.approved ? '' : ' waiting') +
    '" data-id="' +
    s.id +
    '">' +
    vote +
    '<div class="ben-sg-main"><div class="ben-sg-ititle">' +
    esc(s.title) +
    '</div>' +
    (s.body ? '<div class="ben-sg-ibody">' + esc(s.body) + '</div>' : '') +
    '<div class="ben-sg-meta">' +
    badge +
    (s.mine && s.approved ? '<span class="ben-sg-yours">your idea</span>' : '') +
    '</div>' +
    (s.reply ? '<div class="ben-sg-reply"><b>Drumsheet:</b> ' + esc(s.reply) + '</div>' : '') +
    adminHtml +
    '</div></div>'
  );
}

function findItem(el) {
  const row = el.closest('.ben-sg-item');
  return row ? items.find((s) => s.id === row.dataset.id) : null;
}

async function onListClick(e) {
  const btn = e.target.closest('button');
  if (!btn || busy) return;
  const s = findItem(btn);
  if (!s) return;
  if (btn.classList.contains('ben-sg-vote')) {
    if (!signedIn()) {
      const add = panel.querySelector('.ben-sg-signin');
      if (add) {
        add.classList.add('flash');
        setTimeout(() => add.classList.remove('flash'), 1200);
        panel.querySelector('.ben-sg-scroll').scrollTo({ top: 0, behavior: 'smooth' });
      }
      return;
    }
    const on = !s.voted;
    // show it right away, undo if it fails
    s.voted = on;
    s.votes += on ? 1 : -1;
    renderList();
    busy = true;
    try {
      await api.setVote(s.id, on);
    } catch (err) {
      console.warn('Drumsheet suggestions:', err);
      s.voted = !on;
      s.votes += on ? -1 : 1;
      renderList();
      alert('Could not save your vote. Try again later.');
    }
    busy = false;
    return;
  }
  if (btn.classList.contains('ben-sg-approve')) return change(s, { approved: true });
  if (btn.classList.contains('ben-sg-reply-btn')) {
    const r = prompt('Reply shown under this suggestion (empty = none):', s.reply || '');
    if (r === null) return;
    return change(s, { reply: r.trim().slice(0, 500) });
  }
  if (btn.classList.contains('ben-sg-del')) {
    if (!confirm('Delete "' + s.title + '"?')) return;
    busy = true;
    try {
      await api.deleteSuggestion(s.id);
      items = items.filter((x) => x !== s);
      renderList();
    } catch (err) {
      console.warn('Drumsheet suggestions:', err);
      alert('Could not delete it.');
    }
    busy = false;
  }
}

function onListChange(e) {
  if (!e.target.classList.contains('ben-sg-status')) return;
  const s = findItem(e.target);
  if (s) change(s, { status: e.target.value });
}

async function change(s, fields) {
  busy = true;
  try {
    await api.updateSuggestion(s.id, fields);
    Object.assign(s, fields);
  } catch (err) {
    console.warn('Drumsheet suggestions:', err);
    alert('Could not save the change.');
  }
  busy = false;
  renderList();
}

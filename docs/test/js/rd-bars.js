/* global window, Event, document, localStorage, MutationObserver, requestAnimationFrame, myGrooveWriter */
// Drumsheet test page, computer: edit one bar at a time, as in the mockup.
//
//   bar tabs     Bar 1 · Bar 2 · … · + Add bar, and One bar / All bars
//   the bar      only the selected bar's card shows, its cells scaled up to fill the editor
//   bar panel    on the right: time signature, grid, instruments and actions of the selected bar
//
// Nothing here edits the groove itself. The panel is a copy of the bar's own controls (the app writes them with
// inline handlers such as myGrooveWriter.setBarMeter(1, this.value, null)), so every choice runs the app's code.
// The copy is made again whenever the app redraws the bars.

const $ = (id) => document.getElementById(id);
const root = document.documentElement;
const KEY = 'rdOneBar';

let on = false; // the computer layout is showing
let cur = 0; // the selected bar
let count = 0; // bars last time we looked
let expect = null; // what the next new bar means: 'last' (Add bar) or 'next' (Insert / Duplicate)
let one = true; // one bar (true) or all bars
let queued = false;
try {
  one = localStorage.getItem(KEY) !== '0';
} catch {
  /* ignore */
}

const cards = () => Array.from(document.querySelectorAll('#measureContainer > .staff-container'));
const cardOf = (m) => $('staff-container' + (m + 1));

function meterOf(card) {
  const s = card && card.querySelectorAll('.ben-meter select');
  return s && s.length === 2 ? s[0].value + '/' + s[1].value : '';
}

function make(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html) e.innerHTML = html;
  return e;
}

// ----- the parts this file adds -----
function tabsEl() {
  let t = $('rdBarTabs');
  if (!t) {
    t = make('div');
    t.id = 'rdBarTabs';
    t.setAttribute('role', 'tablist');
    t.setAttribute('aria-label', 'Bars');
    t.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.m) select(+b.dataset.m);
      else if (b.classList.contains('rd-addbar')) {
        expect = 'last';
        myGrooveWriter.addMeasureButtonClick(e);
      }
    });
  }
  return t;
}

function modeEl() {
  let t = $('rdBarMode');
  if (!t) {
    t = make(
      'div',
      'rd-seg',
      '<button type="button" data-one="1">One bar</button><button type="button" data-one="0">All bars</button>'
    );
    t.id = 'rdBarMode';
    t.setAttribute('role', 'group');
    t.setAttribute('aria-label', 'Show');
    t.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      one = b.dataset.one === '1';
      try {
        localStorage.setItem(KEY, one ? '1' : '0');
      } catch {
        /* ignore */
      }
      render();
      // the app sizes the bar cards for the list: let it measure them again
      window.dispatchEvent(new Event('resize'));
    });
  }
  return t;
}

function panelEl() {
  let p = $('rdBarPanel');
  if (!p) {
    p = make('aside', 'nonPrintable');
    p.id = 'rdBarPanel';
    p.setAttribute('aria-label', 'Settings for the selected bar');
    p.addEventListener(
      'click',
      (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        const js = b.getAttribute('onclick') || '';
        if (/duplicateBar|insertEmptyBar/.test(js)) expect = 'next';
        if (/moveBar\(\d+,\s*-1\)/.test(js)) cur = Math.max(0, cur - 1);
        else if (/moveBar\(\d+,\s*1\)/.test(js)) cur += 1;
        if (b.dataset.level) myGrooveWriter.setAllBeats(cur, b.dataset.level);
        if (b.dataset.ts) {
          const ts = b.dataset.ts.split('/');
          myGrooveWriter.setBarMeter(cur, ts[0], ts[1]);
        }
      },
      true
    );
  }
  return p;
}

// ----- drawing -----
function renderTabs(list) {
  let h = '';
  list.forEach((c, m) => {
    h +=
      '<button type="button" role="tab" class="rd-bartab' +
      (m === cur ? ' on' : '') +
      '" aria-selected="' +
      (m === cur) +
      '" data-m="' +
      m +
      '"><b>Bar ' +
      (m + 1) +
      '</b><span>' +
      meterOf(c) +
      '</span></button>';
  });
  h +=
    '<button type="button" class="rd-addbar" title="Add a bar at the end"><i class="fa fa-plus"></i> Add bar</button>';
  const t = tabsEl();
  if (t._h !== h) {
    t.innerHTML = h;
    t._h = h;
  }
  modeEl()
    .querySelectorAll('button')
    .forEach((b) => b.classList.toggle('on', (b.dataset.one === '1') === one));
}

function renderPanel(card, n) {
  const p = panelEl();
  const ctl = card && card.querySelector('.ben-bar-controls');
  if (!ctl) {
    p.innerHTML = '';
    p._h = '';
    return;
  }
  const html = (el) => (el ? el.outerHTML : '');
  const meter = ctl.querySelector('.ben-meter');
  const allSel = ctl.querySelector('.ben-all-beats select');
  const beats = Array.from(ctl.querySelectorAll('.ben-beat:not(.ben-all-beats)'));
  const inst = ctl.querySelector('.ben-inst-btn');
  const tools = Array.from(ctl.querySelectorAll('.ben-tools button:not(.ben-tool-move)'));

  let h =
    '<div class="rd-p-head"><b>Bar ' +
    (cur + 1) +
    '</b> <span>of ' +
    n +
    '</span><small>Settings for the selected bar</small></div>';

  h +=
    '<div class="rd-p-sec"><div class="rd-p-h">Time signature</div><div class="rd-p-row rd-p-meter">' +
    html(meter);
  const now = meterOf(card);
  h += '<span class="rd-p-common">Common:';
  ['4/4', '3/4', '6/8'].forEach((ts) => {
    if (ts !== now)
      h += '<button type="button" class="rd-chip" data-ts="' + ts + '">' + ts + '</button>';
  });
  h += '</span></div></div>';

  if (allSel) {
    // the whole bar on one grid: buttons for the app's own levels; per beat: the app's own selects
    const vals = beats.map((l) => (l.querySelector('select') || {}).value);
    const same = vals.length && vals.every((v) => v === vals[0]) ? vals[0] : null;
    h += '<div class="rd-p-sec"><div class="rd-p-h">Grid</div><div class="rd-seg rd-p-grid">';
    Array.from(allSel.options).forEach((o) => {
      if (!o.value) return;
      h +=
        '<button type="button" data-level="' +
        o.value +
        '"' +
        (o.value === same ? ' class="on"' : '') +
        '>' +
        o.textContent +
        '</button>';
    });
    h += '</div>';
    if (beats.length)
      h += '<div class="rd-p-beats"><span>Per beat:</span>' + beats.map(html).join('') + '</div>';
    h += '</div>';
  }

  if (inst)
    h +=
      '<div class="rd-p-sec"><div class="rd-p-h">Instruments in this bar</div>' +
      html(inst) +
      '</div>';

  if (tools.length)
    h +=
      '<div class="rd-p-sec"><div class="rd-p-h">Bar actions</div><div class="rd-p-tools">' +
      tools.map(html).join('') +
      '</div></div>';

  if (p._h !== h) {
    p.innerHTML = h;
    p._h = h;
  }
}

// one bar: its cells grow to fill the editor (the app sizes them for a list of bars)
function fit(card) {
  const grid = card && card.querySelector('.notes-row-container');
  if (!grid) return;
  card.style.setProperty('--rd-z', '1');
  const natural = grid.scrollWidth;
  const room = card.clientWidth - 36;
  if (!natural || room <= 0) return;
  const z = Math.max(0.6, Math.min(1.75, room / natural));
  card.style.setProperty('--rd-z', z.toFixed(3));
}

function render() {
  queued = false;
  if (!on) return;
  const list = cards();
  const n = list.length;
  if (n > count && count) {
    if (expect === 'last') cur = n - 1;
    else if (expect === 'next') cur += 1;
  }
  if (n !== count) expect = null;
  count = n;
  cur = Math.max(0, Math.min(cur, n - 1));
  root.classList.toggle('rd-onebar', one);
  list.forEach((c, m) => c.classList.toggle('rd-cur', m === cur));
  renderTabs(list);
  renderPanel(cardOf(cur), n);
  list.forEach((c) => c.style.removeProperty('--rd-z'));
  if (one) fit(cardOf(cur));
}

function later() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(render);
}

export function select(m) {
  cur = m;
  render();
}

let built = false;
function buildOnce() {
  if (built) return;
  built = true;
  const mc = $('measureContainer');
  // the app redraws bars and their controls: draw ours again after it
  new MutationObserver((muts) => {
    if (!on) return;
    for (const mu of muts) {
      // the playback highlight changes a style many times a second: only follow it
      if (mu.type === 'attributes') {
        const id = mu.target.id || '';
        if (id.indexOf('bg-highlight') === 0) followPlay(mu.target);
        continue;
      }
      if (
        mu.target === mc ||
        (mu.target.closest && mu.target.closest('.ben-bar-controls, .staff-container'))
      ) {
        later();
        return;
      }
    }
  }).observe(mc, { childList: true, subtree: true, attributes: true, attributeFilter: ['style'] });
  // all bars: clicking a bar selects it
  mc.addEventListener(
    'pointerdown',
    (e) => {
      if (!on || one) return;
      const c = e.target.closest('.staff-container');
      const i = c ? cards().indexOf(c) : -1;
      if (i >= 0 && i !== cur) {
        cur = i;
        later();
      }
    },
    true
  );
  window.addEventListener('resize', later);
  // the selects in a bar's controls redraw nothing until the app commits: redraw the panel after a choice
  document.addEventListener('change', (e) => {
    if (on && e.target.closest && e.target.closest('#rdBarPanel')) later();
  });
}

// playing with Follow on: show the bar that plays
function followPlay(cell) {
  if (!one || !cell.style.background || cell.style.background === 'transparent') return;
  const follow = $('benSheetFollow');
  if (follow && !follow.classList.contains('on')) return;
  const c = cell.closest('.staff-container');
  const i = c ? cards().indexOf(c) : -1;
  if (i >= 0 && i !== cur) {
    cur = i;
    later();
  }
}

// computer layout on / off (redesign.js): where the tabs, the switch and the panel go
export function barsOn(bar, content) {
  buildOnce();
  on = true;
  bar.insertBefore(tabsEl(), bar.firstChild);
  bar.appendChild(modeEl());
  content.appendChild(panelEl());
  count = 0;
  render();
}

export function barsOff() {
  on = false;
  root.classList.remove('rd-onebar');
  ['rdBarTabs', 'rdBarMode', 'rdBarPanel'].forEach((id) => {
    const e = $(id);
    if (e) e.remove();
  });
  cards().forEach((c) => {
    c.classList.remove('rd-cur');
    c.style.removeProperty('--rd-z');
  });
}

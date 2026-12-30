/* global window, document, Event, MutationObserver, requestAnimationFrame */
// Drumsheet test page, phone (upright and on its side): bar chips over the phone editor, as in the mockup.
//
//   1 · Bar 2 · 3 · +        4/4  ⋯
//
// A chip scrolls the phone editor to that bar; + , 4/4 and ⋯ press the phone editor's own Add bar, time
// signature and bar menu buttons. The editor's left and right edges page through the beats.

const $ = (id) => document.getElementById(id);

let on = false;
let queued = false;

function editor() {
  return $('pv-editor');
}
function groups() {
  const ed = editor();
  return ed ? Array.from(ed.querySelectorAll('.bargroup, .card[data-bar]')) : [];
}
function current(list) {
  const i = list.findIndex((g) => g.classList.contains('cur'));
  return i < 0 ? 0 : i;
}

function chipsEl() {
  let c = $('rdPhoneBars');
  if (!c) {
    c = document.createElement('div');
    c.id = 'rdPhoneBars';
    c.className = 'nonPrintable';
    c.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const list = groups();
      const g = list[current(list)];
      if (b.dataset.m) goTo(+b.dataset.m);
      else if (b.classList.contains('rd-pb-add')) $('pv-addBar') && $('pv-addBar').click();
      else if (b.classList.contains('rd-pb-ts'))
        g && g.querySelector('.tsbtn') && g.querySelector('.tsbtn').click();
      else if (b.classList.contains('rd-pb-menu'))
        g && g.querySelector('.barmenu') && g.querySelector('.barmenu').click();
    });
  }
  return c;
}

// scroll the editor so the bar starts right after the row names
function goTo(m) {
  const g = groups()[m];
  if (!g) return;
  const sc = g.closest('.hscroll');
  if (sc && sc.dataset.bar === 'all') {
    const labels = sc.querySelector('.labels');
    const left = sc.getBoundingClientRect().left + (labels ? labels.offsetWidth : 0);
    sc.scrollBy({ left: g.getBoundingClientRect().left - left, behavior: 'smooth' });
  } else g.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

function render() {
  queued = false;
  if (!on) return;
  const list = groups();
  const cur = current(list);
  const g = list[cur];
  const ts = g && g.querySelector('.tsbtn') ? g.querySelector('.tsbtn').textContent : '';
  let h = '<div class="rd-pb-list" role="tablist" aria-label="Bars">';
  list.forEach((x, m) => {
    h +=
      '<button type="button" role="tab" data-m="' +
      m +
      '" class="rd-pb' +
      (m === cur ? ' on' : '') +
      '" aria-selected="' +
      (m === cur) +
      '" aria-label="Bar ' +
      (m + 1) +
      '">' +
      (m === cur ? 'Bar ' : '') +
      (m + 1) +
      '</button>';
  });
  h +=
    '<button type="button" class="rd-pb-add" aria-label="Add bar" title="Add bar"><i class="fa fa-plus"></i></button></div>';
  h +=
    '<button type="button" class="rd-pb-ts" title="Time signature of this bar"><i class="fa fa-sliders"></i> ' +
    ts +
    '</button>';
  h +=
    '<button type="button" class="rd-pb-menu" aria-label="Bar menu" title="Duplicate, insert, clear, delete">&#8943;</button>';
  const c = chipsEl();
  if (c._h !== h) {
    c.innerHTML = h;
    c._h = h;
    const chip = c.querySelector('.rd-pb.on');
    if (chip) chip.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
}

function later() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(render);
}

let built = false;
function buildOnce() {
  if (built) return;
  built = true;
  const pv = $('benPV');
  new MutationObserver(later).observe(pv, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['class'],
  });
  // the editor's edges: page through the beats
  pv.addEventListener('click', (e) => {
    if (!on) return;
    const edge = e.target.closest && e.target.closest('.hwrap > .edge');
    if (!edge) return;
    const sc = edge.parentNode.querySelector('.hscroll');
    const labels = sc && sc.querySelector('.labels');
    if (!sc) return;
    const page = sc.clientWidth - (labels ? labels.offsetWidth : 0);
    sc.scrollBy({ left: edge.classList.contains('l') ? -page : page, behavior: 'smooth' });
  });
}

export function phoneBarsOn() {
  const pv = $('benPV');
  const ed = editor();
  if (!pv || !ed) return false;
  buildOnce();
  on = true;
  pv.insertBefore(chipsEl(), ed);
  document.documentElement.classList.add('rd-pbars');
  render();
  // the phone editor shares the height between the sheet and the editor: let it measure again
  window.dispatchEvent(new Event('resize'));
  return true;
}

export function phoneBarsOff() {
  on = false;
  document.documentElement.classList.remove('rd-pbars');
  const c = $('rdPhoneBars');
  if (c) c.remove();
}

/* global window, document, setInterval, setTimeout, Event */
// Drumsheet test page (drumsheet.app/test/): the new look.
// Every control here is the app's own element, moved to a new place, or a small button that presses one of them.
// Nothing changes what the app does: the phone menu and all other code find the elements by id, wherever they are.
//
//   computer: slim top bar with the page actions (Practise, Export, Print, Share), the sheet in a card, the editor
//             in a card with its own toolbar (grid of all bars, clear all), playback docked at the bottom
//   phone:    top bar with Share, playback in a dark dock above a tab bar (Edit, Sheet, Library, My grooves)
//   sideways: playback in a dark rail on the left
/* global myGrooveWriter */
import { barsOn, barsOff } from './rd-bars.js?v=1797594778';
import { phoneBarsOn, phoneBarsOff } from './rd-phonebars.js?v=1797594778';

const PHONE = window.matchMedia('(max-width: 720px), (max-height: 520px)');
const SIDEWAYS = window.matchMedia('(max-height: 520px) and (orientation: landscape)');
const root = document.documentElement;
root.classList.add('rd');

const $ = (id) => document.getElementById(id);

function make(tag, props, html) {
  const e = document.createElement(tag);
  Object.assign(e, props || {});
  if (html) e.innerHTML = html;
  return e;
}

function button(id, cls, title, html, onclick) {
  const b = make('button', { type: 'button', id, className: cls, title }, html);
  b.setAttribute('aria-label', title);
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    onclick(e);
  });
  return b;
}

// moves that are undone when the screen changes between computer and phone
const moved = [];
function moveTo(node, parent, before) {
  if (!node || !parent) return;
  moved.push({ node, parent: node.parentNode, next: node.nextSibling });
  parent.insertBefore(node, before || null);
}
function undoMoves() {
  while (moved.length) {
    const m = moved.pop();
    if (m.parent)
      m.parent.insertBefore(m.node, m.next && m.next.parentNode === m.parent ? m.next : null);
  }
}

const utils = () => myGrooveWriter && myGrooveWriter.myGrooveUtils;

// ---- built once: the pieces every screen uses ----
function buildOnce() {
  // tempo − / + beside the BPM field (the app's own upTempo / downTempo)
  const field = $('tempoTextField1');
  if (field && !$('rdTempoDown')) {
    const down = button(
      'rdTempoDown',
      'rd-step',
      'Slower (1 BPM)',
      '<i class="fa fa-minus"></i>',
      () => utils().downTempo()
    );
    const up = button('rdTempoUp', 'rd-step', 'Faster (1 BPM)', '<i class="fa fa-plus"></i>', () =>
      utils().upTempo()
    );
    field.parentNode.insertBefore(down, field);
    field.parentNode.insertBefore(up, field.nextSibling);
  }

  // playback: a button that opens the sliders (phone dock and sideways rail)
  const row = $('playerControlsRow1');
  if (row && !$('rdMoreTempo')) {
    row.appendChild(
      button(
        'rdMoreTempo',
        'rd-more-tempo',
        'Tempo and swing sliders',
        '<i class="fa fa-sliders"></i><b></b><small>BPM</small>',
        () => root.classList.toggle('rd-dock-open')
      )
    );
    // the rail on its side shows the tempo
    const show = () => {
      const f = $('tempoTextField1');
      const b = document.querySelector('#rdMoreTempo b');
      if (f && b && b.textContent !== f.value) b.textContent = f.value;
    };
    show();
    setInterval(show, 400);
  }

  // phone top bar: Share
  const nav = $('TopNav');
  if (nav && !$('rdShareBtn')) {
    const share = button(
      'rdShareBtn',
      'rightButtons rd-share-icon',
      'Share',
      '<i class="fa fa-share"></i>',
      () => $('shareSaveButton').click()
    );
    const menu = $('benMenuBtn');
    nav.insertBefore(share, menu && menu.parentNode === nav ? menu : null);
  }

  // phone tab bar
  if (!$('rdTabs')) {
    const tabs = make('nav', { id: 'rdTabs' });
    tabs.setAttribute('aria-label', 'Main');
    const tab = (id, icon, label, onclick) => {
      const b = button(
        id,
        'rd-tab',
        label,
        '<i class="fa ' + icon + '"></i><span>' + label + '</span>',
        onclick
      );
      tabs.appendChild(b);
      return b;
    };
    tab('rdTabEdit', 'fa-th', 'Edit', () => {
      const ed = $('benPV') || $('musicalInput');
      if (ed)
        window.scrollTo({
          top: Math.max(0, ed.getBoundingClientRect().top + window.scrollY - 56),
          behavior: 'smooth',
        });
    }).classList.add('on');
    tab('rdTabSheet', 'fa-music', 'Sheet', () => {
      const full = $('pv-fullBtn');
      if (full) full.click();
      else window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    tab('rdTabLibrary', 'fa-book', 'Library', () => $('benLibraryBtn').click());
    tab('rdTabMine', 'fa-star', 'My grooves', () => $('benMyGroovesBtn').click());
    document.body.appendChild(tabs);
  }

  // close the slider panel when tapping elsewhere
  document.addEventListener('click', (e) => {
    if (!root.classList.contains('rd-dock-open')) return;
    const mp = $('midiPlayer');
    if (mp && !mp.contains(e.target)) root.classList.remove('rd-dock-open');
  });
}

// ---- computer: move the page actions to the top bar, the metronome to the playback bar ----
function computerLayout() {
  const nav = $('TopNav');
  const right = $('upperRight');
  if (!nav || !right) return;

  // page actions, from the bottom row to the top bar
  let actions = $('rdActions');
  if (!actions) {
    actions = make('span', { id: 'rdActions' });
    nav.appendChild(actions);
  }
  ['benHomeworkButton', 'downloadButton', 'printButton', 'shareSaveButton'].forEach((id) =>
    moveTo($(id), actions)
  );

  // metronome: in the playback bar, where it is used
  const row = $('playerControlsRow1');
  moveTo($('metronomeContainer'), row, $('rdMoreTempo'));

  // the groove title, in the top bar (it writes into the app's own title field)
  const title = $('tuneTitle');
  if (title && !$('rdTitle')) {
    const t = make('input', {
      id: 'rdTitle',
      type: 'text',
      placeholder: 'Untitled groove',
      title: 'Groove title',
    });
    t.setAttribute('aria-label', 'Groove title');
    t.addEventListener('change', () => {
      title.value = t.value;
      title.dispatchEvent(new Event('change', { bubbles: true }));
    });
    // the app fills the title when a groove loads
    setInterval(() => {
      if (document.activeElement !== t && t.value !== title.value) t.value = title.value;
    }, 500);
    t.value = title.value;
    nav.insertBefore(t, $('benUndoRedo'));
  }

  // the editor card: bar tabs on top, the hint, grid of all bars and clear all at the bottom
  const input = $('musicalInput');
  let bar = $('rdEditBar');
  if (!bar && input) {
    bar = make('div', { id: 'rdEditBar', className: 'nonPrintable' });
    input.parentNode.insertBefore(bar, input);
  }
  let foot = $('rdEditFoot');
  if (!foot && input) {
    foot = make('div', { id: 'rdEditFoot', className: 'nonPrintable' });
    foot.appendChild(
      make(
        'span',
        { className: 'rd-legend' },
        '<i class="rd-key n"></i>Note <i class="rd-key a"></i>Accent <i class="rd-key g"></i>Ghost'
      )
    );
    foot.appendChild(
      make(
        'span',
        { className: 'rd-edit-hint' },
        'Click to add · again for accent · right-click for more'
      )
    );
    foot.appendChild(make('span', { className: 'rd-flex' }));
  }
  if (foot && input) {
    moveTo(foot, input);
    moveTo($('benGridAll'), foot);
    moveTo($('clearAllNotesButton'), foot);
  }
  if (bar) barsOn(bar, $('RightHandContent'));
}

function apply() {
  undoMoves();
  // − 80 + side by side (the app adds its TAP button after the field)
  const f = $('tempoTextField1');
  if (f && $('rdTempoUp')) f.after($('rdTempoUp'));
  root.classList.toggle('rd-phone', PHONE.matches);
  root.classList.toggle('rd-sideways', SIDEWAYS.matches);
  root.classList.toggle('rd-computer', !PHONE.matches);
  root.classList.remove('rd-dock-open');
  barsOff();
  phoneBarsOff();
  if (!PHONE.matches) computerLayout();
  else {
    // the phone editor is built after the page: wait for it
    let tries = 0;
    const phone = () => {
      if (PHONE.matches && !phoneBarsOn() && ++tries < 50) setTimeout(phone, 100);
    };
    phone();
  }
}

function start() {
  buildOnce();
  apply();
  PHONE.addEventListener('change', apply);
  SIDEWAYS.addEventListener('change', apply);
}

// the player and the editor are built by the app after load: wait for them
(function wait(n) {
  if ($('tempoTextField1') && $('playerControlsRow1') && $('measureContainer')) start();
  else if (n < 400) setTimeout(() => wait(n + 1), 50);
})(0);

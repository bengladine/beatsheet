// Phones (narrow screens, ≤720px): the top bar keeps the logo, Undo/Redo and a ☰ button. Everything else that
// used to sit in the (sideways scrolling) top bar lives in the ☰ menu: metronome, grid, look, dark mode,
// My grooves, Library, Grooves and Help. The buttons in the menu press the real ones, so nothing is duplicated.
// The menus they open show as a sheet at the bottom of the screen (css: "phone menu").

import { canOfferInstall, installApp } from './installApp.js?v=1797190888';

const PHONE = window.matchMedia('(max-width: 720px), (max-height: 520px)');

function close() {
  const p = document.getElementById('benMenuPanel');
  if (p) p.remove();
  const b = document.getElementById('benMenuBtn');
  if (b) b.setAttribute('aria-expanded', 'false');
}

const press = (id) => () => {
  const el = document.getElementById(id);
  if (el) el.click();
};

function item(icon, label, onclick) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'ben-mi';
  b.innerHTML = '<i class="fa ' + icon + '"></i><span>' + label + '</span>';
  b.onclick = (e) => {
    e.stopPropagation();
    close();
    // after this click is done: a menu opened now would otherwise be closed by it again
    setTimeout(() => onclick(b), 0);
  };
  return b;
}

function open() {
  const panel = document.createElement('div');
  panel.id = 'benMenuPanel';
  panel.setAttribute('role', 'menu');

  // metronome: the same buttons as on a computer (the triplet ones only when the grid has triplets)
  const head = document.createElement('div');
  head.className = 'ben-mi-h';
  head.textContent = 'Metronome';
  const row = document.createElement('div');
  row.className = 'ben-mi-row';
  ['metronomeOff', 'metronome4ths', 'metronome8ths', 'metronome16ths', 'metronomeTrip', 'metronomeSext'].forEach((id) => {
    const src = document.getElementById(id);
    if (!src || src.style.display === 'none') return;
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = src.textContent;
    if (src.title) b.title = src.title;
    const mark = () => b.classList.toggle('on', src.classList.contains('buttonSelected'));
    mark();
    b.onclick = (e) => {
      e.stopPropagation();
      src.click();
      row.querySelectorAll('button').forEach((x) => x._mark());
    };
    b._mark = mark;
    row.appendChild(b);
  });
  panel.append(head, row);

  // grid of every beat in every bar
  const gridSrc = document.querySelector('#benGridAll select');
  if (gridSrc) {
    const gh = document.createElement('div');
    gh.className = 'ben-mi-h';
    gh.textContent = 'Grid of all bars';
    const sel = gridSrc.cloneNode(true);
    sel.removeAttribute('id');
    sel.removeAttribute('onchange');
    sel.value = gridSrc.value;
    sel.onchange = () => {
      gridSrc.value = sel.value;
      gridSrc.dispatchEvent(new Event('change', { bubbles: true }));
      close();
    };
    sel.addEventListener('click', (e) => e.stopPropagation());
    const wrap = document.createElement('div');
    wrap.className = 'ben-mi-row';
    wrap.appendChild(sel);
    panel.append(gh, wrap);
  }

  const sep = document.createElement('div');
  sep.className = 'ben-mi-sep';
  panel.appendChild(sep);
  const dark = document.documentElement.classList.contains('ben-dark');
  panel.append(
    item('fa-star', 'My grooves', press('benMyGroovesBtn')),
    item('fa-book', 'Library', press('benLibraryBtn')),
    item('fa-list', 'Grooves', () => window.myGrooveWriter.groovesAnchorClick()),
    item('fa-paint-brush', 'Look', (b) => window.benLookMenu && window.benLookMenu({ stopPropagation() {}, currentTarget: b })),
    item(dark ? 'fa-sun-o' : 'fa-moon-o', dark ? 'Light mode' : 'Dark mode', press('benThemeToggle')),
    item('fa-question-circle', 'Help', () => window.myGrooveWriter.helpAnchorClick())
  );
  // the phone editor (js/phoneViewBridge.js): its view options, or back to it from the classic editor
  const pe = window.benPhoneEditor;
  if (pe && pe.available && !window.myGrooveWriter.benClassicNeeded()) {
    if (pe.active) panel.append(item('fa-sliders', 'Editor view', () => pe.open()));
    else panel.append(item('fa-magic', 'New phone editor', () => pe.setEditor('new')));
  }
  const sep2 = document.createElement('div');
  sep2.className = 'ben-mi-sep';
  panel.append(
    sep2,
    item('fa-share', 'Share', () => window.myGrooveWriter.show_FullURLPopup()),
    item('fa-download', 'Download', () => window.myGrooveWriter.DownloadAnchorClick()),
    item('fa-print', 'Print', () => window.myGrooveWriter.printMusic())
  );
  // a phone on its side with the phone editor can hide the bottom buttons for room: their last two actions here
  if (document.documentElement.classList.contains('ben-pv-nodock')) {
    panel.append(
      item('fa-graduation-cap', 'Homework', () => window.myGrooveWriter.sendAsHomework()),
      item('fa-eraser', 'Clear all', () => {
        if (window.confirm('Clear every note of this groove? (Undo brings them back.)')) window.myGrooveWriter.clearAllAsk(null);
      })
    );
  }
  if (canOfferInstall()) panel.append(item('fa-plus-square-o', 'Install app', installApp));
  document.body.appendChild(panel);
  document.getElementById('benMenuBtn').setAttribute('aria-expanded', 'true');
  setTimeout(() => {
    document.addEventListener(
      'pointerdown',
      function out(e) {
        if (panel.contains(e.target) || (e.target.closest && e.target.closest('#benMenuBtn'))) return;
        document.removeEventListener('pointerdown', out, true);
        close();
      },
      true
    );
  }, 0);
}

export function setupPhoneMenu() {
  const nav = document.getElementById('TopNav');
  if (!nav || document.getElementById('benMenuBtn')) return;
  const btn = document.createElement('span');
  btn.id = 'benMenuBtn';
  btn.className = 'rightButtons';
  btn.setAttribute('role', 'button');
  btn.setAttribute('aria-label', 'Menu');
  btn.setAttribute('aria-haspopup', 'menu');
  btn.setAttribute('aria-expanded', 'false');
  btn.tabIndex = 0;
  btn.title = 'Menu';
  btn.innerHTML = '<i class="fa fa-bars"></i>';
  btn.onclick = (e) => {
    e.stopPropagation();
    if (document.getElementById('benMenuPanel')) close();
    else open();
  };
  nav.appendChild(btn);
  PHONE.addEventListener('change', close);
  // the top bar's buttons are <span>s, some with only an icon: name them and make them keyboard buttons
  nav.querySelectorAll('.rightButtons[title]').forEach((b) => {
    if (!b.hasAttribute('role')) b.setAttribute('role', 'button');
    if (!b.hasAttribute('aria-label')) b.setAttribute('aria-label', b.title.replace(/\s*\(.*?\)/g, '').split(':')[0]);
    if (b.tabIndex < 0) b.tabIndex = 0;
    b.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        b.click();
      }
    });
  });
}

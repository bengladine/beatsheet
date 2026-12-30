// "Install app": Drumsheet as an app of its own (a window and an icon of its own on a computer, an icon on the home
// screen of a phone), installed from the browser: nothing to download from a store. Where the browser can install
// it (Chrome, Edge, Android) the button asks it to; on an iPhone or iPad, and in browsers that only install from
// their own menu, it says how. The button is not shown inside the installed app, or in the iOS/Android app builds.

let promptEvent = null;

const standalone = () =>
  (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
  window.navigator.standalone === true;
const nativeApp = () =>
  !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
const ios = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/** whether the Install app button is offered here */
export function canOfferInstall() {
  return !standalone() && !nativeApp() && /^https?:$/.test(location.protocol);
}

function closeHelp() {
  const d = document.getElementById('benInstallHelp');
  if (d) d.remove();
}

function showHelp() {
  closeHelp();
  const ua = navigator.userAgent;
  let steps;
  if (ios())
    steps =
      'In Safari, tap the <b>Share</b> button <i class="fa fa-share-square-o"></i>, then <b>Add to Home Screen</b>. ' +
      'Drumsheet then opens from its own icon, full screen.';
  else if (/Firefox\//.test(ua))
    steps =
      'Firefox on a computer cannot install sites as apps. Open Drumsheet in <b>Chrome</b> or <b>Edge</b> and press ' +
      '<b>Install app</b> there. (Firefox on Android: menu <b>⋮</b> → <b>Install</b>.)';
  else if (/Safari\//.test(ua) && !/Chrome|Chromium|Edg\//.test(ua))
    steps =
      'In Safari, choose <b>File</b> → <b>Add to Dock…</b>. Drumsheet then opens in a window of its own.';
  else
    steps =
      "Use the browser's menu: in Chrome, <b>⋮</b> → <b>Cast, save and share</b> → <b>Install page as app</b>; " +
      'in Edge, <b>…</b> → <b>Apps</b> → <b>Install this site as an app</b>. ' +
      'If it is already installed, open Drumsheet from your apps.';

  const d = document.createElement('div');
  d.id = 'benInstallHelp';
  d.setAttribute('role', 'dialog');
  d.setAttribute('aria-label', 'Install Drumsheet');
  d.innerHTML =
    '<div class="ben-ih-card">' +
    '<div class="ben-ih-title"><i class="fa fa-download"></i> Install Drumsheet as an app</div>' +
    '<p>' +
    steps +
    '</p>' +
    '<p class="ben-ih-note">It is free and updates by itself.</p>' +
    '<button type="button" class="ben-ih-ok">OK</button>' +
    '</div>';
  d.addEventListener('click', (e) => {
    if (e.target === d || e.target.closest('.ben-ih-ok')) closeHelp();
  });
  document.body.appendChild(d);
  d.querySelector('.ben-ih-ok').focus();
}

/** Install app: the browser's own install question if it has one, else how to do it here */
export async function installApp() {
  if (promptEvent) {
    const e = promptEvent;
    promptEvent = null;
    e.prompt();
    try {
      await e.userChoice;
    } catch {
      /* closed */
    }
    return;
  }
  showHelp();
}

export function setupInstallApp() {
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !nativeApp())
    window.addEventListener('load', () =>
      navigator.serviceWorker.register('sw.js').catch(() => {})
    );

  const btn = document.getElementById('benInstallBtn');
  const show = () => {
    if (btn) btn.style.display = canOfferInstall() ? '' : 'none';
  };
  show();
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // no mini-bar of the browser's own: the button asks when pressed
    promptEvent = e;
    show();
  });
  window.addEventListener('appinstalled', () => {
    promptEvent = null;
    closeHelp();
    if (btn) btn.style.display = 'none';
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeHelp();
  });
  window.benInstallApp = installApp;
}

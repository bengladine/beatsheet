import { HOSTS } from './hostMessages.js?v=1796929587';

// Drumsheet inside another page: the Drumhof teacher page (drumhof.com/huiswerk/leraar.html, "✏️ Drumsheet"
// tab) and the practice app (practime.app, groove items and homework):
// after every change, pass the current groove link to that page so it can use it (add it to a student's
// homework, save it as a practice item). Only runs when Drumsheet is shown inside another page, and
// only ever sends to the origins in hostMessages.js (postMessage with another target origin delivers nothing).

function send() {
  // with a plain "|", also when this page was opened from a shared link that has %7C
  const msg = { type: 'drumsheet-groove', url: location.href.replace(/%7C/gi, '|'), title: document.title };
  for (const origin of HOSTS) window.parent.postMessage(msg, origin);
}

if (window.parent !== window) {
  // the editor updates the address (history.replaceState) after every change to the groove
  const replace = history.replaceState.bind(history);
  history.replaceState = function (...args) {
    const result = replace(...args);
    send();
    return result;
  };
  window.addEventListener('message', (e) => {
    if (HOSTS.includes(e.origin) && e.data && e.data.type === 'drumsheet-get') send();
  });
  window.addEventListener('load', send);
}

import { HOSTS } from './hostMessages.js?v=1798038086';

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

// Practime counts a choice on its Drumsheet screen here ("for myself" or "for a student"), so it shows in Drumsheet's
// own visitor count (GoatCounter, index.html) next to the button clicks, and Practime needs no counter of its own.
// Only short names that start with "practime-"; an event, never a page view. GoatCounter skips frames unless asked.
function count(name) {
  if (typeof name !== 'string' || !/^practime-[a-z0-9-]{1,40}$/.test(name)) return;
  try {
    if (window.goatcounter && window.goatcounter.count)
      window.goatcounter.count({ path: name, title: name, event: true, allow_frame: true });
  } catch (e) {
    /* not counted */
  }
}

if (window.parent !== window) {
  // css/phone_view.css: at the end of its own scrolling, the editor and the sheet let the page around this frame scroll
  document.documentElement.classList.add('ben-framed');
  // the editor updates the address (history.replaceState) after every change to the groove
  const replace = history.replaceState.bind(history);
  history.replaceState = function (...args) {
    const result = replace(...args);
    send();
    return result;
  };
  window.addEventListener('message', (e) => {
    if (!HOSTS.includes(e.origin) || !e.data) return;
    if (e.data.type === 'drumsheet-get') {
      // the phone editor keeps its last edits until something outside it is tapped (js/phoneViewBridge.js); a tap in
      // the host page ("Done writing") isn't one, so apply them first: the host gets the groove as it is on screen
      const pe = /** @type {any} */ (window).benPhoneEditor;
      try {
        if (pe && pe.flush) pe.flush();
      } catch (err) {
        /* send what there is */
      }
      send();
    }
    if (e.data.type === 'drumsheet-count') count(e.data.name);
  });
  window.addEventListener('load', send);
}

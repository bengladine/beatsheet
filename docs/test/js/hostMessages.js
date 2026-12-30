// Drumsheet inside another page (an <iframe>): which pages may hear from it, and a helper to tell them something.
// Used by hostBridge.js (the editor sends its groove link) and groove_utils.js (the player says when it plays or
// stops, so the host page can follow along, e.g. the practice app's routine timer).
// postMessage with another target origin delivers nothing, so only these origins ever receive a message.
export const HOSTS = [
  'https://drumhof.com',
  'https://bengladine.github.io',
  'https://practime.app',
  'http://localhost:8778',
];

export function postToHost(msg) {
  if (typeof window === 'undefined' || !window.parent || window.parent === window) return;
  // a host that isn't there (another origin) simply gets nothing: postMessage doesn't throw for that
  for (const origin of HOSTS) window.parent.postMessage(msg, origin);
}

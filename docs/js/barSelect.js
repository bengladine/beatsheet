// Choosing bars in the embedded player (GrooveEmbed.html?…&Select=1), used by the Drumhof homework page:
// - a bar number above every bar
// - tap a bar: only that bar plays (and loops); tap a second bar: the stretch in between (e.g. 1–3);
//   tap the chosen bar again: the whole groove
// - the sheet itself never changes (no reload); the chosen bars get a light background and the player gets
//   a groove with just those bars
// The host page hears every change ({type: 'drumsheet-bars', from, to}, null = all bars) and can set it
// with &Play=2-4 in the address or a {type: 'drumsheet-play', from, to} message.
import { HOSTS, postToHost } from './hostMessages.js?v=1796586625';

const STAFF_H = 24; // abc2svg: 5 staff lines, 6 apart
const SVG_NS = 'http://www.w3.org/2000/svg';

// One stretch of bars of a groove link (the query after '?') as its own query.
// Notes per instrument are "|bar1|bar2|…|", per-bar meters in Meters, per-bar grid in Grid.
export function pickMeasures(query, from, to) {
  const ks = [];
  for (let k = from; k <= to; k++) ks.push(k);
  const parts = query
    .replace(/^\?/, '')
    .split('&')
    .filter(Boolean)
    .map((p) => {
      const i = p.indexOf('=');
      return i < 0 ? [p, ''] : [p.slice(0, i), p.slice(i + 1)];
    });
  const timeSig = decodeURIComponent((parts.find(([k]) => k === 'TimeSig') || [null, '4/4'])[1]);
  const out = [];
  for (const [key, val] of parts) {
    if (key === 'Measures') {
      out.push([key, String(ks.length)]);
    } else if (key === 'Meters') {
      const all = decodeURIComponent(val).split(/[,|]/);
      const m = ks.map((k) => all[k - 1] || timeSig);
      if (m.some((x) => x !== timeSig)) out.push([key, m.join(',')]);
    } else if (key === 'Grid') {
      const all = val.split(',');
      if (ks.every((k) => all[k - 1])) out.push([key, ks.map((k) => all[k - 1]).join(',')]);
    } else if (/^(H|S|K|T[1-4]|Stickings)$/.test(key)) {
      const bars = decodeURIComponent(val).split('|');
      out.push([key, '|' + ks.map((k) => bars[k] || '').join('|') + '|']);
    } else if (key !== 'Play' && key !== 'Select') {
      out.push([key, val]);
    }
  }
  return '?' + out.map(([a, b]) => a + '=' + b).join('&');
}

// Where the bars are in the rendered sheet: one <svg> per staff line, bar lines are staff-high strokes.
function barLayout(svgTarget) {
  const bars = [];
  for (const svg of svgTarget.querySelectorAll('svg')) {
    const g = svg.querySelector(':scope > g'); // the drawing (a <g> inside <defs> holds symbols)
    if (!g) continue;
    let staff = null;
    const xs = [];
    for (const p of g.querySelectorAll('path')) {
      const d = (p.getAttribute('d') || '').trim();
      const s = /^m([\d.]+) ([\d.]+)\s*h([\d.]+)/.exec(d);
      if (s && !staff) staff = { x: +s[1], bottom: +s[2], w: +s[3] };
      const b = new RegExp('^m([\\d.]+) ([\\d.]+)v-' + STAFF_H + '(\\.0+)?$').exec(d);
      if (b) xs.push(+b[1]);
    }
    if (!staff || !xs.length) continue;
    xs.sort((a, b) => a - b);
    const ends = xs.filter((x, i) => !i || x - xs[i - 1] > 6); // a double/final bar line counts once
    let start = staff.x;
    for (const end of ends) {
      bars.push({ svg, g, start, end, top: staff.bottom - STAFF_H, bottom: staff.bottom, lineStart: start === staff.x });
      start = end;
    }
  }
  return bars;
}

export function setupBarSelect({ gu, svgTarget, query, fullData, total }) {
  const bars = barLayout(svgTarget);
  if (bars.length !== total || total < 1) return; // layout not understood: leave the sheet as it is

  let sel = null; // { from, to } or null = all
  const marks = [];

  // bar numbers
  bars.forEach((b, i) => {
    const t = document.createElementNS(SVG_NS, 'text');
    t.setAttribute('x', b.lineStart ? b.start + 2 : b.start);
    t.setAttribute('y', b.top - 5);
    t.setAttribute('text-anchor', b.lineStart ? 'start' : 'middle');
    t.setAttribute('style', 'font: 11px sans-serif; fill: #8a8a8a; pointer-events: none');
    t.textContent = String(i + 1);
    b.g.append(t);
  });

  // the background that shows the chosen bars (behind the notes)
  bars.forEach((b) => {
    const r = document.createElementNS(SVG_NS, 'rect');
    const x = b.lineStart ? b.start + 40 : b.start; // skip clef + time signature on a line start
    r.setAttribute('x', Math.min(x, b.end - 10));
    r.setAttribute('y', b.top - 16);
    r.setAttribute('width', Math.max(10, b.end - Math.min(x, b.end - 10)));
    r.setAttribute('height', STAFF_H + 30);
    r.setAttribute('rx', 4);
    r.setAttribute('style', 'fill: #ffd54a; opacity: 0; pointer-events: none');
    b.g.prepend(r);
    marks.push(r);
  });

  // playback highlight: the player's percentage is of the chosen bars, the sheet shows all of them
  const highlight = gu.highlightNoteInABCSVGFromPercentComplete;
  gu.highlightNoteInABCSVGFromPercentComplete = function (pct) {
    if (sel && pct >= 0) pct = (sel.from - 1 + pct * (sel.to - sel.from + 1)) / total;
    return highlight.call(this, pct);
  };

  function apply(next, tell) {
    if (next && (next.from < 1 || next.to > total || next.from > next.to)) next = null;
    if (next && next.from === 1 && next.to === total) next = null;
    sel = next;
    marks.forEach((r, i) => {
      r.style.opacity = sel && i + 1 >= sel.from && i + 1 <= sel.to ? '0.35' : '0';
    });
    gu.setGrooveData(sel ? gu.getGrooveDataFromUrlString(pickMeasures(query, sel.from, sel.to)) : fullData);
    gu.midiNoteHasChanged(); // the player picks up the new bars (at the next repeat when it is playing)
    if (tell) postToHost({ type: 'drumsheet-bars', from: sel ? sel.from : null, to: sel ? sel.to : null });
  }

  svgTarget.style.cursor = 'pointer';
  svgTarget.addEventListener('click', (e) => {
    const svg = e.target.closest && e.target.closest('svg');
    const line = bars.filter((b) => b.svg === svg);
    if (!line.length) return;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const p = pt.matrixTransform(line[0].g.getScreenCTM().inverse());
    const hit = line.find((b) => p.x <= b.end) || line[line.length - 1];
    const k = bars.indexOf(hit) + 1;
    if (!sel) apply({ from: k, to: k }, true);
    else if (sel.from === sel.to && sel.from === k) apply(null, true);
    else if (sel.from === sel.to) apply({ from: Math.min(sel.from, k), to: Math.max(sel.from, k) }, true);
    else apply({ from: k, to: k }, true);
  });

  window.addEventListener('message', (e) => {
    if (!HOSTS.includes(e.origin) || !e.data || e.data.type !== 'drumsheet-play') return;
    apply(e.data.from ? { from: +e.data.from, to: +(e.data.to || e.data.from) } : null, false);
  });

  const m = /[?&]Play=(\d+)(?:-(\d+))?/.exec(location.search);
  if (m) apply({ from: +m[1], to: +(m[2] || m[1]) }, false);
}

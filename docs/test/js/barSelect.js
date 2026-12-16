// Choosing bars in the embedded player (GrooveEmbed.html?…&Select=1), used by the Drumhof homework page:
// - a bar number above every bar
// - tap a bar: only that bar plays (and loops); tap a second bar: the stretch in between (e.g. 1–3);
//   tap the chosen bar again: the whole groove
// - the sheet itself never changes (no reload); the chosen bars get a light background and the player gets
//   a groove with just those bars
// The host page hears every change ({type: 'drumsheet-bars', from, to}, null = all bars) and can set it
// with &Play=2-4 in the address or a {type: 'drumsheet-play', from, to} message.
// Hiding bars: next to every bar number a faint eye (hide this bar) and a target (solo: only this bar; on the
// solo bar again: all bars back). &Hide=2,3 leaves those bars out of the sheet and the player; the bars that are
// left keep their own numbers, and Play / drumsheet-bars / drumsheet-play use those numbers too. Hidden bars stay
// as a small collapsed stub (number + open eye) where they were; tapping it brings them back. A change reloads
// the player with the new &Hide and tells the host {type: 'drumsheet-hide', hide: [2, 3]} (to keep it).
import { HOSTS, postToHost } from './hostMessages.js?v=1797450160';

const STAFF_H = 24; // abc2svg: 5 staff lines, 6 apart
const SVG_NS = 'http://www.w3.org/2000/svg';
const TOOL = 1.3; // size of the hide / solo buttons (the sheet shrinks on a phone, so they are drawn bigger)

// One stretch of bars of a groove link (the query after '?') as its own query.
export function pickMeasures(query, from, to) {
  const ks = [];
  for (let k = from; k <= to; k++) ks.push(k);
  return pickBars(query, ks);
}

// Only bars ks (1-based, in order) of a groove link as its own query.
// Notes per instrument are "|bar1|bar2|…|", per-bar meters in Meters, per-bar grid in Grid.
export function pickBars(query, ks) {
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
    } else if (key !== 'Play' && key !== 'Select' && key !== 'Hide') {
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
      bars.push({
        svg,
        g,
        start,
        end,
        top: staff.bottom - STAFF_H,
        bottom: staff.bottom,
        lineStart: start === staff.x,
      });
      start = end;
    }
  }
  return bars;
}

// every staff line whose bar tools reach above its own drawing: draw outside it, and push the line down that far
function roomAbove(bars) {
  for (const svg of new Set(bars.map((b) => b.svg))) {
    const tools = svg.querySelectorAll('.bar-tool');
    if (!tools.length) continue;
    const top = svg.getBoundingClientRect().top;
    let min = top;
    for (const t of tools) min = Math.min(min, t.getBoundingClientRect().top);
    if (min >= top - 0.5) continue;
    svg.style.overflow = 'visible';
    svg.style.marginTop = Math.ceil(top - min + 2) + 'px';
  }
}

// &Hide=2,3 in an address: the bar numbers to leave out (valid ones, never all of them)
export function hiddenBars(search, total) {
  const m = /[?&]Hide=([\d,%C]*)/i.exec(search || '');
  if (!m) return [];
  const ks = [...new Set(decodeURIComponent(m[1]).split(',').map(Number))]
    .filter((k) => Number.isInteger(k) && k >= 1 && k <= total)
    .sort((a, b) => a - b);
  return ks.length < total ? ks : [];
}

// the little buttons next to a bar number: an eye with a stroke through it (hide) and a target (solo)
function barButton(x, y, kind, title, on, onClick) {
  const g = document.createElementNS(SVG_NS, 'g');
  g.setAttribute('transform', 'translate(' + x + ' ' + y + ') scale(' + TOOL + ')');
  g.setAttribute('class', 'bar-tool bar-' + kind + (on ? ' on' : ''));
  g.setAttribute('role', 'button');
  g.setAttribute('tabindex', '0');
  g.setAttribute('aria-label', title);
  const color = on ? '#e0632a' : '#555';
  g.setAttribute('style', 'cursor: pointer; opacity: ' + (on ? '1' : '0.4'));
  const t = document.createElementNS(SVG_NS, 'title');
  t.textContent = title;
  const hit = document.createElementNS(SVG_NS, 'rect'); // a bigger area to tap than the drawing
  hit.setAttribute('x', -1.5);
  hit.setAttribute('y', -11);
  hit.setAttribute('width', 15);
  hit.setAttribute('height', 17);
  hit.setAttribute('style', 'fill: transparent');
  const draw = document.createElementNS(SVG_NS, 'path');
  draw.setAttribute(
    'd',
    kind === 'hide'
      ? 'M0 0 Q6 -5.5 12 0 Q6 5.5 0 0 Z M6 -1.8 a1.8 1.8 0 1 0 0.01 0 M1.5 4.5 L10.5 -4.5'
      : 'M6 -5 a5 5 0 1 0 0.01 0 M6 -1.8 a1.8 1.8 0 1 0 0.01 0'
  );
  draw.setAttribute(
    'style',
    'fill: none; stroke: ' + color + '; stroke-width: 1.3; stroke-linecap: round'
  );
  g.append(t, hit, draw);
  const go = (e) => {
    e.stopPropagation(); // not also "play this bar"
    e.preventDefault();
    onClick();
  };
  g.addEventListener('click', go);
  g.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') go(e);
  });
  g.addEventListener('mouseenter', () => (g.style.opacity = '1'));
  g.addEventListener('mouseleave', () => (g.style.opacity = on ? '1' : '0.4'));
  return g;
}

// a stub of hidden bars: tap (or Enter / Space) brings them back, and doesn't also play a bar
function stubEvents(node, show) {
  const go = (e) => {
    e.stopPropagation();
    e.preventDefault();
    show();
  };
  node.addEventListener('click', go);
  node.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') go(e);
  });
}

// labels: the real number of every bar on the sheet (when bars are hidden), allTotal: bars in the whole groove
export function setupBarSelect({ gu, svgTarget, query, fullData, total, labels, allTotal }) {
  const bars = barLayout(svgTarget);
  if (bars.length !== total || total < 1) return; // layout not understood: leave the sheet as it is
  labels = labels && labels.length === total ? labels : bars.map((b, i) => i + 1);
  allTotal = allTotal || total;
  const hidden = [];
  for (let k = 1; k <= allTotal; k++) if (!labels.includes(k)) hidden.push(k);

  let sel = null; // { from, to } or null = all (positions on the sheet, 1-based)
  const marks = [];

  // a new set of hidden bars: tell the host, and draw the player again with it
  function setHidden(next) {
    next = [...new Set(next)].sort((a, b) => a - b);
    if (next.length >= allTotal) return;
    postToHost({ type: 'drumsheet-hide', hide: next });
    const params = location.search
      .replace(/^\?/, '')
      .split('&')
      .filter((p) => p && !/^(Hide|Play)=/.test(p));
    if (next.length) params.push('Hide=' + next.join(','));
    location.replace(location.pathname + '?' + params.join('&'));
  }
  const allBut = (k) => {
    const r = [];
    for (let j = 1; j <= allTotal; j++) if (j !== k) r.push(j);
    return r;
  };

  // bar numbers, with hide and solo next to them (when there is more than one bar)
  bars.forEach((b, i) => {
    const t = document.createElementNS(SVG_NS, 'text');
    const x = b.lineStart ? b.start + 2 : b.start;
    t.setAttribute('x', x);
    t.setAttribute('y', b.top - 5);
    t.setAttribute('text-anchor', b.lineStart ? 'start' : 'middle');
    t.setAttribute('style', 'font: 11px sans-serif; fill: #8a8a8a; pointer-events: none');
    t.textContent = String(labels[i]);
    b.g.append(t);
    if (allTotal < 2) return;
    const k = labels[i];
    const solo = total === 1; // the only bar left: its target brings all bars back
    // above the number: on a line start over the clef (free space, never left of the staff: that edge is
    // the edge of the sheet), between bars centred on the bar line
    const bx = b.lineStart ? b.start + 1.5 : x - 18;
    const by = b.lineStart ? b.top - 22 : b.top - 27;
    if (!solo)
      b.g.append(
        barButton(bx, by, 'hide', 'Hide bar ' + k, false, () => setHidden(hidden.concat(k)))
      );
    b.g.append(
      barButton(
        bx + (solo ? 0 : 13.5 * TOOL),
        by,
        'solo',
        solo ? 'Show all bars again' : 'Only bar ' + k + ' (solo)',
        solo,
        () => setHidden(solo ? [] : allBut(k))
      )
    );
  });
  // a staff line with nothing above it (no cymbals, e.g. a bar of toms) is drawn without room over the staff,
  // so the hide / solo buttons would be cut off at its top: let them show, with room above the line
  roomAbove(bars);
  // hidden bars stay visible as a collapsed stub where they were: their number(s) and an open eye; tap it to
  // bring them back. At a line break (or before the first / after the last bar) it is a thin dashed row between
  // the lines; between two bars on one line a small marker under that bar line.
  const runs = [];
  hidden.forEach((k) => {
    const r = runs[runs.length - 1];
    if (r && k === r[1] + 1) r[1] = k;
    else runs.push([k, k]);
  });
  runs.forEach(([a, z]) => {
    const name = a === z ? String(a) : a + '–' + z;
    const show = () => setHidden(hidden.filter((k) => k < a || k > z));
    const title = (a === z ? 'Show bar ' : 'Show bars ') + name;
    const next = labels.findIndex((k) => k > z); // the first bar on the sheet after the run (-1: none)
    if (next > 0 && !bars[next].lineStart) {
      const b = bars[next];
      const g = document.createElementNS(SVG_NS, 'g');
      g.setAttribute('class', 'bar-stub');
      g.setAttribute('role', 'button');
      g.setAttribute('tabindex', '0');
      g.setAttribute('aria-label', title);
      g.setAttribute('style', 'cursor: pointer');
      const t = document.createElementNS(SVG_NS, 'title');
      t.textContent = title;
      const tick = document.createElementNS(SVG_NS, 'path');
      tick.setAttribute('d', 'M' + b.start + ' ' + (b.top - 2) + 'v' + (STAFF_H + 6));
      tick.setAttribute(
        'style',
        'stroke: #e0632a; stroke-width: 1; stroke-dasharray: 2 2; pointer-events: none'
      );
      const hit = document.createElementNS(SVG_NS, 'rect');
      hit.setAttribute('x', b.start - 22 - name.length * 3);
      hit.setAttribute('y', b.bottom + 4);
      hit.setAttribute('width', 44 + name.length * 3);
      hit.setAttribute('height', 21);
      hit.setAttribute('rx', 10.5);
      hit.setAttribute('style', 'fill: #fff; stroke: #e0632a; stroke-width: 0.8');
      const label = document.createElementNS(SVG_NS, 'text');
      label.setAttribute('x', b.start - 3);
      label.setAttribute('y', b.bottom + 19);
      label.setAttribute('text-anchor', 'end');
      label.setAttribute('style', 'font: 13px sans-serif; fill: #e0632a');
      label.textContent = name;
      const eye = document.createElementNS(SVG_NS, 'path');
      eye.setAttribute('d', 'M0 0 Q6 -5.5 12 0 Q6 5.5 0 0 Z M6 -1.8 a1.8 1.8 0 1 0 0.01 0');
      eye.setAttribute(
        'transform',
        'translate(' + (b.start + 1) + ' ' + (b.bottom + 14.5) + ') scale(1.3)'
      );
      eye.setAttribute('style', 'fill: none; stroke: #e0632a; stroke-width: 1.2');
      g.append(t, tick, hit, label, eye);
      stubEvents(g, show);
      b.g.append(g);
      // the line's drawing ends just under the staff: let the marker show, with room under it
      b.svg.style.overflow = 'visible';
      b.svg.style.marginBottom = '8px';
      return;
    }
    const row = document.createElement('div');
    row.className = 'bar-stub';
    row.setAttribute('role', 'button');
    row.setAttribute('tabindex', '0');
    row.setAttribute('aria-label', title);
    row.title = title;
    row.style.cssText =
      'display: flex; align-items: center; gap: 6px; margin: 2px 4px; cursor: pointer; ' +
      'font: 12px sans-serif; color: #e0632a; line-height: 18px';
    const dash = (w) => {
      const d = document.createElement('span');
      d.style.cssText = 'flex: ' + w + '; border-top: 1px dashed #e0632a; opacity: 0.6';
      return d;
    };
    const pill = document.createElement('span');
    pill.style.cssText =
      'display: inline-flex; align-items: center; gap: 4px; padding: 0 8px; border: 1px solid #e0632a; ' +
      'border-radius: 9px; background: #fff; white-space: nowrap';
    pill.innerHTML =
      '<span></span><svg width="16" height="10" viewBox="-1 -6 14 12" aria-hidden="true"><path d="M0 0 Q6 -5.5 12 0 ' +
      'Q6 5.5 0 0 Z M6 -1.8 a1.8 1.8 0 1 0 0.01 0" style="fill: none; stroke: #e0632a; stroke-width: 1.2"/></svg>';
    pill.firstChild.textContent = name;
    row.append(dash('0 0 24px'), pill, dash('1'));
    stubEvents(row, show);
    // before the bar after the run, or after the last bar
    const at = next >= 0 ? bars[next].svg : null;
    const last = bars[bars.length - 1].svg;
    if (at) at.parentNode.insertBefore(row, at);
    else last.parentNode.insertBefore(row, last.nextSibling);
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

  // real bar numbers from–to → the positions on the sheet of the bars in between that are shown (null: none)
  function onSheet(from, to) {
    const ps = labels.map((k, i) => (k >= from && k <= to ? i + 1 : 0)).filter(Boolean);
    return ps.length ? { from: ps[0], to: ps[ps.length - 1] } : null;
  }

  function apply(next, tell) {
    if (next && (next.from < 1 || next.to > total || next.from > next.to)) next = null;
    if (next && next.from === 1 && next.to === total) next = null;
    sel = next;
    marks.forEach((r, i) => {
      r.style.opacity = sel && i + 1 >= sel.from && i + 1 <= sel.to ? '0.35' : '0';
    });
    gu.setGrooveData(
      sel ? gu.getGrooveDataFromUrlString(pickMeasures(query, sel.from, sel.to)) : fullData
    );
    gu.midiNoteHasChanged(); // the player picks up the new bars (at the next repeat when it is playing)
    if (tell)
      postToHost({
        type: 'drumsheet-bars',
        from: sel ? labels[sel.from - 1] : null,
        to: sel ? labels[sel.to - 1] : null,
      });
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
    else if (sel.from === sel.to)
      apply({ from: Math.min(sel.from, k), to: Math.max(sel.from, k) }, true);
    else apply({ from: k, to: k }, true);
  });

  window.addEventListener('message', (e) => {
    if (!HOSTS.includes(e.origin) || !e.data || e.data.type !== 'drumsheet-play') return;
    apply(e.data.from ? onSheet(+e.data.from, +(e.data.to || e.data.from)) : null, false);
  });

  const m = /[?&]Play=(\d+)(?:-(\d+))?/.exec(location.search);
  if (m) apply(onSheet(+m[1], +(m[2] || m[1])), false);
}

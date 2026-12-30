// How the sheet music fills its own window: bars per line and size. Pure functions, no DOM.

/** Notes drawn smaller than this (times their size in the SVG) are hard to read from behind a kit. */
const MIN_READABLE_SCALE = 1.8;
const MAX_BARS_PER_LINE = 8;
const SHEET_ZOOM_MIN = 0.25;
const SHEET_ZOOM_MAX = 2;

/** Width of a line in SVG units (see updateSheetMusic: 330 or 560 per bar, and abcNotation's 0.75). */
const lineUnits = (bars, perBar) => (bars * perBar + 40) * 0.75;

/**
 * Bars per line for a window of W x H: the number that shows the whole groove at once with the biggest notes.
 * If they would get too small that way: two bars per line (one if the window is narrow), and the sheet scrolls.
 */
export function windowBarsPerLine(W, H, bars, perBar, lineHeight) {
  let best = 1;
  let bestScale = 0;
  for (let b = 1; b <= Math.min(bars, MAX_BARS_PER_LINE); b++) {
    const scale = Math.min(W / lineUnits(b, perBar), H / (Math.ceil(bars / b) * lineHeight));
    if (scale > bestScale) {
      best = b;
      bestScale = scale;
    }
  }
  if (bestScale >= MIN_READABLE_SCALE) return best;
  return bars > 1 && W / lineUnits(2, perBar) >= MIN_READABLE_SCALE ? 2 : 1;
}

/**
 * Width in px at which the drawn lines ([width, height] in SVG units, `gap` px under each) all fit in W x H.
 * 0 = that would be too small to read: use the full width and scroll.
 */
export function fitSheetWidth(W, H, lines, gap) {
  const width = Math.max(0, ...lines.map((l) => l[0]));
  const height = lines.reduce((sum, l) => sum + l[1], 0);
  if (!width || !height) return 0;
  const byWidth = W / width;
  const scale = Math.min(byWidth, (H - gap * lines.length) / height);
  return scale >= Math.min(MIN_READABLE_SCALE, byWidth) ? Math.floor(scale * width) : 0;
}

export function clampSheetZoom(z) {
  return z > 0 ? Math.min(SHEET_ZOOM_MAX, Math.max(SHEET_ZOOM_MIN, z)) : 1;
}

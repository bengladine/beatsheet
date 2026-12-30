import { describe, expect, it } from 'vitest';
import { clampSheetZoom, fitSheetWidth, windowBarsPerLine } from '../../js/sheetFit.js';

describe('sheet in its own window', () => {
  it('shows a short groove whole, with notes as big as fit', () => {
    // 7 bars in a big window used to get 5 small bars on a line
    expect(windowBarsPerLine(1950, 1060, 7, 330, 75)).toBe(2);
    expect(windowBarsPerLine(1950, 1060, 1, 330, 75)).toBe(1);
  });

  it('goes to two bars per line when everything on one page would be too small', () => {
    expect(windowBarsPerLine(1950, 1060, 60, 330, 75)).toBe(2);
    expect(windowBarsPerLine(600, 700, 60, 330, 75)).toBe(1); // narrow window
  });

  it('limits the width so all lines fit the height', () => {
    const lines = Array(4).fill([500, 70]);
    const w = fitSheetWidth(2000, 700, lines, 6);
    expect(w).toBeLessThan(2000);
    expect(4 * (70 * (w / 500) + 6)).toBeLessThanOrEqual(700);
    expect(fitSheetWidth(1000, 5000, lines, 6)).toBe(1000);
  });

  it('uses the full width when fitting would be unreadable', () => {
    expect(fitSheetWidth(2000, 700, Array(30).fill([500, 70]), 6)).toBe(0);
  });

  it('keeps the zoom within bounds and ignores a broken saved value', () => {
    expect(clampSheetZoom(9)).toBe(2);
    expect(clampSheetZoom(0.01)).toBe(0.25);
    expect(clampSheetZoom(NaN)).toBe(1);
  });
});

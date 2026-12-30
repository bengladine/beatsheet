import { describe, it, expect, beforeEach } from 'vitest';
import { newGrooveWriter, buildFullPageDOM } from '../helpers/loadGrooveWriter.js';

// Right-click on a bar of the sheet → "Share bar N…": the Share window then holds a link with
// only that bar in it. The plain Share button still shares the whole groove.
describe('Share one bar', () => {
  let gw;
  beforeEach(async () => {
    document.body.innerHTML = '';
    gw = await newGrooveWriter();
    buildFullPageDOM(gw, 1);
    gw.loadNewGroove(
      '?TimeSig=4/4&Div=16&Tempo=90&Measures=2&H=|x-x-x-x-x-x-x-x-|xxxxxxxxxxxxxxxx|&S=|----O-------O---|----O---O---O---|&K=|o-------o-------|o-o-----o-o-----|'
    );
  });
  const link = () => decodeURIComponent(document.querySelector('#benShareDialog .ben-share-url').value);

  it('shares just the bar that was picked', () => {
    gw.show_FullURLPopup(1);
    const url = link();
    expect(url).toContain('Measures=1&');
    expect(url).toContain('H=|xxxxxxxxxxxxxxxx|');
    expect(url).toContain('S=|----O---O---O---|');
    expect(url).toContain('K=|o-o-----o-o-----|');
    expect(document.querySelector('#benShareDialog .ben-dlg-title').textContent).toBe('Share bar 2');
  });

  it('the Share button afterwards shares the whole groove again', () => {
    gw.show_FullURLPopup(1);
    gw.close_FullURLPopup();
    gw.show_FullURLPopup();
    expect(link()).toContain('Measures=2&');
    expect(document.querySelector('#benShareDialog .ben-dlg-title').textContent).toBe('Share this groove');
  });

  it('the right-click menu offers to share the bar', () => {
    gw.sheetBarMenu({ clientX: 50, clientY: 50 }, 0, document);
    const btn = document.querySelector('#benSheetBarMenu button');
    expect(btn.textContent).toContain('Share bar 1');
    btn.click();
    expect(document.getElementById('benSheetBarMenu')).toBeNull();
    expect(link()).toContain('H=|x-x-x-x-x-x-x-x-|&');
  });
});

// scripts/publish-docs.mjs: how source files are stamped for docs/ (the site GitHub Pages serves).
import { describe, expect, it } from 'vitest';
import { stamp, unstamp } from '../../scripts/publish-docs.mjs';

describe('publish: cache stamps', () => {
  it('stamps relative imports in JS, also dynamic ones, and not packages or URLs', () => {
    const src =
      "import { a } from './a.js';\nimport '../b.js';\nconst m = await import('./c.js');\n" +
      "import x from 'vitest';\nimport y from 'https://cdn.example/z.js';";
    expect(stamp('js/x.js', src, '42')).toBe(
      "import { a } from './a.js?v=42';\nimport '../b.js?v=42';\nconst m = await import('./c.js?v=42');\n" +
        "import x from 'vitest';\nimport y from 'https://cdn.example/z.js';"
    );
  });
  it('restamps an old stamp instead of adding a second one', () => {
    expect(stamp('js/x.js', "import './a.js?v=1';", '2')).toBe("import './a.js?v=2';");
  });
  it('stamps js/ and css/ paths in HTML and inline module imports', () => {
    const src =
      '<link href="css/a.css" rel="stylesheet"><script src="./js/b.js"></script>' +
      '<a href="privacy.html">x</a><script type="module">import { c } from "./js/c.js";</script>';
    expect(stamp('index.html', src, '7')).toBe(
      '<link href="css/a.css?v=7" rel="stylesheet"><script src="./js/b.js?v=7"></script>' +
        '<a href="privacy.html">x</a><script type="module">import { c } from "./js/c.js?v=7";</script>'
    );
  });
  it('leaves a path unstamped when the published file had it unstamped (libraries stay cached)', () => {
    const prev = '<script src="./js/unmute.js"></script><script src="./js/app.js?v=1"></script>';
    const src = '<script src="./js/unmute.js"></script><script src="./js/app.js"></script>';
    expect(stamp('index.html', src, '2', prev)).toBe(
      '<script src="./js/unmute.js"></script><script src="./js/app.js?v=2"></script>'
    );
  });
  it('leaves CSS and other files as they are', () => {
    expect(stamp('css/a.css', '.x { background: url(./i.png) }', '3')).toBe(
      '.x { background: url(./i.png) }'
    );
  });
  it('compares without stamps or line endings', () => {
    expect(unstamp("import './a.js?v=99';\r\nx")).toBe("import './a.js';\nx");
  });
});

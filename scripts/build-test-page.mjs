// Build the test page: drumsheet.app/test/ = the live editor with the new look on top.
//
//   node scripts/build-test-page.mjs
//
// docs/test/ gets a fresh copy of the app's own index.html, js/ and css/ (so every feature is exactly the live one),
// plus the new look from test-page/redesign.css and test-page/redesign.js. Sounds, fonts and images come from the
// live site (../). Run it again after main changes; delete docs/test/ when the test is over.
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stamp } from './publish-docs.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'docs', 'test');
const v = String(Math.floor(Date.now() / 1000));

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
cpSync(join(ROOT, 'js'), join(OUT, 'js'), { recursive: true });
cpSync(join(ROOT, 'css'), join(OUT, 'css'), { recursive: true });
// the new look: test-page/*.css into css/, test-page/*.js into js/
for (const f of readdirSync(join(ROOT, 'test-page'))) {
  const to = extname(f) === '.css' ? 'css' : extname(f) === '.js' ? 'js' : null;
  if (to) cpSync(join(ROOT, 'test-page', f), join(OUT, to, f));
}

const must = (text, from, to, what) => {
  if (!text.includes(from)) throw new Error('build-test-page: cannot find ' + what);
  return text.split(from).join(to);
};

// the page: shared files from the live site, not indexed, the new look loaded last
let html = readFileSync(join(ROOT, 'index.html'), 'utf8');
html = html.replace(
  /((?:src|href)=["'])(?:\.\/)?(images|MIDI\.js|font-awesome|soundfont)\//g,
  '$1../$2/'
);
html = html.replace(/(href=["'])(teachers\.html|privacy\.html|manifest\.webmanifest)/g, '$1../$2');
html = must(
  html,
  '</head>',
  '\t<meta name="robots" content="noindex">\n\t<link rel="stylesheet" type="text/css" href="css/redesign.css">\n</head>',
  '</head>'
);
html = must(
  html,
  '</body>',
  '\t<script type="module" src="js/redesign.js"></script>\n</body>',
  '</body>'
);
writeFileSync(join(OUT, 'index.html'), stamp('index.html', html, v));

// sounds and images: one folder further up (the live site's)
const gu = join(OUT, 'js', 'groove_utils.js');
writeFileSync(
  gu,
  must(
    readFileSync(gu, 'utf8'),
    "      lastSlash = global_grooveUtilsScriptSrc.lastIndexOf('/', lastSlash - 1);\n",
    "      lastSlash = global_grooveUtilsScriptSrc.lastIndexOf('/', lastSlash - 1);\n" +
      "      lastSlash = global_grooveUtilsScriptSrc.lastIndexOf('/', lastSlash - 1); // test copy: the live site's assets\n",
    'the sound location in groove_utils.js'
  )
);
// the pages the app links to by relative path
for (const [file, from, to] of [
  ['groove_writer.js', "'./gscribe_help.html'", "'../gscribe_help.html'"],
  ['groove_writer.js', "'./gscribe_about.html'", "'../gscribe_about.html'"],
  ['groove_writer.js', '"privacy.html', '"../privacy.html'],
  ['library.js', '"privacy.html', '"../privacy.html'],
]) {
  const p = join(OUT, 'js', file);
  writeFileSync(p, must(readFileSync(p, 'utf8'), from, to, from + ' in ' + file));
}

// the playback bar is docked at the bottom (computer) or is a dock / rail (phone): measure the top bar instead
for (const [file, from, to] of [
  [
    'groove_writer.js',
    "    var p = document.getElementById('midiPlayer');\n    if (!p) return 0;\n",
    "    if (document.documentElement.classList.contains('rd')) {\n" +
      "      var nav = document.getElementById('TopNav');\n" +
      '      return nav ? Math.max(0, Math.round(nav.getBoundingClientRect().bottom)) : 0;\n' +
      '    }\n' +
      "    var p = document.getElementById('midiPlayer');\n    if (!p) return 0;\n",
  ],
  [
    'phoneViewBridge.js',
    "      return (side ? 0 : h('TopNav')) + h('midiPlayer') + h('bottomButtonRow') + (side ? 4 : 14);\n",
    "      if (document.documentElement.classList.contains('rd'))\n" +
      "        return h('TopNav') + (side ? 0 : h('midiPlayer') + h('rdTabs') + 8) + h('bottomButtonRow') + (side ? 4 : 14);\n" +
      "      return (side ? 0 : h('TopNav')) + h('midiPlayer') + h('bottomButtonRow') + (side ? 4 : 14);\n",
  ],
]) {
  const p = join(OUT, 'js', file);
  writeFileSync(p, must(readFileSync(p, 'utf8'), from, to, 'the layout measure in ' + file));
}

// cache stamps, as on the live site
for (const dir of ['js', 'css']) {
  for (const f of readdirSync(join(OUT, dir))) {
    const p = join(OUT, dir, f);
    if (extname(f) === '.js') writeFileSync(p, stamp(f, readFileSync(p, 'utf8'), v));
  }
}
console.log('docs/test/ built (version ' + v + '): drumsheet.app/test/');

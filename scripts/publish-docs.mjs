// Publish the site: copy the app into docs/, which GitHub Pages serves as drumsheet.app.
//
//   npm run publish                 copy what changed into docs/ and give every link a new ?v= stamp
//   npm run publish -- --check      only report what differs (changes nothing)
//   npm run publish -- page.html    also publish a new top-level file (new files in js/ and css/ go along by themselves)
//
// docs/ is the source plus cache stamps: every relative JS import ("./x.js") and every js/ or css/ path in an HTML
// src/href gets ?v=<version>, so browsers fetch the new files instead of old cached ones. All stamps in docs/ are the
// same version; publishing anything moves all of them to a new one (the current time in seconds).
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, extname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DOCS = join(ROOT, 'docs');
const TEXT = new Set([
  '.js',
  '.mjs',
  '.css',
  '.html',
  '.json',
  '.manifest',
  '.webmanifest',
  '.txt',
  '.xml',
]);
const NEW_FILES_FROM = ['js', 'css']; // folders whose new files are published without being named

const JS_IMPORT = /((?:\bfrom|\bimport)\s*\(?\s*)(["'])(\.{1,2}\/[\w./-]+\.js)(?:\?v=\d+)?\2/g;
const HTML_PATH = /(\b(?:src|href)=)(["'])((?:\.\/)?(?:js|css)\/[^"'?#]+)(?:\?v=\d+)?\2/g;
// the paths a published file links to without a stamp (libraries that never change, like ./js/unmute.js, are left
// unstamped in index.html so they stay cached): they stay that way
const unstamped = (prev) =>
  new Set(
    [...(prev || '').matchAll(/(["'])((?:\.{0,2}\/)?[\w./-]+\.(?:js|css))\1/g)].map((m) => m[2])
  );

// the published text of a source file, stamped with version v; prev = its published text before, if any
export function stamp(file, text, v, prev) {
  const keep = unstamped(prev);
  const withV = (m, a, q, p) =>
    keep.has(p) ? m.replace(/\?v=\d+/, '') : a + q + p + '?v=' + v + q;
  const ext = extname(file);
  if (ext === '.js' || ext === '.mjs') return text.replace(JS_IMPORT, withV);
  // HTML: src/href paths, and imports in inline <script type="module">
  if (ext === '.html') return text.replace(HTML_PATH, withV).replace(JS_IMPORT, withV);
  return text;
}
// what a published file is without its stamps and line endings (a Windows checkout may have either)
export const unstamp = (text) => text.replace(/\?v=\d+/g, '').replace(/\r\n/g, '\n');

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}
const rel = (p, base) => relative(base, p).split('\\').join('/');

function main() {
  const args = process.argv.slice(2);
  const check = args.includes('--check');
  const extra = args.filter((a) => !a.startsWith('--'));

  // every published file that has a source, plus new files in js/ and css/, plus the ones named
  const files = new Set(
    walk(DOCS)
      .map((p) => rel(p, DOCS))
      .filter((f) => existsSync(join(ROOT, f)))
  );
  for (const dir of NEW_FILES_FROM) for (const p of walk(join(ROOT, dir))) files.add(rel(p, ROOT));
  for (const f of extra) {
    if (!existsSync(join(ROOT, f))) throw new Error('No such file: ' + f);
    files.add(f.split('\\').join('/'));
  }

  const changed = [];
  for (const f of [...files].sort()) {
    const src = join(ROOT, f);
    const dst = join(DOCS, f);
    if (!existsSync(dst)) changed.push(f);
    else if (TEXT.has(extname(f))) {
      if (unstamp(readFileSync(dst, 'utf8')) !== unstamp(readFileSync(src, 'utf8')))
        changed.push(f);
    } else if (!readFileSync(dst).equals(readFileSync(src))) changed.push(f);
  }
  if (!changed.length) return console.log('docs/ is up to date.');
  console.log(
    (check ? 'Would publish ' : 'Publishing ') +
      changed.length +
      ' file(s):\n  ' +
      changed.join('\n  ')
  );
  if (check) return;

  const v = String(Math.floor(Date.now() / 1000));
  // the version docs/ points to now (index.html always has stamps); only that one is moved: other ?v= in docs/ are
  // someone else's (font-awesome's '?v=4.7.0' font links)
  const old = (readFileSync(join(DOCS, 'index.html'), 'utf8').match(/\?v=(\d{9,})/) || [])[1];
  for (const f of changed) {
    const src = join(ROOT, f);
    const dst = join(DOCS, f);
    mkdirSync(dirname(dst), { recursive: true });
    const prev = existsSync(dst) ? readFileSync(dst, 'utf8') : null;
    if (TEXT.has(extname(f))) writeFileSync(dst, stamp(f, readFileSync(src, 'utf8'), v, prev));
    else copyFileSync(src, dst);
  }
  // one version everywhere: the files that didn't change point to the new one too
  let restamped = 0;
  for (const p of walk(DOCS)) {
    if (!TEXT.has(extname(p))) continue;
    const t = readFileSync(p, 'utf8');
    const t2 = old ? t.split('?v=' + old).join('?v=' + v) : t;
    if (t2 !== t) {
      writeFileSync(p, t2);
      restamped++;
    }
  }
  console.log(
    'Version ' +
      v +
      ': ' +
      restamped +
      ' file(s) in docs/ point to it. Commit docs/ with the source.'
  );
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();

// Compile an offline-readable copy of both screens. Only the Stellar flows need network access.
import { readFileSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';
import { Script } from 'node:vm';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
const read = (file) => readFileSync('public/' + file, 'utf8');
const inline = (file) =>
  'data:' +
  (file.endsWith('svg') ? 'image/svg+xml' : 'font/woff2') +
  ';base64,' +
  readFileSync('public/' + file).toString('base64');
const json = (v) => JSON.stringify(v).replaceAll('<', '\\u003c');
const mark = inline('mark.svg');
const archive = Object.fromEntries(
  ['pilot', 'split', 'browser', 'overtime', 'invoice'].map((k) => [k, JSON.parse(read('proof/' + k + '.json'))]),
);
assert.equal(
  createHash('sha256').update(readFileSync('public/proof/crewreturn.wasm')).digest('hex'),
  archive.pilot.wasmHash,
);
const sdk = read('vendor/stellar-sdk.min.js')
  .replace(/\/\/# sourceMappingURL=.*/g, '')
  .replace(/<\/script/gi, '<\\/script');
new Script(sdk);
const nav = (text) =>
  text
    .replaceAll('./crew.html', '?crew=1')
    .replaceAll('./index.html', '?solo=1')
    .replaceAll('./mark.svg', mark);
async function page(name, style, entry) {
  const doc = read(name + '.html').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
  const body = nav(doc.match(/<body>([\s\S]+)<\/body>/i)[1]);
  const css = read(style + '.css').replace(
    /url\(\s*['"]?(?:\.\/)?(vendor\/(?:manrope|inter)\.woff2|camera\.svg|mark\.svg)['"]?\s*\)/g,
    (_m, path) => 'url("' + inline(path) + '")',
  );
  const { outputFiles } = await build({
    entryPoints: ['public/' + entry + '.mjs'],
    bundle: true,
    write: false,
    minify: true,
    format: 'esm',
    platform: 'browser',
    target: 'es2022',
    external: ['@stellar/stellar-sdk'],
  });
  const js = nav(outputFiles[0].text);
  assert(
    !/\.\/(vendor|camera|mark|crew\.html|index\.html)/.test(css + body + js),
    'External local resource in portable artifact',
  );
  return { title: doc.match(/<title>([^<]+)<\/title>/i)[1], css, body, js };
}
const pages = await Promise.all([page('index', 'style', 'app'), page('crew', 'crew', 'crew')]);
const licenses = ['inter', 'manrope', 'stellar-sdk']
  .map((name) => read('vendor/' + name + '.LICENSE.txt'))
  .join('\n\n');
const out =
  '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><title>CrewReturn · Stellar Testnet</title><link rel="icon" href="' +
  mark +
  '"></head><body>' +
  '<script>' +
  sdk +
  '</script>' +
  '<script>globalThis.CR_ARCHIVE=' +
  json(archive) +
  ';(()=>{const pages=' +
  json(pages) +
  ';' +
  'const p=pages[Number(new URLSearchParams(location.search).has("crew"))];' +
  'document.title=p.title;const c=document.createElement("style");c.textContent=p.css;document.head.append(c);' +
  'document.body.insertAdjacentHTML("afterbegin",p.body);const app=document.createElement("script");app.type="module";app.textContent=p.js;document.body.append(app)})();</script>' +
  '<script type="text/plain" id="third-party-licenses">' +
  licenses.replace(/<\/script/gi, '<\\/script') +
  '</script></body></html>';
assert(!/\bS[A-Z2-7]{55}\b/.test(out), 'Unexpected Stellar secret in package');
writeFileSync('public/CrewReturn.html', out);
console.log(
  'public/CrewReturn.html',
  Buffer.byteLength(out),
  'bytes',
  createHash('sha256').update(out).digest('hex'),
);

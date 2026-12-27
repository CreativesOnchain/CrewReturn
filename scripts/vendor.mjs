import { copyFile, mkdir } from 'node:fs/promises';
const from = new URL('../node_modules/', import.meta.url),
  to = new URL('../public/vendor/', import.meta.url);
await mkdir(to, { recursive: true });
const files = [
  ['@stellar/stellar-sdk/dist/stellar-sdk.min.js', 'stellar-sdk.min.js'],
  ['@stellar/stellar-sdk/LICENSE', 'stellar-sdk.LICENSE.txt'],
];
for (const font of ['inter', 'manrope']) {
  files.push([
    '@fontsource-variable/' + font + '/files/' + font + '-latin-wght-normal.woff2',
    font + '.woff2',
  ]);
  files.push(['@fontsource-variable/' + font + '/LICENSE', font + '.LICENSE.txt']);
}
for (const [src, dest] of files) await copyFile(new URL(src, from), new URL(dest, to));
await copyFile(
  new URL('../checks/verdict.json', import.meta.url),
  new URL('../public/proof/invoice.json', import.meta.url),
);

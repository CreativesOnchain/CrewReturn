import { readFile } from 'node:fs/promises';
import { verify } from '../public/verify.mjs';
const args = process.argv.slice(2);
const samples = ['pilot', 'split', 'crew', 'browser', 'overtime'];
for (const name of args.length ? args : samples) {
  const path = samples.includes(name)
    ? new URL('../public/proof/' + name + '.json', import.meta.url)
    : name;
  const receipt = JSON.parse(await readFile(path, 'utf8'));
  const result = await verify(receipt);
  console.log(
    name,
    result.ok ? 'PASS' : result.unavailable ? 'UNAVAILABLE' : 'MISMATCH',
    result.ledger || '',
  );
  for (const check of result.checks) console.log(check.ok ? '  +' : '  -', check.label, check.detail);
  if (!result.ok) process.exitCode = result.unavailable && process.exitCode !== 1 ? 2 : 1;
}

// Network adapter shared by the public demo and the reproducible Node runner.
// No network selection or key import. All test assets are valueless.
export const S = globalThis.StellarSdk || (await import('@stellar/stellar-sdk'));
const {
  Account,
  Address,
  Asset,
  Contract,
  Keypair,
  Operation: Op,
  TransactionBuilder,
  Networks,
  scValToNative,
  xdr,
  rpc,
  nativeToScVal,
} = S;
export const NET = Networks.TESTNET;
export const RPC = 'https://soroban-testnet.stellar.org';
export const HZ = 'https://horizon-testnet.stellar.org';
export const USDC = 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5';
export const crew = ['ada', 'ben', 'chi'];
export const participants = [...crew, 'studio', 'group'];
export const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
export const check = (ok, message) => {
  if (!ok) throw Error(message);
};
export const addr = (a) => new Address(a).toScVal();
export const vec = (list) => xdr.ScVal.scvVec(list);
export const u32 = (n) => nativeToScVal(n, { type: 'u32' });
export const amount = (n) => nativeToScVal(BigInt(n), { type: 'i128' });
export const call = (id, fn, ...args) => new Contract(id).call(fn, ...args);
export const hex = (bytes) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
export const cents = (n) => BigInt(n) * 100000n;
export const decimal = (n) => Math.floor(n / 100) + '.' + String(n % 100).padStart(2, '0');
export const token = (e) => new Asset(e.asset.code, e.asset.issuer);
export const total = (arr) => arr.reduce((v, n) => v + n, 0);
export const initial = () => ({
  names: ['Ada', 'Ben', 'Chi'],
  rent: [4500, 2000, 500],
  deposits: [500, 1000, 1500],
  refund: 2400,
});
export function validate(plan) {
  const { names, rent, deposits, refund } = plan;
  for (const list of [rent, deposits, names])
    check(Array.isArray(list) && list.length === 3, 'Exactly three contributors required');
  check(
    names.every((n) => typeof n === 'string' && n.trim() && n.length <= 24),
    'Use a short name for each contributor.',
  );
  check(
    [...rent, ...deposits, refund].every((n) => Number.isSafeInteger(n) && n >= 0),
    'Amounts must be whole cents.',
  );
  check(
    deposits.every((n) => n > 0) && total(rent) > 0,
    'Enter a deposit for each person and a rental charge.',
  );
  check(
    deposits[2] + rent[2] >= 2,
    'The third contribution must be at least 0.02 for the one-cent test.',
  );
  check(refund > 0 && refund <= total(deposits), 'The return must be positive and within the deposit.');
  check(total(rent) + total(deposits) <= 100000, 'Test bookings are limited to 1,000 units.');
  return plan;
}
export const dues = (p) => p.rent.map((n, i) => n + p.deposits[i]);
export const valueOf = (v) => scValToNative(xdr.ScVal.fromXdr(v, 'base64'));
export async function json(url, opts = {}) {
  let err;
  for (let k = 0; k < 3; k++) {
    try {
      const r = await fetch(url, { ...opts, signal: AbortSignal.timeout(22000) });
      if (!r.ok) {
        const msg = (await r.text()).slice(0, 155);
        throw Error(new URL(url).host + ' ' + r.status + ' ' + msg);
      }
      return await r.json();
    } catch (e) {
      err = e;
      if (k < 2) await pause(1100 * (k + 1));
    }
  }
  throw err;
}
export async function request(method, params = {}) {
  const res = await json(RPC, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
  check(!res.error, method + ' ' + JSON.stringify(res.error)?.slice(0, 350));
  return res.result;
}
export async function network() {
  check((await request('getNetwork')).passphrase === NET, 'Testnet required');
}
export async function account(publicKey) {
  const key = xdr.LedgerKey.account(
    new xdr.LedgerKeyAccount({ accountId: Keypair.fromPublicKey(publicKey).xdrPublicKey() }),
  );
  const res = await request('getLedgerEntries', { keys: [key.toXdr('base64')] });
  if (!res.entries?.length) return null;
  const data = xdr.LedgerEntryData.fromXdr(res.entries[0].xdr, 'base64').value;
  return new Account(publicKey, data.seqNum.toString());
}
export async function fund(publicKey) {
  if (await account(publicKey)) return;
  try {
    await json('https://friendbot.stellar.org?addr=' + publicKey);
  } catch (e) {
    if (!(await account(publicKey))) throw e;
  }
  for (let i = 0; i < 18; i++) {
    if (await account(publicKey)) return;
    await pause(1000);
  }
  throw Error('Waiting on Friendbot. Retry the same booking.');
}
export async function build(publicKey, ops, memo, seconds = 240) {
  const a = await account(publicKey);
  check(a, 'Missing Testnet account');
  const b = new TransactionBuilder(a, { networkPassphrase: NET, fee: '10000' });
  for (const op of ops) b.addOperation(op);
  if (memo) b.addMemo(S.Memo.text(memo));
  return b.setTimeout(seconds).build();
}
export const simulate = (tx) =>
  request('simulateTransaction', { transaction: tx.toXDR(), authMode: 'record' });
export async function prepare(key, op) {
  const tx = await build(key, [op]);
  const sim = await simulate(tx);
  check(!sim.error, sim.error?.slice(0, 850) || 'Simulation failed');
  return rpc.assembleTransaction(tx, rpc.parseRawSimulation(sim)).build();
}
export async function inspect(e, fn, ...args) {
  const tx = await build(e.accounts.sponsor, [call(e.contract, fn, addr(e.accounts.group), ...args)]);
  const r = await simulate(tx);
  check(!r.error, r.error);
  return valueOf(r.results[0].xdr);
}
export const getReceipt = (hash) => request('getTransaction', { hash });
// Read a previously submitted transaction. Keep broadcast polling on RPC:
// NOT_FOUND is expected there while the ledger is still closing.
export async function confirmedReceipt(hash) {
  check(/^[a-f0-9]{64}$/.test(hash), 'Invalid Testnet transaction hash');
  let r;
  try {
    r = await getReceipt(hash);
  } catch {
    // Horizon can still have the signed envelope when RPC is unavailable.
  }
  if (!r || r.status === 'NOT_FOUND') {
    let h;
    try {
      h = await json(HZ + '/transactions/' + hash);
    } catch {
      throw Object.assign(
        Error('Testnet transaction history is unavailable. Wait for settlement and try again.'),
        { unavailable: true },
      );
    }
    check(typeof h.successful === 'boolean', 'Missing Horizon transaction result');
    r = {
      status: h.successful ? 'SUCCESS' : 'FAILED',
      txHash: h.hash,
      ledger: h.ledger,
      envelopeXdr: h.envelope_xdr,
      resultXdr: h.result_xdr,
      resultMetaXdr: h.result_meta_xdr,
      createdAt: Date.parse(h.created_at) / 1000,
    };
  }
  check(
    r.txHash === hash &&
      Number.isSafeInteger(r.ledger) &&
      r.ledger > 0 &&
      ['SUCCESS', 'FAILED'].includes(r.status),
    'Testnet transaction reference or result differs',
  );
  const tx = TransactionBuilder.fromXDR(r.envelopeXdr, NET);
  check(hex(tx.hash()) === hash, 'Testnet envelope hash mismatch');
  return { ...r, tx };
}
export async function broadcast(encoded) {
  const tx = TransactionBuilder.fromXDR(encoded, NET),
    hash = hex(tx.hash());
  let status = await getReceipt(hash);
  for (let i = 0; i < 28 && status.status === 'NOT_FOUND'; i++) {
    if (i % 7 === 0) {
      const r = await request('sendTransaction', { transaction: encoded });
      check(r.hash === hash, 'RPC returned a different transaction ID');
      if (r.status === 'ERROR') {
        status = await getReceipt(hash);
        if (status.status !== 'NOT_FOUND') break;
        const detail = xdr.TransactionResult.fromXdr(r.errorResultXdr, 'base64').result;
        throw Object.assign(Error('Not submitted: ' + detail.type), { rejected: detail.type });
      }
    }
    await pause(i < 3 ? 1200 : 1900);
    status = await getReceipt(hash);
  }
  check(
    ['SUCCESS', 'FAILED'].includes(status.status),
    'Confirmation pending. Resume to check your transaction.',
  );
  const { ledger, resultXdr, createdAt, resultMetaXdr } = status;
  return {
    hash,
    ledger,
    status: status.status,
    resultXdr,
    at: new Date(Number(createdAt) * 1000).toISOString(),
    resultMetaXdr,
  };
}
export const returnOf = (result) =>
  scValToNative(
    xdr.TransactionMeta.fromXdr(result.resultMetaXdr, 'base64').value.sorobanMeta.returnValue,
  );
export function checkoutOps(e) {
  const a = e.accounts,
    asset = token(e),
    parts = dues(e.plan);
  const pay = (source, destination, n) => Op.payment({ source, destination, asset, amount: decimal(n) });
  return [...crew.map((m, i) => pay(a[m], a.group, parts[i])), pay(a.group, a.studio, total(parts))];
}
export function registerOp(e) {
  return call(
    e.contract,
    'register',
    addr(e.accounts.group),
    addr(e.asset.contract),
    vec(crew.map((m) => addr(e.accounts[m]))),
    vec(e.plan.deposits.map((n) => amount(cents(n)))),
    u32(e.expiry),
  );
}

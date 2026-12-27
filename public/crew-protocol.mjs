// Each browser creates and retains just its own participant key. The host
// separately operates the disposable sponsor, booking setup and studio keys.
import {
  S,
  NET,
  USDC,
  crew,
  check,
  addr,
  call,
  account,
  initial,
  validate,
  hex,
  inspect,
  request,
  network,
  build,
  fund,
  token,
  registerOp,
  checkoutOps,
  simulate,
  broadcast,
  prepare,
  confirmedReceipt,
  decimal,
  u32,
  cents,
  HZ,
  json,
  pause,
} from './network.mjs';
import { setupOps, seedOps, share } from './booking.mjs';
const { Keypair, Asset, Account, Operation: Op, TransactionBuilder: Builder, rpc } = S;
const contract = 'CBEH4C2QXKBOJMJ6CMJYEC6AWKS2LNYVDGHK36X423JSMNSUGXZT5HMW';
const roles = [...crew, 'group', 'studio', 'sponsor'];
const now = () => Math.floor(Date.now() / 1000);
const hash = (t) => hex(t.hash());
const decode = (s) => Builder.fromXDR(s, NET);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// Roles never travel in a shared link. All monetary inputs are integer cents.
export function amountsOnly(plan) {
  const { rent, deposits, refund } = validate({ ...plan, names: initial().names });
  return { rent: [...rent], deposits: [...deposits], refund };
}
function readAmounts(value) {
  check(
    value && Object.keys(value).sort().join(',') === 'deposits,refund,rent',
    'Expected only rental shares, deposits and a refund.',
  );
  return amountsOnly(value);
}
export const sameSplit = (a, b) => same(amountsOnly(a), amountsOnly(b));
export const payouts = (plan) => share(cents(plan.refund), plan.deposits);
export function linkedPlan(fragment) {
  if (!fragment) return null;
  check(
    fragment.length < 1024 && /^#plan=[A-Za-z0-9_-]+={0,2}$/.test(fragment),
    'This booking link is incomplete. Open the split again from the booking desk.',
  );
  let value;
  try {
    value = JSON.parse(atob(fragment.slice(6).replaceAll('-', '+').replaceAll('_', '/')));
  } catch {
    throw Error('This booking link is unreadable. Open the split again from the booking desk.');
  }
  return readAmounts(value);
}
// The setup operations are identical for different splits. Commit the amounts
// to the signed envelope, keeping original, memo-less default packets usable.
export function setupMemo(plan) {
  if (sameSplit(plan, initial())) return undefined;
  const text = 'CrewReturn/split/v1/' + JSON.stringify(amountsOnly(plan));
  return S.Memo.hash(S.hash(new TextEncoder().encode(text)));
}
const valid = (k) => typeof k === 'string' && S.StrKey.isValidEd25519PublicKey(k);
export const makeKey = () => Keypair.random().secret();
export const publicOf = (secret) => Keypair.fromSecret(secret).publicKey();
const pack = (x) => 'CR1.' + btoa(JSON.stringify(x));
export function unpack(text) {
  const v = text.trim().replace(/\s/g, '');
  check(v.startsWith('CR1.') && v.length < 48000, 'Use a CrewReturn packet starting with CR1.');
  try {
    return JSON.parse(atob(v.slice(4)));
  } catch {
    throw Error('The packet looks incomplete. Copy it again.');
  }
}
function booking(accounts, plan = initial()) {
  check(
    roles.every((r) => valid(accounts[r])) && new Set(roles.map((r) => accounts[r])).size === 6,
    'Use six distinct Stellar test accounts.',
  );
  const asset = { code: 'USDC', issuer: USDC, contract: new Asset('USDC', USDC).contractId(NET) };
  return {
    accounts: Object.fromEntries(roles.map((r) => [r, accounts[r]])),
    asset,
    contract,
    plan: { names: initial().names, ...amountsOnly(plan) },
    memo: 'CR-' + accounts.group.slice(1, 13),
  };
}
export function create(ben, chi, plan) {
  const secrets = Object.fromEntries(
    ['ada', 'sponsor', 'group', 'studio'].map((k) => [k, makeKey()]),
  );
  const e = booking(
    {
      ...Object.fromEntries(Object.entries(secrets).map(([r, k]) => [r, publicOf(k)])),
      ben,
      chi,
    },
    plan,
  );
  return { e, secrets, proof: {}, round: 1, approvals: {} };
}
function classic(owner, seq, ops, until, memo) {
  const b = new Builder(new Account(owner, String(seq)), { networkPassphrase: NET, fee: '10000' });
  for (const op of ops) b.addOperation(op);
  if (memo) b.addMemo(typeof memo === 'string' ? S.Memo.text(memo) : memo);
  return b.setTimebounds(0, until).build();
}
async function registration(e, seq, until) {
  const tx = classic(e.accounts.group, seq, [registerOp(e)], until);
  const sim = await simulate(tx);
  check(!sim.error, sim.error || 'Could not simulate the return mandate.');
  return rpc.assembleTransaction(tx, rpc.parseRawSimulation(sim)).build();
}
export async function issue(s) {
  await network();
  const { e, round } = s,
    a = e.accounts;
  if (round === 1) await fund(a.sponsor);
  const source = await account(round === 1 ? a.sponsor : a.group);
  const seq = source.sequenceNumber(),
    until = now() + 3600;
  let txs;
  if (round === 1) txs = [classic(a.sponsor, seq, setupOps(e), until, setupMemo(e.plan))];
  else {
    check(round === 2, 'Both signing rounds have finished.');
    e.expiry = (await request('getLatestLedger')).sequence + 110000;
    txs = [
      await registration(e, seq, until),
      classic(a.group, BigInt(seq) + 1n, checkoutOps(e), until, e.memo),
    ];
  }
  s.current = {
    round,
    accounts: a,
    plan: amountsOnly(e.plan),
    until,
    seq,
    setup: s.proof.setup?.hash,
    expiry: e.expiry,
    xdr: txs.map((t) => t.toXDR()),
  };
  s.approvals = {};
  return pack(s.current);
}
export const invite = (s) => pack(s.current);
export function review(text, secret, previous, expectedPlan) {
  const p = unpack(text);
  check(
    p && [1, 2].includes(p.round) && p.accounts && p.xdr?.length === p.round,
    'Import the request from the host, not a signature.',
  );
  const e = booking(p.accounts, p.plan === undefined ? initial() : readAmounts(p.plan)),
    a = e.accounts;
  const role = crew.find((r) => a[r] === publicOf(secret));
  check(role === 'ben' || role === 'chi', 'This device is not a guest in that booking.');
  if (expectedPlan)
    check(
      sameSplit(expectedPlan, e.plan),
      'The amounts differ from your booking link. Check with Ada.',
    );
  if (previous)
    check(
      sameSplit(previous.e.plan, e.plan),
      'The split changed after your first approval. Check with Ada.',
    );
  if (previous)
    check(
      same(previous.e.accounts, a),
      'Different booking. Keep the original request or reset this device.',
    );
  check(
    p.round === 1
      ? !previous || previous.current.round === 1
      : !!previous?.setup && previous.setup === p.setup,
    'Sign the setup for this same booking first.',
  );
  check(
    Number.isSafeInteger(p.until) && p.until > now() && p.until <= now() + 3660,
    'Signing window expired or invalid. Ask for a new request.',
  );
  check(typeof p.seq === 'string' && /^\d{1,20}$/.test(p.seq), 'Invalid sequence.');
  const txs = p.xdr.map(decode);
  check(
    txs.every((t) => t.signatures.length === 0 && t.networkPassphrase === NET),
    'Expected unsigned Testnet envelopes.',
  );
  const expected =
    p.round === 1
      ? classic(a.sponsor, p.seq, setupOps(e), p.until, setupMemo(e.plan))
      : classic(a.group, BigInt(p.seq) + 1n, checkoutOps(e), p.until, e.memo);
  check(
    hash(expected) === hash(txs.at(-1)),
    'This transaction does not match the displayed booking.',
  );
  if (p.round === 2) {
    check(Number.isSafeInteger(p.expiry), 'Invalid expiry.');
    e.expiry = p.expiry;
    const t = txs[0],
      op = t.operations[0],
      canonical = classic(a.group, p.seq, [registerOp(e)], p.until);
    check(
      t.source === a.group &&
        t.sequence === canonical.sequence &&
        Number(t.timeBounds?.maxTime) === p.until &&
        t.operations.length === 1 &&
        !op.source &&
        t.memo.type === 'none' &&
        Number(t.fee) <= 50000000 &&
        op.func?.toXdr('base64') === canonical.operations[0].func.toXdr('base64'),
      'Unexpected registration or fee.',
    );
  }
  return { role, e, current: p, setup: p.round === 1 ? hash(expected) : p.setup, proof: {} };
}
export async function approve(text, secret, previous, expectedPlan) {
  const guest = review(text, secret, previous, expectedPlan);
  const { current: p, e, role } = guest,
    txs = p.xdr.map(decode);
  await network();
  const acct = await account(txs[0].source);
  check(
    acct && acct.sequenceNumber() === p.seq,
    'Sequence has changed. Request an updated packet.',
  );
  if (p.round === 2) {
    check(
      (await confirmedReceipt(p.setup)).status === 'SUCCESS',
      'The agreed setup has not settled.',
    );
    const ledger = (await request('getLatestLedger')).sequence;
    check(e.expiry > ledger + 90000 && e.expiry <= ledger + 110050, 'Unexpected allowance window.');
    const live = await registration(e, p.seq, p.until);
    const auth = (t) => t.operations[0].auth.map((x) => x.toXdr('base64'));
    check(same(auth(live), auth(txs[0])), 'Authorization differs from the live simulation.');
  }
  const key = Keypair.fromSecret(secret);
  guest.reply = pack({
    role,
    round: p.round,
    hashes: txs.map(hash),
    signatures: txs.map((t) => btoa(String.fromCharCode(...key.sign(t.hash())))),
  });
  return guest;
}
export function collect(s, text) {
  const v = unpack(text),
    txs = s.current.xdr.map(decode);
  check(
    ['ben', 'chi'].includes(v.role) &&
      v.round === s.round &&
      same(v.hashes, txs.map(hash)) &&
      v.signatures?.length === txs.length,
    'Wrong booking or round. Ask for the current signature.',
  );
  check(!s.approvals[v.role], 'That member already signed.');
  for (const [i, t] of txs.entries()) t.addSignature(s.e.accounts[v.role], v.signatures[i]);
  s.approvals[v.role] = v.signatures;
}
async function send(s, id, get, save, notify) {
  if (s.proof[id]) return;
  notify(id);
  if (!s.pending) {
    s.pending = { id, xdr: (await get()).toXDR() };
    save();
  }
  check(s.pending.id === id, 'Resume the previous transaction first.');
  let result;
  try {
    result = await broadcast(s.pending.xdr);
  } catch (err) {
    if (err.rejected) {
      delete s.pending;
      save();
    }
    throw err;
  }
  delete s.pending;
  if (result.status !== 'SUCCESS') {
    save();
    throw Error(id + ' failed on Testnet. Check the live receipt before restarting.');
  }
  s.proof[id] = { hash: result.hash, ledger: result.ledger };
  save();
}
export async function submit(s, save = () => {}, notify = () => {}) {
  const { e, secrets, approvals, current: p } = s;
  check(
    sameSplit(e.plan, p.plan === undefined ? initial() : readAmounts(p.plan)),
    'The split changed. Prepare a new request.',
  );
  check(approvals.ben && approvals.chi, 'Both guest signatures are required.');
  const signed = (i) => {
    const t = decode(p.xdr[i]);
    for (const role of ['ben', 'chi']) t.addSignature(e.accounts[role], approvals[role][i]);
    t.sign(Keypair.fromSecret(secrets.ada));
    if (p.round === 1)
      t.sign(...['sponsor', 'studio', 'group'].map((k) => Keypair.fromSecret(secrets[k])));
    return t;
  };
  if (p.round === 1) {
    await send(s, 'setup', () => signed(0), save, notify);
    await send(
      s,
      'funding',
      async () => {
        const t = await build(e.accounts.sponsor, [
          ...seedOps(e),
          Op.payment({ destination: e.accounts.chi, asset: token(e), amount: '0.01' }),
        ]);
        t.sign(Keypair.fromSecret(secrets.sponsor));
        return t;
      },
      save,
      notify,
    );
    s.round = 2;
    delete s.current;
    s.approvals = {};
    save();
  } else {
    await send(s, 'register', () => signed(0), save, notify);
    await send(s, 'checkout', () => signed(1), save, notify);
    s.round = 3;
    delete s.current;
    save();
  }
}
export async function refund(s, save = () => {}, notify = () => {}) {
  const { e } = s;
  check(s.proof.checkout, 'Settle the invoice first.');
  await send(
    s,
    'refund',
    async () => {
      const tx = await build(
        e.accounts.studio,
        [
          Op.payment({
            destination: e.accounts.group,
            asset: token(e),
            amount: decimal(e.plan.refund),
          }),
        ],
        'BACK-' + e.memo,
      );
      tx.sign(Keypair.fromSecret(s.secrets.studio));
      return tx;
    },
    save,
    notify,
  );
  s.round = 4;
  save();
}
// Discover public transaction references from other devices. Verification of
// this index independently checks the actual signed transactions on the RPC.
async function history(key) {
  const page = await json(HZ + '/accounts/' + key + '/transactions?order=desc&limit=30');
  return page._embedded.records
    .filter((t) => t.successful)
    .map((row) => ({ row, tx: decode(row.envelope_xdr) }));
}
export function isReturn(e, t) {
  const op = t.operations[0];
  return (
    t.source === e.accounts.studio &&
    t.operations.length === 1 &&
    op.type === 'payment' &&
    (op.source || t.source) === e.accounts.studio &&
    op.destination === e.accounts.group &&
    op.asset.code === 'USDC' &&
    op.asset.issuer === USDC &&
    op.amount === decimal(e.plan.refund) + '00000' &&
    t.memo.type === 'text' &&
    new TextDecoder().decode(t.memo.value) === 'BACK-' + e.memo
  );
}
export async function receiptFor(e) {
  const { crewReceipt, verify } = await import('./verify.mjs');
  const a = e.accounts,
    proof = {};
  const pages = await Promise.all(roles.map((role) => history(a[role])));
  for (const { row, tx } of pages.flat()) {
    const op = tx.operations[0];
    let id;
    if (tx.source === a.sponsor && op.type === 'createAccount') id = 'setup';
    if (tx.source === a.sponsor && op.type === 'pathPaymentStrictReceive') id = 'funding';
    if (tx.source === a.group && op.type === 'payment') id = 'checkout';
    if (isReturn(e, tx)) id = 'refund';
    const fn = op.func?.invokeContract;
    if (
      fn &&
      S.Address.fromScAddress(fn.contractAddress).toString() === contract &&
      S.scValToNative(fn.args[0]) === a.group
    ) {
      const key = fn.functionName.toString();
      if (key === 'register') id = 'register';
      if (key === 'sweep') id = 'collect';
      if (key === 'pay') id = 'pay' + S.scValToNative(fn.args[1]);
    }
    if (id) proof[id] = { hash: row.hash, ledger: row.ledger };
  }
  const receipt = crewReceipt({ e, proof }),
    report = await verify(receipt);
  check(
    report.ok,
    report.checks.at(-1)?.detail || 'Incomplete Testnet history. Wait a few seconds and retry.',
  );
  return { receipt, ledger: report.ledger };
}
export async function distribute(s, secret, save = () => {}, notify = () => {}) {
  const { e } = s;
  const signer = Keypair.fromSecret(secret);
  const push = (id, fn, ...args) =>
    send(
      s,
      id,
      async () => {
        const tx = await prepare(
          signer.publicKey(),
          call(e.contract, fn, addr(e.accounts.group), ...args),
        );
        tx.sign(signer);
        return tx;
      },
      save,
      notify,
    );
  if (s.pending) await send(s, s.pending.id, () => {}, save, notify);
  let plan = await inspect(e, 'status');
  check(
    same(
      plan.members,
      crew.map((k) => e.accounts[k]),
    ) &&
      plan.token === e.asset.contract &&
      plan.deposits.every((d, i) => d === cents(e.plan.deposits[i])),
    'Unexpected live mandate.',
  );
  if (plan.received === 0n) {
    const bookingId = s.proof.checkout?.hash || hash(decode(s.current.xdr[1]));
    check((await confirmedReceipt(bookingId)).status === 'SUCCESS', 'The invoice has not settled.');
    let confirmed;
    for (let i = 0; i < 3 && !confirmed; i++) {
      if (i) await pause(1300);
      confirmed = (await history(e.accounts.studio)).find(({ tx }) => isReturn(e, tx));
    }
    check(
      confirmed,
      'Waiting for the studio’s ' +
        decimal(e.plan.refund) +
        ' USDC payment. Try again after it settles.',
    );
    s.proof.refund = { hash: confirmed.row.hash, ledger: confirmed.row.ledger };
    const key = S.xdr.LedgerKey.trustline(
      new S.xdr.LedgerKeyTrustLine({
        accountId: Keypair.fromPublicKey(e.accounts.group).xdrPublicKey(),
        asset: token(e).toTrustLineXDRObject(),
      }),
    );
    const status = await request('getLedgerEntries', { keys: [key.toXdr('base64')] });
    check(
      status.entries?.length &&
        BigInt(S.xdr.LedgerEntryData.fromXdr(status.entries[0].xdr, 'base64').value.balance) ===
          cents(e.plan.refund),
      'Waiting for the ' +
        decimal(e.plan.refund) +
        ' USDC studio return. Verify the studio transaction before proceeding.',
    );
    await push('collect', 'sweep');
    plan = await inspect(e, 'status');
  }
  for (let i = 0; i < 3; i++) if (plan.owed[i] > 0n) await push('pay' + i, 'pay', u32(i));
  const final = await inspect(e, 'status');
  check(
    final.received === cents(e.plan.refund) &&
      payouts(e.plan).every((v, i) => v === final.paid[i] && final.owed[i] === 0n),
    'Check the on-chain amounts before continuing.',
  );
  s.complete = true;
  save();
  return final;
}

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  S,
  NET,
  crew,
  inspect,
  initial,
  checkoutOps,
  registerOp,
  token,
  decimal,
} from '../public/network.mjs';
import { setupOps } from '../public/booking.mjs';
import {
  linkedPlan,
  amountsOnly,
  setupMemo,
  isReturn,
  payouts,
  makeKey,
  publicOf,
  create,
  invite,
  review,
  collect,
  issue,
  approve,
  submit,
  refund,
  distribute,
} from '../public/crew-protocol.mjs';

const pack = (o) => 'CR1.' + btoa(JSON.stringify(o));
function fixture(plan) {
  const k = makeKey(),
    k2 = makeKey(),
    s = create(publicOf(k), publicOf(k2), plan);
  const until = Math.floor(Date.now() / 1000) + 1800;
  const t = new S.TransactionBuilder(new S.Account(s.e.accounts.sponsor, '10'), {
    fee: '10000',
    networkPassphrase: NET,
  });
  for (const o of setupOps(s.e)) t.addOperation(o);
  if (plan && setupMemo(plan)) t.addMemo(setupMemo(plan));
  const setup = t.setTimebounds(0, until).build();
  s.current = { round: 1, accounts: s.e.accounts, until, seq: '10', xdr: [setup.toXDR()] };
  if (plan) s.current.plan = amountsOnly(plan);
  return { k, k2, s, setup };
}
const custom = { rent: [1020, 3050, 5050], deposits: [111, 222, 333], refund: 125 };
const link = (p) => '#plan=' + Buffer.from(JSON.stringify(p)).toString('base64url');
test('shared links require exactly three money fields, no names and valid integer cents', () => {
  assert.deepEqual(linkedPlan(link(custom)), custom);
  assert.equal(linkedPlan(''), null);
  for (const f of [
    '#plan=',
    '#plan=abc!',
    '#plan=YQ',
    '#plan=MA',
    link(null),
    link(initial()),
    link({ ...custom, refund: 667 }),
    link({ ...custom, rent: [0.5, 10, 20] }),
    link({ ...custom, deposits: [1, 0, 1] }),
    link({ rent: [1, 2, 3] }),
    link({ ...custom, refund: 0 }),
    link({ ...custom, refund: '1' }),
  ])
    assert.throws(() => linkedPlan(f));
});
test('custom setup binds the three amounts and expected refund to both guests', () => {
  const { s, k, k2, setup } = fixture(custom);
  assert.equal(setup.memo.type, 'hash');
  assert.equal(setupMemo(initial()), undefined);
  assert.deepEqual(review(invite(s), k, null, custom).e.plan, {
    names: initial().names,
    ...custom,
  });
  assert.equal(review(invite(s), k2).role, 'chi');
  assert.throws(() => review(invite(s), k, null, initial()), /booking link/);
  for (const plan of [
    undefined,
    { ...custom, refund: 126 },
    { ...custom, rent: [1021, 3049, 5050] },
    { ...custom, deposits: [112, 221, 333] },
  ])
    assert.throws(() => review(pack({ ...s.current, plan }), k), /does not match/);
  assert.throws(() => review(pack({ ...s.current, plan: null }), k), /Expected only/);
});
test('round two checks the original split, registration and invoice independently', () => {
  const { s, k } = fixture(custom);
  const first = review(invite(s), k);
  const { accounts, until } = s.current;
  const expiry = 123456;
  const makeTx = (seq, ops, memo) => {
    const b = new S.TransactionBuilder(new S.Account(accounts.group, seq), {
      fee: '10000',
      networkPassphrase: NET,
    });
    for (const op of ops) b.addOperation(op);
    if (memo) b.addMemo(S.Memo.text(memo));
    return b.setTimebounds(0, until).build().toXDR();
  };
  const e = { ...s.e, expiry };
  const packet = {
    round: 2,
    accounts,
    plan: custom,
    until,
    expiry,
    setup: first.setup,
    seq: '25',
    xdr: [makeTx('25', [registerOp(e)]), makeTx('26', checkoutOps(e), e.memo)],
  };
  assert.equal(review(pack(packet), k, first).current.round, 2);
  for (const plan of [
    undefined,
    { ...custom, refund: 123 },
    { ...custom, deposits: [222, 111, 333] },
  ])
    assert.throws(() => review(pack({ ...packet, plan }), k, first), /split changed/);
  const wrong = { ...e, plan: initial() };
  assert.throws(
    () =>
      review(
        pack({ ...packet, xdr: [makeTx('25', [registerOp(wrong)]), packet.xdr[1]] }),
        k,
        first,
      ),
    /registration/,
  );
  assert.throws(
    () =>
      review(
        pack({ ...packet, xdr: [packet.xdr[0], makeTx('26', checkoutOps(wrong), e.memo)] }),
        k,
        first,
      ),
    /does not match/,
  );
});
test('the refund lookup requires the exact custom payment, including single cents', () => {
  for (const refund of [1, 125, 666]) {
    const {
      s: { e },
    } = fixture({ ...custom, refund });
    const tx = (amount) =>
      new S.TransactionBuilder(new S.Account(e.accounts.studio, '23'), {
        fee: '10000',
        networkPassphrase: NET,
      })
        .addOperation(
          S.Operation.payment({
            destination: e.accounts.group,
            amount: decimal(amount),
            asset: token(e),
          }),
        )
        .addMemo(S.Memo.text('BACK-' + e.memo))
        .setTimeout(90)
        .build();
    assert(isReturn(e, tx(refund)));
    assert(!isReturn(e, tx(2400)));
    assert(!isReturn(e, tx(refund + 1)));
  }
  assert.deepEqual(payouts({ ...custom, refund: 1 }), [16666n, 33333n, 50001n]);
  assert.deepEqual(payouts({ deposits: [1, 1, 99997], refund: 1 }), [1n, 1n, 99998n]);
});
test('setup uses public data only and is pinned to the local member', () => {
  const { k, s } = fixture(),
    req = invite(s);
  assert.equal(review(req, k).role, 'ben');
  for (const seed of [k, ...Object.values(s.secrets)]) assert(!atob(req.slice(4)).includes(seed));
  assert.throws(() => review(req, makeKey()), /not a guest/);
});
test('rebuilding the unsigned envelope catches substitution', () => {
  const { s, k } = fixture();
  s.current.accounts.studio = publicOf(makeKey());
  assert.throws(() => review(invite(s), k), /does not match/);
});
test('a reversed setup and a checkout request before setup are both refused locally', () => {
  const { s, k } = fixture();
  const builder = new S.TransactionBuilder(new S.Account(s.e.accounts.sponsor, '10'), {
    fee: '10000',
    networkPassphrase: NET,
  });
  for (const op of setupOps(s.e).reverse()) builder.addOperation(op);
  const reversed = builder.setTimebounds(0, s.current.until).build();
  assert.throws(() => review(pack({ ...s.current, xdr: [reversed.toXDR()] }), k), /does not match/);
  const x = s.current.xdr[0];
  assert.throws(
    () => review(pack({ ...s.current, round: 2, setup: '0'.repeat(64), xdr: [x, x] }), k),
    /setup/,
  );
});
test('expired packet, repeated member and changed signature cannot pass', () => {
  const { s, k, setup } = fixture();
  const makeResponse = (signer) =>
    pack({
      role: 'ben',
      round: 1,
      hashes: [Buffer.from(setup.hash()).toString('hex')],
      signatures: [Buffer.from(S.Keypair.fromSecret(signer).sign(setup.hash())).toString('base64')],
    });
  assert.throws(() => collect(s, makeResponse(makeKey())));
  collect(s, makeResponse(k));
  assert.throws(() => collect(s, makeResponse(k)), /already signed/);
  s.current.until = 1;
  assert.throws(() => review(invite(s), k), /expired/);
});
test(
  'two public handoffs, one atomic payment, guest completes all payouts without host',
  { skip: process.env.CREW_LIVE !== 'yes', timeout: 360000 },
  async () => {
    const keys = [makeKey(), makeKey()];
    const s = create(...keys.map(publicOf));
    const guests = [];
    const note = (id) => console.log('Stellar', id);
    for (const round of [1, 2]) {
      const msg = await issue(s);
      console.log('Requested', round, s.e.accounts.group);
      for (const i of [0, 1]) {
        guests[i] = await approve(msg, keys[i], guests[i]);
        collect(s, guests[i].reply);
      }
      await submit(s, () => {}, note);
      console.log(s.proof);
    }
    await refund(s, () => {}, note);
    console.log(s.proof.refund);
    const final = await distribute(guests[1], keys[1], () => {}, note);
    console.log('Guest proofs', guests[1].proof, final);
    assert.deepEqual(final.paid, [40000000n, 80000000n, 120000000n]);
    assert.deepEqual(
      final.members,
      crew.map((r) => s.e.accounts[r]),
    );
    assert.deepEqual((await inspect(s.e, 'status')).owed, [0n, 0n, 0n]);
  },
);

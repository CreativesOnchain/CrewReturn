import test from 'node:test';
import assert from 'node:assert/strict';
import { S, NET, crew, inspect } from '../public/network.mjs';
import { setupOps } from '../public/booking.mjs';
import {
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
function fixture() {
  const k = makeKey(),
    k2 = makeKey(),
    s = create(publicOf(k), publicOf(k2));
  const until = Math.floor(Date.now() / 1000) + 1800;
  const t = new S.TransactionBuilder(new S.Account(s.e.accounts.sponsor, '10'), {
    fee: '10000',
    networkPassphrase: NET,
  });
  for (const o of setupOps(s.e)) t.addOperation(o);
  const setup = t.setTimebounds(0, until).build();
  s.current = { round: 1, accounts: s.e.accounts, until, seq: '10', xdr: [setup.toXDR()] };
  return { k, k2, s, setup };
}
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

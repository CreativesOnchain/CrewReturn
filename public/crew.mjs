import { S, NET, hex, crew, initial, decimal, dues, total } from './network.mjs';
import {
  linkedPlan,
  sameSplit,
  payouts,
  makeKey,
  publicOf,
  create,
  issue,
  invite,
  review,
  approve,
  collect,
  submit,
  refund,
  distribute,
  receiptFor,
} from './crew-protocol.mjs';

const $ = (id) => document.getElementById(id);
const storage = 'crewreturn.three.v1';
const escape = (v) => String(v).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const labels = {
  setup: 'Create the shared account',
  funding: 'Fund three wallets',
  register: 'Register the return agreement',
  checkout: 'Pay the studio',
  refund: 'Return the deposit',
  collect: 'Collect the studio return',
  pay0: 'Pay Ada',
  pay1: 'Pay Ben',
  pay2: 'Pay Chi',
};
const roleNames = {
  ada: 'Ada',
  ben: 'Ben',
  chi: 'Chi',
  group: 'Booking account',
  studio: 'Studio',
  sponsor: 'Sponsor',
};
const explorer = 'https://stellar.expert/explorer/testnet/';
const short = (t) => t.slice(0, 7) + '…' + t.slice(-6);
const action = (id, label, kind = 'primary') =>
  '<button class="' + kind + '" data-do="' + id + '">' + label + '</button>';
const heading = (t) => '<section><h2>' + t + '</h2>';
const boxNames = { address: 'address', request: 'request', response: 'reply' };
function publicBox(id, label, value) {
  const address = id === 'address';
  const box =
    '<label>' +
    label +
    '<textarea id="' +
    id +
    '" rows="2" readonly spellcheck="false">' +
    escape(value) +
    '</textarea></label>';
  return (
    (address ? box : '') +
    '<div class="actions">' +
    action('copy-' + id, 'Copy ' + boxNames[id]) +
    (address ? '' : action('save-' + id, 'Download file', 'secondary')) +
    '</div>' +
    (address
      ? ''
      : '<details class="inside"><summary>Show full ' + boxNames[id] + '</summary>' + box + '</details>')
  );
}
const importBox = (label, placeholder) =>
  '<label>' +
  label +
  '<textarea id="incoming" rows="2" spellcheck="false" autocapitalize="off" placeholder="' +
  placeholder +
  '"></textarea></label><div class="actions">' +
  '<label class="file"><input type="file" accept=".txt,text/plain" id="file">Load file</label>';
const txLink = (key, h) =>
  '<div class="row"><span>' +
  escape(key) +
  '</span><a href="' +
  explorer +
  'tx/' +
  h +
  '" target="_blank" rel="noopener"><code>' +
  short(h) +
  ' ↗</code></a></div>';
const step = (id) => announce((labels[id] || id) + ' · waiting for Stellar…', 'busy');
const status = $('notice');
function announce(text = '', kind = '') {
  status.className = kind;
  status.textContent = text;
}
let data = {},
  draft = '',
  linked = null,
  invalid = '',
  busy = false;
try {
  linked = linkedPlan(location.hash);
} catch (e) {
  invalid = e.message;
}
try {
  data = JSON.parse(localStorage.getItem(storage) || '{}');
} catch {
  announce('Local storage is unavailable. Enable it before starting.', 'error');
}
function save() {
  localStorage.setItem(storage, JSON.stringify(data));
}
const savedPlan = () => data.room?.e.plan || data.guest?.e.plan || data.plan;
const planForDisplay = () => savedPlan() || linked || initial();
// Decide once on entry. Finishing this booking must open its receipt.
const savedConflict =
  linked &&
  data.mode &&
  (!savedPlan() || !sameSplit(savedPlan(), linked) || data.room?.complete || data.guest?.complete);
const num = (n) => decimal(n).replace(/\.00$/, '');
const amount = (v) =>
  String(v / 10000000n) +
  ('.' + String(v % 10000000n).padStart(7, '0')).replace(/0+$/, '').replace(/\.$/, '');
const invoice = (p) => num(total(dues(p))) + ' USDC';
const returned = (p) => num(p.refund) + ' USDC';
function table(role, done = false, p = planForDisplay()) {
  const bills = dues(p);
  const shares = payouts(p).map(amount);
  const dep = total(p.deposits);
  const cells = (values) =>
    values
      .map(
        (v, i) => '<td data-label="' + ['Rental', 'Deposit', 'Total', 'Refund'][i] + '">' + v + '</td>',
      )
      .join('');
  const wide =
    shares.some((v) => v.length > 5) ||
    [...p.rent, ...p.deposits, ...bills, dep, p.refund, total(bills), total(p.rent)].some(
      (v) => num(v).length > 5,
    );
  const rows = crew
    .map(
      (r, i) =>
        '<tr class="' +
        (r === role ? 'active' : '') +
        '"><th scope="row">' +
        roleNames[r] +
        (r === role ? '<span> (you)</span>' : '') +
        '</th>' +
        cells([num(p.rent[i]), num(p.deposits[i]), num(bills[i]), shares[i]]) +
        '</tr>',
    )
    .join('');
  return (
    heading(done ? 'Your final split' : 'The studio bill') +
    '<p>' +
    invoice(p) +
    ' including a ' +
    num(dep) +
    ' USDC deposit. ' +
    (done ? 'The studio returned ' : 'The studio will return ') +
    returned(p) +
    (dep === p.refund ? ' in full.' : ' after a ' + num(dep - p.refund) + ' USDC deduction.') +
    '</p><table class="' +
    (wide ? 'wide' : '') +
    '" aria-label="Booking split in test USDC"><thead><tr>' +
    '<th>Name</th><th>Rental</th><th>Deposit</th><th>Total</th><th>Refund</th>' +
    '</tr></thead><tbody>' +
    rows +
    '</tbody><tfoot>' +
    '<tr><th scope="row">Crew</th>' +
    cells([num(total(p.rent)), num(dep), num(total(bills)), num(p.refund)]) +
    '</tr></tfoot></table><p>Each refund follows that person’s share of the deposit. All amounts are in test USDC.</p></section>'
  );
}
function facts(s) {
  const { e, current: p, proof } = s;
  const signatures =
    p?.xdr
      .map(
        (x, i) =>
          '<small>' +
          (p.round === 1 ? 'Setup' : i ? 'Payment' : 'Mandate') +
          ' · unsigned hash</small><code>' +
          hex(S.TransactionBuilder.fromXDR(x, NET).hash()) +
          '</code>',
      )
      .join('') || '';
  return (
    '<details class="panel"><summary>Booking addresses and signing details</summary><small>Memo</small><code>' +
    escape(e.memo) +
    '</code>' +
    Object.entries(e.accounts)
      .map(([r, k]) => '<small>' + roleNames[r] + '</small><code>' + k + '</code>')
      .join('') +
    '<small>Test USDC issuer</small><code>' +
    e.asset.issuer +
    '</code><small>Return contract</small><code>' +
    e.contract +
    '</code>' +
    (e.expiry ? '<small>Allowance through ledger ' + e.expiry + '</small>' : '') +
    signatures +
    '</details>' +
    (Object.keys(proof).length
      ? '<details class="panel"><summary>View Testnet transactions</summary>' +
        Object.entries(proof)
          .map(([id, r]) => txLink(labels[id] || id, r.hash))
          .join('') +
        '</details>'
      : '')
  );
}
function title(h, intro, role) {
  $('title').textContent = h;
  $('intro').textContent = intro;
  $('role').textContent = role + ' · Stellar Testnet';
}
function host() {
  const s = data.room;
  if (!s) {
    title(
      'Invite Ben and Chi',
      'Ask each guest to open this page on their own device and choose Join booking. Paste the public addresses they send you below.',
      'Hosting as Ada',
    );
    return (
      heading('Guest addresses') +
      '<label>Ben’s public address<input id="ben" placeholder="Paste Ben’s address" autocapitalize="off" autocomplete="off" spellcheck="false"></label>' +
      '<label>Chi’s public address<input id="chi" placeholder="Paste Chi’s address" autocapitalize="off" autocomplete="off" spellcheck="false"></label>' +
      '<div class="actions">' +
      action('create', 'Prepare booking') +
      '</div></section>' +
      table('ada')
    );
  }
  if (s.complete) return complete(s);
  const p = s.e.plan;
  if (s.round === 3 || s.round === 4) {
    const paid = s.round === 3;
    const kept = total(p.deposits) - p.refund;
    title(
      paid ? 'The studio received ' + invoice(p) : returned(p) + ' ready to share',
      paid
        ? 'Now play the studio. ' +
            (kept
              ? 'Keep ' + num(kept) + ' USDC and return the rest of the deposit.'
              : 'Return the full deposit to the shared account.')
        : 'Ben or Chi can now choose Check & distribute on their own device. You can also finish here.',
      'Hosting as Ada',
    );
    return (
      '<section class="handoff"><h2>' +
      (paid ? 'Refund ' + returned(p) : 'Send the crew their shares') +
      '</h2>' +
      (paid ? action('refund', 'Send studio refund') : action('release', 'Check & distribute')) +
      '</section>' +
      table('ada') +
      facts(s)
    );
  }
  const a = s.approvals;
  const ready = a.ben && a.chi;
  title(
    s.round === 1 ? 'Set up the shared account' : 'Approve the studio bill',
    s.round === 1
      ? 'Everyone signs to create the shared account and receive test USDC. The studio gets paid in the next round.'
      : 'Each person signs the deposit agreement and their share of the bill. The studio receives one payment once all three people sign.',
    'Ada · Round ' + s.round + ' of 2',
  );
  if (!s.current) {
    return (
      '<section class="handoff"><h2>' +
      (s.round === 1 ? 'Create the setup request' : 'Ready for the second round') +
      '</h2>' +
      action('issue', 'Prepare round ' + s.round) +
      '</section>' +
      table('ada') +
      facts(s)
    );
  }
  const progress = ['ben', 'chi']
    .map(
      (key) =>
        '<span class="' +
        (a[key] ? 'signed' : 'waiting') +
        '">' +
        (a[key] ? '✓ ' + roleNames[key] + ' signed' : 'Waiting for ' + roleNames[key]) +
        '</span>',
    )
    .join('');
  const canRenew = !s.pending && !s.proof.register && (!s.proof.setup || s.round === 2);
  const expired = s.current.until <= Date.now() / 1000;
  if (canRenew && expired)
    return (
      heading('This request has expired') +
      '<p>Prepare a new request and have both guests sign it again.</p>' +
      '<div class="actions">' +
      action('issue', 'Renew request') +
      '</div></section>' +
      facts(s)
    );

  if (ready) {
    return (
      table('ada') +
      heading('Your turn to sign') +
      '<div class="row">' +
      progress +
      '</div>' +
      '<p>Check the amounts and addresses. Keep this tab open while Stellar confirms the transactions.</p>' +
      '<div class="actions">' +
      action('submit', s.round === 1 ? 'Sign & fund test accounts' : 'Sign & pay ' + invoice(p)) +
      '</div></section>' +
      facts(s)
    );
  }
  return (
    heading('Send the request to both guests') +
    '<p>Share the same request with Ben and Chi by text or file. Each person sends back a signed reply. This request expires at ' +
    new Date(s.current.until * 1000).toLocaleTimeString([], {
      hour: 'numeric',
      minute: '2-digit',
    }) +
    '.</p>' +
    publicBox('request', 'Round ' + s.round + ' request', invite(s)) +
    '</section>' +
    heading('Collect their replies') +
    '<div class="row">' +
    progress +
    '</div>' +
    importBox('One signed reply at a time', 'Paste a reply or load its file below') +
    action('collect', 'Add signature') +
    '</div></section>' +
    table('ada') +
    facts(s)
  );
}
function complete(s) {
  const payment =
    s.proof.checkout?.hash ||
    (s.current?.round === 2 && s.current.xdr?.[1]
      ? hex(S.TransactionBuilder.fromXDR(s.current.xdr[1], NET).hash())
      : null);
  const [ada, ben, chi] = payouts(s.e.plan).map(amount);
  title(
    'Everyone got their share',
    'Stellar confirmed all three refunds. Ada received ' +
      ada +
      ' USDC, Ben received ' +
      ben +
      ' and Chi received ' +
      chi +
      '.',
    'Booking complete',
  );
  return (
    table(s.role || 'ada', true) +
    heading('Keep your receipt') +
    '<p>Check all nine transactions on Stellar and download a copy. New transactions can take a few seconds to appear.</p>' +
    '<div class="actions">' +
    action('receipt', 'Verify & download receipt') +
    (payment
      ? '<a class="secondary" href="./index.html#payment/' +
        escape(payment) +
        '">Open studio receipt ↗</a>'
      : '') +
    '</div></section>' +
    facts(s)
  );
}
function guest() {
  const s = data.guest;
  if (s?.complete) return complete(s);
  if (draft) {
    const g = review(draft, data.secret, s, data.plan);
    const r = g.current.round;
    title(
      'Review as ' + roleNames[g.role],
      r === 1
        ? 'You’re approving the shared account and enabling your test wallet to receive USDC. You won’t pay the studio yet.'
        : 'You’re approving the deposit agreement and your ' +
            num(dues(g.e.plan)[crew.indexOf(g.role)]) +
            ' USDC contribution. All three people must sign.',
      'Round ' + r + ' of 2',
    );
    return (
      table(g.role, false, g.e.plan) +
      facts(g) +
      '<section>' +
      '<p>Confirm the booking account and studio addresses with Ada before signing.</p>' +
      '<div class="actions">' +
      action('approve', r === 1 ? 'Sign setup' : 'Sign agreement & payment') +
      action('cancel', 'Cancel', 'secondary') +
      '</div></section>'
    );
  }
  title(
    s ? 'Send your reply to Ada' : 'Share your address with Ada',
    s
      ? 'Copy your signed reply or send it as a file. Keep this browser open for the next step.'
      : 'This is your new public address. Ada needs it to prepare the first request. Your private key stays on this device.',
    s ? roleNames[s.role] + ' · Round ' + s.current.round + ' of 2' : 'Joining as a guest',
  );
  let out = s
    ? heading('Signed by ' + roleNames[s.role]) +
      publicBox('response', 'Your signed reply', s.reply) +
      '</section>'
    : '<section>' +
      publicBox('address', 'Your public Testnet address', publicOf(data.secret)) +
      '</section>';
  const signed = s?.current.round === 2;
  if (signed) {
    const id = hex(S.TransactionBuilder.fromXDR(s.current.xdr[1], NET).hash());
    out +=
      heading('Share the refund') +
      '<p>When the studio returns ' +
      returned(s.e.plan) +
      ', you can pay all three people here. Ada can close the booking page.</p>' +
      '<div class="actions">' +
      action('release', 'Check & distribute') +
      '</div>' +
      txLink('Expected booking transaction', id) +
      '</section>';
  }
  return (
    out +
    (signed
      ? '<details class="panel"><summary>Did Ada send a revised request?</summary>'
      : heading(s ? 'Ready for round two?' : 'Open Ada’s request')) +
    importBox('Signing request from Ada', 'Paste the request or load its file below') +
    action('review', 'Review request') +
    '</div>' +
    (signed ? '</details>' : '</section>') +
    (s ? table(s.role) + facts(s) : data.plan ? table() : '')
  );
}
function chooseRole() {
  const icon = (path) =>
    '<svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true">' + path + '</svg>';
  if (linked)
    title(
      'Book the studio together',
      'Check the split before you start. Ada, Ben and Chi stand for the three people in the original order.',
      'Test payments only',
    );
  return (
    (linked ? table(undefined, false, linked) : '') +
    '<div class="chooser"><section class="choice">' +
    icon(
      '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18m-12 5 2 2 4-4"/>',
    ) +
    '<h2>Host as Ada</h2><p>Invite Ben and Chi, collect their signatures and play the studio when it’s time to refund the deposit.</p>' +
    action('host', 'Start booking') +
    '</section><section class="choice">' +
    icon('<path d="M5 19l1-5L17 3a2.83 2.83 0 0 1 4 4L10 18l-5 1zm10-14 4 4M3 22h17"/>') +
    '<h2>Join as Ben or Chi</h2><p>Send Ada your public address. Review each request and sign your own share from this browser.</p>' +
    action('guest', 'Join booking', 'secondary') +
    '</section></div>' +
    (linked ? '' : table())
  );
}
function draw() {
  $('reset').hidden = !data.mode;
  if (invalid) {
    $('reset').hidden = true;
    title('Check your booking link', invalid, 'No booking started');
    $('flow').innerHTML =
      '<section class="handoff"><a href="./index.html">Return to the booking desk</a><a href="./crew.html">Open saved booking or example</a></section>';
    return;
  }
  if (savedConflict) {
    $('reset').hidden = true;
    title(
      'You have a saved booking',
      'The table shows the split in your new link. Keep your saved booking here or use a different browser profile for the new one.',
      'This device already has a role',
    );
    $('flow').innerHTML =
      '<section><h2>Choose a booking</h2><p>Replacing the saved booking removes its temporary keys from this browser.</p><div class="actions">' +
      action('resume-saved', 'Open saved booking') +
      action('replace-saved', 'Use the new split', 'secondary') +
      '</div></section>' +
      table(undefined, false, linked);
    return;
  }
  $('flow').innerHTML = data.mode === 'host' ? host() : data.mode === 'guest' ? guest() : chooseRole();
  if ($('file'))
    $('file').onchange = async (ev) => {
      const file = ev.target.files[0];
      if (!file) return;
      if (file.size > 48000)
        return announce('Choose a CrewReturn text file smaller than 48 KB.', 'error');
      $('incoming').value = await file.text();
    };
}
async function handle(id) {
  if (id.startsWith('copy-') || id.startsWith('save-')) {
    const [op, key] = id.split('-'),
      field = $(key);
    if (op === 'copy') {
      try {
        await navigator.clipboard.writeText(field.value);
        announce(
          key === 'request'
            ? 'Request copied. Send it to Ben and Chi.'
            : key === 'address'
              ? 'Address copied. Send it to Ada.'
              : 'Signed reply copied. Send it to Ada.',
        );
      } catch {
        const panel = field.closest('details');
        if (panel) panel.open = true;
        field.focus();
        field.select();
        announce('Text selected. Use your browser’s Copy command.');
      }
    } else {
      const url = URL.createObjectURL(new Blob([field.value], { type: 'text/plain' }));
      const a = document.createElement('a');
      a.href = url;
      const room = data.room || data.guest;
      a.download =
        'crewreturn-' + (room?.role || 'ada') + '-round-' + room.current.round + '-' + key + '.txt';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    }
    return;
  }
  const input = $('incoming')?.value.trim(),
    s = data.room;
  switch (id) {
    case 'resume-saved':
      location.replace(location.href.split('#')[0]);
      return;
    case 'replace-saved':
      if (
        confirm(
          'Remove this browser’s saved booking and temporary keys? Unfinished signatures will be lost.',
        )
      ) {
        localStorage.removeItem(storage);
        location.reload();
      }
      return;
    case 'host':
      data = { mode: 'host', plan: linked || initial() };
      break;
    case 'guest':
      data = { mode: 'guest', secret: makeKey(), plan: linked };
      break;
    case 'create': {
      const ben = $('ben').value.trim();
      const chi = $('chi').value.trim();
      if (!S.StrKey.isValidEd25519PublicKey(ben))
        throw Error('Paste Ben’s full public Testnet address.');
      if (!S.StrKey.isValidEd25519PublicKey(chi))
        throw Error('Paste Chi’s full public Testnet address.');
      if (ben === chi)
        throw Error('Ben and Chi each need their own address. Join from separate browsers.');
      data.room = create(ben, chi, data.plan);
      save();
      draw();
      step('Preparing the account setup');
      await issue(data.room);
      break;
    }
    case 'issue':
      step('Preparing signing request');
      await issue(s);
      break;
    case 'collect':
      if (!input) throw Error('Paste a signed reply from Ben or Chi, or load their file.');
      collect(s, input);
      break;
    case 'review':
      if (!input) throw Error('Paste the request from Ada or load her file.');
      review(input, data.secret, data.guest, data.plan);
      draft = input;
      break;
    case 'approve':
      step('Checking transaction details');
      data.guest = await approve(draft, data.secret, data.guest, data.plan);
      draft = '';
      break;
    case 'cancel':
      draft = '';
      break;
    case 'submit':
      await submit(s, save, step);
      break;
    case 'refund':
      await refund(s, save, step);
      break;
    case 'release':
      await distribute(s || data.guest, s?.secrets.ada || data.secret, save, step);
      break;
    case 'receipt': {
      announce('Retrieving the shared booking and verifying the on-chain returns…', 'busy');
      const room = s || data.guest;
      const { receipt, ledger } = await receiptFor(room.e);
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(receipt, null, 2)], { type: 'application/json' }),
      );
      const a = document.createElement('a');
      a.href = url;
      a.download = room.e.memo + '.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      announce('All nine transactions verified at ledger ' + ledger + '. Receipt download requested.');
      return;
    }
    default:
      return;
  }
  save();
  draw();
  announce();
  $('title').focus({ preventScroll: true });
  window.scrollTo(0, 0);
}
$('flow').addEventListener('click', async (ev) => {
  const id = ev.target.closest('[data-do]')?.dataset.do;
  if (!id || busy) return;
  busy = true;
  $('flow').setAttribute('aria-busy', 'true');
  $('flow')
    .querySelectorAll('button')
    .forEach((button) => {
      button.disabled = true;
    });
  announce();
  try {
    await handle(id);
  } catch (error) {
    if (['create', 'submit', 'issue', 'refund', 'release'].includes(id) && data.room) draw();
    announce(error.message || 'Action failed. Check the request or reply and try again.', 'error');
    status.scrollIntoView({ block: 'nearest' });
  } finally {
    busy = false;
    $('flow').setAttribute('aria-busy', 'false');
    $('flow')
      .querySelectorAll('button')
      .forEach((button) => {
        button.disabled = false;
      });
  }
});
$('reset').onclick = () => {
  if (
    !busy &&
    confirm(
      'Forget the disposable keys and progress on this device? Any unfinished signing here will be lost.',
    )
  ) {
    localStorage.removeItem(storage);
    location.reload();
  }
};
window.addEventListener('hashchange', () => location.reload());
draw();

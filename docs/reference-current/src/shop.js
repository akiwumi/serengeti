// Wallet and store, following the store design doc.
//   Coins  are earned only (focus sessions, field notes, snares). They cannot be bought.
//   Acacia Seeds are bought with money through the App Store and never expire.
// Most items cost coins or Seeds; a few premium cosmetics are Seeds only.
// Recovery supplies are coins only, so a setback can never be paid away.
// Nothing that changes the animals or the simulation is sold for money. No paid mystery boxes.
import { S, set, spend, updateStudy } from './state.js?v=2';
import { native } from './native.js?v=2';
import { newId } from './study-store.mjs';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
const DAY = 864e5;
const demo = new URLSearchParams(location.search).has('demo');

export const CATALOG = [
  { id: 'flag-kanga', cat: 'Outpost décor', name: 'Kanga flag', desc: 'A red and gold kanga-print flag over every outpost', coins: 120, seeds: 60, slot: 'flag', value: 0xC0533A },
  { id: 'flag-indigo', cat: 'Outpost décor', name: 'Indigo flag', desc: 'A deep indigo flag over every outpost', coins: 120, seeds: 60, slot: 'flag', value: 0x3E4A7A },
  { id: 'lantern-brass', cat: 'Outpost décor', name: 'Brass lantern', desc: 'A brighter, warmer outpost lantern at night', coins: 150, seeds: 80, slot: 'lantern', value: 1.9 },
  { id: 'rover-sand', cat: 'Vehicle and gear', name: 'Sand Land Rover paint', desc: 'Shows on your Land Rover from Head Ranger', coins: 200, seeds: 100, slot: 'rover', value: 0xC9A56A },
  { id: 'rover-terra', cat: 'Vehicle and gear', name: 'Red-earth Land Rover paint', desc: 'Shows on your Land Rover from Head Ranger', coins: 200, seeds: 100, slot: 'rover', value: 0xA8613E },
  { id: 'journal-cover', cat: 'Vehicle and gear', name: 'Leather field-journal cover', desc: 'For your field notes', coins: 90, seeds: 45, slot: 'journal' },
  { id: 'sound-dawn', cat: 'Sound packs', name: 'Dawn chorus', desc: 'Busier birdsong for focus sessions', coins: 100, seeds: 50, slot: 'sound', value: 'dawn' },
  { id: 'sound-thunder', cat: 'Sound packs', name: 'Distant thunder', desc: 'Rain with far-off thunder', coins: 100, seeds: 50, slot: 'sound', value: 'thunder' },
  { id: 'cape', cat: 'Ranger wardrobe', name: 'Rain cape', desc: 'Shows on your ranger once the illustrators’ outfit art is ready', coins: 180, seeds: 90, slot: 'outfit' },
  { id: 'hat-badge', cat: 'Ranger wardrobe', name: 'Lion hat badge', desc: 'Premium. Shows once the outfit art is ready', seeds: 120, slot: 'outfit' },
  { id: 'theme-stars', cat: 'Landscape themes', name: 'Starry night sky', desc: 'Premium. A deeper, brighter night sky', seeds: 200, slot: 'theme', value: 'stars' },
  { id: 'bowser', cat: 'Recovery supplies', name: 'Water bowser', desc: 'Fills every trough in every region', coins: 40, consumable: true },
  { id: 'vetkit', cat: 'Recovery supplies', name: 'Vet kit', desc: 'Brings every hungry family back to full', coins: 30, consumable: true },
  { id: 'fencing', cat: 'Recovery supplies', name: 'Spare fencing', desc: 'Clears every snare in the region you are in', coins: 35, consumable: true },
  { id: 'donate', cat: 'Conservation', name: 'Fund a ranger patrol', desc: 'We turn 500 coins into a real donation to a conservation partner, once a month', coins: 500, donation: true },
];
export const SEED_PACKS = [
  { id: 'org.serengeti.seeds.100', seeds: 100, price: '$0.99' },
  { id: 'org.serengeti.seeds.550', seeds: 550, price: '$4.99', tag: 'Popular' },
  { id: 'org.serengeti.seeds.1200', seeds: 1200, price: '$9.99', tag: 'Best value' },
];
export const PASS = [
  { id: 'org.serengeti.pass.monthly', name: 'Ranger Pass · monthly', price: '$2.99 a month' },
  { id: 'org.serengeti.pass.yearly', name: 'Ranger Pass · yearly', price: '$19.99 a year', tag: 'Save 44%' },
  { id: 'org.serengeti.pass.lifetime', name: 'Ranger Pass · lifetime', price: '$39.99 once' },
];
const PASS_PERKS = ['A monthly allowance of 100 Seeds', 'One exclusive seasonal outfit each month', 'Every story chapter as it arrives', 'Full field reports and export', 'Extra co-patrol slots with friends'];

const COIN = '<svg viewBox="0 0 24 24" width="16" height="16"><circle cx="12" cy="12" r="10" fill="#E8B04A"/><circle cx="12" cy="12" r="6.5" fill="none" stroke="#B9772F" stroke-width="2"/></svg>';
const SEED = '<svg viewBox="0 0 24 24" width="16" height="16"><path d="M12 3 C6 8 6 16 12 21 C18 16 18 8 12 3z" fill="#7C8558"/><path d="M12 6 V19" stroke="#B9BE8E" stroke-width="1.6"/></svg>';
export const ICONS = { COIN, SEED };

const CSS = `
.sp{position:fixed;inset:auto 0 0 0;margin:0 auto;width:min(560px,100%);height:min(88vh,760px);background:var(--card);border-radius:24px 24px 0 0;z-index:6;transform:translateY(105%);transition:transform .35s cubic-bezier(.2,.8,.2,1);display:flex;flex-direction:column;box-shadow:0 -10px 60px rgba(58,36,24,.3)}
.sp.show{transform:none}.sp .wp-b{flex:1;overflow-y:auto;padding:16px 16px calc(16px + env(safe-area-inset-bottom))}
.bal{display:grid;grid-template-columns:1fr 1fr;gap:8px}.bal .kpi b{display:flex;gap:6px;align-items:center}
.ledger .row2{padding:8px 0}.ledger .amt{font-weight:800;min-width:70px;text-align:right}.ledger .amt.pos{color:#5E6E44}.ledger .amt.neg{color:#A8613E}
.items{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:8px}
.item{background:#F6EEE2;border-radius:16px;padding:12px;display:flex;flex-direction:column;gap:6px}.item b{font:600 15px Georgia,serif}.item small{color:var(--muted);font-size:12px;flex:1}
.item .buy{display:flex;gap:6px;flex-wrap:wrap}.item .buy .btn{padding:6px 10px;font-size:12.5px;display:inline-flex;gap:4px;align-items:center}
.item.owned{outline:2px solid #7C8558}.tag{font:700 10.5px system-ui;background:var(--gold);color:#4E2A1A;border-radius:999px;padding:2px 7px;align-self:flex-start}
.iap{display:flex;justify-content:space-between;align-items:center;gap:10px;background:#F6EEE2;border-radius:14px;padding:10px 12px;margin-bottom:8px}
.iap b{display:flex;gap:6px;align-items:center}.iap small{color:var(--muted);display:block}
.legal{font-size:11.5px;color:var(--muted);margin-top:10px}
.sp-ask{position:fixed;inset:0;z-index:20;background:rgba(40,24,14,.45);display:grid;place-items:center;padding:20px}
.sp-ask-c{background:var(--card);border-radius:20px;padding:18px;max-width:340px}.sp-ask-c h3{margin:0 0 6px;font:600 19px Georgia,serif}.sp-ask-c p{margin:0 0 14px;color:var(--muted);font-size:14px}
.sp-ask-b{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap}`;

let tab = 'wallet', products = null, game = null;
export function initShop(g) {
  game = g;
  if ($('sp')) { applyCosmetics(); return; }
  S.owned = S.owned || []; S.equip = S.equip || {}; S.inv = S.inv || {}; S.seeds = S.seeds || 0;
  // coins held before the history began (the welcome coins) get one opening entry, so the history adds up
  if (!S.ledgerOpened) {
    const net = (S.ledger || []).filter(x => x.cur === 'coins').reduce((a, x) => a + x.amt, 0), open = S.coins - net;
    if (open > 0) { S.ledger = S.ledger || []; S.ledger.push({ id: 'welcome-coins', t: Math.min(Date.now(), ...S.ledger.map(x => x.t)) - 1, cur: 'coins', amt: open, reason: 'Welcome coins' }); }
    S.ledgerOpened = true; set('ledger', S.ledger || []);
  }
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const p = document.createElement('div'); p.className = 'sp'; p.id = 'sp';
  p.innerHTML = `<div class="wp-h"><h2 id="sp-title">Wallet</h2><button class="x2" id="sp-x" aria-label="Close">×</button></div>
    <div class="tabs"><button data-st="wallet">Wallet</button><button data-st="store">Store</button></div><div class="wp-b" id="sp-b"></div>`;
  document.body.appendChild(p);
  $('sp-x').onclick = () => p.classList.remove('show');
  p.querySelector('.tabs').onclick = (e) => { const t = e.target.closest('[data-st]')?.dataset.st; if (t) { tab = t; render(); } };
  $('sp-b').addEventListener('click', onClick);
  applyCosmetics();
}
export function openShop(t = 'wallet') { tab = t; $('sp').classList.add('show'); render(); if (t === 'store' && demo) loadProducts(); }

async function loadProducts() {
  if (products || !native.ios) return;
  const r = await native.products([...SEED_PACKS, ...PASS].map(x => x.id));
  products = (r && r.products) || [];
  render();
}
const live = (id) => (products || []).find(p => p.id === id);

function render() {
  if (!$('sp')?.classList.contains('show')) return;
  document.querySelectorAll('#sp .tabs [data-st]').forEach(b => b.classList.toggle('on', b.dataset.st === tab));
  $('sp-title').textContent = tab === 'wallet' ? 'Wallet' : 'Store';
  $('sp-b').innerHTML = tab === 'wallet' ? walletView() : storeView();
}

function walletView() {
  const L = S.ledger || [], now = Date.now();
  const sum = (cur, since, sign) => L.filter(x => x.cur === cur && x.t >= since && Math.sign(x.amt) === sign).reduce((a, x) => a + Math.abs(x.amt), 0);
  const startToday = new Date(); startToday.setHours(0, 0, 0, 0);
  const bySource = {}; L.filter(x => x.cur === 'coins' && x.amt > 0).forEach(x => { const k = x.reason.split(' · ')[0]; bySource[k] = (bySource[k] || 0) + x.amt; });
  const max = Math.max(1, ...Object.values(bySource));
  return `<div class="bal"><div class="kpi"><b>${COIN}${S.coins}</b><small>Coins · earned by focusing and caring</small></div><div class="kpi"><b>${SEED}${S.seeds || 0}</b><small>Acacia Seeds · from the App Store</small></div></div>
    <div class="kpis" style="margin-top:8px"><div class="kpi"><b>+${sum('coins', +startToday, 1)}</b><small>Coins earned today</small></div><div class="kpi"><b>+${sum('coins', now - 7 * DAY, 1)}</b><small>Earned in 7 days</small></div><div class="kpi"><b>+${sum('coins', 0, 1)}</b><small>Earned in total</small></div>
      <div class="kpi"><b>${sum('coins', 0, -1) ? '−' + sum('coins', 0, -1) : 0}</b><small>Coins spent</small></div><div class="kpi"><b>${S.pass ? 'Active' : '–'}</b><small>Ranger Pass</small></div><div class="kpi"><b>${S.donations || 0}</b><small>Patrols funded</small></div></div>
    <div class="sec">Where your coins come from</div>${Object.entries(bySource).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div class="tp"><span style="flex:1">${esc(k)}</span><span class="bar" style="max-width:150px"><i style="width:${v / max * 100}%;background:var(--gold)"></i></span><span style="min-width:56px;text-align:right">${v}</span></div>`).join('') || '<p style="color:var(--muted)">Finish a focus session to earn your first coins.</p>'}
    <div class="sec">History</div><div class="ledger">${L.slice(0, 80).map(x => `<div class="row2"><label>${esc(x.reason)}<small>${new Date(x.t).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</small></label><span class="amt ${x.amt > 0 ? 'pos' : 'neg'}">${x.amt > 0 ? '+' : '−'}${Math.abs(x.amt)} ${x.cur === 'coins' ? COIN : SEED}</span></div>`).join('') || '<p style="color:var(--muted)">Nothing yet.</p>'}</div>
    <div class="sec">How to earn coins</div><p style="margin:0;color:var(--muted);font-size:13px">Focus sessions earn about 20 coins for 25 minutes. Fed families write field notes worth 12 coins. Clearing a snare earns 5. Coins can’t be bought.</p>`;
}

function storeView() {
  const catalog = demo ? CATALOG : CATALOG.filter(item => !item.consumable && !item.donation);
  const cats = [...new Set(catalog.map(i => i.cat))];
  const itemHtml = (it) => {
    const owned = S.owned.includes(it.id), equipped = it.slot && S.equip[it.slot] === it.id, count = S.inv[it.id] || 0;
    let actions = '';
    if (it.consumable) actions = `<button class="btn" data-buy="${it.id}" data-cur="coins" ${S.coins < it.coins ? 'disabled' : ''}>${COIN}${it.coins}</button>${count ? `<button class="btn ghost" data-use="${it.id}">Use (${count})</button>` : ''}`;
    else if (it.donation) actions = `<button class="btn" data-buy="${it.id}" data-cur="coins" ${S.coins < it.coins || donatedThisMonth() ? 'disabled' : ''}>${COIN}${it.coins}</button>${donatedThisMonth() ? '<small>Funded this month. Thank you.</small>' : ''}`;
    else if (owned) actions = it.slot && ['flag', 'lantern', 'rover', 'sound', 'theme'].includes(it.slot) ? `<button class="btn ${equipped ? 'ghost' : ''}" data-equip="${it.id}">${equipped ? 'In use' : 'Use'}</button>` : '<small>Owned</small>';
    else actions = `${it.coins ? `<button class="btn" data-buy="${it.id}" data-cur="coins" ${S.coins < it.coins ? 'disabled' : ''}>${COIN}${it.coins}</button>` : ''}${it.seeds ? `<button class="btn ghost" data-buy="${it.id}" data-cur="seeds" ${(S.seeds || 0) < it.seeds ? 'disabled' : ''}>${SEED}${it.seeds}</button>` : ''}`;
    return `<div class="item ${owned ? 'owned' : ''}">${!it.coins && it.seeds ? '<span class="tag">Premium</span>' : ''}<b>${esc(it.name)}</b><small>${esc(it.desc)}</small><div class="buy">${actions}</div></div>`;
  };
  const iap = (x, extra = '') => { const p = live(x.id); return `<div class="iap"><div><b>${extra}${esc(x.name || `${x.seeds} Seeds`)}${x.tag ? ` <span class="tag">${x.tag}</span>` : ''}</b><small>${p ? p.price : x.price}</small></div>
    <button class="btn" data-iap="${x.id}" ${!native.ios ? 'disabled' : ''}>${S.pass && S.pass.id === x.id ? 'Active' : 'Buy'}</button></div>`; };
  const note = !native.ios ? '<p class="legal">App Store purchases work in the iPhone app.</p>'
    : products && !products.length ? '<p class="legal">These products aren’t live on the App Store yet. In this test build a purchase is simulated and nothing is charged. Run from Xcode with Serengeti.storekit to test real App Store sheets.</p>' : '';
  return `<div class="bal"><div class="kpi"><b>${COIN}${S.coins}</b><small>Coins</small></div><div class="kpi"><b>${SEED}${S.seeds || 0}</b><small>Acacia Seeds</small></div></div>
    ${cats.map(c => `<div class="sec">${c}</div><div class="items">${catalog.filter(i => i.cat === c).map(itemHtml).join('')}</div>`).join('')}
    ${demo ? `<div class="sec">Acacia Seeds · App Store</div>${SEED_PACKS.map(x => iap(x, SEED)).join('')}
    <div class="sec">Ranger Pass · App Store</div>${PASS.map(x => iap(x)).join('')}${note}` : ''}
    <button class="btn ghost" data-restore="1" ${!native.ios ? 'disabled' : ''}>Restore purchases</button>`;
}

function donatedThisMonth() { const d = S.lastDonation && new Date(S.lastDonation), n = new Date(); return d && d.getMonth() === n.getMonth() && d.getFullYear() === n.getFullYear(); }

async function onClick(e) {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if (d.buy) {
    const it = CATALOG.find(x => x.id === d.buy), cur = d.cur;
    if (!spend({ [cur]: it[cur] }, `Store · ${it.name}`)) return game.toast(cur === 'coins' ? 'Not enough coins yet' : 'Not enough Seeds');
    if (it.consumable) { S.inv[it.id] = (S.inv[it.id] || 0) + 1; set('inv', S.inv); }
    else if (it.donation) { S.donations = (S.donations || 0) + 1; S.lastDonation = Date.now(); set('donations', S.donations); game.toast('Thank you. A ranger patrol will be funded in your name.'); }
    else { S.owned.push(it.id); if (it.slot) S.equip[it.slot] = it.id; set('owned', S.owned); set('equip', S.equip); applyCosmetics(); }
    if (!it.donation) game.toast(`${it.name} ${it.consumable ? 'added to your supplies' : 'is yours'}`);
    native.haptic('success'); render();
  } else if (d.use) {
    if (!S.inv[d.use]) return;
    if (d.use === 'bowser') { Object.keys(S.troughs || {}).forEach(k => S.troughs[k] = 1); set('troughs', S.troughs); game.toast('Every trough is full'); }
    if (d.use === 'vetkit') { Object.values(S.fams || {}).forEach(r => Object.values(r).forEach(f => { f.hunger = 100; })); set('fams', S.fams); game.toast('Every family is fed and healthy'); }
    if (d.use === 'fencing') { const ok = game.clearSnares && game.clearSnares(); if (!ok) return game.toast('Use fencing inside a region'); game.toast('Every snare here is cleared'); }
    S.inv[d.use]--; set('inv', S.inv); render();
  } else if (d.equip) {
    const it = CATALOG.find(x => x.id === d.equip); S.equip[it.slot] = S.equip[it.slot] === it.id ? null : it.id; set('equip', S.equip); applyCosmetics(); render();
  } else if (d.iap) {
    await buyIap(d.iap);
  } else if (d.restore) {
    const r = await native.restore(); const ids = (r && r.entitlements) || [];
    if (r?.status !== 'ok') { game.toast('Could not restore purchases. Try again.'); return; }
    const pass = PASS.find(p => ids.includes(p.id)); set('pass', pass ? { id: pass.id, since: Date.now() } : null);
    game.toast(ids.length ? 'Purchases restored' : 'Nothing to restore'); render();
  }
}

// small in-game dialog (window.confirm does nothing inside the iOS web view)
export function ask(title, text, yes) {
  return new Promise(res => {
    const d = document.createElement('div'); d.className = 'sp-ask';
    d.innerHTML = `<div class="sp-ask-c"><h3>${esc(title)}</h3><p>${esc(text)}</p><div class="sp-ask-b"><button class="btn ghost" data-a="0">Cancel</button><button class="btn" data-a="1">${esc(yes)}</button></div></div>`;
    d.onclick = (e) => { const a = e.target.closest('[data-a]'); if (!a && e.target !== d) return; d.remove(); res(a ? a.dataset.a === '1' : false); };
    document.body.appendChild(d);
  });
}

async function buyIap(id) {
  if (!demo) return;
  let r = await native.purchase(id);
  if (r && r.status === 'unavailable') {
    // Not live on the App Store yet: the test build simulates it, clearly labelled, with no charge.
    if (!await ask('Test purchase', 'This product isn’t live on the App Store yet. Simulate the purchase in this test build? Nothing is charged.', 'Test purchase (no charge)')) return;
    r = { status: 'purchased', product: id, transaction: 'demo:' + newId(), test: true };
  }
  if (!r || r.status !== 'purchased') { if (r && r.status === 'pending') game.toast('Waiting for approval, for example Ask to Buy'); else if (r && r.status !== 'cancelled') game.toast('The purchase didn’t go through'); return; }
  await credit(r);
}
async function credit({ product: id, transaction, test = false }) {
  if (!transaction) return;
  const pack = SEED_PACKS.find(x => x.id === id), pass = PASS.find(x => x.id === id), label = test ? ' (test, no charge)' : '';
  if (!pack && !pass) return;
  const key = 'storekit:' + transaction;
  try {
    const credited = await updateStudy(draft => {
      if (draft.ledger?.some(item => item.id === key)) return false;
      const seeds = pack?.seeds ?? 100;
      draft.seeds = (draft.seeds || 0) + seeds;
      (draft.ledger ||= []).unshift({ id: key, t: Date.now(), cur: 'seeds', amt: seeds, reason: `App Store · ${seeds} Seeds${label}` });
      if (pass) draft.pass = { id, since: Date.now(), test };
      return true;
    });
    if (!test) native.post({ type: 'finishPurchase', transaction });
    if (credited) { native.haptic('success'); game?.toast(pack ? `${pack.seeds} Seeds added` : 'Ranger Pass restored'); render(); }
  } catch {
    game?.toast('Could not save your purchase. It will be retried.');
  }
}
// purchases approved later in the app (Ask to Buy, interrupted purchases)
window.addEventListener('serengeti-purchase', e => credit(e.detail));

// Bought cosmetics show in the game.
export function applyCosmetics() {
  const flag = CATALOG.find(x => x.id === S.equip?.flag), lantern = CATALOG.find(x => x.id === S.equip?.lantern);
  const rover = CATALOG.find(x => x.id === S.equip?.rover), theme = S.equip?.theme === 'theme-stars';
  game?.cosmetics?.({ flag: flag ? flag.value : null, lantern: lantern ? lantern.value : 1, rover: rover ? rover.value : null, stars: theme });
}
export function equipped(slot) { const it = CATALOG.find(x => x.id === (S.equip || {})[slot]); return it ? it.value : null; }
export function ownedSounds() { return CATALOG.filter(x => x.slot === 'sound' && (S.owned || []).includes(x.id)).map(x => [x.value, x.name]); }

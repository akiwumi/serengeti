// The menu beside the timer: profile and photo, find your ranger, friends (search, add,
// remove), study groups, messages, wallet and store, and the field watch tabs.
import { scene } from './savanna-art.js?v=4';
import { S, set, rankIndex, RANKS } from './state.js?v=3';
import { RANK_LOOK } from './social.js?v=3';
import { ask } from './shop.js?v=4';
import { settingsGear } from './icons.js?v=2';
export { ask };

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
const GROUP_MAX = 12;

const I = {
  profile: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 5-7 8-7s7 2 8 7"/>',
  find: '<circle cx="12" cy="12" r="7"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/><circle cx="12" cy="12" r="2" fill="currentColor"/>',
  friends: '<circle cx="9" cy="8" r="3.5"/><circle cx="17" cy="9" r="2.8"/><path d="M2.5 20c.8-4 3.6-6 6.5-6s5.7 2 6.5 6M15 14.5c3 0 5.5 1.6 6.3 5"/>',
  groups: '<rect x="3" y="4" width="18" height="13" rx="3"/><path d="M8 21h8M12 17v4M7 9h10M7 12.5h6"/>',
  messages: '<path d="M4 5h16v11H9l-5 4z"/>',
  wallet: '<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10h18"/><circle cx="16.5" cy="14.5" r="1.4" fill="currentColor"/>',
  store: '<path d="M4 9l1.5-5h13L20 9M4 9h16v11H4zM9 20v-6h6v6"/>',
  timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>',
  planner: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  stats: '<path d="M5 20V11M12 20V5M19 20v-7"/>',
  badges: '<circle cx="12" cy="9" r="6"/><path d="M8.5 14 7 22l5-3 5 3-1.5-8"/>',
  settings: settingsGear,
  ghost: '<path d="M6 20V10a6 6 0 0 1 12 0v10l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5z"/><circle cx="10" cy="10" r="1" fill="currentColor"/><circle cx="14" cy="10" r="1" fill="currentColor"/>',
  today: '<circle cx="12" cy="12" r="4.5"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/>',
  history: '<path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1"/><path d="M3 4v4.5h4.5M12 7.5V12l3 2"/>',
  weekly: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4M8.5 15l2.2 2.2L15.5 13"/>',
  copatrol: '<circle cx="8" cy="9" r="3"/><circle cx="16" cy="9" r="3"/><path d="M2.5 20c.6-3.4 2.9-5.2 5.5-5.2s4.9 1.8 5.5 5.2M10.5 20c.6-3.4 2.9-5.2 5.5-5.2s4.9 1.8 5.5 5.2"/>',
  family: '<circle cx="7" cy="8" r="2"/><circle cx="12" cy="6" r="2"/><circle cx="17" cy="8" r="2"/><path d="M12 11c-3.5 0-6 3.6-6 6.2 0 2 1.6 2.8 3.2 2.3 1-.3 1.8-.7 2.8-.7s1.8.4 2.8.7c1.6.5 3.2-.3 3.2-2.3 0-2.6-2.5-6.2-6-6.2z"/>',
  backup: '<path d="M7 18a4.5 4.5 0 0 1-.6-9A6 6 0 0 1 18 9.5a4 4 0 0 1-.5 8.5z"/><path d="M12 15.5V11M9.8 13l2.2-2.2 2.2 2.2"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
};
const ic = (k) => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${I[k]}</svg>`;

const CSS = `
.hb{position:fixed;inset:auto 0 0 0;margin:0 auto;width:min(560px,100%);height:min(86vh,740px);background:var(--card);border-radius:24px 24px 0 0;z-index:6;transform:translateY(105%);transition:transform .32s cubic-bezier(.2,.8,.2,1);display:flex;flex-direction:column;box-shadow:0 -10px 60px rgba(58,36,24,.3)}
.hb.show{transform:none}.hb-h{display:flex;align-items:center;gap:6px;padding:12px 14px 10px;border-bottom:1px solid var(--line)}.hb-h h2{margin:0;font:600 22px Georgia,serif;flex:1}
.hb-back{border:0;background:none;color:var(--ink);cursor:pointer;padding:4px;display:grid;place-items:center}
.hb-b{flex:1;overflow-y:auto;padding:14px 16px calc(18px + env(safe-area-inset-bottom))}
.tiles{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.tile{border:0;background:#F6EEE2;border-radius:16px;padding:14px 6px 12px;display:flex;flex-direction:column;align-items:center;gap:6px;font:600 13px system-ui;color:var(--ink);cursor:pointer;position:relative}
.tile svg{color:var(--terra-d)}.tile .ct{position:absolute;top:6px;right:8px;background:#C0533A;color:#fff;border-radius:999px;font:700 11px system-ui;padding:1px 6px}
.hb-me{display:flex;gap:12px;align-items:center;background:#F6EEE2;border-radius:18px;padding:12px;margin-bottom:12px;cursor:pointer;border:0;width:100%;text-align:left;font:inherit;color:var(--ink)}
.hb-me b{font:600 18px Georgia,serif;display:block}.hb-me small{color:var(--muted)}
.prow{display:flex;gap:10px;align-items:center;padding:10px 0;border-bottom:1px solid #F0E6D8}.prow .who{flex:1;min-width:0}.prow .who b{display:block}.prow .who small{color:var(--muted);font-size:12px}
.prow .acts{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;max-width:52%}.prow .btn{padding:7px 11px;font-size:13px}
.hb-top{flex:none;padding:0 16px}.hb-top:empty{display:none}
.fsearch{position:relative;display:flex;align-items:center;margin:0 0 4px;border-radius:16px;box-shadow:0 6px 14px rgba(110,56,29,.12)}.fsearch svg{position:absolute;left:13px;color:var(--muted);pointer-events:none}.fsearch .search{padding-left:40px}
.search{width:100%;min-width:0;font:inherit;font-size:max(16px,1em);padding:11px 14px;border-radius:14px;border:2px solid var(--line);background:#fff}
.pickf{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}.pickf button{border:2px solid var(--line);background:#fff;border-radius:999px;padding:3px 10px 3px 3px;display:flex;gap:6px;align-items:center;font:600 13px system-ui;color:var(--ink);cursor:pointer}
.pickf button.on{border-color:var(--terra);background:#FFF3E6}
.gcard{background:#F6EEE2;border-radius:16px;padding:12px;margin-bottom:8px;display:flex;gap:10px;align-items:center;cursor:pointer;border:0;width:100%;text-align:left;font:inherit;color:var(--ink)}
.gcard b{font:600 17px Georgia,serif;display:block}.gcard small{color:var(--muted)}
.photo{display:flex;gap:16px;align-items:center;margin:4px 0 8px}.photo .acts{display:flex;flex-direction:column;gap:6px}
.status{font:600 11px system-ui;border-radius:999px;padding:2px 8px;background:#EADCC6;color:var(--muted)}.status.ok{background:#DDE5CC;color:#4E5E36}
.note{font-size:12.5px;color:var(--muted);margin:8px 0 0}`;

export function initHub(ctx) {
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const p = document.createElement('div'); p.className = 'hb'; p.id = 'hb';
  p.innerHTML = `<div class="hb-h"><button class="hb-back" id="hb-back" aria-label="Back">${ic('back')}</button><h2 id="hb-title">Menu</h2><button class="x2" id="hb-x" aria-label="Close">×</button></div><div class="hb-top" id="hb-top"></div><div class="hb-b" id="hb-b"></div>
    <input type="file" accept="image/*" id="hb-file" hidden>`;
  document.body.appendChild(p);
  let view = 'menu', stack = [], query = '', draft = null;
  const F = ctx.friends, byId = (id) => F.find(f => f.id === id);
  const groups = () => (S.groups = S.groups || []);
  const incoming = () => (S.friendRequests || []).filter(id => byId(id) && !ctx.isFriend(byId(id)) && !ctx.isBlocked(byId(id)));
  const sent = () => (S.sentRequests || []).filter(id => byId(id) && !ctx.isFriend(byId(id)));
  const unreadAll = () => ctx.visibleFriends().reduce((a, f) => a + ctx.unread(f.id), 0) + groups().reduce((a, g) => a + ctx.unread('group:' + g.id), 0);

  function go(v, push = true) { if (push && view !== v) stack.push(view); view = v; p.classList.add('show'); render(); }
  function back() { view = stack.pop() || 'menu'; render(); }
  function close() { p.classList.remove('show'); stack = []; }
  $('hb-x').onclick = close; $('hb-back').onclick = back;

  function render() {
    const views = { menu: vMenu, profile: vProfile, friends: vFriends, groups: vGroups, newgroup: vNewGroup, messages: vMessages };
    const [kind, id] = view.split(':');
    const [title, html, top = ''] = kind === 'group' ? vGroup(id) : views[kind]();
    $('hb-title').textContent = title; $('hb-b').innerHTML = html;
    // A page's fixed strip (the friends search) sits above the scrolling list and is kept while
    // typing, so the field never loses focus or moves.
    const strip = $('hb-top');
    if (!top) { strip.innerHTML = ''; strip.dataset.view = ''; }
    else if (strip.dataset.view !== view) { strip.innerHTML = top; strip.dataset.view = view; }
    p.classList.toggle('has-top', !!top);
    p.classList.toggle('plain', view !== 'menu');   // pages without the picture start below the floating header
    $('hb-back').style.visibility = view === 'menu' ? 'hidden' : 'visible';
    refresh();
  }
  // Unread messages put a dot on Menu and Chats in the navigation bar; friend requests on Friends.
  function dot(b, on) {
    if (!b) return; let d = b.querySelector('.dot');
    if (on && !d) { d = document.createElement('span'); d.className = 'dot'; b.appendChild(d); } else if (!on && d) d.remove();
  }
  function refresh() {
    const n = unreadAll(), r = incoming().length;
    dot($('menubtn'), n || r); dot($('navchats'), n); dot(document.querySelector('.appnav [data-nav="friends"]'), r);
  }

  const who = (f, extra = '') => `<span>${ctx.face(f, 44)}</span><span class="who"><b>${esc(f ? ctx.fname(f) : `${S.name || 'You'} (you)`)}</b><small>${RANKS[f ? f.rank : rankIndex()].name}${f ? ` · ${esc(f.regionName)}` : ''}${extra}</small></span>`;

  // ---------------------------------------------------------------- menu
  function vMenu() {
    const tone = { find: '#C0623A', friends: '#7C9A52', groups: '#5E8FA0', messages: '#C98A3A', wallet: '#B98A2E', store: '#8E5A8A', timer: '#3E2418',
      today: '#E0A43A', planner: '#7C9A52', history: '#86492A', weekly: '#5E8FA0', stats: '#C0623A', family: '#B8693C', copatrol: '#5E7A3A',
      backup: '#5E8FA0', badges: '#C98A3A', settings: '#7A5B44', ghost: '#8A8A9A' };
    const t = (act, k, label, count = 0) => `<button class="tile" data-go="${act}"><span class="sv-ico" style="background:${tone[k] || '#C0623A'}">${ic(k)}</span>${label}${count ? `<span class="ct">${count}</span>` : ''}</button>`;
    const fu = ctx.visibleFriends().reduce((a, f) => a + ctx.unread(f.id), 0), gu = groups().reduce((a, g) => a + ctx.unread('group:' + g.id), 0);
    return ['Menu', `${scene('menu', { ranger: S.avatar === 'male' ? 'ranger-male' : 'ranger' })}<button class="hb-me" data-go="profile">${ctx.myFace(56)}<span><b>${esc(S.name || 'Your ranger')}</b><small>${RANKS[rankIndex()].name} · Profile and photo</small></span></button>
      <div class="tiles">
        ${t('find', 'find', 'Find my ranger')}${t('friends', 'friends', 'Friends', incoming().length)}${t('settings', 'settings', 'Settings')}
        ${t('groups', 'groups', 'Study groups', gu)}
        ${t('messages', 'messages', 'Messages', fu)}${t('wallet', 'wallet', 'Wallet')}${t('store', 'store', 'Store')}
        ${t('timer', 'timer', 'Focus timer')}${t('today', 'today', 'Today')}${t('planner', 'planner', 'Study planner')}
        ${t('history', 'history', 'History')}${t('weekly', 'weekly', 'Weekly briefing')}${t('stats', 'stats', 'Stats')}
        ${t('family', 'family', 'Your family')}${t('copatrol', 'copatrol', 'Co-patrol')}${t('backup', 'backup', 'Backup')}
        ${t('badges', 'badges', 'Badges')}${t('ghost', 'ghost', S.ghost ? 'Ghost mode on' : 'Ghost mode off')}
      </div>`];
  }

  // ---------------------------------------------------------------- profile and photo
  function vProfile() {
    const i = rankIndex(), young = S.age === 'u13';
    return ['Profile', `<div class="photo">${ctx.myFace(96)}<div class="acts">
        ${young ? '' : `<button class="btn" data-photo="pick">${S.photo ? 'Change photo' : 'Add a photo'}</button>${S.photo ? '<button class="btn ghost" data-photo="remove">Remove photo</button>' : ''}`}</div></div>
      <p class="note" style="margin-top:0">${young ? 'Photos are off for rangers under 13. Friends see your ranger art instead.' : 'Only your friends see your photo: in search, on the map, in messages and in study groups. Without one, your ranger art is shown.'}</p>
      <div class="sec">Name</div><div style="display:flex;gap:6px"><input class="search" id="hb-name" maxlength="16" value="${esc(S.name || '')}"><button class="btn ghost" data-act="rename">Save</button></div>
      <div class="sec">Ranger art</div><div class="pickf">${['female', 'male'].map(a => `<button data-av="${a}" class="${(S.avatar || 'female') === a ? 'on' : ''}">${ctx.portraitArt(a, i)}${a === 'male' ? 'Male ranger' : 'Female ranger'}</button>`).join('')}</div>
      <div class="sec">Rank</div><p style="margin:0">${RANKS[i].name}<br><small style="color:var(--muted)">${RANK_LOOK[i].look}</small></p>
      <div class="sec">How friends see you in search</div><div class="prow">${who(null)}</div>
      <div class="sec">Privacy</div><div class="prow"><span class="who"><b>Ghost mode</b><small>Hide your ranger from friends on the map</small></span><input type="checkbox" class="sw" data-act="ghost" ${S.ghost ? 'checked' : ''}></div>`];
  }
  async function takePhoto(file) {
    try {
      const url = URL.createObjectURL(file), img = new Image(); img.src = url; await img.decode();
      const n = 320, c = document.createElement('canvas'); c.width = c.height = n;
      const k = Math.min(img.naturalWidth, img.naturalHeight), sx = (img.naturalWidth - k) / 2, sy = (img.naturalHeight - k) / 2;
      c.getContext('2d').drawImage(img, sx, sy, k, k, 0, 0, n, n); URL.revokeObjectURL(url);
      set('photo', c.toDataURL('image/jpeg', .85)); ctx.toast('Profile photo saved'); ctx.buildFriendsBar(); render();
    } catch (e) { ctx.toast('That photo couldn’t be read. Try another.'); }
  }
  $('hb-file').onchange = (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) takePhoto(f); };

  // ---------------------------------------------------------------- friends and search
  function vFriends() {
    const q = query.trim().toLowerCase();
    const inc = incoming(), out = sent();
    const rowFor = (f) => {
      const friend = ctx.isFriend(f), blocked = ctx.isBlocked(f);
      const acts = blocked ? `<button class="btn ghost" data-unblock="${f.id}">Unblock</button>`
        : friend ? `<button class="btn ghost" data-chat="${f.id}">Message</button><button class="btn ghost" data-remove="${f.id}">Remove</button>`
        : inc.includes(f.id) ? `<button class="btn" data-accept="${f.id}">Accept</button><button class="btn ghost" data-decline="${f.id}">Decline</button>`
        : out.includes(f.id) ? `<span class="status">Requested</span><button class="link" data-cancel="${f.id}">Cancel</button>`
        : `<button class="btn" data-add="${f.id}">Add friend</button>`;
      const note = blocked ? ' · blocked' : inc.includes(f.id) && !friend ? ' · wants to be friends' : '';
      return `<div class="prow">${who(f, note)}<span class="acts">${acts}</span></div>`;
    };
    const mine = F.filter(f => ctx.isFriend(f) || ctx.isBlocked(f));
    const found = q ? F.filter(f => f.name.toLowerCase().includes(q) || ctx.fname(f).toLowerCase().includes(q)) : [];
    const suggest = F.filter(f => !ctx.isFriend(f) && !ctx.isBlocked(f) && !inc.includes(f.id) && !out.includes(f.id)).slice(0, 4);
    const search = `<div class="fsearch"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>
        <input class="search" id="hb-q" type="search" placeholder="Search rangers by name" aria-label="Search rangers by name" value="${esc(query)}" autocomplete="off" enterkeyhint="search"></div>`;
    return ['Friends', `      ${q ? `<div class="sec">Results</div>${found.map(rowFor).join('') || '<p class="note">No rangers with that name.</p>'}`
        : `${inc.length ? `<div class="sec">Friend requests · ${inc.length}</div>${inc.map(id => rowFor(byId(id))).join('')}` : ''}
           <div class="sec">Your friends · ${ctx.visibleFriends().length}</div>${mine.map(rowFor).join('') || '<p class="note">No friends yet. Search for a ranger by name and send a request.</p>'}
           ${out.length ? `<div class="sec">Requests you sent · ${out.length}</div>${out.map(id => rowFor(byId(id))).join('')}` : ''}
           ${suggest.length ? `<div class="sec">Rangers you may know</div>${suggest.map(rowFor).join('')}` : ''}`}
      <p class="note">Only friends can see you on the map or message you. Rangers who share a name are told apart by their surname initial.</p>`, search];
  }
  function addFriend(f) {
    if (incoming().includes(f.id)) return acceptFriend(f);
    set('sentRequests', [...sent().filter(id => id !== f.id), f.id]); render(); ctx.toast(`Friend request sent to ${ctx.fname(f)}`);
    // simulated: they accept after a moment (a live service would notify you)
    setTimeout(() => {
      if (!sent().includes(f.id)) return;   // cancelled meanwhile
      set('sentRequests', sent().filter(id => id !== f.id)); set('friendList', [...ctx.friendIds(), f.id]);
      ctx.toast(`${ctx.fname(f)} accepted your friend request`); ctx.buildFriendsBar(); if (p.classList.contains('show')) render();
    }, 4000);
  }
  function acceptFriend(f) {
    set('friendRequests', (S.friendRequests || []).filter(id => id !== f.id));
    if (!ctx.isFriend(f)) set('friendList', [...ctx.friendIds(), f.id]);
    ctx.toast(`You and ${ctx.fname(f)} are now friends`); ctx.buildFriendsBar(); render();
  }
  function declineFriend(f) {
    set('friendRequests', (S.friendRequests || []).filter(id => id !== f.id));
    ctx.toast(`Request from ${ctx.fname(f)} declined`); refresh(); render();
  }

  // ---------------------------------------------------------------- study groups
  function vGroups() {
    const gs = groups();
    return ['Study groups', `<button class="btn" data-go="newgroup" style="width:100%;margin-bottom:12px">New study group</button>
      ${gs.map(g => { const joined = g.members.filter(m => m.joined).length; return `<button class="gcard" data-go="group:${g.id}">${ctx.groupPic(g, 40)}<span style="flex:1"><b>${esc(g.name)}</b><small>${joined + 1} rangers${g.members.length > joined ? ` · ${g.members.length - joined} invited` : ''}${g.subject ? ` · ${esc(g.subject)}` : ''}</small></span>${ctx.unread('group:' + g.id) ? `<span class="status ok">${ctx.unread('group:' + g.id)} new</span>` : ''}</button>`; }).join('')
        || '<p class="note">Study with friends: make a group, invite friends, chat and focus together.</p>'}`];
  }
  function vNewGroup() {
    draft = draft || { name: '', subject: '', ids: [] };
    const fs = ctx.visibleFriends();
    return ['New study group', `<div class="sec" style="margin-top:0">Group name</div><input class="search" id="ng-name" maxlength="30" placeholder="For example: Biology revision crew" value="${esc(draft.name)}">
      <div class="sec">What you’re studying (optional)</div><input class="search" id="ng-subj" maxlength="40" placeholder="Biology, essays, exams…" value="${esc(draft.subject)}">
      <div class="sec">Invite friends · ${draft.ids.length} chosen</div>
      ${fs.length ? `<div class="pickf">${fs.map(f => `<button data-pick="${f.id}" class="${draft.ids.includes(f.id) ? 'on' : ''}">${ctx.face(f, 28)}${esc(ctx.fname(f))}</button>`).join('')}</div>` : '<p class="note">Add friends first, then invite them.</p>'}
      <button class="btn" data-act="create" style="width:100%;margin-top:12px">Create group and send invites</button>
      <p class="note">Up to ${GROUP_MAX} rangers. Only friends can be invited, and only members can read the group chat.</p>`];
  }
  function vGroup(id) {
    const g = groups().find(x => x.id === id); if (!g) { view = 'groups'; return vGroups(); }
    const others = ctx.visibleFriends().filter(f => !g.members.some(m => m.id === f.id));
    return [g.name, `${g.subject ? `<p style="margin:0 0 8px;color:var(--muted)">${esc(g.subject)}</p>` : ''}
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" data-gchat="${g.id}">Group chat</button><button class="btn ghost" data-gfocus="${g.id}">Focus together</button></div>
      <div class="sec">Members · ${g.members.filter(m => m.joined).length + 1}</div>
      <div class="prow">${who(null, ' · organiser')}</div>
      ${g.members.map(m => { const f = byId(m.id); return f ? `<div class="prow">${who(f)}<span class="acts"><span class="status ${m.joined ? 'ok' : ''}">${m.joined ? 'Joined' : 'Invited'}</span><button class="btn ghost" data-kick="${f.id}">Remove</button></span></div>` : ''; }).join('')}
      ${others.length && g.members.length < GROUP_MAX - 1 ? `<div class="sec">Invite more friends</div><div class="pickf">${others.map(f => `<button data-invite="${f.id}">${ctx.face(f, 28)}${esc(ctx.fname(f))}</button>`).join('')}</div>` : ''}
      <div class="sec">Group</div><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn ghost" data-rename="${g.id}">Rename</button><button class="btn ghost" data-delgroup="${g.id}" style="color:#A8432E">Delete group</button></div>`];
  }
  function invite(g, ids) {
    ids.forEach((fid, k) => {
      g.members.push({ id: fid, joined: false });
      // simulated: invited friends accept one by one
      setTimeout(() => { const m = g.members.find(x => x.id === fid); if (!m || !groups().includes(g)) return; m.joined = true; set('groups', groups());
        ctx.chatLog('group:' + g.id).push({ from: 'sys', text: `${ctx.fname(byId(fid))} joined the group` }); set('chats', S.chats);
        ctx.toast(`${ctx.fname(byId(fid))} joined ${g.name}`); if (p.classList.contains('show')) render(); }, 1800 + k * 1300);
    });
    set('groups', groups());
  }

  // ---------------------------------------------------------------- messages
  function vMessages() {
    const convs = [...ctx.visibleFriends().map(f => ({ key: f.id, pic: ctx.face(f, 44), name: ctx.fname(f), open: `data-chat="${f.id}"` })),
      ...groups().map(g => ({ key: 'group:' + g.id, pic: ctx.groupPic(g, 40), name: g.name, open: `data-gchat="${g.id}"` }))]
      .map(c => ({ ...c, log: (S.chats || {})[c.key] || [] })).filter(c => c.log.length).sort((a, b) => (b.log.at(-1).t || 0) - (a.log.at(-1).t || 0));
    return ['Messages', convs.map(c => { const last = c.log.at(-1), n = ctx.unread(c.key);
      return `<div class="prow"><button class="gcard" ${c.open} style="margin:0;flex:1;background:none;padding:0">${c.pic}<span style="flex:1;min-width:0"><b style="font:600 15px system-ui">${esc(c.name)}</b><small style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${last.from === 'me' ? 'You: ' : ''}${esc(last.text)}</small></span>${n ? `<span class="status ok">${n}</span>` : ''}</button><button class="link" data-delchat="${c.key}">Delete</button></div>`; }).join('')
      || '<p class="note">No messages yet. Message a friend from their profile or start a study group.</p>'];
  }

  // ---------------------------------------------------------------- actions
  $('hb-top').addEventListener('input', (e) => { if (e.target.id === 'hb-q') { query = e.target.value; render(); } });
  $('hb-b').addEventListener('input', (e) => {
    if (e.target.id === 'ng-name') draft.name = e.target.value;
    if (e.target.id === 'ng-subj') draft.subject = e.target.value;
  });
  $('hb-b').addEventListener('change', (e) => { if (e.target.dataset.act === 'ghost') { set('ghost', e.target.checked); ctx.buildFriendsBar(); ctx.toast(S.ghost ? 'Ghost mode: friends can’t see you on the map' : 'Friends can see you on the map again'); } });
  $('hb-b').addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.go) {
      const g = d.go, shop = { wallet: 1, store: 1 }, tabs = { timer: 1, planner: 1, stats: 1, badges: 1, settings: 1, today: 1, history: 1, weekly: 1, family: 1, copatrol: 1, backup: 1 };
      if (g === 'find') { close(); ctx.findRanger(); ctx.toast('Here’s your ranger'); }
      else if (g === 'ghost') { set('ghost', !S.ghost); ctx.buildFriendsBar(); ctx.toast(S.ghost ? 'Ghost mode: friends can’t see you on the map' : 'Friends can see you on the map again'); render(); }
      else if (shop[g]) { close(); ctx.openShop(g); }
      else if (tabs[g]) { close(); ctx.openPanel(g); }
      else { if (g === 'newgroup') draft = null; go(g); }
    }
    else if (d.photo === 'pick') $('hb-file').click();
    else if (d.photo === 'remove') { if (await ask('Remove your photo?', 'Friends will see your ranger art instead.', 'Remove')) { set('photo', null); ctx.buildFriendsBar(); render(); } }
    else if (d.av) { set('avatar', d.av); ctx.refreshAvatar(); ctx.buildFriendsBar(); render(); }
    else if (d.act === 'rename') { const v = ($('hb-name').value || '').trim().slice(0, 16); if (!v) return ctx.toast('Please enter a name'); set('name', v); ctx.toast(`You are Ranger ${v}`); ctx.buildFriendsBar(); render(); }
    else if (d.add) addFriend(byId(d.add));
    else if (d.accept) acceptFriend(byId(d.accept));
    else if (d.decline) declineFriend(byId(d.decline));
    else if (d.cancel) { set('sentRequests', sent().filter(id => id !== d.cancel)); ctx.toast('Request cancelled'); render(); }
    else if (d.remove) { if (await ctx.removeFriend(byId(d.remove))) render(); }
    else if (d.unblock) { set('blocked', (S.blocked || []).filter(x => x !== d.unblock)); ctx.toast(`${ctx.fname(byId(d.unblock))} is unblocked`); ctx.buildFriendsBar(); render(); }
    else if (d.chat) ctx.openChat(byId(d.chat));
    else if (d.pick) { draft.ids = draft.ids.includes(d.pick) ? draft.ids.filter(x => x !== d.pick) : draft.ids.length < GROUP_MAX - 1 ? [...draft.ids, d.pick] : draft.ids; render(); }
    else if (d.act === 'create') {
      const name = draft.name.trim(); if (!name) return ctx.toast('Give the group a name');
      if (!draft.ids.length) return ctx.toast('Invite at least one friend');
      const g = { id: 'g' + Date.now().toString(36), name: name.slice(0, 30), subject: draft.subject.trim().slice(0, 40), members: [], created: Date.now() };
      groups().push(g); ctx.chatLog('group:' + g.id).push({ from: 'sys', text: `You created ${g.name}` }); invite(g, draft.ids); draft = null;
      ctx.toast(`Invites sent for ${g.name}`); stack = ['menu', 'groups']; view = 'group:' + g.id; render();
    }
    else if (d.invite) { const g = groups().find(x => 'group:' + x.id === view); invite(g, [d.invite]); ctx.toast(`Invite sent to ${ctx.fname(byId(d.invite))}`); render(); }
    else if (d.kick) { const g = groups().find(x => 'group:' + x.id === view), f = byId(d.kick);
      if (!await ask(`Remove ${ctx.fname(f)} from ${g.name}?`, 'They stop seeing the group chat. You can invite them again.', 'Remove')) return;
      g.members = g.members.filter(m => m.id !== d.kick); set('groups', groups()); render(); }
    else if (d.gchat) ctx.openGroupChat(groups().find(x => x.id === d.gchat));
    else if (d.gfocus) { const g = groups().find(x => x.id === d.gfocus); S.timer.together = 'group:' + g.id; close(); ctx.openPanel('timer'); ctx.toast(`Start a session to focus with ${g.name}`); }
    else if (d.rename) { const g = groups().find(x => x.id === d.rename), v = prompt('New group name', g.name); if (v && v.trim()) { g.name = v.trim().slice(0, 30); set('groups', groups()); render(); } }
    else if (d.delgroup) { const g = groups().find(x => x.id === d.delgroup);
      if (!await ask(`Delete ${g.name}?`, 'The group and its chat are deleted for everyone in it. This can’t be undone.', 'Delete group')) return;
      S.groups = groups().filter(x => x !== g); if (S.chats) delete S.chats['group:' + g.id]; set('groups', S.groups); set('chats', S.chats || {}); ctx.toast(`${g.name} deleted`); view = 'groups'; stack = ['menu']; render(); }
    else if (d.delchat) { if (!await ask('Delete this conversation?', 'The messages are removed from this phone. This can’t be undone.', 'Delete')) return; delete S.chats[d.delchat]; set('chats', S.chats); render(); }
  });

  return { open: (v = 'menu') => { stack = v === 'menu' ? [] : ['menu']; go(v, false); }, close, refresh };
}

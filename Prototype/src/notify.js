// Field radio notifications: every "you did something" message in the app.
// A clay card drops in from the top like a ranger's radio call: a round badge with an
// icon for the kind of news (Coins, growth, a saved change, a warning, the map), a bold
// first line and an optional second line. It springs in, waits, and slides away.
// Tap or swipe it up to dismiss. Messages are announced to VoiceOver politely.

const ICONS = {
  coin: '<circle cx="12" cy="12" r="8.5" fill="#E8B04A"/><circle cx="12" cy="12" r="5.4" fill="none" stroke="#B9772F" stroke-width="1.8"/><path d="M12 9.2v5.6" stroke="#B9772F" stroke-width="1.8" stroke-linecap="round"/>',
  grow: '<path d="M12 20v-8" stroke="#FFF8EC" stroke-width="2.2" stroke-linecap="round"/><path d="M12 13c-4 0-6-2.4-6-6 4 0 6 2.4 6 6zM12 11c0-3.4 2-5.6 6-5.6 0 3.6-2.2 5.6-6 5.6z" fill="#FFF8EC"/>',
  done: '<path d="M6.5 12.5l3.6 3.6 7.4-8" fill="none" stroke="#FFF8EC" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
  warn: '<path d="M12 7v6" stroke="#FFF8EC" stroke-width="2.6" stroke-linecap="round"/><circle cx="12" cy="16.8" r="1.5" fill="#FFF8EC"/>',
  map: '<path d="M4 7l5-2 6 2 5-2v12l-5 2-6-2-5 2z" fill="none" stroke="#FFF8EC" stroke-width="1.9" stroke-linejoin="round"/><path d="M9 5v12M15 7v12" stroke="#FFF8EC" stroke-width="1.9"/>',
  paw: '<g fill="#FFF8EC"><ellipse cx="12" cy="15" rx="4" ry="3.3"/><circle cx="7.6" cy="10" r="1.6"/><circle cx="10.6" cy="7.8" r="1.6"/><circle cx="13.6" cy="7.8" r="1.6"/><circle cx="16.4" cy="10" r="1.6"/></g>',
  chat: '<path d="M5 6h14v9H10l-4 3.5V15H5z" fill="#FFF8EC"/>',
};

const TONES = {
  coin: { badge: 'linear-gradient(160deg,#F3C766,#D6952F)', icon: 'coin', accent: '#B9772F' },
  grow: { badge: 'linear-gradient(160deg,#93AD62,#5E7A3A)', icon: 'grow', accent: '#5E7A3A' },
  done: { badge: 'linear-gradient(160deg,#CC7745,#8E4527)', icon: 'done', accent: '#8E4527' },
  warn: { badge: 'linear-gradient(160deg,#D46A4C,#9C3A22)', icon: 'warn', accent: '#9C3A22' },
  map: { badge: 'linear-gradient(160deg,#6FA2B4,#3E6472)', icon: 'map', accent: '#3E6472' },
  info: { badge: 'linear-gradient(160deg,#B8734E,#7A4A2E)', icon: 'paw', accent: '#7A4A2E' },
  chat: { badge: 'linear-gradient(160deg,#7C8558,#4E5A34)', icon: 'chat', accent: '#4E5A34' },
};

// Pick the kind of news from the words, so existing calls need no changes.
function toneOf(text) {
  const t = text.toLowerCase();
  if (/could not|couldn’t|can’t|cannot|not enough|no eligible|failed|error|beyond|blocked|locked|needs? |more focus minutes|try again/.test(t)) return 'warn';
  if (/coin|\+\d+|earned|bought|purchased|reward|claimed/.test(t)) return 'coin';
  if (/grow|calf|growth|harvest|planted|trough|fed|family/.test(t)) return 'grow';
  if (/patrol|survey|walk|travel|region|map|station|placed|rover|boat/.test(t)) return 'map';
  if (/message|friend|chat|invite|group/.test(t)) return 'chat';
  if (/saved|done|added|removed|updated|set|ready|restored|backed up|equipped|selected|now|on\b|off\b/.test(t)) return 'done';
  return 'info';
}

// Split "Patrol set: Zebra herd survey. Your focus sessions count." into a title and a line.
function split(text) {
  const s = String(text).trim();
  const colon = s.match(/^([^:.!?]{3,42}):\s+(.+)$/);
  if (colon) return [colon[1], colon[2]];
  const stop = s.match(/^(.{6,70}?[.!?])\s+(.+)$/);
  if (stop) return [stop[1].replace(/\.$/, ''), stop[2]];
  return [s.replace(/\.$/, ''), ''];
}

let host, live;
const queue = [];
function ensure() {
  if (host) return;
  host = document.createElement('div');
  host.className = 'radio-stack';
  live = document.createElement('div');
  live.className = 'radio-live';
  live.setAttribute('role', 'status');
  live.setAttribute('aria-live', 'polite');
  document.body.append(host, live);
}

const esc = v => String(v ?? '').replace(/[<>&"']/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' })[c]);

/**
 * Show a notification. text: the message. opts: { tone, title, body, duration }.
 */
export function notify(text, opts = {}) {
  ensure();
  const tone = TONES[opts.tone] ? opts.tone : toneOf(`${opts.title || ''} ${text || ''}`);
  const [title, body] = opts.title ? [opts.title, opts.body ?? text] : split(text);
  const look = TONES[tone];
  const dup = [...host.children].find(c => c.dataset.msg === `${title}|${body}` && !c.classList.contains('out'));
  if (dup) { dup.classList.remove('bump'); void dup.offsetWidth; dup.classList.add('bump'); return; }
  const card = document.createElement('div');
  card.className = `radio radio-${tone}`;
  card.dataset.msg = `${title}|${body}`;
  const duration = opts.duration || Math.min(5200, 2600 + (title.length + body.length) * 28);
  card.style.setProperty('--life', `${duration}ms`);
  card.style.setProperty('--accent', look.accent);
  card.innerHTML = `<span class="radio-badge" style="background:${look.badge}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[look.icon]}</svg></span>
    <span class="radio-text"><b>${esc(title)}</b>${body ? `<small>${esc(body)}</small>` : ''}</span><i class="radio-life" aria-hidden="true"></i>`;
  host.prepend(card);
  while (host.children.length > 3) host.lastElementChild.remove();
  live.textContent = body ? `${title}. ${body}` : title;

  let timer, startY = null;
  const close = () => {
    clearTimeout(timer);
    if (card.classList.contains('out')) return;
    card.classList.add('out');
    setTimeout(() => card.remove(), 380);
  };
  const arm = () => { clearTimeout(timer); timer = setTimeout(close, duration); };
  requestAnimationFrame(() => card.classList.add('in'));
  arm();
  card.addEventListener('click', close);
  card.addEventListener('pointerdown', e => { startY = e.clientY; clearTimeout(timer); card.classList.add('held'); });
  card.addEventListener('pointermove', e => { if (startY !== null) card.style.translate = `0 ${Math.min(0, e.clientY - startY)}px`; });
  const release = e => {
    if (startY === null) return;
    const dy = e.clientY - startY; startY = null; card.classList.remove('held'); card.style.translate = '';
    if (dy < -24) close(); else arm();
  };
  card.addEventListener('pointerup', release);
  card.addEventListener('pointercancel', release);
  return close;
}

// Older code writes into #toast directly; route those writes through the radio too.
export function adoptLegacyToast() {
  const old = document.getElementById('toast');
  if (!old || old.dataset.adopted) return;
  old.dataset.adopted = '1';
  old.setAttribute('aria-hidden', 'true');
  new MutationObserver(() => {
    if (old.classList.contains('show') && old.textContent.trim()) {
      const text = old.textContent.trim();
      old.classList.remove('show');
      old.textContent = '';
      notify(text);
    }
  }).observe(old, { attributes: true, attributeFilter: ['class'], childList: true, characterData: true, subtree: true });
}

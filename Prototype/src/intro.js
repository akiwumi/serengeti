// First-run intro. Same shape as the leading focus apps' onboarding (splash, a few short
// steps with a progress bar, then a ready screen) told with Serengeti's own world: focus
// grows the calf you look after, every 10 minutes of focus earns 8 Coins, and the first
// timer is offered after three short steps. Blocking other apps is only described when
// Screen Time is available on this phone and the player has turned it on.
import { mound, calfGrowth, coinReward } from './intro-art.js';
import { crew } from './crew.js?v=4';

const esc = value => String(value ?? '').replace(/[<>&"']/g,
  c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' })[c]);
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const arrow = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const STEPS = ['calf', 'coins', 'ranger'];
const CALF = 'assets/families/plains-zebra/01-baby.png';

export function startIntro({ name = '', avatar = null, shieldAvailable = () => false, chooseAllowed, onDone }) {
  const A = { name, avatar, allowed: false };
  const root = document.createElement('div');
  root.className = 'in';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', 'Welcome to Serengeti');
  document.body.append(root);
  let screen = 'splash';

  const cta = (label, action, cls = '') => `<button type="button" class="in-cta ${cls}" data-in="${action}">${label}</button>`;

  function progress() {
    const index = STEPS.indexOf(screen);
    return `<header class="in-top">
      <button type="button" class="in-back" data-in="back" aria-label="Back"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
      <div class="in-bars" role="progressbar" aria-valuemin="1" aria-valuemax="${STEPS.length}" aria-valuenow="${index + 1}" aria-label="Step ${index + 1} of ${STEPS.length}">
        ${STEPS.map((_, i) => `<i class="${i <= index ? 'on' : ''}"></i>`).join('')}
      </div>
    </header>`;
  }

  const views = {
    // The start screen: the ranger and the animals, with the way in for new and returning rangers.
    splash: () => `<section class="in-splash">
      ${crew({ mode: 'idle', title: true, label: 'Serengeti: a smiling ranger with an elephant, giraffe, zebra, lion and hippo' })}
      <div class="in-actions in-splash-actions">
        ${cta('Start your journey', 'begin')}
        ${cta('I already have a reserve', 'restore', 'soft')}
      </div>
    </section>`,

    welcome: () => `<section class="in-welcome">
      <figure class="in-hero">
        <img src="assets/seronera-valley.jpg" alt="Giraffe, zebras and a warthog beside the river in Seronera Valley">
        <span class="in-hero-glow"></span>
        <img class="in-hero-calf in-pop" src="${CALF}" alt="">
      </figure>
      <div class="in-welcome-copy">
        <h1 tabindex="-1">Focus.<br>Grow your calf.</h1>
        <p>Each session you stay with your work helps the Serengeti come alive.</p>
      </div>
      <div class="in-actions">
        ${cta('Start your journey', 'next')}
        ${cta('I already have a reserve', 'restore', 'soft')}
      </div>
    </section>`,

    calf: () => `${progress()}<section class="in-step">
      <h1 tabindex="-1">Karibu, ranger. Focus and your calf grows.</h1>
      <div class="in-stage in-grow">
        <div class="in-planted">${calfGrowth()}${mound()}</div>
      </div>
      <p class="in-note">Every minute you focus is growth for a calf in Seronera Valley.</p>
      <div class="in-actions">${cta(`Continue ${arrow}`, 'next')}</div>
    </section>`,

    coins: () => `${progress()}<section class="in-step">
      <h1 tabindex="-1">Every 10 minutes of focus earns 8 Coins.</h1>
      <div class="in-stage">${coinReward()}</div>
      <p class="in-note">Spend Coins on outpost flags, Land Rover paint and focus sounds. End early and you still earn Coins for the minutes you focused.</p>
      <div class="in-actions">${cta(`Continue ${arrow}`, 'next')}</div>
    </section>`,

    ranger: () => `${progress()}<section class="in-step">
      <h1 tabindex="-1">Who’s on patrol today?</h1>
      <div class="in-rangers" role="radiogroup" aria-label="Choose your ranger">
        ${[['female', 'assets/ranger.png', 'Female ranger'], ['male', 'assets/ranger-male.png', 'Male ranger']].map(([key, src, label]) =>
          `<button type="button" role="radio" aria-checked="${A.avatar === key}" class="in-ranger ${A.avatar === key ? 'on' : ''}" data-in="avatar" data-avatar="${key}">
            <img src="${src}" alt=""><span>${label}</span></button>`).join('')}
      </div>
      <label class="in-name">Your name <span>(optional)</span>
        <input id="in-name" maxlength="16" autocomplete="given-name" placeholder="e.g. Amani" value="${esc(A.name)}">
      </label>
      <div class="in-actions">${cta(`That’s me ${arrow}`, 'next', A.avatar ? '' : 'wait')}</div>
    </section>`,

    ready: () => {
      // Only promise that other apps wait when Screen Time can actually hold them back.
      const shield = shieldAvailable(), blocking = shield && A.allowed;
      return `<section class="in-ready">
      <figure class="in-orbs" aria-hidden="true">
        <span class="in-orb-a"><img src="assets/${A.avatar === 'male' ? 'ranger-male' : 'ranger'}.png" alt=""></span>
        <span class="in-orb-b"><img src="${CALF}" alt=""></span>
        <i></i><i></i><i></i>
      </figure>
      <div class="in-ready-copy">
        <h1 tabindex="-1">${A.name ? `Ready, Ranger ${esc(A.name)}?` : 'Ready for your first patrol?'}</h1>
        <p>Ten quiet minutes to start: your calf grows and you earn 8 Coins. Lock your phone and the timer waits on your Lock Screen.${blocking ? ' Phone, Messages, WhatsApp and your music app stay open. Other apps wait until you’re done.' : ''}</p>
      </div>
      <div class="in-actions">
        ${shield ? cta(A.allowed ? 'Other apps wait while you focus ✓' : 'Hold other apps while I focus', 'allow', 'soft' + (A.allowed ? ' done' : '')) : ''}
        ${cta(`Start 10-minute focus ${arrow}`, 'start')}
        <button type="button" class="in-link" data-in="explore">Explore the reserve first</button>
      </div>
    </section>`;
    },
  };

  function show(next) {
    screen = next;
    root.dataset.screen = next;
    root.innerHTML = `<div class="in-screen">${views[next]()}</div>`;
    root.querySelector('h1')?.focus({ preventScroll: true });
  }

  function step(delta) {
    const order = ['splash', ...STEPS, 'ready'];
    show(order[Math.max(0, Math.min(order.length - 1, order.indexOf(screen) + delta))]);
  }

  function finish(choice) {
    root.classList.add('leaving');
    setTimeout(() => root.remove(), reduced() ? 0 : 380);
    onDone({ choice, name: A.name.trim().slice(0, 16), avatar: A.avatar || 'female' });
  }

  root.addEventListener('input', event => { if (event.target.id === 'in-name') A.name = event.target.value; });
  root.addEventListener('click', async event => {
    const control = event.target.closest('[data-in]');
    if (!control) return;
    const action = control.dataset.in;
    if (action === 'begin') return show(STEPS[0]);
    if (action === 'back') return step(-1);
    if (action === 'avatar') { A.avatar = control.dataset.avatar; return show('ranger'); }
    if (action === 'next') {
      if (screen === 'ranger' && !A.avatar) {
        root.querySelector('.in-rangers')?.classList.add('nudge');
        setTimeout(() => root.querySelector('.in-rangers')?.classList.remove('nudge'), 500);
        return;
      }
      return step(1);
    }
    if (action === 'allow') {
      if (A.allowed) return;
      A.allowed = Boolean(await chooseAllowed?.());
      return show('ready');
    }
    if (action === 'restore') return finish('restore');
    if (action === 'explore') return finish('explore');
    if (action === 'start') return finish('focus');
  });

  show('splash');
}

// Onboarding in three short acts, from the onboarding and study planner doc.
//   Act one: your ranger (male or female, your own name, two personality traits)
//   Act two: what you need (11 questions, one per screen, each can be skipped)
//   Act three: the study outline and week calendar built from the answers,
//              then a 10-minute first session so the first experience is a success.
import { S, set } from './state.js?v=3';
import { portrait } from './social.js?v=3';
import { native } from './native.js?v=3';

const esc = (s) => String(s).replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
const DAY = 864e5;
const dateIn = (d) => new Date(Date.now() + d * DAY).toISOString().slice(0, 10);
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const SLOTS = [['morning', 'Morning'], ['afternoon', 'Afternoon'], ['evening', 'Evening']];
const NAMES = ['Amani', 'Baraka', 'Neema', 'Zawadi', 'Juma', 'Imani'];
const TRAITS = [
  ['calm', 'Calm', '“No rush. The river will still be here.”'], ['cheerful', 'Cheerful', 'Celebrates every finished session'],
  ['brave', 'Brave', 'Likes a challenge, suggests stretch goals'], ['curious', 'Curious', 'Points things out, finds extra facts'],
  ['wise', 'Wise', 'Proverbs and weekly reflections'], ['witty', 'Witty', 'Dry jokes, funnier radio reports'],
  ['gentle', 'Gentle', 'Soft-spoken, close animal moments'], ['determined', 'Determined', 'Keeps you to the plan'],
];
const PURPOSE = [['exams', 'Studying for exams or a course'], ['work', 'A work project'], ['writing', 'Writing or creative work'], ['habit', 'Building a habit'], ['phone', 'Staying off my phone']];
const SHARP = [['early morning', 'Early morning'], ['late morning', 'Late morning'], ['afternoon', 'Afternoon'], ['evening', 'Evening'], ['late night', 'Late night']];
const BLOCKERS = [['start', 'Getting started'], ['phone', 'My phone'], ['focus', 'Losing focus'], ['toomuch', 'Too much to do'], ['tired', 'Feeling tired']];
const AGES = [['u13', 'Under 13'], ['13-15', '13 to 15'], ['16-17', '16 or 17'], ['18+', '18 or over']];

// Topics each kind of subject is broken into, with sessions for a medium subject.
const TEMPLATES = {
  exams: [['Core concepts', 3], ['Key topics in depth', 4], ['Practice questions', 3], ['Revision and practice papers', 4]],
  work: [['Research', 3], ['Draft', 4], ['Review', 2], ['Finish and hand over', 2]],
  writing: [['Outline', 2], ['First draft', 5], ['Second draft', 3], ['Edit', 2]],
  habit: [['Daily focus', 10]],
  phone: [['Phone-free focus', 10]],
};
const SCALE = { easy: .7, medium: 1, hard: 1.5 };

export function startOnboarding({ onDone, toast }) {
  const A = {
    avatar: S.avatar || null, name: S.name || '', traits: [], purpose: 'exams',
    subjects: [], free: Object.fromEntries(DAYS.map(d => [d, d === 'Sat' || d === 'Sun' ? ['morning'] : ['afternoon', 'evening']])),
    sharpest: 'late morning', hours: 8, focus: 25, blockers: [], rest: ['Sun'], remind: { on: false, times: ['17:00'] }, age: null,
  };
  const root = document.createElement('div'); root.className = 'ob'; document.body.appendChild(root);
  let i = 0;
  const steps = [
    { act: 1, id: 'welcome' }, { act: 1, id: 'ranger' }, { act: 1, id: 'name' }, { act: 1, id: 'traits' },
    { act: 2, id: 'purpose', q: 1 }, { act: 2, id: 'subjects', q: 2 }, { act: 2, id: 'deadlines', q: 3 }, { act: 2, id: 'free', q: 4 },
    { act: 2, id: 'sharpest', q: 5 }, { act: 2, id: 'hours', q: 6 }, { act: 2, id: 'focus', q: 7 }, { act: 2, id: 'blockers', q: 8 },
    { act: 2, id: 'rest', q: 9 }, { act: 2, id: 'remind', q: 10 }, { act: 2, id: 'age', q: 11 },
    { act: 3, id: 'drawing' }, { act: 3, id: 'plan' }, { act: 3, id: 'first' },
  ];
  const chip = (on, attrs, text, sub = '') => `<button class="chip ${on ? 'on' : ''}" ${attrs}>${text}${sub ? `<small style="display:block;font-weight:500;color:var(--muted)">${sub}</small>` : ''}</button>`;
  const say = (t) => `<div class="ob-say"><span>${portrait(A.avatar || 'female', 0, 46)}</span><p>${t}</p></div>`;
  const suggestHours = () => { const near = A.subjects.filter(s => s.deadline).map(s => (new Date(s.deadline) - Date.now()) / DAY); const soon = near.length && Math.min(...near) < 30; return Math.min(30, Math.max(5, A.subjects.length * (soon ? 5 : 3))); };

  function view() {
    const st = steps[i];
    switch (st.id) {
      case 'welcome': return `<div class="ob-hero">${portrait('male', 6, 92)}</div><h2>Welcome to the Serengeti</h2>
        <p>Dawn on the edge of Seronera Valley. A Land Rover pulls up at an empty outpost, and the Chief Park Warden steps out to welcome the new recruit: you.</p>
        <p>Every focus session you complete becomes conservation work here. Let’s set up your ranger and your study plan. It takes about four minutes, and you can skip anything after your name.</p>`;
      case 'ranger': return `<h2>Choose your ranger</h2><p>Your ranger is how friends see you on the map. The uniform changes as you are promoted.</p>
        <div class="choices">${['female', 'male'].map(av => `<button class="choice ${A.avatar === av ? 'on' : ''}" data-av="${av}">${portrait(av, 0, 88)}<b>${av === 'female' ? 'Female' : 'Male'} ranger</b><small>Stand-in art</small></button>`).join('')}</div>
        <p class="ob-note">Skin tones, hair, faces and builds are being drawn by African illustrators and will be added here.</p>`;
      case 'name': return `<h2>What’s your name?</h2><p>Use your own name. It appears on your badge, in radio reports and on the friends list.</p>
        <input class="ob-in" id="ob-name" maxlength="16" placeholder="Your name" autocomplete="given-name" value="${esc(A.name)}">
        <div class="chips" style="margin-top:10px">${NAMES.map(n => chip(false, `data-name="${n}"`, n)).join('')}</div>`;
      case 'traits': return `<h2>Your ranger’s personality</h2><p>Pick two. They shape how your ranger talks to you. They give no advantage in leagues.</p>
        <div class="ob-grid">${TRAITS.map(([k, n, d]) => chip(A.traits.includes(k), `data-trait="${k}"`, n, d)).join('')}</div>`;
      case 'purpose': return say('What brings you to the Serengeti?') + `<div class="ob-list">${PURPOSE.map(([k, t]) => chip(A.purpose === k, `data-purpose="${k}"`, t)).join('')}</div>`;
      case 'subjects': return say(A.purpose === 'exams' ? 'What are you studying? Add each subject or course.' : 'What are you working on? Add each project.')
        + `<div class="ob-subj">${A.subjects.map((s, k) => `<div class="ob-row"><b>${esc(s.name)}</b>${['easy', 'medium', 'hard'].map(d => chip(s.difficulty === d, `data-diff="${k}:${d}"`, d)).join('')}<button class="link" data-del="${k}">Remove</button></div>`).join('') || '<p class="ob-note">Nothing added yet.</p>'}</div>
        <form class="addform" id="ob-add"><input name="name" placeholder="${A.purpose === 'exams' ? 'e.g. Biology' : 'e.g. Website launch'}" required maxlength="40"><button class="btn ghost">Add</button></form>`;
      case 'deadlines': return say('Any deadlines coming up?') + (A.subjects.length ? A.subjects.map((s, k) => `<div class="ob-row"><b>${esc(s.name)}</b><input type="date" class="ob-date" data-date="${k}" value="${s.deadline || ''}" min="${dateIn(1)}"><button class="link" data-nodate="${k}">No deadline</button></div>`).join('') : '<p class="ob-note">Add a subject first, or skip.</p>');
      case 'free': return say('When are you free to focus? Tap the times that usually work.') + `<div class="ob-week"><span></span>${SLOTS.map(([, l]) => `<b>${l}</b>`).join('')}
        ${DAYS.map(d => `<b>${d}</b>${SLOTS.map(([k]) => `<button class="cell ${A.free[d].includes(k) ? 'on' : ''}" data-free="${d}:${k}" aria-label="${d} ${k}"></button>`).join('')}`).join('')}</div>
        <p class="ob-note">Importing from your calendar comes later. It will only read when you’re busy, never what the events are.</p>`;
      case 'sharpest': return say('When is your mind sharpest? Your hardest subjects go there.') + `<div class="ob-list">${SHARP.map(([k, t]) => chip(A.sharpest === k, `data-sharp="${k}"`, t)).join('')}</div>`;
      case 'hours': { const sug = suggestHours(); return say('How many hours a week do you want to give this?') + `<div class="ob-hours"><output id="ob-h">${A.hours} h</output><input type="range" id="ob-hours" min="2" max="40" value="${A.hours}"></div>
        <p class="ob-note">Suggested from your deadlines: about ${sug} hours. <button class="link" data-sug="${sug}">Use ${sug}</button></p>`; }
      case 'focus': return say('How long can you focus at a stretch right now? It grows over time.') + `<div class="chips">${[10, 15, 25, 50].map(m => chip(A.focus === m, `data-focus="${m}"`, `${m} minutes`)).join('')}</div>`;
      case 'blockers': return say('What usually gets in the way? Pick any.') + `<div class="ob-list">${BLOCKERS.map(([k, t]) => chip(A.blockers.includes(k), `data-block="${k}"`, t)).join('')}</div>`;
      case 'rest': return say('Do you want rest days? They stay empty in your plan.') + `<div class="chips">${DAYS.map(d => chip(A.rest.includes(d), `data-rest="${d}"`, d)).join('')}</div>`;
      case 'remind': return say('How should I remind you?') + `<div class="chips">${chip(!A.remind.on, 'data-remind="off"', 'No reminders')}${chip(A.remind.on, 'data-remind="on"', 'Remind me daily')}</div>
        ${A.remind.on ? `<div class="ob-row" style="margin-top:12px"><b>Time</b><input type="time" class="ob-date" id="ob-rtime" value="${A.remind.times[0]}"></div><p class="ob-note">Your phone will ask permission to send notifications.</p>` : ''}`;
      case 'age': return say('How old are you? This sets privacy and friends settings for younger rangers.') + `<div class="ob-list">${AGES.map(([k, t]) => chip(A.age === k, `data-age="${k}"`, t)).join('')}</div>
        <p class="ob-note">Under 16: friends can only send preset messages. Under 13: you start hidden on the map, and a parent can change it.</p>`;
      case 'drawing': return `<div class="ob-hero">${portrait(A.avatar || 'female', 0, 92)}</div><h2>Drawing up the patrol plan…</h2><div class="ob-bar"><i></i></div><p class="ob-note">Placing your hardest subjects in your sharpest hours and spreading each topic across the week.</p>`;
      case 'plan': return planView();
      case 'first': return `<div class="ob-hero">${portrait(A.avatar || 'female', 0, 92)}</div><h2>Let’s start with a short one</h2>
        <p>Your first session is ten minutes, whatever you chose, so it ends in a win. When it’s over your ranger reports the first survey of Seronera Valley.</p>`;
    }
  }
  function planView() {
    const subj = S.plan.map(s => `<div class="ob-out"><b>${esc(s.name)}</b><small>${s.deadline ? `due ${new Date(s.deadline).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })} · ` : ''}${s.difficulty} · ${s.topics.reduce((a, t) => a + t.est, 0)} sessions</small>
      ${s.topics.map(t => `<div class="ob-t"><span>${esc(t.name)}</span><span>${t.est} sessions</span></div>`).join('')}</div>`).join('');
    const { days, sessionsPerWeek } = F_WEEK();
    const week = days.map(d => `<div class="d"><b>${d.name} ${d.date.getDate()}</b>${d.rest ? '<small style="color:var(--muted)">Rest day</small>' : ''}${d.blocks.map(b => `<div class="blk ${b.sub.difficulty}"><b>${b.time}</b> ${esc(b.sub.name)}<small>${esc(b.t.name)} · ${b.n}</small></div>`).join('')}</div>`).join('');
    return `<h2>Your patrol plan</h2><p>Your study outline and this week’s calendar. You can edit anything later in the Planner.</p>
      <div class="sec">Study outline</div>${subj}
      <div class="sec">This week · ${sessionsPerWeek} sessions</div><p class="ob-note">The first week fills about 70% of your hours so it’s achievable. It grows each week you keep up.</p>
      <div class="week">${week}</div>
      ${S.settings.strict ? '<p class="ob-note">You said your phone gets in the way, so strict mode is on: leaving the app during focus is logged. You can turn it off in Settings.</p>' : ''}`;
  }
  let F_WEEK = () => ({ days: [], sessionsPerWeek: 0 });
  function build() {
    // subjects → outline
    const subs = A.subjects.length ? A.subjects : [{ name: A.purpose === 'habit' || A.purpose === 'phone' ? 'Focus habit' : 'My studies', difficulty: 'medium', deadline: null }];
    const tpl = TEMPLATES[A.purpose] || TEMPLATES.exams;
    S.plan = subs.map((s, k) => ({ id: 's' + Date.now() + k, name: s.name, difficulty: s.difficulty, deadline: s.deadline || dateIn(60),
      topics: tpl.map(([n, e], j) => ({ id: `t${Date.now()}${k}${j}`, name: n, est: Math.max(1, Math.round(e * SCALE[s.difficulty])), done: 0 })) }));
    Object.assign(S.settings, { focus: A.focus, weekHours: A.hours, sharpest: A.sharpest, free: A.free, restDays: A.rest, restDay: A.rest[0] || 'none', strict: A.blockers.includes('phone') });
    S.traits = A.traits; S.purpose = A.purpose; S.blockers = A.blockers; S.age = A.age; S.reminders = A.remind;
    S.chatPresetOnly = A.age === 'u13' || A.age === '13-15';
    if (A.age === 'u13') S.ghost = true;
    set('settings', S.settings); set('plan', S.plan);
    if (A.remind.on) native.post({ type: 'remind', times: A.remind.times, title: 'Time to focus', body: `Ranger ${A.name}, your patrol is waiting.` });
  }
  const canNext = () => {
    const id = steps[i].id;
    if (id === 'ranger') return !!A.avatar;
    if (id === 'name') return !!A.name.trim();
    if (id === 'traits') return A.traits.length === 2;
    return true;
  };
  function render() {
    const st = steps[i], skippable = st.act === 2;
    root.innerHTML = `<div class="ob-card">
      <div class="ob-top"><span class="ob-act">${st.act === 1 ? 'Act one · Your ranger' : st.act === 2 ? `Act two · Question ${st.q} of 11` : 'Act three · Your plan'}</span>
        ${i > 0 && st.id !== 'drawing' ? '<button class="link" data-nav="back">Back</button>' : ''}</div>
      <div class="ob-dots">${steps.map((_, k) => `<i class="${k <= i ? 'on' : ''}"></i>`).join('')}</div>
      <div class="ob-body">${view()}</div>
      <div class="ob-foot">${skippable ? '<button class="btn ghost" data-nav="skip">Skip</button><button class="link" data-nav="skipall">Skip the rest</button>' : '<span></span>'}
        ${st.id === 'drawing' ? '' : `<button class="btn" data-nav="next" ${canNext() ? '' : 'disabled'}>${st.id === 'first' ? 'Start my first session' : st.id === 'welcome' ? 'Let’s begin' : st.id === 'plan' ? 'Looks good' : 'Next'}</button>`}</div></div>`;
    const nm = root.querySelector('#ob-name'); if (nm) nm.oninput = () => { A.name = nm.value; root.querySelector('[data-nav=next]').disabled = !canNext(); };
    const hr = root.querySelector('#ob-hours'); if (hr) hr.oninput = () => { A.hours = +hr.value; root.querySelector('#ob-h').textContent = A.hours + ' h'; };
    const rt = root.querySelector('#ob-rtime'); if (rt) rt.onchange = () => { A.remind.times = [rt.value]; };
    root.querySelectorAll('[data-date]').forEach(el => el.onchange = () => { A.subjects[+el.dataset.date].deadline = el.value; });
    const add = root.querySelector('#ob-add'); if (add) add.onsubmit = (e) => { e.preventDefault(); const v = add.name.value.trim(); if (v) A.subjects.push({ name: v, difficulty: 'medium', deadline: null }); render(); root.querySelector('#ob-add input')?.focus(); };
    if (st.id === 'drawing') { build(); setTimeout(() => { i++; render(); }, 2200); }
  }
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const d = b.dataset;
    if (d.av) { A.avatar = d.av; S.avatar = d.av; }
    else if (d.name) { A.name = d.name; }
    else if (d.trait) { A.traits = A.traits.includes(d.trait) ? A.traits.filter(t => t !== d.trait) : [...A.traits, d.trait].slice(-2); }
    else if (d.purpose) A.purpose = d.purpose;
    else if (d.diff) { const [k, v] = d.diff.split(':'); A.subjects[+k].difficulty = v; }
    else if (d.del) A.subjects.splice(+d.del, 1);
    else if (d.nodate) A.subjects[+d.nodate].deadline = null;
    else if (d.free) { const [day, slot] = d.free.split(':'); const l = A.free[day]; A.free[day] = l.includes(slot) ? l.filter(x => x !== slot) : [...l, slot]; }
    else if (d.sharp) A.sharpest = d.sharp;
    else if (d.sug) A.hours = +d.sug;
    else if (d.focus) A.focus = +d.focus;
    else if (d.block) A.blockers = A.blockers.includes(d.block) ? A.blockers.filter(x => x !== d.block) : [...A.blockers, d.block];
    else if (d.rest) A.rest = A.rest.includes(d.rest) ? A.rest.filter(x => x !== d.rest) : [...A.rest, d.rest];
    else if (d.remind) A.remind.on = d.remind === 'on';
    else if (d.age) A.age = d.age;
    else if (d.nav === 'back') { i = Math.max(0, i - 1); if (steps[i].id === 'drawing') i--; }
    else if (d.nav === 'skip' || d.nav === 'next') {
      if (d.nav === 'next' && !canNext()) return;
      if (steps[i].id === 'name') set('name', A.name.trim().slice(0, 16));
      if (steps[i].id === 'first') { finish(true); return; }
      i++;
    } else if (d.nav === 'skipall') { i = steps.findIndex(s => s.id === 'drawing'); }
    else if (d.nav === 'done') { finish(false); return; }
    if (steps[i].id === 'hours' && !A.subjects.length) { /* keep */ }
    render();
  });
  function finish(startFirst) {
    S.onboarded = true; set('onboarded', true);
    root.remove();
    onDone({ startFirst });
  }
  return { setWeek(fn) { F_WEEK = fn; }, render };
}

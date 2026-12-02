import { S, onChange, updateStudy, REGIONS, isOpen, rankIndex } from './state.js?v=2';
import { native } from './native.js?v=2';
import { F, activeTimer, initFocus, startFocus, startBreak, pauseFocus, resumeFocus, endFocus, openPanel, focusSoundName, toggleFocusSound } from './focus.js?v=2';
import { makePlan, recoverBlock, localDay, blockStatus } from './planner.mjs';
import { newId, reflect, secondsLeft } from './study-store.mjs';
import { reserveHistory } from './habitat.mjs';
import { claimReward, placeStation, rewardProgress } from './rewards.mjs';
import { ASSIGN } from './achievements.js?v=2';
import { makeBackup, mergeBackup } from './backup.mjs';
import { CoPatrol } from './copatrol.js';
import { initShop, openShop } from './shop.js?v=2';
import { trackStudy } from './study-metrics.mjs';
import { welcomeCard, fieldTourPage, timerLandscape } from './field-guide.js';

const shell = document.getElementById('study-shell');
const nav = document.getElementById('study-nav');
const mapShell = document.getElementById('reserve-shell');
const clockFormat = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
const dayFormat = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
const species = {
  zebra: { label: 'Zebra', image: 'plains-zebra.png' },
  giraffe: { label: 'Giraffe', image: 'masai-giraffe.png' },
  elephant: { label: 'Elephant', image: 'elephant.png' },
};
const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const stageArt = { Calf: '01-baby.png', Juvenile: '04-teenager.png', Adult: '05-mom.png' };
const esc = value => String(value ?? '').replace(/[<>&"']/g,
  character => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' })[character]);
const dateLabel = value => dayFormat.format(new Date(value?.length === 10 ? value + 'T12:00:00' : value));
const amount = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 });
let destination = 'today';
let view = 'today';
let viewData;
let reserve;
let reserveImport;
let requestView = 0;
let reportId;
let undo;
let regionNames;
let habitats;
let rewardConfig;
let rewardLoad;
let cloudAvailable = false;
let backupWork = false;
let pendingBackup;
let calendarPreview;
let shieldAvailable = false;
let shielded = false;
let preferredPrivateTopic;
let joiningCode;
let startedRoom;
let widgetLaunch = false;
let renderedRoom;
let tour;
const copatrol = new CoPatrol(onRoomUpdate);
let planned = { blocks: [], placedMinutes: 0, unplacedMinutes: 0 };

function toast(message) {
  const status = document.getElementById('toast');
  status.setAttribute('role', 'status');
  status.textContent = message;
  status.classList.add('show');
  clearTimeout(toast.timeout);
  toast.timeout = setTimeout(() => status.classList.remove('show'), 2600);
}

function planOptions(now = Date.now(), draft = S) {
  const settings = draft.settings;
  return {
    now, days: 7, minutes: settings.focus, breakMinutes: settings.short,
    availability: settings.availability || [], restDays: settings.restDays || [settings.restDay],
    busy: draft.calendarBusy || [],
    sharpest: ({ 'early morning': 'morning', 'late morning': 'morning', 'late night': 'evening' })[settings.sharpest] || settings.sharpest,
    subjects: draft.plan, blocks: draft.blocks, focusedSessions: draft.sessions,
    activeBlockId: ['running', 'paused'].includes(draft.timer?.state) ? draft.timer.blockId : null,
  };
}

function calculate(draft = S) {
  return makePlan(planOptions(Date.now(), draft));
}

async function commit(change, refreshPlan = false) {
  try {
    const saved = await updateStudy(draft => {
      if (!change(draft)) return false;
      if (refreshPlan) draft.blocks = calculate(draft).blocks;
      return true;
    });
    if (saved) {
      planned = calculate();
      refreshNativeStudy();
    }
    return saved;
  } catch (error) {
    toast(error.message);
    return false;
  }
}

function refreshPlan() {
  return commit(draft => {
    const result = calculate(draft);
    if (JSON.stringify(draft.blocks || []) === JSON.stringify(result.blocks)) return false;
    for (const block of result.blocks) {
      if (block.status === 'missed') trackStudy(draft, 'missed', block.id, block.start + block.minutes * 60_000);
    }
    draft.blocks = result.blocks;
    return true;
  });
}

function blockTopic(block) {
  const subject = S.plan.find(item => item.id === block.subjectId);
  return { subject, topic: subject?.topics.find(item => item.id === block.topicId) };
}

function nextBlock() {
  return (S.blocks || []).find(block => blockStatus(block) === 'planned' && blockTopic(block).topic);
}

function pendingReports() {
  return S.sessions.filter(session => S.reports?.[session.id] && !S.reports[session.id].read).reverse();
}

function refreshNativeStudy() {
  if (!native.ios) return;
  const block = nextBlock();
  const upcoming = (S.blocks || []).filter(item => item.status === 'planned' && item.start > Date.now() &&
    item.id !== F.T.blockId && blockTopic(item).topic).slice(0, 20).map(({ id, start }) => ({ id, start }));
  const { id, mode, state, endAt } = F.T;
  native.post({ type: 'studySummary', next: block ? { id: block.id, start: block.start } : null,
    upcoming, timer: state === 'running' ? { id, mode, endAt } : null,
    unread: pendingReports().length, family: S.studyFamily ? { stage: familyStage(), species: S.studyFamily.species } : null,
    settings: { badge: !!S.settings.badge, upcoming: !!S.settings.notifyUpcoming, weekly: !!S.settings.notifyWeekly,
      focusComplete: !!S.settings.notify, breakComplete: !!S.settings.notifyBreak,
      weeklyDay: Number(S.settings.weeklyDay) || 1, weeklyTime: S.settings.weeklyTime || '17:00',
      sound: S.settings.notificationSound !== false, lead: S.settings.notificationLead || 10,
      quietStart: S.settings.quietStart || '22:00', quietEnd: S.settings.quietEnd || '08:00' } });
}

function button(text, action, attrs = '') {
  return `<button type="button" data-action="${action}" ${attrs}>${esc(text)}</button>`;
}

function field(name, label, attrs = '') {
  return `<label>${label}<input name="${name}" ${attrs}></label>`;
}

function page(title, content, side = '') {
  return `<div class="study-column"><header class="study-top"><h1 tabindex="-1">${title}</h1>${side}</header>${content}</div>`;
}

function card(title, content, primary = false) {
  return `<section class="study-card ${primary ? 'study-primary' : ''}"><h2>${title}</h2>${content}</section>`;
}

function startButton(block, minutes = block.minutes, label) {
  const { subject, topic } = blockTopic(block);
  if (!topic) return '';
  return button(activeTimer() ? 'View timer' : label || 'Start focus', 'start-block',
    `data-id="${esc(block.id)}" data-minutes="${minutes}" aria-label="${esc(activeTimer() ? 'View timer' : label || `Start ${subject.name}, ${topic.name}, ${minutes} minutes`)}"`);
}

function materialButton(topic) {
  return topic?.material ? button('Open material', 'open-material', `data-id="${esc(topic.id)}"`) : '';
}

function plannedCard(block) {
  const { subject, topic } = blockTopic(block);
  return card(esc(subject.name), `<p>${esc(topic.name)}</p><p class="study-muted">${dateLabel(block.start)} · ${clockFormat.format(block.start)} · ${block.minutes} min</p>
    <div class="study-actions">${startButton(block)}${materialButton(topic)}</div>
    <details><summary>Change duration</summary>
    <form data-form="duration" data-id="${esc(block.id)}" class="study-actions">
      <label>Duration<select name="preset" data-duration-preset>
        <option value="${block.minutes}">Planned · ${block.minutes} min</option>
        <option value="10">Short · 10 min</option><option value="${S.settings.deep}">Deep · ${S.settings.deep} min</option>
        <option value="custom">Custom</option></select></label>
      <div hidden data-custom-duration>${field('minutes', 'Minutes', `type="number" min="1" max="120" required value="${block.minutes}"`)}</div>
      <button>Start with this duration</button>
    </form></details>`, true);
}

function missedCard(block) {
  const { subject, topic } = blockTopic(block);
  if (!topic) return '';
  const actions = block.pinned ? '' : `${button('Move', 'move', `data-id="${esc(block.id)}"`)}
    ${button('Shorten', 'shorten', `data-id="${esc(block.id)}"`)}
    ${button('Skip', 'skip-block', `data-id="${esc(block.id)}"`)}`;
  return card('Missed study block', `<p>${esc(subject.name)} · ${esc(topic.name)} · ${block.minutes} min</p>
    <div class="study-actions">${actions}${startButton(block, 10, 'Start 10-minute restart')}</div>`);
}

function quickFocus() {
  return card('Quick focus', `<p class="study-muted">Settle in for a short study block.</p>
    <form data-form="quick">
      <div class="study-actions"><button>Start 10-minute focus</button></div>
      ${S.plan.length ? `<details><summary>Choose a topic</summary><label>Topic
      <select name="topic"><option value="">Unassigned focus</option>${topicOptions()}</select></label></details>` : ''}
    </form>`, true);
}

function showWelcome() {
  return !S.fieldTourSeen && !S.onboarded && !S.sessions.length && !S.plan.length && !S.studyFamily && !S.name &&
    !new URLSearchParams(location.search).has('demo');
}

function todayPage() {
  const date = new Date();
  const block = nextBlock();
  const missed = (S.blocks || []).filter(item => blockStatus(item) === 'missed' && item.id !== F.T.blockId).slice(-2).reverse();
  const rest = (S.settings.restDays || [S.settings.restDay]).includes(weekdays[date.getDay()]);
  const unread = pendingReports();
  const review = unread.length ? card('Radio report', `<p>${unread.length} unread ${unread.length === 1 ? 'report' : 'reports'}</p>
    ${button('Read report', 'report', `data-id="${esc(unread[0].id)}"`) }`) : '';
  const next = activeTimer() ? card(F.T.mode === 'focus' ? 'Focus in progress' : 'Break in progress',
    `<p>${esc(F.T.subject || (F.T.mode === 'focus' ? 'Unassigned focus' : 'Take a breath'))}</p>
    ${button(F.T.state === 'paused' ? 'Resume' : 'View timer', F.T.state === 'paused' ? 'resume' : 'timer')}`, true)
    : block && !rest ? plannedCard(block) : showWelcome() ? welcomeCard() : quickFocus();
  const status = !activeTimer() && (rest || (S.plan.length && !block)) ?
    card(rest ? 'Rest day' : planned.unplacedMinutes ? 'Time to plan' : 'Plan complete',
      `<p>${rest ? 'Your next block stays on the plan.' : planned.unplacedMinutes ? `${planned.unplacedMinutes} study minutes still need a slot.` : 'You’re caught up on scheduled study.'}</p>${button('Open plan', 'plan')}`) : '';
  const family = S.sessions.length && !S.studyFamily ? card('Meet your first calf',
    `<p>Your study has already helped a family in Seronera.</p>${button('Choose a family', 'family')}`) : '';
  return page('Today', `<p class="study-muted">${dateLabel(+date)}</p>${next}${status}${missed.map(missedCard).join('')}${review}${family}
    <div class="study-actions">${undo ? button('Undo last change', 'undo') : ''}${button('History', 'history')}${button('Stats', 'stats')}
    ${button('Weekly briefing', 'weekly')}${button('Co-patrol', 'copatrol')}</div>`, button('Settings', 'settings'));
}

function topicOptions() {
  return S.plan.flatMap(subject => subject.topics.map(topic =>
    `<option value="${esc(topic.id)}">${esc(subject.name)} · ${esc(topic.name)}</option>`)).join('');
}

function planPage() {
  const blocks = (S.blocks || []).filter(block => ['planned', 'missed'].includes(blockStatus(block)));
  const agenda = blocks.map(block => {
    const { subject, topic } = blockTopic(block);
    if (!topic) return '';
    return `<li><strong>${dateLabel(block.start)} · ${clockFormat.format(block.start)}</strong>
      <p>${esc(subject.name)} · ${esc(topic.name)} · ${block.minutes} min ${blockStatus(block) === 'missed' ? '· Missed' : ''}</p>
      <div class="study-actions">${startButton(block)}${materialButton(topic)}${native.ios && blockStatus(block) === 'planned' ?
        button('Add block to calendar', 'calendar', `data-id="${esc(block.id)}"`) : ''}</div></li>`;
  }).join('');
  const subjectCards = S.plan.map(subject => {
    const records = S.sessions.filter(item => item.subjectId === subject.id);
    const subjectBlocks = (S.blocks || []).filter(block => block.subjectId === subject.id);
    const completed = subjectBlocks.filter(block => block.status === 'completed').length;
    return card(esc(subject.name),
      `<p>${amount.format(records.reduce((sum, item) => sum + item.minutes, 0))} focused min · ${completed}/${subjectBlocks.length} blocks complete
      ${subject.deadline ? ' · Due ' + dateLabel(subject.deadline) : ''}</p>
      ${subject.topics.map(topic => `<details><summary>${esc(topic.name)}${topic.status === 'done' ? ' · Done' : ''}</summary>
        <form data-form="topic" data-subject="${esc(subject.id)}" data-id="${esc(topic.id)}">
          <div class="study-fields">${field('name', 'Topic', `required maxlength="60" value="${esc(topic.name)}"`)}
          ${field('target', 'Target minutes', `type="number" min="1" max="6000" required value="${topic.targetMinutes ?? (topic.est || 1) * S.settings.focus}"`)}
          ${field('url', 'Material link', `type="url" value="${esc(topic.material?.url)}"`)}</div>
          <div class="study-actions"><button>Save topic</button>${materialButton(topic)}
          ${native.ios ? button(topic.material?.label || 'Choose document', 'pick-material', `data-id="${esc(topic.id)}"`) : ''}</div>
        </form></details>`).join('')}
      <details><summary>Edit subject</summary>${subjectForm(subject)}</details>
      <details><summary>Add topic</summary><form data-form="topic" data-subject="${esc(subject.id)}" class="study-fields">
      ${field('name', 'Topic', 'required maxlength="60"')}${field('target', 'Target minutes', 'type="number" min="1" max="6000" value="60" required')}
      <button>Add topic</button></form></details>`);
  }).join('');
  const deadlines = S.plan.filter(subject => subject.deadline)
    .sort((a, b) => a.deadline.localeCompare(b.deadline))
    .map(subject => `<li>${esc(subject.name)} · ${dateLabel(subject.deadline)}</li>`);
  return page('Plan', `${card('This week', `<p>${planned.placedMinutes} minutes scheduled · ${planned.unplacedMinutes} minutes still to place</p>
    ${planned.pastDeadlineMinutes ? `<p>${planned.pastDeadlineMinutes} minutes past their deadline.</p>` : ''}
    ${agenda ? `<ol class="study-list">${agenda}</ol>` : '<p>Add a topic and an available time to schedule study.</p>'}`)}
    ${deadlines.length ? card('Deadlines', `<ol class="study-list">${deadlines.join('')}</ol>`) : ''}
    ${card('Availability', `<ul class="study-list">${(S.settings.availability || []).map((item, index) =>
      `<li class="study-actions">${esc(item.date || item.weekday)} · ${esc(item.start)}–${esc(item.end)}
      ${button('Remove', 'delete-slot', `data-index="${index}"`)}</li>`).join('')}</ul>
    <form data-form="availability"><div class="study-fields"><label>Day<select name="weekday">${weekdays.map(day => `<option>${day}</option>`).join('')}</select></label>
    ${field('start', 'Available from', 'type="time" value="17:00" required')}${field('end', 'Available until', 'type="time" value="19:00" required')}</div>
    <button>Add availability</button></form>
    ${native.ios ? `<details ${calendarPreview ? 'open' : ''}><summary>Calendar conflicts</summary><p>Preview conflicts using calendars on this iPhone.</p>
      ${button('Check calendars', 'calendar-preview')}${S.calendarBusy?.length ? button('Clear calendar conflicts', 'calendar-clear') : ''}
      ${calendarPreview ? `<p>${calendarPreview.result.placedMinutes} minutes fit with ${calendarPreview.intervals.length} busy intervals.</p>
        ${button('Apply to plan', 'calendar-apply')}${button('Cancel', 'calendar-cancel')}` : ''}</details>` : ''}
    <form data-form="preferences"><div class="study-fields">${field('minutes', 'Preferred block minutes', `type="number" min="5" max="120" required value="${S.settings.focus}"`)}
    <label>Best time to focus<select name="sharpest">${[['late morning', 'Morning'], ['afternoon', 'Afternoon'], ['evening', 'Evening']].map(([value, name]) =>
      `<option value="${value}" ${value === S.settings.sharpest ? 'selected' : ''}>${name}</option>`).join('')}</select></label></div>
    <button>Save preferences</button></form>`)}
    ${subjectCards}${card('Add a subject or project', subjectForm())}`);
}

function subjectForm(subject = {}) {
  return `<form data-form="subject" data-id="${esc(subject.id)}">
    <div class="study-fields">${field('name', 'Subject', `required maxlength="60" value="${esc(subject.name)}"`)}
    ${field('deadline', 'Deadline (optional)', `type="date" value="${esc(subject.deadline)}"`)}
    <label>Difficulty<select name="difficulty">${['easy', 'medium', 'hard'].map(level =>
      `<option ${level === (subject.difficulty || 'medium') ? 'selected' : ''}>${level}</option>`).join('')}</select></label>
    ${subject.id ? '' : field('topic', 'First topic', 'required maxlength="60"')}
    ${subject.id ? '' : field('target', 'Target minutes', 'type="number" min="1" max="6000" value="60" required')}</div>
    <div class="study-actions"><button>${subject.id ? 'Save subject' : 'Add subject'}</button>
    ${subject.id ? button('Archive subject', 'archive', `data-id="${esc(subject.id)}"`) : ''}</div></form>`;
}

function timerPage() {
  const timer = F.T;
  const focus = timer.mode === 'focus';
  const paused = timer.state === 'paused';
  const { family, stage } = reserveState();
  const animal = species[family?.species] || species.zebra;
  const minutes = Math.round(timer.duration / 60);
  const landscape = timerLandscape({
    ranger: S.avatar === 'male' ? 'assets/ranger-male.png' : 'assets/ranger.png',
    animal: `assets/families/${animal.image.slice(0, -4)}/${stageArt[family ? stage : 'Calf']}`,
    region: 'Seronera Valley',
    companion: family ? `${family.name} · ${stage}` : '',
  });
  return `<article class="field-timer">
    <header class="field-timer-toolbar">
      ${button('Back to Today', 'today', 'class="field-text-button"')}
      <h1 tabindex="-1">${focus ? 'Focus' : 'Break'}</h1>
    </header>
    <div class="field-timer-main">
      <div id="field-dial" class="field-dial">
        <div class="field-dial-face">
          <span class="field-dial-label">${paused ? 'Paused' : 'Time left'}</span>
          <output id="study-clock" class="field-countdown" role="timer" aria-label="Time remaining" aria-live="off"></output>
          <span class="field-dial-duration">of ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}</span>
        </div>
      </div>
      ${timer.subject || timer.topic ? `<p class="field-timer-task">${[timer.subject, timer.topic].filter(Boolean).map(esc).join(' · ')}</p>` : ''}
    </div>
    ${landscape}
    <footer class="field-timer-controls">
      <div id="field-timer-sound">${timerSound()}</div>
      <div class="field-timer-buttons">
        ${paused ? button('Resume', 'resume', 'class="field-primary"') : S.settings.strict && focus ? '' : button('Pause', 'pause', 'class="field-primary"')}
        ${button(focus ? 'End early' : 'End break', 'end', 'class="field-outline"')}
      </div>
      ${shieldAvailable && focus ? `<div id="shield-actions">${shieldControls()}</div>` : ''}
    </footer>
  </article>`;
}

function timerSound() {
  const sound = focusSoundName();
  if (!sound) return '';
  return `<div class="field-sound">
    <div><small>Soundscape</small><strong>${esc(sound)}</strong></div>
    ${button(F.T.soundMuted ? 'Unmute' : 'Mute', 'timer-sound', `aria-label="${F.T.soundMuted ? 'Unmute' : 'Mute'} soundscape"`)}
  </div>`;
}

function shieldControls() {
  if (shielded) return button('Turn off app blocking', 'release-shield');
  if (F.T.state === 'running' && secondsLeft(F.T) >= 902) return button('Block distracting apps', 'select-shield');
  return '';
}

function historyPage() {
  const records = [...S.sessions].reverse().map(session => {
    const topic = S.plan.find(item => item.id === session.subjectId)?.topics.find(item => item.id === session.taskId);
    const event = S.habitatEvents?.find(item => item.sessionId === session.id);
    return `<li><strong>${esc(session.subject || 'Unassigned focus')}</strong>
      <p>${session.topic ? esc(session.topic) + ' · ' : ''}${amount.format(session.minutes)} min · ${dateLabel(session.localDate || session.end)}
      ${session.outcome === 'endedEarly' ? ' · Ended early' : ''}</p>
      ${event ? `<p>${esc(event.family?.name || S.studyFamily?.name || 'Seronera calf')} gained ${event.growth} growth points.</p>` : ''}
      <div class="study-actions">${materialButton(topic)}${S.reports?.[session.id] ? button('View report', 'report', `data-id="${esc(session.id)}"`) : ''}</div></li>`;
  });
  return page('History', records.length ? `<ol class="study-list">${records.join('')}</ol>` : '<p>Your completed study will appear here.</p>',
    button('Done', 'today'));
}

function reportPage() {
  const session = S.sessions.find(item => item.id === reportId);
  const result = S.habitatEvents?.find(item => item.sessionId === reportId);
  if (!session) return todayPage();
  const report = S.reports[reportId];
  const family = result?.family?.name || S.studyFamily?.name || 'Your future calf';
  return page('Radio report', card(`${amount.format(session.minutes)} minutes saved`,
    `<p>${esc(session.subject || 'Unassigned focus')}${session.topic ? ' · ' + esc(session.topic) : ''}</p>
    ${result ? `<p>${esc(family)} gained <strong>${result.growth} growth points</strong>. ${esc(regionNames[result.region] || 'Seronera')} logged your patrol.</p>` : ''}
    ${!report.read && !session.subjectId ? `<details><summary>Assign study to a subject</summary>
      ${S.plan.length ? `<form data-form="assign" class="study-fields"><label>Existing topic
      <select name="topic" required><option value="">Choose topic</option>${topicOptions()}</select></label><button>Assign</button></form>` : ''}
      <form data-form="assign-new" class="study-fields">${field('name', 'New subject', 'required maxlength="60"')}
      ${field('topic', 'Topic', 'required maxlength="60"')}<button>Add and assign</button></form></details>` : ''}
    ${report.read ? `<p class="study-muted">${report.reflection ? ({ yes: 'Done', partly: 'Partly done', no: 'More time requested' })[report.reflection] : 'Reviewed'}.</p>` :
      `<div class="study-actions">${session.taskId ? ['Done', 'Partly done', 'More time'].map((label, index) =>
      button(label, 'reflect', `data-value="${['yes', 'partly', 'no'][index]}"`)).join('') : ''}${button('Skip reflection', 'reflect', 'data-value="skip"')}</div>`}`)
    + `<div class="study-actions">${button('Today', 'today')}${!S.studyFamily ? button('Choose a family', 'family') : ''}
      ${!activeTimer() ? button('Start break', 'start-break') : ''}</div>`, button('Close', 'dismiss-report'));
}

function familyGrowth() {
  return reserveState().growth;
}

function familyStage() {
  return reserveState().stage;
}

let reserveCache;
function reserveState() {
  const { studyFamily: family, habitatEvents: events } = S;
  if (!reserveCache || reserveCache.family !== family || reserveCache.events !== events) {
    reserveCache = { family, events, result: reserveHistory(family, events || [], habitats) };
  }
  return reserveCache.result;
}

function familyCard() {
  const { family, stage, members, growth } = reserveState();
  if (!family) return card('Seronera family', S.sessions.length ? button('Choose a family', 'family') : '<p>Finish a focus block to meet your first calf.</p>');
  const art = species[family.species];
  const artFile = stageArt[stage];
  const suggested = reserveState().migrations.length && REGIONS.some(region => region.key === family.region && isOpen(region));
  return card(esc(family.name), `<img class="study-family-art" src="assets/families/${art.image.slice(0, -4)}/${artFile}" alt="">
    <p>${art.label} · ${stage} · ${esc(regionNames[family.region] || 'Seronera')}</p>
    ${family.waiting ? '<p>Resting while a suitable route opens.</p>' : ''}
    ${members.length > 1 ? '<p>A new calf has joined the family.</p>' : ''}
    <p>${growth} growth points</p>
    <progress aria-label="Growth toward adulthood" value="${Math.min(7200, growth)}" max="7200"></progress>
    ${suggested && !activeTimer() ? `<p>${button('Choose a follow-up patrol', 'patrol', `data-id="${family.region}"`)}</p>` : ''}
    <details><summary>Rename calf</summary><form data-form="rename-family" class="study-actions">
    ${field('name', 'Calf name', `required maxlength="24" value="${esc(family.name)}"`)}<button>Save</button></form></details>`);
}

function familyPage() {
  return page('Choose a family', card('Seronera',
    `<p>${familyGrowth()} growth points saved from your study.</p><form data-form="family">
    <div class="study-fields"><label>Species<select name="species">${Object.entries(species).map(([key, item]) =>
    `<option value="${key}">${item.label}</option>`).join('')}</select></label>${field('name', 'Calf nickname', 'required maxlength="24"')}</div>
    <button>Meet your calf</button></form>`), button('Later', 'reserve'));
}

function profilePage() {
  return page('Ranger profile', card('Your ranger',
    `<form data-form="profile"><div class="study-fields">${field('name', 'Name', `maxlength="24" value="${esc(S.name)}"`)}
    <label>Appearance<select name="avatar"><option value="female" ${S.avatar !== 'male' ? 'selected' : ''}>Female ranger</option>
    <option value="male" ${S.avatar === 'male' ? 'selected' : ''}>Male ranger</option></select></label>
    <label>Patrol style<select name="personality"><option value="">Choose later</option>${['Explorer', 'Observer', 'Caretaker'].map(style =>
    `<option value="${style}" ${S.personality === style ? 'selected' : ''}>${style}</option>`).join('')}</select></label></div>
    <button>Save ranger</button></form>`), button('Back', 'reserve'));
}

function reservePage() {
  const events = (S.habitatEvents || []).slice(-5).reverse().map(event => `<li>${dateLabel(event.end)} · ${esc(regionNames[event.region] || 'Seronera')}
    <p>+ ${event.growth} growth points${event.family?.name ? ' for ' + esc(event.family.name) : ''}</p></li>`);
  const decision = F.T.mode === 'short' && activeTimer() && S.studyFamily && !S.breakChoices?.[F.T.id] ?
    card('Next survey route', `<div class="study-actions">${button('Grassland', 'route-choice', 'data-value="grassland"')}
      ${button('Riverbank', 'route-choice', 'data-value="riverbank"')}${button('Skip', 'route-choice', 'data-value="skip"')}</div>`) : '';
  const migrations = reserveState().migrations.toReversed();
  const moves = migrations.map(move => `<li>${dateLabel(move.date)} · ${esc(regionNames[move.from])} → ${esc(regionNames[move.to])}<p>${esc(move.reason)}.</p></li>`);
  const routes = moves.length ? card('Migration', `<ol class="study-list">${moves.join('')}</ol>`) : '';
  return page('Reserve', familyCard() + decision + routes + card('Habitat journal',
    events.length ? `<ol class="study-list">${events.join('')}</ol>` : '<p>Study outcomes will appear here.</p>')
    + `<div class="study-actions">${activeTimer() ? button('View timer', 'timer') :
      button('Explore reserve', 'explore') + button('Store', 'store') + button('Ranger profile', 'profile')}
      ${button('Co-patrol', 'copatrol')}</div>`);
}

function rewardPage() {
  if (!rewardConfig) return page('Store', '<p role="status">Opening earned rewards…</p>', button('Back', 'reserve'));
  const open = REGIONS.filter(isOpen).map(region => region.key);
  const items = Object.keys(rewardConfig.plots).map(region => [`station:${region}`, regionNames[region] + ' ranger station', region]);
  items.push(['rover', 'Ranger rover'], ['boat', 'River patrol boat']);
  const rewards = items.map(([id, name, region]) => {
    const progress = rewardProgress(S, rewardConfig, id, rankIndex(), open);
    const claim = S.earnedRewards?.[id];
    const action = progress.state === 'Earned' ? button('Claim', 'claim', `data-id="${id}"`) :
      claim && region && !claim.plot ? `<form data-form="station" data-id="${region}" class="study-actions"><label>Approved plot<select name="plot">
      ${rewardConfig.plots[region].map(plot => `<option value="${plot.id}">${esc(plot.label)}</option>`).join('')}</select></label><button>Place station</button></form>` :
      claim && !region ? button(claim.equipped ? 'Unequip' : 'Equip', 'equip-reward', `data-id="${id}"`) : '';
    const patrol = id === 'boat' ? 'west' : region;
    return `<li><h3>${esc(name)}</h3><p>${progress.state}${progress.requirements ? ' · ' + esc(progress.requirements) : ''}</p>
      <div class="study-actions">${action}${patrol && open.includes(patrol) && !activeTimer() ?
      button('Choose patrol', 'patrol', `data-id="${patrol}"`) : ''}</div></li>`;
  });
  return page('Store', card('Earned rewards', `<p>${S.coins} Ranger Points</p><ul class="study-list">${rewards.join('')}</ul>`) +
    button('Cosmetics and purchases', 'cosmetics'), button('Back', 'reserve'));
}

function patrolPage(region) {
  const patrols = ASSIGN[region] || [];
  return page('Choose a patrol', card(esc(regionNames[region]), `<ul class="study-list">${patrols.map(patrol =>
    `<li>${esc(patrol)} ${button('Start focus', 'start-patrol', `data-id="${region}" data-value="${esc(patrol)}"`)}</li>`).join('')}</ul>`),
  button('Back', 'store'));
}

function weeklyPage() {
  const since = new Date();
  since.setDate(since.getDate() - 6);
  const days = new Set(S.sessions.filter(item => item.localDate >= localDay(since)).map(item => item.localDate)).size;
  const completed = (S.blocks || []).filter(item => item.status === 'completed' && localDay(item.start) >= localDay(since)).length;
  const due = (S.blocks || []).filter(item => item.start <= Date.now() && localDay(item.start) >= localDay(since) && item.status !== 'skipped');
  const plannedDays = new Set(due.map(item => localDay(item.start)));
  const metDays = new Set(due.filter(item => item.status === 'completed').map(item => localDay(item.start)));
  const pending = nextBlock();
  const missed = (S.blocks || []).filter(item => blockStatus(item) === 'missed' && !item.pinned);
  const proposal = missed.length > 1 ? `<p>Preview a lighter week by skipping ${missed.length} missed blocks. ${planned.unplacedMinutes} minutes will still need a slot.</p>
    ${button('Apply lighter week', 'lighter')}` : '';
  return page('Weekly briefing', card('Study and habitat', `<p>${days} study days · ${completed} planned blocks completed · ${planned.placedMinutes} minutes scheduled ahead</p>
    ${plannedDays.size ? `<p>Studied on ${metDays.size} of ${plannedDays.size} planned days.</p>` : ''}
    <p>${familyGrowth()} calf growth points earned.</p>${pending ? `<p>Next topic · ${esc(blockTopic(pending).topic.name)}</p>` : ''}
    ${proposal}`), button('Done', 'today'));
}

function copatrolPage() {
  if (!copatrol.available) {
    return page('Co-patrol', card('Private study together', '<p>Co-patrol is unavailable on this build. You can start a solo session on Today.</p>'), button('Done', 'today'));
  }
  const room = copatrol.room;
  if (!room) {
    return page('Co-patrol', card('Invite one partner', `<form data-form="invite" class="study-fields">
      ${field('minutes', 'Shared focus minutes', 'type="number" min="5" max="120" value="25" required')}<button>Invite</button></form>
      <form data-form="join" class="study-fields">${field('code', 'Invite code', `required maxlength="43" value="${esc(joiningCode)}" autocapitalize="off" autocomplete="off"`)}
      <button>Join</button></form>`), button('Done', 'today'));
  }
  const status = !copatrol.online ? 'Connection lost. Your timer stays on this iPhone.' : room.closed ? 'This co-patrol has ended.' :
    room.startAt ? 'Shared focus started.' : room.joined ? (room.partnerReady ? 'Partner is ready.' : 'Partner has joined.') : 'Waiting for your partner.';
  return page('Co-patrol', card(`${room.minutes} minutes together`,
    `<p role="status">${status}</p>
    ${!room.startAt && !room.closed ? `<label>Your private topic<select id="copatrol-topic"><option value="">Unassigned focus</option>${topicOptions()}</select></label>` : ''}
    <div class="study-actions">
      ${!room.joined && copatrol.code && !room.closed ? button('Share invitation', 'share-invite') : ''}
      ${room.joined && !room.startAt && !room.closed ? button(room.ready ? 'Not ready' : 'Ready', 'copatrol-ready') : ''}
      ${room.role === 'host' && room.ready && room.partnerReady && !room.startAt && !room.closed ? button('Start together', 'copatrol-start') : ''}
      ${button(room.closed ? 'Done' : activeTimer() ? 'Continue solo' : 'Leave', 'copatrol-leave')}
      ${room.joined && !room.closed ? button('Block partner', 'copatrol-block') + button('Report co-patrol', 'copatrol-report') : ''}
    </div>`), button('Today', 'today'));
}

async function onRoomUpdate(result) {
  const room = copatrol.room;
  if (!room) return;
  if (result?.status === 404) {
    copatrol.clear();
    await commit(draft => { delete draft.copatrolRoom; return true; });
    if (view === 'copatrol') renderCoPatrol();
    return;
  }
  const previous = S.sessions.some(session => session.copatrolRoomId === room.id) || F.T.together === room.id;
  if (!room.closed && room.startAt && !previous && !activeTimer() && startedRoom !== room.id) {
    const endAt = room.endAt + copatrol.offset;
    if (endAt > Date.now()) {
      startedRoom = room.id;
      const saved = await startFocus({ minutes: room.minutes, topicId: preferredPrivateTopic || S.copatrolRoom?.topicId,
        source: 'copatrol', together: room.id, shared: { startAt: room.startAt + copatrol.offset, endAt } });
      if (!saved) startedRoom = null;
    }
  }
  if (view === 'copatrol') renderCoPatrol();
}

function renderCoPatrol() {
  if (shell.querySelector('input:focus, select:focus')) return;
  const { room, online } = copatrol;
  const signature = JSON.stringify(room ? [room.id, room.joined, room.ready, room.partnerReady, room.startAt, room.closed, online] : null);
  if (renderedRoom === signature) return;
  renderedRoom = signature;
  render();
}

async function coAction(action, parameters) {
  const result = await copatrol.request(action, parameters);
  if (!result) return;
  if (result.error) {
    const message = ({ 'invite-ended': 'This invitation has expired or was already used.', 'same-person': 'Share the invitation with another ranger.',
      'not-ready': 'Both people need to be ready.', 'room-ended': 'This co-patrol has ended.' })[result.error] || 'Co-patrol connection unavailable.';
    toast(message);
    return;
  }
  if (action === 'invite' || action === 'join') {
    joiningCode = null;
    await commit(draft => {
      draft.copatrolRoom = { id: result.room.id };
      if (action === 'join') trackStudy(draft, 'inviteAccepted', result.room.id, Date.now(), 'copatrol');
      return true;
    });
    if (view === 'copatrol') copatrol.watch(result.room.id);
  }
  if (action === 'ready') {
    await commit(draft => {
      if (!draft.copatrolRoom) return false;
      draft.copatrolRoom.topicId = preferredPrivateTopic;
      return true;
    });
  }
  if (['leave', 'block', 'report'].includes(action)) {
    copatrol.clear();
    await commit(draft => { delete draft.copatrolRoom; return true; });
    navigate('today', activeTimer() ? 'timer' : 'today');
    return;
  }
  await onRoomUpdate(result);
}

function backupPage() {
  const conflict = pendingBackup ? card('Choose which edits to keep', `<p>This device and the backup contain different subjects, availability or ranger details. Study history and earned rewards will be combined.</p>
    <div class="study-actions">${button('Keep edits on this iPhone', 'resolve-backup', 'data-value="local"')}
    ${button('Use edits from backup', 'resolve-backup', 'data-value="incoming"')}${button('Cancel', 'cancel-backup')}</div>`) : '';
  return page('Backup and restore', conflict + card('Study data',
    `<p>Backups include your plan, study history, named calf, habitat journal and earned rewards. Document access and notification permissions stay on this iPhone.</p>
    <div class="study-actions">${button('Export backup', 'export-backup')}${button('Restore from Files', 'import-backup')}</div>
    ${S.backupRestoredAt ? `<p>Last backup restored · ${dateLabel(S.backupRestoredAt)}</p>` : ''}`)
    + (cloudAvailable ? card('Private iCloud backup',
      `<p>${S.cloudBackupAt ? 'Last synced · ' + dateLabel(S.cloudBackupAt) : 'Sync when you want to back up or restore on another iPhone.'}</p>
      ${button('Sync now', 'sync-backup')}`) : ''), button('Done', 'today'));
}

async function applyBackup(backup, cloud, resolution) {
  let conflict;
  const saved = await commit(draft => {
    conflict = mergeBackup(draft, backup, resolution).conflict;
    return !conflict;
  });
  if (conflict) {
    pendingBackup = { backup, cloud };
    if (view === 'backup') render();
    return;
  }
  if (!saved) return;
  pendingBackup = null;
  if (cloud) await uploadBackup();
  else toast('Study backup restored.');
  if (view === 'backup') render();
}

async function uploadBackup() {
  const result = await native.request('studyCloudUpload', { backup: JSON.stringify(makeBackup(S)) }, 60_000);
  if (result?.status === 'ok') {
    await commit(draft => { draft.cloudBackupAt = Date.now(); return true; });
    toast('Private iCloud backup is current.');
  } else toast('iCloud backup could not finish. Check iCloud access and try again.');
}

async function backupAction(action, resolution) {
  if (backupWork) return;
  backupWork = true;
  try {
    if (action === 'export-backup') {
      const result = await native.request('studyExport', { backup: JSON.stringify(makeBackup(S)) });
      if (result?.status !== 'ok') toast('Could not export this backup.');
      return;
    }
    if (action === 'resolve-backup') {
      if (pendingBackup) await applyBackup(pendingBackup.backup, pendingBackup.cloud, resolution);
      return;
    }
    const cloud = action === 'sync-backup';
    const result = await native.request(cloud ? 'studyCloudDownload' : 'studyImport', {}, 180_000);
    if (result?.status === 'cancelled') return;
    if (result?.status !== 'ok') return toast(cloud ? 'Could not open iCloud backup.' : 'Could not read the backup file.');
    if (!result.backup && cloud) await uploadBackup();
    if (result.backup) await applyBackup(JSON.parse(result.backup), cloud);
    if (view === 'backup') render();
  } catch {
    toast('This file could not be restored.');
  } finally { backupWork = false; }
}

function render(focusHeading = false) {
  const showMap = view === 'map';
  const immersive = view === 'timer' || view === 'field-tour';
  shell.hidden = showMap;
  mapShell.hidden = !showMap;
  mapShell.inert = !showMap;
  nav.hidden = immersive;
  shell.classList.toggle('field-immersive', immersive);
  for (const item of nav.querySelectorAll('button')) {
    if (item.dataset.destination === destination) item.setAttribute('aria-current', 'page');
    else item.removeAttribute('aria-current');
  }
  reserve?.updateReserveRendering(showMap);
  if (showMap) return;
  shell.innerHTML = ({
    today: todayPage, plan: planPage, timer: timerPage, 'field-tour': () => fieldTourPage(tour), report: reportPage, history: historyPage,
    reserve: reservePage, family: familyPage, weekly: weeklyPage, store: rewardPage, patrol: () => patrolPage(viewData),
    profile: profilePage, backup: backupPage,
    block: () => page('Today', plannedCard(viewData), button('Back', 'today')),
    loading: () => page('Reserve', '<p role="status">Opening the reserve…</p>'),
    copatrol: copatrolPage,
  })[view]();
  const topic = document.getElementById('copatrol-topic');
  if (topic) {
    topic.value = preferredPrivateTopic || S.copatrolRoom?.topicId || '';
    topic.onchange = () => { preferredPrivateTopic = topic.value; };
  }
  updateClock(F.T, secondsLeft(F.T));
  if (focusHeading) {
    shell.scrollTop = 0;
    shell.querySelector('h1')?.focus({ preventScroll: true });
  }
}

function updateClock(timer, seconds) {
  const clock = document.getElementById('study-clock');
  if (!clock) return;
  const left = Math.ceil(seconds);
  const value = `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`;
  if (clock.textContent === value) return;
  clock.textContent = value;
  const progress = timer.duration > 0 ? Math.max(0, Math.min(1, 1 - left / timer.duration)) : 0;
  document.getElementById('field-dial').style.setProperty('--field-elapsed', `${progress * 360}deg`);
}

function openFieldTour() {
  tour = { step: 0, intention: '', minutes: 10 };
  navigate('today', 'field-tour');
}

function navigate(target, screen = target) {
  requestView++;
  if (screen !== 'copatrol') copatrol.stop();
  document.getElementById('sp')?.classList.remove('show');
  document.getElementById('wp')?.classList.remove('show');
  destination = target;
  view = screen;
  if (screen === 'copatrol') renderedRoom = undefined;
  render(true);
  if (screen === 'copatrol' && copatrol.available) copatrol.watch(S.copatrolRoom?.id);
}

async function explore() {
  if (activeTimer()) return navigate('today', 'timer');
  navigate('reserve', 'loading');
  const request = requestView;
  try {
    await new Promise(resolve => setTimeout(resolve, 0));
    if (request !== requestView) return;
    reserveImport ||= import('./main.js?v=2');
    reserve = await reserveImport;
    if (request !== requestView || activeTimer()) return;
    navigate('reserve', 'map');
  } catch (error) {
    reserveImport = null;
    if (request === requestView) navigate('reserve');
    toast('Could not open the reserve. Try again.');
    console.error(error);
  }
}

async function startBlock(id, minutes) {
  const block = (S.blocks || []).find(item => item.id === id);
  if (activeTimer()) return navigate('today', 'timer');
  if (!block) return;
  await startFocus({ minutes: minutes || block.minutes, topicId: block.topicId, blockId: block.id,
    source: widgetLaunch ? 'widget' : destination });
  widgetLaunch = false;
}

async function recover(id, action) {
  let original;
  let failed = false;
  const saved = await commit(draft => {
    const block = draft.blocks?.find(item => item.id === id);
    if (!block || block.pinned || blockStatus(block) !== 'missed') return false;
    original = { ...block };
    if (action === 'skip-block') {
      block.status = 'skipped';
      return true;
    }
    const moved = recoverBlock(block, draft.blocks, planOptions(Date.now(), draft),
      action === 'shorten' ? Math.min(block.minutes, 10) : block.minutes);
    if (!moved) { failed = true; return false; }
    Object.assign(block, moved);
    return true;
  });
  if (failed) toast('No eligible time before the deadline. Add availability or start a short focus now.');
  if (saved) { undo = [original]; render(); }
}

function findTopic(draft, id) {
  for (const subject of draft.plan) {
    const topic = subject.topics.find(item => item.id === id);
    if (topic) return { subject, topic };
  }
  return {};
}

function safeURL(value) {
  try {
    const url = new URL(value);
    if (['https:', 'http:'].includes(url.protocol) && !url.username && !url.password) return url.href;
  } catch { /* Invalid link */ }
  return null;
}

async function openMaterial(id) {
  const { topic } = findTopic(S, id);
  const material = topic?.material;
  if (!material) return;
  if (material.kind === 'document') {
    const result = await native.request('studyOpenDocument', { id });
    if (result?.status !== 'ok') toast('Choose this document again from Plan to open it on this device.');
  } else {
    const url = safeURL(material.url);
    if (url && native.ios) native.post({ type: 'openLink', url });
    else if (url) window.open(url, '_blank', 'noopener,noreferrer');
  }
}

async function click(event) {
  const control = event.target.closest('[data-action]');
  if (!control) return;
  const { action, id, minutes, value, index } = control.dataset;
  switch (action) {
    case 'today': case 'plan': case 'reserve': return navigate(action);
    case 'field-tour': return openFieldTour();
    case 'field-back':
      tour.step--;
      return render(true);
    case 'field-close':
      await commit(draft => { draft.fieldTourSeen = true; return true; });
      return navigate('today');
    case 'timer-sound':
      if (await toggleFocusSound()) {
        const row = document.getElementById('field-timer-sound');
        if (row) {
          row.innerHTML = timerSound();
          row.querySelector('button')?.focus({ preventScroll: true });
        }
      }
      return;
    case 'timer': return navigate('today', activeTimer() ? 'timer' : 'today');
    case 'history': case 'weekly': case 'copatrol': return navigate('today', action);
    case 'share-invite': native.post({ type: 'copatrolShare', code: copatrol.code }); return;
    case 'copatrol-ready':
      if (activeTimer()) return toast('Finish your current timer before getting ready.');
      return coAction('ready', { id: copatrol.room.id, ready: !copatrol.room.ready });
    case 'copatrol-start': return coAction('start', { id: copatrol.room.id });
    case 'copatrol-leave': {
      if (!copatrol.online || copatrol.room.closed) {
        copatrol.clear();
        await commit(draft => { delete draft.copatrolRoom; return true; });
        return navigate('today', activeTimer() ? 'timer' : 'today');
      }
      return coAction('leave', { id: copatrol.room.id });
    }
    case 'copatrol-block': case 'copatrol-report':
      if (confirm(action === 'copatrol-block' ? 'Block this partner and leave the room?' : 'Report this room and leave?')) {
        return coAction(action.slice(9), { id: copatrol.room.id });
      }
      return;
    case 'export-backup': case 'import-backup': case 'sync-backup': case 'resolve-backup': return backupAction(action, value);
    case 'cancel-backup': pendingBackup = null; return render();
    case 'family': return navigate('reserve', 'family');
    case 'stats': case 'settings': return openPanel(action);
    case 'resume': return resumeFocus();
    case 'pause': return pauseFocus();
    case 'end': return endFocus();
    case 'release-shield':
      await native.request('studyShieldRelease');
      shielded = false;
      return render();
    case 'select-shield': {
      const result = await native.request('studyShieldSelect', {}, 180_000);
      shielded = result?.status === 'ok';
      if (result?.status === 'duration') toast('This block is too short to apply app blocking safely.');
      if (result?.status === 'denied') toast('Screen Time access is off.');
      if (result?.status === 'empty') toast('Choose at least one app before applying.');
      if (view === 'timer') render();
      return;
    }
    case 'start-break': return startBreak();
    case 'start-block': return startBlock(id, Number(minutes));
    case 'explore': return explore();
    case 'cosmetics':
      if (!reserve) initShop({ toast });
      return openShop('store');
    case 'profile': return navigate('reserve', 'profile');
    case 'store':
      navigate('reserve', 'store');
      try {
        rewardLoad ||= fetch('data/rewards.json').then(response => {
          if (!response.ok) throw new Error('Could not load earned rewards');
          return response.json();
        });
        rewardConfig = await rewardLoad;
        if (view === 'store') render();
      } catch (error) {
        rewardLoad = null;
        if (view === 'store') navigate('reserve');
        toast(error.message);
      }
      return;
    case 'claim':
      if (await commit(draft => claimReward(draft, rewardConfig, id, rankIndex(), REGIONS.filter(isOpen).map(region => region.key)))) render();
      return;
    case 'equip-reward':
      if (await commit(draft => {
        const reward = draft.earnedRewards?.[id];
        if (!reward || !['rover', 'boat'].includes(id)) return false;
        reward.equipped = !reward.equipped;
        return true;
      })) render();
      return;
    case 'patrol': viewData = id; return navigate('reserve', 'patrol');
    case 'start-patrol':
      if (REGIONS.some(region => region.key === id && isOpen(region)) && ASSIGN[id]?.includes(value)) {
        navigate('today');
        return startFocus({ minutes: S.settings.focus, region: id, patrol: value, source: 'reserve' });
      }
      return;
    case 'report': reportId = id; return navigate('today', 'report');
    case 'dismiss-report': case 'reflect':
      await commit(draft => reflect(draft, reportId, value || 'skip'), true);
      return navigate('today');
    case 'move': case 'shorten': case 'skip-block': return recover(id, action);
    case 'undo':
      if (await commit(draft => {
        for (const block of undo || []) Object.assign(draft.blocks.find(item => item.id === block.id), block);
        return true;
      })) { undo = null; render(); }
      return;
    case 'lighter': {
      const previous = S.blocks.filter(block => blockStatus(block) === 'missed' && !block.pinned);
      if (await commit(draft => {
        for (const block of draft.blocks) if (previous.some(item => item.id === block.id)) block.status = 'skipped';
        return previous.length > 0;
      })) { undo = previous; render(); }
      return;
    }
    case 'delete-slot':
      if (await commit(draft => !!draft.settings.availability.splice(Number(index), 1).length, true)) render();
      return;
    case 'archive':
      if (confirm('Archive this subject? Past study will stay in History.') &&
          await commit(draft => { draft.plan = draft.plan.filter(item => item.id !== id); return true; }, true)) render();
      return;
    case 'open-material': return openMaterial(id);
    case 'pick-material': {
      const result = await native.request('studyPickDocument', { id }, 180000);
      if (result?.status === 'ok' && await commit(draft => {
        const { topic } = findTopic(draft, id);
        if (!topic) return false;
        topic.material = { kind: 'document', label: result.label };
        return true;
      })) render();
      return;
    }
    case 'calendar': {
      const block = S.blocks.find(item => item.id === id);
      if (block) native.post({ type: 'studyCalendar', start: block.start, minutes: block.minutes });
      return;
    }
    case 'calendar-preview': {
      const result = await native.request('studyCalendarConflicts', {}, 120_000);
      if (result?.status !== 'ok') return toast('Calendar access is off or unavailable.');
      if (!result.intervals.length) return toast('No busy times were returned by Calendar.');
      calendarPreview = { intervals: result.intervals,
        result: makePlan({ ...planOptions(), busy: result.intervals }) };
      if (view === 'plan') render();
      return;
    }
    case 'calendar-cancel': calendarPreview = null; return render();
    case 'calendar-apply': case 'calendar-clear':
      if (await commit(draft => { draft.calendarBusy = action === 'calendar-apply' ? calendarPreview?.intervals || [] : []; return true; }, true)) {
        calendarPreview = null;
        if (view === 'plan') render();
      }
      return;
    case 'route-choice':
      if (await commit(draft => {
        (draft.breakChoices ||= {})[F.T.id] = value;
        if (value !== 'skip') draft.patrol = { region: 'seronera', name: ASSIGN.seronera[value === 'riverbank' ? 0 : 1] };
        return true;
      })) render();
  }
}

async function submit(event) {
  const form = event.target.closest('[data-form]');
  if (!form) return;
  event.preventDefault();
  const fields = Object.fromEntries(new FormData(form));
  const { form: type, id, subject } = form.dataset;
  if (type === 'quick') {
    const source = widgetLaunch ? 'widget' : 'today';
    widgetLaunch = false;
    return startFocus({ minutes: 10, topicId: fields.topic, source, firstRun: showWelcome() });
  }
  if (type === 'field-tour') {
    if (tour.step === 0) tour.intention = fields.intention.trim();
    if (tour.step === 1) tour.minutes = Number(fields.minutes);
    if (tour.step < 2) {
      tour.step++;
      return render(true);
    }
    return startFocus({ minutes: tour.minutes, label: tour.intention, firstRun: true });
  }
  if (type === 'invite') return coAction('invite', { minutes: Number(fields.minutes) });
  if (type === 'join') return coAction('join', { code: fields.code.trim() });
  if (type === 'duration') return startBlock(id, Number(fields.preset === 'custom' ? fields.minutes : fields.preset));
  if (type === 'availability' && fields.end <= fields.start) return toast('End time must be after start time.');
  if (type === 'topic' && fields.url && !safeURL(fields.url)) return toast('Enter a web link beginning with https:// or http://.');
  if (type !== 'profile' && fields.name !== undefined && !fields.name.trim()) return toast('Enter a name.');
  const saved = await commit(draft => {
    switch (type) {
      case 'availability':
        (draft.settings.availability ||= []).push(fields); return true;
      case 'preferences':
        draft.settings.focus = Number(fields.minutes); draft.settings.sharpest = fields.sharpest; return true;
      case 'subject': {
        const values = { name: fields.name.trim(), deadline: fields.deadline || null, difficulty: fields.difficulty };
        const current = draft.plan.find(item => item.id === id);
        if (current) Object.assign(current, values);
        else draft.plan.push({ ...values, id: newId(), topics: [{ id: newId(), name: fields.topic.trim(), targetMinutes: Number(fields.target) }] });
        return true;
      }
      case 'topic': {
        const current = draft.plan.find(item => item.id === subject);
        if (!current) return false;
        const topic = current.topics.find(item => item.id === id);
        const values = { name: fields.name.trim(), targetMinutes: Number(fields.target),
          material: fields.url ? { kind: 'link', url: safeURL(fields.url) } : topic?.material?.kind === 'document' ? topic.material : null };
        if (topic) Object.assign(topic, values);
        else current.topics.push({ ...values, id: newId() });
        return true;
      }
      case 'family':
        if (draft.studyFamily || !species[fields.species]) return false;
        draft.studyFamily = { id: 'starter-family', name: fields.name.trim(), species: fields.species, region: 'seronera' };
        return true;
      case 'station':
        return placeStation(draft, rewardConfig, id, fields.plot);
      case 'profile':
        draft.name = fields.name.trim();
        draft.avatar = fields.avatar;
        draft.personality = fields.personality;
        return true;
      case 'rename-family':
        draft.studyFamily.name = fields.name.trim(); return true;
      case 'assign': case 'assign-new': {
        const record = draft.sessions.find(item => item.id === reportId);
        if (!record || record.subjectId) return false;
        if (type === 'assign-new' && fields.topic.trim()) {
          const subject = { id: newId(), name: fields.name.trim(), difficulty: 'medium', deadline: null, topics: [] };
          const topic = { id: newId(), name: fields.topic.trim(), targetMinutes: Math.ceil(record.minutes) };
          subject.topics.push(topic);
          draft.plan.push(subject);
          fields.topic = topic.id;
        }
        const selection = findTopic(draft, fields.topic);
        if (!record || record.subjectId || !selection.topic) return false;
        Object.assign(record, { subjectId: selection.subject.id, subject: selection.subject.name,
          taskId: selection.topic.id, topic: selection.topic.name });
        return true;
      }
      default: return false;
    }
  }, ['availability', 'preferences', 'subject', 'topic', 'assign', 'assign-new'].includes(type));
  if (saved && type === 'family') navigate('reserve');
  else if (saved) render();
}

function openRoute(route) {
  if (route?.startsWith('report:')) {
    const id = route.slice(7);
    if (S.reports?.[id]) { reportId = id; return navigate('today', 'report'); }
  }
  if (route === 'weekly') return navigate('today', 'weekly');
  if (route === 'widget') {
    widgetLaunch = true;
    return navigate('today');
  }
  if (route?.startsWith('invite:')) {
    joiningCode = route.slice(7);
    return navigate('today', 'copatrol');
  }
  if (route === 'timer' && activeTimer()) return navigate('today', 'timer');
  if (route?.startsWith('block:') || route?.startsWith('widget-block:')) {
    widgetLaunch = route.startsWith('widget-block:');
    const block = S.blocks?.find(item => item.id === route.slice(route.indexOf(':') + 1));
    if (block && blockStatus(block) === 'planned' && blockTopic(block).topic) {
      viewData = block;
      return navigate('today', 'block');
    }
  }
  navigate('today');
}

export function initToday(map, query) {
  regionNames = Object.fromEntries(map.regions.map(region => [region.key, region.name]));
  habitats = map.habitats;
  shell.addEventListener('click', click);
  shell.addEventListener('submit', submit);
  shell.addEventListener('input', event => {
    if (view === 'field-tour' && event.target.name === 'intention') tour.intention = event.target.value;
  });
  shell.addEventListener('change', event => {
    if (view === 'field-tour' && event.target.name === 'minutes') tour.minutes = Number(event.target.value);
    if (event.target.matches('[data-duration-preset]')) {
      event.target.form.querySelector('[data-custom-duration]').hidden = event.target.value !== 'custom';
    }
  });
  nav.addEventListener('click', event => {
    const target = event.target.closest('[data-destination]')?.dataset.destination;
    if (target) navigate(target);
  });
  initFocus({
    toast, onTimer: updateClock, showTimer: () => navigate('today', activeTimer() ? 'timer' : 'today'),
    showPlan: () => navigate('plan'), refreshStudy: refreshNativeStudy, reserveState,
    showBackup: () => navigate('today', 'backup'),
    showFieldTour: openFieldTour,
    onFocus(timer, options) {
      if (options.report && S.reports?.[timer.id]) {
        reportId = timer.id;
        if (destination === 'today') navigate('today', 'report');
      } else if (activeTimer() && destination === 'today' && !options.keepReport) navigate('today', 'timer');
      else if (view === 'timer') navigate('today');
      else render();
      refreshPlan();
      refreshNativeStudy();
    },
  });
  commit(draft => { trackStudy(draft, 'open', localDay(), Date.now(), 'today'); return true; });
  planned = calculate();
  refreshPlan().then(changed => { if (changed) render(); });
  const unread = pendingReports()[0];
  if (unread && !activeTimer()) { reportId = unread.id; view = 'report'; }
  const tools = document.createElement('div');
  tools.id = 'reserve-tools';
  tools.innerHTML = '<button class="btn" type="button">Back to Reserve</button><button class="btn" type="button" id="reserve-boat" hidden></button>';
  tools.querySelector('button').onclick = () => navigate('reserve');
  mapShell.append(tools);
  document.addEventListener('visibilitychange', () => {
    reserve?.updateReserveRendering(view === 'map');
    if (!document.hidden) refreshPlan().then(changed => { if (changed) render(); });
  });
  window.addEventListener('study-storage-error', event => toast(event.detail));
  window.addEventListener('study-route', event => openRoute(event.detail));
  window.addEventListener('study-shield', event => {
    shielded = event.detail;
    const controls = document.getElementById('shield-actions');
    if (controls) controls.innerHTML = shieldControls();
  });
  let settingsVersion = JSON.stringify(planOptions().restDays) + S.settings.focus + S.settings.short + S.settings.sharpest;
  onChange(event => {
    if (event.study) return;
    refreshNativeStudy();
    if (event.key === 'settings') {
      const version = JSON.stringify(planOptions().restDays) + S.settings.focus + S.settings.short + S.settings.sharpest;
      if (version === settingsVersion) return;
      settingsVersion = version;
      refreshPlan().then(changed => { if (changed && ['today', 'plan'].includes(view)) render(); });
    }
  });
  setInterval(() => {
    // Refresh expired placements without replacing fields while someone is editing them.
    if (document.hidden || shell.contains(document.activeElement) && document.activeElement.matches('input, select')) return;
    if ((S.blocks || []).some(block => block.id !== F.T.blockId && blockStatus(block) !== block.status)) {
      refreshPlan().then(changed => { if (changed) render(); });
    }
  }, 30_000);
  render();
  native.post({ type: 'storeReady' });
  if (native.ios) native.request('studyRoute').then(result => { if (result?.route) openRoute(result.route); });
  if (native.ios) native.request('studyCloudAvailable').then(result => {
    cloudAvailable = Boolean(result?.available);
    if (view === 'backup') render();
  });
  if (native.ios) copatrol.configure().then(() => {
    if (view === 'copatrol') {
      render();
      copatrol.watch(S.copatrolRoom?.id);
    }
  });
  if (native.ios) native.request('studyShieldAvailable').then(result => {
    shieldAvailable = Boolean(result?.available);
    if (view === 'timer') render();
  });
  native.post({ type: 'focusStatus', timer: F.T, allowStart: false });
  refreshNativeStudy();
  if (query.has('demo')) {
    document.body.classList.add('demo-reserve');
    if (query.has('scene') || query.has('shot') || query.has('reserve')) explore();
  }
}

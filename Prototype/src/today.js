import { S, onChange, updateStudy, REGIONS, isOpen, rankIndex } from './state.js?v=3';
import { native } from './native.js?v=3';
import { F, activeTimer, initFocus, startFocus, startBreak, pauseFocus, resumeFocus, endFocus, openPanel, focusSoundName, toggleFocusSound, cycleFocusSound, quietForMusic } from './focus.js?v=11';
import { makePlan, recoverBlock, localDay, blockStatus } from './planner.mjs';
import { newId, reflect, secondsLeft } from './study-store.mjs';
import { reserveHistory } from './habitat.mjs';
import { claimReward, placeStation, rewardProgress } from './rewards.mjs';
import { ASSIGN } from './achievements.js?v=3';
import { makeBackup, mergeBackup } from './backup.mjs';
import { CoPatrol } from './copatrol.js';
import { initShop, openShop } from './shop.js?v=4';
import { trackStudy } from './study-metrics.mjs';
import { welcomeCard, fieldTourPage, timerLandscape } from './field-guide.js?v=2';
import { startIntro } from './intro.js?v=7';
import { scene, prints, PLACES } from './savanna-art.js?v=4';
import { initNav } from './nav.js?v=6';
import { crew } from './crew.js?v=4';
import { confetti } from './confetti.js?v=4';
import { settingsGear, closeX } from './icons.js?v=2';
import { notify, adoptLegacyToast } from './notify.js?v=1';
import { showBackdrop, hideBackdrop } from './backdrop.js?v=6';
import { animateHeaders } from './header-life.js?v=2';
import { surveysDone } from './state.js?v=3';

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
let appNav;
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
let shieldReady = false;
let shielded = false;
let preferredPrivateTopic;
let joiningCode;
let startedRoom;
let widgetLaunch = false;
let renderedRoom;
let tour;
const copatrol = new CoPatrol(onRoomUpdate);
let planned = { blocks: [], placedMinutes: 0, unplacedMinutes: 0 };

function toast(message, options) {
  notify(message, options);
}

// Survey names read as surveys on screen; the saved names stay as they are.
const SURVEY_NAMES = {
  'Count the zebra herd': 'Zebra herd survey', 'Check the Retima hippo pool': 'Retima hippo pool survey',
  'Rock pool check': 'Rock pool survey', 'Wildebeest calf count': 'Wildebeest calf survey',
  'Calving grounds count': 'Calving grounds survey', 'Lake Ndutu shoreline walk': 'Lake Ndutu shoreline survey',
  'Cheetah sighting log': 'Cheetah sighting survey', 'Woodland fire-break check': 'Woodland fire-break survey',
  'Crocodile bank watch': 'Crocodile bank survey', 'Spring water check': 'Spring water survey',
  'Kopje patrol': 'Kopje survey', 'Lobo kopje lookout': 'Lobo kopje survey', 'Elephant corridor watch': 'Elephant corridor survey',
  'Mara crossing watch': 'Mara crossing survey', 'Grumeti hippo census': 'Grumeti hippo survey',
};
const surveyLabel = name => SURVEY_NAMES[name] || name;
const SURVEY_NEED = 50;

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
      quietStart: S.settings.quietStart || '00:00', quietEnd: S.settings.quietEnd || '00:00' } });
}

function button(text, action, attrs = '') {
  return `<button type="button" data-action="${action}" ${attrs}>${esc(text)}</button>`;
}

function field(name, label, attrs = '') {
  return `<label>${label}<input name="${name}" ${attrs}></label>`;
}

const settingsButton = `<button type="button" class="study-settings" data-action="settings" aria-label="Settings" title="Settings">
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${settingsGear}</svg>
</button>`;
const iconButton = (action, label, path) => `<button type="button" class="study-settings" data-action="${action}" aria-label="${label}" title="${label}">
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>
</button>`;
function sectionKind() {
  return ({ store: 'store', patrol: 'patrol', block: 'today', loading: 'reserve' })[view] || view;
}
function calfSprite() {
  const family = S.studyFamily;
  if (!family || !species[family.species]) return null;
  return `families/${species[family.species].image.slice(0, -4)}/${stageArt[familyStage()] || '01-baby.png'}`.replace(/\.png$/, '');
}
function page(title, content, side = '', back = '') {
  if (!back && side.startsWith('<button type="button" data-action=')) { back = side.replace('<button ', '<button class="sv-back" '); side = ''; }
  const kind = sectionKind();
  const ranger = ['today', 'report', 'reserve', 'profile', 'family', 'patrol'].includes(view) ? (S.avatar === 'male' ? 'ranger-male' : 'ranger') : null;
  const calf = ['today', 'reserve', 'report'].includes(view) ? calfSprite() : null;
  const eyebrow = view === 'today' ? `${PLACES.today} · ${dateLabel(Date.now())}` : '';
  return `<div class="study-column sv-k-${kind}">
    <div class="sv-head">${scene(kind, { ranger, calf, compact: view !== 'today', title, eyebrow })}
      <div class="sv-head-bar">${back ? `<span class="sv-bar-start">${back}</span>` : '<span class="sv-bar-start"></span>'}<span class="sv-bar-end">${side}</span></div>
    </div>
    <div class="sv-body">${content}</div></div>`;
}

function tile(label, action, sprite, sub, tone = '') {
  return `<button type="button" class="sv-tile ${tone}" data-action="${action}"><img src="assets/${sprite}.png" alt=""><strong>${label}</strong><small>${sub}</small></button>`;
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
  return card('Quick focus', `<p class="sv-earn"><span class="sv-coin" aria-hidden="true"></span>Earn 8 Coins and help your calf grow.</p>
    <form data-form="quick">
      <div class="study-actions"><button class="sv-go-big">Start 10-minute focus</button></div>
      ${S.plan.length ? `<details><summary>Choose a topic</summary><label>Topic
      <select name="topic"><option value="">Unassigned focus</option>${topicOptions()}</select></label></details>` : ''}
    </form>`, true);
}

// The one goal the player can work on next, with the action that advances it.
function milestone() {
  const open = REGIONS.filter(isOpen).map(region => region.key);
  if (S.sessions.length && !S.studyFamily) {
    return { title: 'Meet your calf', text: 'Your study has already helped a family in Seronera. Choose the calf you will grow.', action: button('Meet your calf', 'family', 'class="sv-go"'), value: 0 };
  }
  if (rewardConfig) {
    const station = rewardProgress(S, rewardConfig, 'station:seronera', rankIndex(), open);
    if (station.state === 'Earned') return { title: 'Your ranger station is ready', text: 'Claim it, then place it in Seronera.', action: button('Claim your station', 'claim', 'data-id="station:seronera" class="sv-go"'), value: 1 };
    if (station.state === 'Locked') {
      const { blocks, days, minutes } = rewardConfig.firstStation;
      const done = S.sessions.filter(item => item.outcome === 'completed');
      const studyDays = new Set(done.map(item => item.localDate).filter(Boolean)).size;
      const focused = Math.floor(done.reduce((sum, item) => sum + (item.focusedSeconds || 0), 0) / 60);
      const parts = [Math.min(1, done.length / blocks), Math.min(1, studyDays / days), Math.min(1, focused / minutes)];
      return { title: 'Next: Seronera ranger station', value: parts.reduce((a, b) => a + b, 0) / 3,
        text: `${Math.min(done.length, blocks)} of ${blocks} completed blocks · ${Math.min(studyDays, days)} of ${days} study days · ${Math.min(focused, minutes)} of ${minutes} minutes`,
        note: 'Only blocks you finish count. Ending early still earns Coins and grows your calf.' };
    }
    if (station.state === 'Claimed') return { title: 'Place your ranger station', text: 'Choose its plot in Seronera.', action: button('Place station', 'store', 'class="sv-go"'), value: .9 };
  }
  // the next survey that opens a new region
  const region = REGIONS.find(item => !isOpen(item));
  const prev = region && REGIONS.find(item => item.rank === region.rank - 1);
  if (prev) {
    const left = (ASSIGN[prev.key] || []).slice(0, 3).find(name => ((S.surveys?.[prev.key] || {})[name] || 0) < SURVEY_NEED);
    const { done, need } = surveysDone(prev.key);
    if (left) {
      const minutes = Math.floor(Math.min(SURVEY_NEED, (S.surveys?.[prev.key] || {})[left] || 0));
      return { title: `Next: ${surveyLabel(left)}`, value: minutes / SURVEY_NEED,
        text: `${minutes} of ${SURVEY_NEED} focus minutes · ${done} of ${need} ${esc(regionNames[prev.key])} surveys done. ${esc(region.name)} also needs the next ranger rank.`,
        action: activeTimer() ? '' : button('Start this survey', 'start-patrol', `data-id="${prev.key}" data-value="${esc(left)}" class="sv-go"`) };
    }
    return { title: `Next: ${esc(region.name)}`, text: 'Surveys done. Reach the next ranger rank to open it.', value: .8, action: button('See promotion', 'badges') };
  }
  return null;
}

function milestoneCard() {
  const next = milestone();
  if (!next) return '';
  return `<section class="study-card sv-milestone"><p class="sv-kicker">Your next goal</p><h2>${next.title}</h2>
    <div class="sv-meter" role="progressbar" aria-label="Progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(next.value * 100)}"><i style="width:${Math.round(next.value * 100)}%"></i></div>
    <p>${next.text}</p>${next.note ? `<p class="study-muted">${next.note}</p>` : ''}${next.action ? `<div class="study-actions">${next.action}</div>` : ''}</section>`;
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
  return page('Today', `${next}${milestoneCard()}${status}${missed.map(missedCard).join('')}${review}
    ${undo ? `<div class="study-actions">${button('Undo last change', 'undo')}</div>` : ''}
    ${prints}
    <div class="sv-tiles">
      ${tile('History', 'history', 'elephant', 'Every session you’ve saved', 't-earth')}
      ${tile('Stats', 'stats', 'masai-giraffe', 'How tall your week grew', '')}
      ${tile('Weekly briefing', 'weekly', 'rhino', 'Plan the week ahead', 't-grass')}
      ${tile('Co-patrol', 'copatrol', 'plains-zebra', 'Focus with a friend', 't-river')}
    </div>`, settingsButton, iconButton('explore', 'Open the map', '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>'));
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

// Swahili proverbs shown in script behind the clock, one per session.
const PROVERBS = [
  ['Haba na haba hujaza kibaba', 'Little by little fills the pot'],
  ['Pole pole ndio mwendo', 'Slowly, slowly is the way to go'],
  ['Subira huvuta heri', 'Patience draws good things'],
  ['Mti mzuri huota mlimani', 'A fine tree grows on the hill'],
];
const proverb = id => PROVERBS[[...String(id || '')].reduce((sum, c) => sum + c.charCodeAt(0), 0) % PROVERBS.length];
let lockTimer;
let shownTimerId = null;
let locked = false;

const icon = {
  close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
  prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5v14" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M19 5 9 12l10 7z" fill="currentColor"/></svg>',
  next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17 5v14" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M5 5l10 7-10 7z" fill="currentColor"/></svg>',
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l11 7-11 7z" fill="currentColor"/></svg>',
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/></svg>',
  lock: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2.5" fill="currentColor"/><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>',
};

function dialTicks() {
  let ticks = '';
  for (let i = 0; i < 60; i++) {
    const long = i % 5 === 0;
    ticks += `<line x1="150" y1="${long ? 34 : 38}" x2="150" y2="46" transform="rotate(${i * 6} 150 150)" class="${long ? 'long' : ''}"/>`;
  }
  return ticks;
}

function timerPage() {
  const timer = F.T;
  const focus = timer.mode === 'focus';
  const paused = timer.state === 'paused';
  const { family, stage } = reserveState();
  const minutes = Math.round(timer.duration / 60);
  const [saying, meaning] = proverb(timer.id);
  const survey = focus && timer.patrolPicked && timer.patrol ? surveyLabel(timer.patrol) : '';
  const task = [timer.subject, timer.topic].filter(Boolean).map(esc).join(' · ') || esc(survey) || (focus ? 'Focus session' : 'Take a breath');
  const sound = focusSoundName();
  const options = `${paused ? button('Resume', 'resume', 'class="ft-btn ft-main"') : S.settings.strict && focus ? '' : button('Pause', 'pause', 'class="ft-btn ft-main"')}
        ${button(focus ? 'End early' : 'End break', 'end', 'class="ft-btn"')}`;
  // One controls card, the same on the timer screen and the lock screen: progress, end time, Pause/Resume, End.
  const controls = (extra = '', more = '') => `<div class="ft-widget ft-quiet ${extra}" role="group" aria-label="Focus timer">
        <div class="ft-widget-bar"><i data-timer-bar></i></div>
        <small class="ft-widget-end" data-timer-end></small>
        <div class="ft-widget-actions">${options}</div>${more}
      </div>`;
  // The crew hops to the clock while focus runs, sways gently on a break, and holds still when paused.
  const crewArt = crew({ mode: focus ? 'clock' : 'idle', timer });
  return `<article class="ft ${focus ? '' : 'ft-break'} ${locked ? 'ft-locked' : ''}" id="field-timer">
    ${crewArt}
    <header class="ft-top">
      <div><h1 tabindex="-1">${focus ? 'Focus' : 'Break'}</h1><p class="ft-proverb" lang="sw">${esc(saying)}<small lang="en">${esc(meaning)}</small></p></div>
      <div class="ft-top-actions">
        ${focus && !paused ? `<button type="button" class="ft-round" data-action="lock-focus" aria-label="Lock focus">${icon.lock}</button>` : ''}
        <button type="button" class="ft-round" data-action="home" aria-label="Back to the reserve. The timer keeps running.">${icon.close}</button>
      </div>
    </header>
    <div class="ft-dial" id="field-dial">
      <svg viewBox="0 0 300 300" aria-hidden="true">
        <circle class="ft-track" cx="150" cy="150" r="132"/>
        <g class="ft-ticks">${dialTicks()}</g>
        <circle id="ft-arc" class="ft-arc" cx="150" cy="150" r="132" pathLength="1000" transform="rotate(-90 150 150)"/>
        <g id="ft-knob"><circle cx="150" cy="18" r="11" class="ft-knob"/></g>
      </svg>
      <div class="ft-face">
        <span class="ft-label">${paused ? 'Paused' : `${minutes} min ${focus ? 'focus' : 'break'}`}</span>
        <output id="study-clock" class="ft-clock" role="timer" aria-label="Time remaining" aria-live="off"></output>
        <strong class="ft-task">${task}</strong>
        <span class="ft-sound" id="field-timer-sound">${timerSound(sound)}</span>
      </div>
    </div>
    ${controls('ft-dock', shieldAvailable && focus ? `<div id="shield-actions">${shieldControls()}</div>` : '')}
    <section class="ft-lock crew-wall" aria-label="Focus locked" ${locked ? '' : 'hidden'}>
      ${crewArt}
      <div class="ft-lock-time"><output id="lock-clock" class="ft-lock-clock"></output><span>${esc(task)}</span></div>
      ${controls()}
      <button type="button" class="ft-unlock" data-action="unlock-focus">Show the reserve</button>
    </section>
  </article>`;
}

function timerSound(sound = focusSoundName()) {
  if (!sound) return '';
  const music = quietForMusic() && !F.T.soundMuted;
  const muted = F.T.soundMuted || music;
  return `<small>${music ? 'Your music is playing' : esc(sound)}</small>
    <span class="ft-player">
      <button type="button" data-action="sound-prev" aria-label="Previous soundscape">${icon.prev}</button>
      <button type="button" class="ft-play" data-action="timer-sound" aria-label="${muted ? 'Play' : 'Pause'} soundscape">${muted ? icon.play : icon.pause}</button>
      <button type="button" data-action="sound-next" aria-label="Next soundscape">${icon.next}</button>
    </span>`;
}

// The timer's controls fade back while focus runs so the crew shows through. They stay operable:
// a tap on a faded button works straight away, and a tap elsewhere on the card brings it back.
let quietTimer;
function quietSoon() {
  clearTimeout(quietTimer);
  if (F.T.state !== 'running') return;
  quietTimer = setTimeout(() => {
    if (F.T.state === 'running') document.querySelectorAll('.ft-quiet').forEach(box => box.classList.add('faded'));
  }, 3500);
}
function wakeControls() {
  document.querySelectorAll('.ft-quiet').forEach(box => { box.classList.remove('faded'); box.classList.add('woken'); });
  quietSoon();
}
document.addEventListener('click', event => {
  const box = event.target.closest?.('.ft-quiet');
  if (!box) return;
  // A dimmed card still works: a tap on one of its buttons does what it says and brings the card back.
  if (box.classList.contains('faded') && !event.target.closest('button')) { event.preventDefault(); event.stopPropagation(); wakeControls(); }
  else wakeControls();
}, true);
document.addEventListener('focusin', event => { if (event.target.closest?.('.ft-quiet')) wakeControls(); });

// The lock view hides everything but the clock and its options, like a Lock Screen widget.
function setFocusLock(on) {
  clearTimeout(lockTimer);
  on = Boolean(on && view === 'timer' && F.T.mode === 'focus' && F.T.state === 'running');
  if (locked === on) return;
  locked = on;
  appNav?.setHidden(navHidden());
  const article = document.getElementById('field-timer');
  const lock = article?.querySelector('.ft-lock');
  if (lock) {
    lock.hidden = false;
    requestAnimationFrame(() => article.classList.toggle('ft-locked', on));
    if (!on) setTimeout(() => { if (!locked) lock.hidden = true; }, 420);
  }
  native.post({ type: 'focusLock', on });
  if (on) lock?.querySelector('.ft-main, .ft-btn')?.focus({ preventScroll: true });
}

function scheduleFocusLock() {
  clearTimeout(lockTimer);
  if (view === 'timer' && F.T.mode === 'focus' && F.T.state === 'running' && !locked) {
    lockTimer = setTimeout(() => setFocusLock(true), matchMedia('(prefers-reduced-motion: reduce)').matches ? 6000 : 4500);
  }
}

function shieldControls() {
  if (shielded) return `<p class="ft-shield">Other apps are blocked. Phone, Messages, WhatsApp and the music app you chose stay open.</p>
    ${button('Change apps that stay open', 'select-shield', 'class="ft-btn"')}`;
  return button(shieldReady ? 'Block other apps' : 'Block other apps during focus', 'select-shield', 'class="ft-btn"');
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
  const coins = report.coins ?? session.coins ?? Math.round(session.minutes * .8);
  const family = result?.family?.name || S.studyFamily?.name || 'Your future calf';
  const survey = report.patrolPicked && report.patrol ? surveyLabel(report.patrol) : '';
  const surveyLine = survey ? `<p><strong>${esc(survey)}</strong> · ${Math.floor(Math.min(SURVEY_NEED, report.surveyMinutes || 0))} of ${SURVEY_NEED} focus minutes</p>` : '';
  const early = session.outcome === 'endedEarly';
  const next = !S.studyFamily ? button('Meet your calf', 'family', 'class="sv-go"') : milestone()?.action || '';
  const headline = `<div class="sv-reward" role="status"><span class="sv-reward-min"><b>${amount.format(session.minutes)}</b> minutes focused</span>
    <span class="sv-reward-coin"><span class="sv-coin" aria-hidden="true"></span><b>+${coins}</b> Coins</span></div>`;
  return page('Session saved', card(headline,
    `${report.balance != null ? `<p class="study-muted">Balance: ${report.balance} Coins</p>` : ''}
    <p>${esc(session.subject || survey || 'Focus session')}${session.topic ? ' · ' + esc(session.topic) : ''}</p>
    ${result ? `<p>${esc(family)} gained <strong>${result.growth} growth points</strong> in ${esc(regionNames[result.region] || 'Seronera')}.</p>` : ''}
    ${surveyLine}
    ${early ? '<p class="study-muted">Ended early: your Coins and calf growth still count, but only finished blocks count toward ranger stations.</p>' : ''}
    ${next ? `<div class="study-actions">${next}</div>` : ''}
    ${!report.read && !session.subjectId ? `<details><summary>Assign study to a subject</summary>
      ${S.plan.length ? `<form data-form="assign" class="study-fields"><label>Existing topic
      <select name="topic" required><option value="">Choose topic</option>${topicOptions()}</select></label><button>Assign</button></form>` : ''}
      <form data-form="assign-new" class="study-fields">${field('name', 'New subject', 'required maxlength="60"')}
      ${field('topic', 'Topic', 'required maxlength="60"')}<button>Add and assign</button></form></details>` : ''}
    ${report.read ? `<p class="study-muted">${report.reflection ? ({ yes: 'Done', partly: 'Partly done', no: 'More time requested' })[report.reflection] : 'Reviewed'}.</p>` :
      session.taskId ? `<details><summary>Did you finish what you planned? (optional)</summary><div class="study-actions">${['Done', 'Partly done', 'More time'].map((label, index) =>
      button(label, 'reflect', `data-value="${['yes', 'partly', 'no'][index]}"`)).join('')}</div></details>` : ''}`, true)
    + `<div class="study-actions sv-pair">${button('Back to Today', 'reflect', 'data-value="skip"')}${!activeTimer() ? button('Start break', 'start-break') : ''}</div>`,
    iconButton('dismiss-report', 'Close', closeX));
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
  if (!rewardConfig) return page('Rewards', '<p role="status">Opening earned rewards…</p>', button('Back', 'reserve'));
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
  return page('Rewards', card('Earned rewards', `<p class="sv-earn"><span class="sv-coin" aria-hidden="true"></span>${S.coins} Coins · stations, the rover and the boat are earned by focusing, never bought.</p><ul class="study-list">${rewards.join('')}</ul>`) +
    `<div class="study-actions sv-pair">${button('Open the Shop', 'cosmetics')}${button('Wallet', 'wallet')}</div>`, button('Back', 'reserve'));
}

function patrolPage(region) {
  const patrols = ASSIGN[region] || [];
  return page('Choose a survey', card(esc(regionNames[region]), `<ul class="study-list">${patrols.map(patrol =>
    `<li><strong>${esc(surveyLabel(patrol))}</strong><p class="study-muted">${Math.floor(Math.min(SURVEY_NEED, (S.surveys?.[region] || {})[patrol] || 0))} of ${SURVEY_NEED} focus minutes</p>
    <div class="study-actions">${button('Start focus for this survey', 'start-patrol', `data-id="${region}" data-value="${esc(patrol)}"`)}</div></li>`).join('')}</ul>`),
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

// Pages change with a short cross-fade: the old page settles back, the new one rises in,
// its header characters step up and its cards follow one after another.
let shownView = null;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function render(focusHeading = false) {
  const changed = shownView !== view;
  const fromMap = shownView === 'map', toMap = view === 'map';
  shownView = view;
  if (changed && !calm() && (fromMap || toMap)) {
    const fade = document.getElementById('fade');
    fade?.classList.add('on');
    setTimeout(() => fade?.classList.remove('on'), 60);
  }
  if (changed && !calm() && !document.hidden && !fromMap && !toMap && shell.firstElementChild && document.startViewTransition) {
    document.documentElement.dataset.vt = 'page';
    const t = document.startViewTransition(() => draw(focusHeading, changed));
    t.ready.catch(() => {});
    t.finished.catch(() => {}).finally(() => { delete document.documentElement.dataset.vt; });
    return;
  }
  draw(focusHeading, changed);
}

function draw(focusHeading, changed) {
  const showMap = view === 'map';
  const immersive = view === 'timer' || view === 'field-tour';
  shell.hidden = showMap;
  mapShell.hidden = !showMap;
  mapShell.inert = !showMap;
  nav.hidden = true;
  shell.classList.toggle('field-immersive', immersive);
  for (const item of nav.querySelectorAll('button')) {
    if (item.dataset.destination === destination) item.setAttribute('aria-current', 'page');
    else item.removeAttribute('aria-current');
  }
  reserve?.updateReserveRendering(showMap);
  if (appNav) {
    appNav.setHidden(navHidden());
    appNav.setCurrent(showMap ? 'map' : ['today', 'timer', 'report'].includes(view) ? 'home' : view === 'plan' ? 'plan' : null);
  }
  if (locked && (view !== 'timer' || F.T.state !== 'running' || F.T.mode !== 'focus')) {
    locked = false;
    appNav?.setHidden(navHidden());
    native.post({ type: 'focusLock', on: false });
  }
  if (view !== 'timer') clearTimeout(lockTimer);
  if (showMap || view === 'timer' || view === 'field-tour') hideBackdrop();
  else showBackdrop(sectionKind());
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
  if (changed && !calm()) {
    shell.classList.remove('sv-enter');
    void shell.offsetWidth;
    shell.classList.add('sv-enter');
    clearTimeout(draw.enterTimer);
    draw.enterTimer = setTimeout(() => shell.classList.remove('sv-enter'), 1200);
  }
  animateHeaders(shell);
  updateClock(F.T, secondsLeft(F.T));
  if (view === 'timer') { scheduleFocusLock(); quietSoon(); }
  if (focusHeading && locked) {
    shell.scrollTop = 0;
  } else if (focusHeading) {
    shell.scrollTop = 0;
    shell.querySelector('h1')?.focus({ preventScroll: true });
  }
}

function updateClock(timer, seconds) {
  const clock = document.getElementById('study-clock');
  if (!clock) return;
  const left = Math.max(0, Math.ceil(seconds));
  const value = `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`;
  if (clock.textContent === value) return;
  clock.textContent = value;
  const lockClock = document.getElementById('lock-clock');
  if (lockClock) lockClock.textContent = value;
  const progress = timer.duration > 0 ? Math.max(0, Math.min(1, 1 - left / timer.duration)) : 0;
  document.getElementById('ft-arc')?.style.setProperty('stroke-dashoffset', String(1000 - progress * 1000));
  document.getElementById('ft-knob')?.setAttribute('transform', `rotate(${progress * 360} 150 150)`);
  document.querySelectorAll('[data-timer-bar]').forEach(bar => { bar.style.width = `${progress * 100}%`; });
  const ends = timer.state === 'running' && timer.endAt ? `Ends at ${clockFormat.format(timer.endAt)}` : 'Paused';
  document.querySelectorAll('[data-timer-end]').forEach(end => { end.textContent = ends; });
}

function openFieldTour() {
  tour = { step: 0, intention: '', minutes: 10 };
  navigate('today', 'field-tour');
}

// The reserve map is home. Study pages and the timer open over it.
function goHome(leaveTimer = false) {
  if (activeTimer() && !leaveTimer) return navigate('today', 'timer');
  return explore({ force: true });
}

// The timer pill in the dock: one tap starts the next planned block, or a short focus.
async function watchStart() {
  if (activeTimer()) {
    if (F.T.state === 'paused') return resumeFocus();
    if (S.settings.strict && F.T.mode === 'focus') return navigate('today', 'timer');
    return pauseFocus();
  }
  destination = 'today';
  const block = nextBlock();
  if (block && blockTopic(block).topic) return startBlock(block.id);
  return startFocus({ minutes: watchMinutes(), source: 'watch', firstRun: !S.sessions.length });
}

function watchMinutes() {
  const block = nextBlock();
  if (block && blockTopic(block).topic) return block.minutes;
  return S.sessions.length ? S.settings.focus : 10;
}

const studyViews = ['today', 'history', 'weekly', 'copatrol', 'family', 'backup', 'reserve', 'profile'];
function openView(name) {
  if (name === 'plan') return navigate('plan');
  if (name === 'reserve' || name === 'family' || name === 'profile') return navigate('reserve', name);
  if (studyViews.includes(name)) return navigate('today', name);
  return goHome();
}

// Panels that open over a page (menu, field watch, store, chat, profile cards)
// The navigation bar hides during the field tour and while a session is on the timer screen.
function navHidden() {
  return view === 'field-tour' || (view === 'timer' && (locked || activeTimer()));
}

function closeOverlays() {
  for (const id of ['sp', 'wp', 'hb', 'chat', 'fsheet', 'sheet']) document.getElementById(id)?.classList.remove('show');
}

// Home in the navigation bar: the timer screen (the running session, or Today's start focus).
function goTimerScreen() {
  navigate('today', activeTimer() ? 'timer' : 'today');
}

function goMap() {
  if (view !== 'map') return explore({ force: true, overview: true });
  closeOverlays();
  reserve.showReserveMap();
  reserve.showNavigationTip();
}

// Friends, Chats and the menu live with the reserve, so they open it first.
async function openFromReserve(page) {
  if (view !== 'map' || !reserve) await explore({ force: true, overlay: true });
  if (view !== 'map' || !reserve?.openHub) return;
  for (const id of ['wp', 'sp', 'chat', 'fsheet', 'sheet']) document.getElementById(id)?.classList.remove('show');
  reserve.openHub(page);
}

function navigate(target, screen = target) {
  requestView++;
  if (screen !== 'copatrol') copatrol.stop();
  closeOverlays();
  destination = target;
  view = screen;
  if (screen === 'copatrol') renderedRoom = undefined;
  render(true);
  if (screen === 'copatrol' && copatrol.available) copatrol.watch(S.copatrolRoom?.id);
}

async function explore({ force = false, overview = false, overlay = false } = {}) {
  if (activeTimer() && !force) return navigate('today', 'timer');
  navigate('reserve', 'loading');
  const request = requestView;
  try {
    await new Promise(resolve => setTimeout(resolve, 0));
    if (request !== requestView) return;
    reserveImport ||= import('./main.js?v=32');
    reserve = await reserveImport;
    if (request !== requestView || (activeTimer() && !force)) return;
    navigate('reserve', 'map');
    if (overview) reserve.showReserveMap();
    if (!overlay) reserve.showNavigationTip();
  } catch (error) {
    reserveImport = null;
    if (request === requestView) navigate('reserve');
    toast('Could not open the reserve. Try again.');
    console.error(error);
  }
}

function runIntro() {
  startIntro({
    name: S.name, avatar: S.avatar, shieldAvailable: () => shieldAvailable,
    chooseAllowed: async () => (await native.request('studyShieldAllowlist', {}, 600000))?.status === 'ok',
    async onDone({ choice, name, avatar }) {
      await commit(draft => {
        draft.avatar = avatar;
        if (name) draft.name = name;
        draft.fieldTourSeen = true;
        draft.onboarded = true;
        return true;
      });
      if (choice === 'focus') {
        destination = 'today';
        return startFocus({ minutes: 10, source: 'intro', firstRun: true });
      }
      if (choice === 'restore') return navigate('today', 'backup');
      return explore();
    },
  });
}

// One tap from a survey (beacon, list or milestone): it becomes the patrol and its focus starts.
async function startSurvey(region, name) {
  if (!REGIONS.some(item => item.key === region && isOpen(item)) || !ASSIGN[region]?.includes(name)) return false;
  if (activeTimer()) { toast('Finish the current session first. Your survey is saved for the next one.'); }
  await commit(draft => { draft.patrol = { region, name, regionName: regionNames[region] }; return true; });
  if (activeTimer()) return navigate('today', 'timer');
  destination = 'today';
  return startFocus({ minutes: S.settings.focus, region, patrol: name, source: 'reserve' });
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
    case 'home': return goHome(view === 'timer');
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
          row.querySelector('.ft-play')?.focus({ preventScroll: true });
        }
      }
      return;
    case 'sound-prev': case 'sound-next': {
      cycleFocusSound(action === 'sound-next' ? 1 : -1);
      const row = document.getElementById('field-timer-sound');
      if (row) { row.innerHTML = timerSound(); row.querySelector(`[data-action="${action}"]`)?.focus({ preventScroll: true }); }
      return;
    }
    case 'lock-focus': return setFocusLock(true);
    case 'unlock-focus': setFocusLock(false); return scheduleFocusLock();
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
      const result = await native.request('studyShieldAllowlist', {}, 600_000);
      if (result?.status === 'ok') { shieldReady = true; toast('Phone, Messages, WhatsApp and your music stay open. Other apps wait.'); }
      if (result?.status === 'denied') toast('Screen Time access is off. Turn it on in Settings to block apps.');
      if (view === 'timer') render();
      return;
    }
    case 'start-break': return startBreak();
    case 'start-block': return startBlock(id, Number(minutes));
    case 'explore': return explore();
    case 'cosmetics': case 'wallet':
      if (!reserve) initShop({ toast });
      return openShop(action === 'wallet' ? 'wallet' : 'store');
    case 'badges': return openPanel('badges');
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
        return startSurvey(id, value);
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
  // Options on the Lock Screen timer open the app and act here.
  if (route === 'timer-pause' && activeTimer()) { navigate('today', 'timer'); return pauseFocus(); }
  if (route === 'timer-resume' && activeTimer()) { navigate('today', 'timer'); return resumeFocus(); }
  if (route === 'timer-end' && activeTimer()) { navigate('today', 'timer'); return endFocus(); }
  if (route === 'focus-done' || route?.startsWith('timer')) {
    if (activeTimer()) return navigate('today', 'timer');
    const unread = pendingReports()[0];
    if (unread) { reportId = unread.id; return navigate('today', 'report'); }
    return goHome();
  }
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
  appNav = initNav({
    home: goTimerScreen,
    plan: () => navigate('plan'),
    shop: () => { if (!reserve) initShop({ toast }); closeOverlays(); openShop('wallet'); },
    map: goMap,
    menu: () => openFromReserve('menu'),
  });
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
    watchStart, watchMinutes, openView, goHome,
    showPlan: () => navigate('plan'), refreshStudy: refreshNativeStudy, reserveState, startSurvey,
    showBackup: () => navigate('today', 'backup'),
    showFieldTour: openFieldTour,
    onFocus(timer, options) {
      if (options.complete && options.report) confetti();
      if (options.report && S.reports?.[timer.id]) {
        reportId = timer.id;
        navigate('today', 'report');
      } else if (activeTimer() && !options.keepReport && (timer.id !== shownTimerId || view === 'timer')) {
        shownTimerId = timer.id;
        navigate('today', 'timer');
      }
      else if (view === 'timer') goHome();
      else render();
      refreshPlan();
      refreshNativeStudy();
    },
  });
  adoptLegacyToast();
  // Full-screen panels (menu, field watch) stand in the reserve as well.
  let panelKey = '';
  new MutationObserver(() => {
    const open = document.querySelector('#hb.show, #wp.show, .hb.show, .wp.show');
    const key = open ? (open.classList.contains('wp') ? (open.querySelector('.tabs .on')?.textContent.trim().toLowerCase() || 'stats') : 'menu') : '';
    if (key === panelKey) return;
    panelKey = key;
    if (key) showBackdrop(key, 'panel');
    else if (view === 'map' || view === 'timer' || view === 'field-tour') hideBackdrop();
    else showBackdrop(sectionKind(), 'page');
  }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'] });
  rewardLoad ||= fetch('data/rewards.json').then(response => response.ok ? response.json() : Promise.reject(new Error('Could not load earned rewards')));
  rewardLoad.then(config => { rewardConfig = config; if (view === 'today') render(); }).catch(() => { rewardLoad = null; });
  commit(draft => { trackStudy(draft, 'open', localDay(), Date.now(), 'today'); return true; });
  planned = calculate();
  refreshPlan().then(changed => { if (changed) render(); });
  const unread = pendingReports()[0];
  if (unread && !activeTimer()) { reportId = unread.id; view = 'report'; }
  const tools = document.createElement('div');
  tools.id = 'reserve-tools';
  tools.innerHTML = '<button class="btn" type="button" id="reserve-boat" hidden></button>';
  mapShell.append(tools);
  document.addEventListener('visibilitychange', () => {
    reserve?.updateReserveRendering(view === 'map');
    if (!document.hidden) refreshPlan().then(changed => { if (changed) render(); });
  });
  window.addEventListener('study-storage-error', event => toast(event.detail));
  window.addEventListener('study-music', () => {
    const row = document.getElementById('field-timer-sound');
    if (row) row.innerHTML = timerSound();
  });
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
    shieldReady = Boolean(result?.ready);
    if (view === 'timer') render();
  });
  // A running session gets its Lock Screen timer back after a relaunch or reinstall.
  native.post({ type: 'focusStatus', timer: F.T, allowStart: activeTimer() });
  refreshNativeStudy();
  // Home is the reserve map with the dock. First-time rangers see the intro over it.
  if (activeTimer()) shownTimerId = F.T.id;
  if (showWelcome() || query.has('intro')) runIntro();
  else if (view === 'today' && !activeTimer() && (query.has('scene') || query.has('focus') || query.has('reserve'))) explore();
  else if (activeTimer() && view === 'today') navigate('today', 'timer');
  if (query.has('demo')) {
    document.body.classList.add('demo-reserve');
    if (query.has('scene') || query.has('shot') || query.has('reserve')) explore();
  }
}

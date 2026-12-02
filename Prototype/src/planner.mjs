const minute = 60_000;
const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function localDay(value = Date.now()) {
  const date = new Date(value);
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part, index) => String(part).padStart(index === 0 ? 4 : 2, '0')).join('-');
}

function localTime(date, time) {
  if (!/^\d{2}:\d{2}$/.test(time || '')) return NaN;
  const result = new Date(`${date}T${time}:00`);
  const [hours, minutes] = time.split(':').map(Number);
  return result.getHours() === hours && result.getMinutes() === minutes ? +result : NaN;
}

export function availableWindows({ now = Date.now(), days = 7, availability = [], restDays = [], busy = [] }) {
  const date = new Date(now);
  date.setHours(0, 0, 0, 0);
  const windows = [];
  for (let day = 0; day < days; day++, date.setDate(date.getDate() + 1)) {
    const key = localDay(date);
    const weekday = date.getDay();
    if (restDays.includes(weekday) || restDays.includes(weekdays[weekday])) continue;
    const intervals = availability.filter(slot => slot.date === key ||
      (!slot.date && (slot.weekday === weekday || slot.weekday === weekdays[weekday])));
    const sorted = intervals.map(slot => ({
      start: Math.max(Math.ceil(now / minute) * minute, localTime(key, slot.start)),
      end: localTime(key, slot.end), date: key,
    })).filter(slot => slot.end > slot.start).sort((a, b) => a.start - b.start);
    for (const interval of sorted) {
      const previous = windows.at(-1);
      if (previous?.date === key && previous.end >= interval.start) previous.end = Math.max(previous.end, interval.end);
      else windows.push(interval);
    }
  }
  const intervals = busy.filter(item => Number.isFinite(item.start) && item.end > item.start)
    .sort((a, b) => a.start - b.start);
  return windows.flatMap(window => {
    let start = window.start;
    const free = [];
    for (const interval of intervals) {
      if (interval.end <= start || interval.start >= window.end) continue;
      if (interval.start > start) free.push({ ...window, start, end: interval.start });
      start = Math.max(start, Math.ceil(interval.end / minute) * minute);
    }
    if (start < window.end) free.push({ ...window, start });
    return free;
  });
}

export function blockStatus(block, now = Date.now()) {
  if (block.status === 'planned' && block.start + block.minutes * minute <= now) return 'missed';
  return block.status;
}

function vacancies(windows, blocks, breakMinutes) {
  const occupied = blocks.filter(block => block.status === 'planned').sort((a, b) => a.start - b.start);
  return windows.flatMap(window => {
    const result = [];
    let start = window.start;
    for (const block of occupied) {
      const end = block.start + (block.minutes + (block.breakMinutes ?? breakMinutes)) * minute;
      if (end <= start || block.start >= window.end) continue;
      if (block.start > start) result.push({ ...window, start, end: block.start });
      start = end;
    }
    if (start < window.end) result.push({ ...window, start });
    return result;
  });
}

const difficulty = { hard: 3, medium: 2, easy: 1 };
const band = timestamp => {
  const hour = new Date(timestamp).getHours();
  return hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening';
};

export function makePlan(options) {
  const { now = Date.now(), subjects = [], minutes = 25, breakMinutes = 5, blocks = [],
    focusedSessions = [], sharpest = 'morning', activeBlockId } = options;
  const windows = availableWindows(options);
  const demand = subjects.flatMap(subject => subject.topics.map(topic => {
    const recorded = focusedSessions.filter(session => session.taskId === topic.id && !session.legacy)
      .reduce((sum, session) => sum + session.focusedSeconds / 60, 0);
    const target = topic.targetMinutes ?? (topic.est ?? 1) * minutes;
    const credited = (topic.legacyDone ?? topic.done ?? 0) * minutes;
    return { subject, topic, left: topic.status === 'done' ? 0 : Math.max(0, target - recorded - credited) };
  })).sort((a, b) => (a.subject.deadline || '9999').localeCompare(b.subject.deadline || '9999') ||
    (difficulty[b.subject.difficulty] || 0) - (difficulty[a.subject.difficulty] || 0));
  const valid = new Map(demand.map(item => [item.topic.id, item]));
  const placements = [];
  const remaining = blocks.map(block => ({ ...block, status: block.id === activeBlockId ? 'planned' : blockStatus(block, now) }))
    .filter(block => {
      const item = valid.get(block.topicId);
      if (block.status !== 'planned' || block.id === activeBlockId) return true;
      if (!item || localDay(block.start) > (item.subject.deadline || '9999')) return false;
      if (block.pinned) return true;
      if (item.left <= 0) return false;
      return windows.some(window => {
        const bufferedEnd = block.start + (block.minutes + (block.breakMinutes ?? breakMinutes)) * minute;
        return block.start >= window.start && bufferedEnd <= window.end;
      }) || block.start <= now;
    });
  const usedDays = new Map();
  for (const block of remaining) {
    if (block.status !== 'planned') continue;
    const item = valid.get(block.topicId);
    if (!item) continue;
    item.left = Math.max(0, item.left - block.minutes);
    usedDays.set(block.topicId, new Set([...(usedDays.get(block.topicId) || []), localDay(block.start)]));
  }
  const interval = (minutes + breakMinutes) * minute;
  const slots = vacancies(windows, remaining, breakMinutes)
    .flatMap(window => Array.from({ length: Math.floor((window.end - window.start) / interval) },
      (_, index) => ({ start: window.start + index * interval, date: window.date })));
  const existing = remaining.filter(block => block.status === 'planned' &&
    windows.some(window => window.start <= block.start && window.end > block.start)).length;
  const capacity = slots.length + existing;
  const target = capacity >= 3 ? Math.min(capacity - 1, Math.ceil(capacity * .7)) : capacity;
  while (slots.length && existing + placements.length < target) {
    const item = demand.find(entry => entry.left >= 1 && slots.some(slot => !entry.subject.deadline || slot.date <= entry.subject.deadline));
    if (!item) break;
    const days = usedDays.get(item.topic.id) || new Set();
    const feasible = slots.filter(slot => !item.subject.deadline || slot.date <= item.subject.deadline);
    const score = slot => (days.has(slot.date) ? 2 : 0) + (item.subject.difficulty === 'hard' && band(slot.start) !== sharpest ? 1 : 0);
    feasible.sort((a, b) => score(a) - score(b) || a.start - b.start);
    const slot = feasible[0];
    slots.splice(slots.indexOf(slot), 1);
    const duration = Math.min(minutes, Math.ceil(item.left));
    placements.push({ id: `block:${item.topic.id}:${slot.start}`, subjectId: item.subject.id, topicId: item.topic.id,
      start: slot.start, minutes: duration, breakMinutes, status: 'planned', deadline: item.subject.deadline || null });
    item.left -= duration;
    days.add(slot.date);
    usedDays.set(item.topic.id, days);
  }
  const result = [...remaining, ...placements].sort((a, b) => a.start - b.start || a.id.localeCompare(b.id));
  return {
    blocks: result,
    placedMinutes: result.filter(block => block.status === 'planned').reduce((sum, block) => sum + block.minutes, 0),
    unplacedMinutes: Math.ceil(demand.reduce((sum, item) => sum + Math.max(0, item.left), 0)),
    pastDeadlineMinutes: Math.ceil(demand.filter(item => item.subject.deadline && item.subject.deadline < localDay(now))
      .reduce((sum, item) => sum + Math.max(0, item.left), 0)),
  };
}

export function recoverBlock(block, blocks, options, minutes = block.minutes) {
  const breakMinutes = block.breakMinutes ?? options.breakMinutes ?? 0;
  const slot = vacancies(availableWindows(options), blocks.filter(item => item.id !== block.id), breakMinutes)
    .find(window => (!block.deadline || window.date <= block.deadline) &&
      window.end - window.start >= (minutes + breakMinutes) * minute);
  return slot ? { ...block, start: slot.start, minutes, breakMinutes, status: 'planned', pinned: true } : null;
}

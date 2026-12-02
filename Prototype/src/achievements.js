// Badges and promotion. Most badges come from study: sessions, hours, streaks,
// daily goals, uninterrupted sessions, finished topics and deadlines met.
// Each badge has bronze, silver and gold levels.
const DAY = 864e5;

// Ranger assignments (survey points), three per region. Each fills with 50 focus minutes.
export const SURVEY_NEED = 50;
export const ASSIGN = {
  seronera: ['River corridor survey', 'Count the zebra herd', 'Check the Retima hippo pool'],
  moru: ['Kopje patrol', 'Rhino footprint survey', 'Rock pool check'],
  south: ['Calving grounds count', 'Lake Ndutu shoreline walk', 'Cheetah sighting log'],
  west: ['Grumeti hippo census', 'Woodland fire-break check', 'Crocodile bank watch'],
  lobo: ['Lobo kopje lookout', 'Elephant corridor watch', 'Spring water check'],
  north: ['Mara crossing watch', 'Riverbank erosion survey', 'Wildebeest calf count'],
};
const day = (t) => new Date(t).toISOString().slice(0, 10);

export const BADGES = [
  { id: 'sessions', name: 'Focus sessions', unit: 'sessions', tiers: [5, 25, 100], study: true, get: s => (s.sessions || []).filter(x => x.outcome === 'completed').length },
  { id: 'hours', name: 'Hours focused', unit: 'hours', tiers: [5, 25, 100], study: true, get: s => Math.floor((s.sessions || []).reduce((a, x) => a + x.minutes, 0) / 60) },
  { id: 'streak', name: 'Day streak', unit: 'days', tiers: [3, 7, 30], study: true, get: s => streak(s) },
  { id: 'goal', name: 'Daily goal met', unit: 'days', tiers: [3, 10, 30], study: true, get: s => goalDays(s) },
  { id: 'clean', name: 'No interruptions', unit: 'sessions', tiers: [5, 20, 60], study: true, get: s => (s.sessions || []).filter(x => x.outcome === 'completed' && !x.interruptions).length },
  { id: 'deep', name: 'Deep work', unit: 'deep sessions', tiers: [1, 5, 20], study: true, get: s => (s.sessions || []).filter(x => x.minutes >= 45).length },
  { id: 'planned', name: 'Did what I planned', unit: 'sessions', tiers: [5, 25, 80], study: true, get: s => (s.sessions || []).filter(x => x.achieved === 'yes' || s.reports?.[x.id]?.reflection === 'yes').length },
  { id: 'topics', name: 'Topics finished', unit: 'topics', tiers: [1, 5, 15], study: true, get: s => (s.plan || []).flatMap(p => p.topics).filter(t => t.status === 'done' || t.done >= t.est).length },
  { id: 'deadlines', name: 'Ahead of the deadline', unit: 'subjects', tiers: [1, 3, 6], study: true, get: s => (s.plan || []).filter(p => p.topics.length && p.topics.every(t => t.status === 'done' || t.done >= t.est) && new Date(p.deadline) > Date.now()).length },
  { id: 'surveys', name: 'Surveys completed', unit: 'surveys', tiers: [1, 5, 12], study: true, get: s => Object.values(s.surveys || {}).flatMap(o => Object.values(o)).filter(m => m >= 50).length },
  { id: 'harvests', name: 'Grass grown by focus', unit: 'harvests', tiers: [3, 15, 50], study: true, get: s => s.harvests || 0 },
  { id: 'together', name: 'Focused with friends', unit: 'sessions', tiers: [1, 5, 20], study: true, get: s => s.together || 0 },
  { id: 'care', name: 'Family carer', unit: 'habitat gains', tiers: [5, 25, 80], get: s => (s.habitatEvents?.length || 0) + (s.feeds || 0) },
  { id: 'snares', name: 'Snare sweeper', unit: 'snares', tiers: [3, 10, 30], get: s => s.snares || 0 },
];
export const TIER = ['Bronze', 'Silver', 'Gold'];
export const TIER_COL = ['#B87A4E', '#A8A8B0', '#E8B04A'];

function byDay(s) { const m = {}; (s.sessions || []).forEach(x => { if (x.outcome === 'completed') { const d = day(x.end); m[d] = (m[d] || 0) + 1; } }); return m; }
export function streak(s) { const m = byDay(s); let n = 0; for (let i = m[day(Date.now())] ? 0 : 1; ; i++) { if (m[day(Date.now() - i * DAY)]) n++; else break; } return n; }
function goalDays(s) { const m = byDay(s), g = (s.settings && s.settings.goal) || 6; return Object.values(m).filter(v => v >= g).length; }

export function badgeLevels(s) {
  return BADGES.map(b => { const v = b.get(s), lvl = b.tiers.filter(t => v >= t).length; return { ...b, value: v, level: lvl, next: b.tiers[lvl] ?? null }; });
}
export function badgeCount(s) { return badgeLevels(s).reduce((a, b) => a + b.level, 0); }

// Promotion needs all three, as in the design doc: focus, care and achievements.
export const RANK_REQ = [
  { focus: 0, care: 0, badges: 0 }, { focus: 20, care: 5, badges: 2 }, { focus: 60, care: 15, badges: 5 }, { focus: 120, care: 30, badges: 9 },
  { focus: 200, care: 50, badges: 14 }, { focus: 300, care: 80, badges: 20 }, { focus: 450, care: 120, badges: 26 },
];
export function rankFromState(s) {
  const f = (s.sessions || []).filter(x => x.outcome === 'completed').length, c = (s.habitatEvents?.length || 0) + (s.feeds || 0), b = badgeCount(s);
  let i = 0; RANK_REQ.forEach((r, k) => { if (f >= r.focus && c >= r.care && b >= r.badges) i = k; });
  return Math.max(i, s.rankFloor || 0);   // a promotion is permanent
}
export function progressToNext(s) {
  const i = rankFromState(s), r = RANK_REQ[i + 1]; if (!r) return null;
  return { focus: [(s.sessions || []).filter(x => x.outcome === 'completed').length, r.focus], care: [(s.habitatEvents?.length || 0) + (s.feeds || 0), r.care], badges: [badgeCount(s), r.badges] };
}

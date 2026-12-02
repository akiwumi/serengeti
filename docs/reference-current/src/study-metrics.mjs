import { localDay } from './planner.mjs';

const types = new Set(['open', 'start', 'complete', 'missed', 'inviteAccepted', 'sharedStart']);
const sources = new Set(['today', 'plan', 'reserve', 'widget', 'copatrol', 'auto']);

export function trackStudy(state, type, id, now = Date.now(), source) {
  if (!types.has(type)) return;
  const events = (state.studyMetrics ||= []);
  if (events.some(event => event.type === type && event.id === id)) return;
  events.push({ type, id, at: now, day: localDay(now), source: sources.has(source) ? source : undefined });
  if (events.length > 1000) events.splice(0, events.length - 1000);
}

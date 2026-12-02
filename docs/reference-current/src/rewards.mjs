function stationProgress(state, config, region, sessions, openRegions) {
  if (region === 'seronera') {
    const { blocks, days, minutes } = config.firstStation;
    const studyDays = new Set(sessions.map(session => session.localDate).filter(Boolean)).size;
    const focused = Math.floor(sessions.reduce((total, session) => total + (session.focusedSeconds || 0), 0) / 60);
    return { available: sessions.length >= blocks && studyDays >= days && focused >= minutes,
      requirements: `${Math.min(sessions.length, blocks)}/${blocks} blocks · ${Math.min(studyDays, days)}/${days} study days · ${Math.min(focused, minutes)}/${minutes} minutes` };
  }
  const count = sessions.filter(session => session.region === region && session.patrol).length;
  const target = config.extraStation.blocks;
  return { available: openRegions.includes(region) && count >= target,
    requirements: `${openRegions.includes(region) ? '' : 'Unlock this territory · '}${Math.min(count, target)}/${target} patrol blocks` };
}

export function rewardProgress(state, config, id, rank, openRegions) {
  const earned = state.earnedRewards?.[id];
  const region = id.startsWith('station:') ? id.slice(8) : null;
  if (earned) return { available: true, state: earned.plot ? 'Placed' : earned.equipped ? 'Equipped' : 'Claimed', requirements: '' };
  const sessions = (state.sessions || []).filter(session => session.outcome === 'completed');
  let requirement = { available: false, requirements: '' };
  if (region && config.plots[region]) requirement = stationProgress(state, config, region, sessions, openRegions);
  if (id === 'rover') requirement = { available: rank >= config.rover.rank && !!state.earnedRewards?.['station:seronera']?.plot,
    requirements: 'Reach Head Ranger and build the Seronera ranger station' };
  if (id === 'boat') {
    const count = sessions.filter(session => session.region === config.boat.region && config.boat.patrols.includes(session.patrol)).length;
    requirement = { available: openRegions.includes(config.boat.region) && count >= config.boat.blocks &&
      Object.entries(state.earnedRewards || {}).some(([key, reward]) => key.startsWith('station:') && reward.plot),
    requirements: `Unlock Western Corridor and build a station · ${Math.min(count, config.boat.blocks)}/${config.boat.blocks} river surveys` };
  }
  return { ...requirement, state: requirement.available ? 'Earned' : 'Locked' };
}

export function claimReward(state, config, id, rank, openRegions) {
  if (state.earnedRewards?.[id] || !rewardProgress(state, config, id, rank, openRegions).available) return false;
  (state.earnedRewards ||= {})[id] = { id, claimId: `claim:${id}`, equipped: false };
  return true;
}

export function placeStation(state, config, region, plot) {
  const reward = state.earnedRewards?.[`station:${region}`];
  if (!reward || reward.plot || !config.plots[region]?.some(site => site.id === plot)) return false;
  reward.plot = plot;
  return true;
}

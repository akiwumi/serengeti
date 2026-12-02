export const LOW_FOOD = 30;
export const RECOVERED_FOOD = 55;
const COOLDOWN_TICKS = 3;

export function migrationStep(family, territories, occupancy = {}, ticksSinceMove = Infinity) {
  const place = territories[family.region];
  if (!place || place.food >= LOW_FOOD || ticksSinceMove < COOLDOWN_TICKS) return { ...family, waiting: false };
  const destination = place.routes.filter(key => {
    const neighbor = territories[key];
    return neighbor?.water && neighbor.food >= RECOVERED_FOOD && neighbor.species.includes(family.species) &&
      (occupancy[key] ?? 0) < neighbor.capacity;
  }).sort((a, b) => territories[b].food - territories[a].food || a.localeCompare(b))[0];
  return destination ? { ...family, region: destination, waiting: false } : { ...family, waiting: true };
}

export function growthStage(growth) {
  return growth >= 7200 ? 'Adult' : growth >= 2400 ? 'Juvenile' : 'Calf';
}

export function reserveHistory(starter, events, territories) {
  const unique = [...new Map(events.map(item => [item.id, item])).values()]
    .sort((a, b) => a.end - b.end || a.id.localeCompare(b.id));
  const migrations = [];
  const foodBoost = {};
  let family = starter ? { ...starter, region: starter.origin || starter.region } : null;
  let growth = 0;
  let lastMove = -Infinity;
  let occupancy = {};
  for (const [index, event] of unique.entries()) {
    if (event.familyId === (family?.id || 'starter-family')) growth += event.growth;
    if (!family) continue;
    foodBoost[event.region] = Math.min(20, (foodBoost[event.region] || 0) + event.growth / 1200);
    const month = new Date(event.end).getUTCMonth() + 1;
    const dry = month >= 6 && month <= 10;
    const effective = Object.fromEntries(Object.entries(territories).map(([id, place]) => [id, { ...place,
      food: Math.max(0, Math.min(100, place.food + (foodBoost[id] || 0) - (dry ? place.dryPressure || 0 : 0)
        - (id === family.region ? Math.min(15, (index - Math.max(0, lastMove)) * 1.5) : 0))),
    }]));
    const lastRegion = family.region;
    const otherMembers = growth >= 10_800 ? 1 : 0;
    occupancy = Object.fromEntries(Object.entries(effective).map(([id, place]) =>
      [id, (place.residentFamilies || 0) + (id === family.region ? 1 + otherMembers : 0)]));
    family = migrationStep(family, effective, occupancy, index - lastMove);
    if (family.region !== lastRegion) {
      lastMove = index;
      migrations.push({ id: `migration:${family.id}:${event.id}`, familyId: family.id, date: event.end,
        from: lastRegion, to: family.region, reason: 'Moved toward better grazing and reliable water' });
    }
  }
  const stage = growthStage(growth);
  const members = family ? [{ id: `${family.id}:calf`, name: family.name, stage }] : [];
  if (family && growth >= 10_800) members.push({ id: `${family.id}:new-calf`, name: 'New calf', stage: 'Calf' });
  return { family, members, stage, growth, migrations };
}

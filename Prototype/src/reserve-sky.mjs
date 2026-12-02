export const WEATHER_NAMES = {
  clear: 'Clear',
  cloudy: 'Cloudy',
  rain: 'Rain',
  storm: 'Thunderstorm',
  dust: 'Dry-season dust',
  mist: 'Morning mist',
};

export const RESERVE_SKY_DEFAULTS = {
  reserveWeather: 'rotate',
  reserveLighting: 'day',   // the reserve is lit by day unless the player picks the cycle or night
  reserveDayHours: '1',
};

export const MAX_DAY_LENGTH_HOURS = 24;
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const WEATHER_SPELLS = [
  { weather: 'clear', minutes: 6 },
  { weather: 'cloudy', minutes: 5 },
  { weather: 'rain', minutes: 4 },
  { weather: 'mist', minutes: 3 },
  { weather: 'dust', minutes: 4 },
  { weather: 'storm', minutes: 2.5 },
];
const WEATHER_CYCLE = WEATHER_SPELLS.reduce((total, spell) => total + spell.minutes, 0) * MINUTE;
const LIGHTING_OPTIONS = ['cycle', 'day', 'night'];
const TIME_PRESETS = ['day', 'golden', 'night', 'dawn'];

function rotatingWeather(elapsed) {
  let minutes = (elapsed % WEATHER_CYCLE) / MINUTE;
  for (const spell of WEATHER_SPELLS) {
    if (minutes < spell.minutes) return spell.weather;
    minutes -= spell.minutes;
  }
  return 'clear';
}

function cyclingLight(elapsed, hours) {
  const duration = hours * HOUR;
  const phase = (elapsed % duration) / duration;
  if (phase < .5) return 'day';
  if (phase < .6) return 'golden';
  if (phase < .9) return 'night';
  return 'dawn';
}

export function reserveSkyAt(settings, saved, now = Date.now(), preview = {}) {
  const weatherSelection = Object.hasOwn(WEATHER_NAMES, settings?.reserveWeather) ?
    settings.reserveWeather : RESERVE_SKY_DEFAULTS.reserveWeather;
  const lighting = LIGHTING_OPTIONS.includes(settings?.reserveLighting) ?
    settings.reserveLighting : RESERVE_SKY_DEFAULTS.reserveLighting;
  const requestedHours = Number(settings?.reserveDayHours);
  const dayHours = Number.isInteger(requestedHours) && requestedHours >= 1 && requestedHours <= MAX_DAY_LENGTH_HOURS ?
    requestedHours : Number(RESERVE_SKY_DEFAULTS.reserveDayHours);

  const sameWeather = saved?.weatherSelection === weatherSelection &&
    Number.isFinite(saved.weatherStartedAt) && saved.weatherStartedAt <= now;
  const sameLighting = saved?.lighting === lighting && saved.dayHours === dayHours &&
    Number.isFinite(saved.lightingStartedAt) && saved.lightingStartedAt <= now;
  const schedule = sameWeather && sameLighting ? saved : {
    weatherSelection,
    weatherStartedAt: sameWeather ? saved.weatherStartedAt : now,
    lighting,
    dayHours,
    lightingStartedAt: sameLighting ? saved.lightingStartedAt : now,
  };
  const weather = Object.hasOwn(WEATHER_NAMES, preview.weather) ? preview.weather :
    weatherSelection === 'rotate' ? rotatingWeather(now - schedule.weatherStartedAt) : weatherSelection;
  const time = TIME_PRESETS.includes(preview.time) ? preview.time :
    lighting === 'cycle' ? cyclingLight(now - schedule.lightingStartedAt, dayHours) : lighting;
  return { schedule, time, weather };
}

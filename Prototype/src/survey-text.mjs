// How a survey's progress reads on the map. Sessions credit focus to the second, so a short
// session leaves part-minutes (35 seconds is 0.583…); people only ever see whole focus minutes.
export function surveyProgressText(done = 0, need) {
  if (done >= need) return 'Survey complete';
  return `${Math.floor(done || 0)} of ${need} focus minutes`;
}

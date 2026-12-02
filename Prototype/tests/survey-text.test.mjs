import assert from 'node:assert/strict';
import test from 'node:test';
import { surveyProgressText } from '../src/survey-text.mjs';

test('part-minutes from a short session show as whole focus minutes', () => {
  assert.equal(surveyProgressText(0.5833333333333334, 50), '0 of 50 focus minutes');
  assert.equal(surveyProgressText(12.99, 50), '12 of 50 focus minutes');
});

test('no progress yet reads as zero, not blank or NaN', () => {
  assert.equal(surveyProgressText(undefined, 50), '0 of 50 focus minutes');
});

test('a finished survey says so instead of counting past the goal', () => {
  assert.equal(surveyProgressText(50, 50), 'Survey complete');
  assert.equal(surveyProgressText(73.4, 50), 'Survey complete');
});

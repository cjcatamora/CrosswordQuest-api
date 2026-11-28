// UNIT tests for pointsFor: a pure function, no database and no fakes.
// The edges matter most: 0 ms, the limit, and 1 ms past the limit.
const { pointsFor } = require('../../src/services/scoring');
const rules = require('../../src/config/game-rules');

const LIMIT_MS = rules.TIME_LIMIT_SECONDS * 1000;
const clue = {};

test('a correct answer at 0 ms earns the full base points', () => {
  expect(pointsFor(clue, true, 0)).toBe(rules.BASE_POINTS);
});

test('a correct answer exactly at the limit earns half', () => {
  expect(pointsFor(clue, true, LIMIT_MS)).toBe(rules.BASE_POINTS / 2);
});

test('a correct answer half-way to the limit earns 75%', () => {
  expect(pointsFor(clue, true, LIMIT_MS / 2)).toBe(rules.BASE_POINTS * 0.75);
});

test('a wrong answer earns 0, even when it is instant', () => {
  expect(pointsFor(clue, false, 0)).toBe(0);
});

test('a correct answer 1 ms after the limit is late and earns 0', () => {
  expect(pointsFor(clue, true, LIMIT_MS + 1)).toBe(0);
});

test('the question can set its own base and limit (1000, 20 s, 10 s -> 750)', () => {
  expect(pointsFor({ base_points: 1000, time_limit_seconds: 20 }, true, 10000)).toBe(750);
});

test('points are rounded to a whole number', () => {
  expect(Number.isInteger(pointsFor(clue, true, 12345))).toBe(true);
});

test('an impossible time (negative or not a number) earns 0', () => {
  expect(pointsFor(clue, true, -1)).toBe(0);
  expect(pointsFor(clue, true, NaN)).toBe(0);
});

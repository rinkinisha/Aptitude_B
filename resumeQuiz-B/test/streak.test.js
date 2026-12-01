const { test } = require("node:test");
const assert = require("node:assert/strict");
const { getCurrentStreak, getDayDifference } = require("../utils/streak");

test("compares UTC calendar days rather than elapsed 24-hour periods", () => {
  assert.equal(
    getDayDifference(new Date("2026-12-01T00:15:00Z"), new Date("2026-11-30T23:45:00Z")),
    1,
  );
});

test("shows a streak through the following day and clears it after a missed day", () => {
  const today = new Date("2026-12-01T12:00:00Z");
  assert.equal(
    getCurrentStreak({ currentStreak: 3, lastQuizDate: new Date("2026-12-01T01:00:00Z") }, today),
    3,
  );
  assert.equal(
    getCurrentStreak({ currentStreak: 3, lastQuizDate: new Date("2026-11-30T01:00:00Z") }, today),
    3,
  );
  assert.equal(
    getCurrentStreak({ currentStreak: 3, lastQuizDate: new Date("2026-11-29T01:00:00Z") }, today),
    0,
  );
});

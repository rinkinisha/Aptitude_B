const { test } = require("node:test");
const assert = require("node:assert/strict");
const { buildLeaderboard, buildUserStatistics } = require("../utils/quiz-statistics");

test("combines saved attempt totals and includes users with no attempts", () => {
  const statistics = buildUserStatistics(
    [
      { _id: "user-1", name: "Student One", email: "one@example.test" },
      { _id: "user-2", name: "Student Two", email: "two@example.test" },
    ],
    [
      { _id: "user-1", quizAttempts: 2, totalQuestions: 10, totalCorrect: 7 },
    ],
  );

  assert.deepEqual(statistics[0], {
    userId: "user-1",
    name: "Student One",
    email: "one@example.test",
    quizAttempts: 2,
    totalQuestions: 10,
    totalCorrect: 7,
    totalWrong: 3,
    accuracy: 70,
  });
  assert.equal(statistics[1].quizAttempts, 0);
  assert.equal(statistics[1].totalWrong, 0);
});

test("ranks by total correct and omits emails from the public leaderboard", () => {
  const leaderboard = buildLeaderboard([
    {
      name: "Second",
      email: "second@example.test",
      quizAttempts: 1,
      totalQuestions: 5,
      totalCorrect: 4,
      accuracy: 80,
    },
    {
      name: "First",
      email: "first@example.test",
      quizAttempts: 2,
      totalQuestions: 10,
      totalCorrect: 8,
      accuracy: 80,
    },
    {
      name: "Inactive",
      email: "inactive@example.test",
      quizAttempts: 0,
      totalQuestions: 0,
      totalCorrect: 0,
      accuracy: 0,
    },
  ]);

  assert.deepEqual(leaderboard.map(({ rank, name }) => ({ rank, name })), [
    { rank: 1, name: "First" },
    { rank: 2, name: "Second" },
  ]);
  assert.equal("email" in leaderboard[0], false);
});

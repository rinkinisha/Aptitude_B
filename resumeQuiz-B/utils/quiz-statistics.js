function buildUserStatistics(users, attemptSummaries) {
  const summariesByUserId = new Map(
    attemptSummaries.map((summary) => [String(summary._id), summary]),
  );

  return users.map((user) => {
    const summary = summariesByUserId.get(String(user._id));
    const totalCorrect = summary?.totalCorrect || 0;
    const totalQuestions = summary?.totalQuestions || 0;

    return {
      userId: String(user._id),
      name: user.name,
      email: user.email,
      quizAttempts: summary?.quizAttempts || 0,
      totalQuestions,
      totalCorrect,
      totalWrong: totalQuestions - totalCorrect,
      accuracy: totalQuestions
        ? Math.round((totalCorrect / totalQuestions) * 1000) / 10
        : 0,
    };
  });
}

function buildLeaderboard(userStatistics) {
  const rankedUsers = userStatistics
    .filter((user) => user.quizAttempts > 0)
    .sort(
      (a, b) =>
        b.totalCorrect - a.totalCorrect ||
        b.accuracy - a.accuracy ||
        a.name.localeCompare(b.name),
    );

  let rank = 0;
  let previousCorrect = null;

  return rankedUsers.map((user, index) => {
    if (user.totalCorrect !== previousCorrect) {
      rank = index + 1;
      previousCorrect = user.totalCorrect;
    }

    return {
      rank,
      name: user.name,
      quizAttempts: user.quizAttempts,
      totalQuestions: user.totalQuestions,
      totalCorrect: user.totalCorrect,
      accuracy: user.accuracy,
    };
  });
}

module.exports = { buildLeaderboard, buildUserStatistics };

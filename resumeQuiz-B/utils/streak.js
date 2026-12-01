const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;

function getDayDifference(date, previousDate) {
  const currentDay = Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate(),
  );
  const previousDay = Date.UTC(
    previousDate.getUTCFullYear(),
    previousDate.getUTCMonth(),
    previousDate.getUTCDate(),
  );
  return (currentDay - previousDay) / DAY_IN_MILLISECONDS;
}

function getCurrentStreak(user, today) {
  if (!user.lastQuizDate) return 0;
  const dayDifference = getDayDifference(today, user.lastQuizDate);
  return dayDifference >= 0 && dayDifference <= 1 ? user.currentStreak : 0;
}

module.exports = { getCurrentStreak, getDayDifference };

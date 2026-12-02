const express = require("express");
const authenticate = require("../middleware/authenticate");
const { connectToDatabase } = require("../config/database");
const User = require("../models/User");
const QuizAttempt = require("../models/QuizAttempt");
const { buildLeaderboard, buildUserStatistics } = require("../utils/quiz-statistics");

const router = express.Router();

router.get("/", authenticate, async (req, res) => {
  try {
    await connectToDatabase();
    const [users, attemptSummaries] = await Promise.all([
      User.find({}, "name email").lean(),
      QuizAttempt.aggregate([
        {
          $group: {
            _id: "$userId",
            quizAttempts: { $sum: 1 },
            totalQuestions: { $sum: "$totalQuestions" },
            totalCorrect: { $sum: "$score" },
          },
        },
      ]),
    ]);

    const statistics = buildUserStatistics(users, attemptSummaries);
    return res.json({ ok: true, leaderboard: buildLeaderboard(statistics) });
  } catch (error) {
    console.error("Leaderboard lookup failed:", error);
    return res.status(error.status === 503 ? 503 : 500).json({
      error: error.status === 503 ? "Database unavailable" : "Failed to load leaderboard",
    });
  }
});

module.exports = router;

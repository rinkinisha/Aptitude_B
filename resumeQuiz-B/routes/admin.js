const express = require("express");
const authenticate = require("../middleware/authenticate");
const requireAdmin = require("../middleware/requireAdmin");
const User = require("../models/User");
const QuizAttempt = require("../models/QuizAttempt");
const { buildUserStatistics } = require("../utils/quiz-statistics");

const router = express.Router();

router.get("/users", authenticate, requireAdmin, async (req, res) => {
  try {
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

    return res.json({
      ok: true,
      users: buildUserStatistics(users, attemptSummaries),
    });
  } catch (error) {
    console.error("Admin quiz statistics lookup failed:", error);
    return res.status(error.status === 503 ? 503 : 500).json({
      error: error.status === 503 ? "Database unavailable" : "Failed to load quiz statistics",
    });
  }
});

module.exports = router;

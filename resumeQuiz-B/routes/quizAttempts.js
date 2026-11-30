const express = require("express");
const authenticate = require("../middleware/authenticate");
const { connectToDatabase } = require("../config/database");
const QuizAttempt = require("../models/QuizAttempt");
const { validateQuizAttempt } = require("../utils/quiz-attempt-validation");

const router = express.Router();

router.post("/", authenticate, async (req, res) => {
  const validation = validateQuizAttempt(req.body);
  if (validation.error) {
    return res.status(400).json({ error: validation.error });
  }

  try {
    await connectToDatabase();
    const attempt = await QuizAttempt.create({
      ...validation.value,
      userId: req.auth.userId,
    });

    res.status(201).json({
      ok: true,
      attemptId: attempt._id,
      score: attempt.score,
      totalQuestions: attempt.totalQuestions,
      createdAt: attempt.createdAt,
    });
  } catch (error) {
    console.error("Quiz attempt save failed:", error);
    res.status(error.status || 500).json({
      error: error.status === 503 ? "Database unavailable" : "Quiz result could not be saved",
    });
  }
});

module.exports = router;

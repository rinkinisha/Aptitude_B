const { test } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const QuizAttempt = require("../models/QuizAttempt");

test("quiz attempt schema accepts unanswered question snapshots", async () => {
  const attempt = new QuizAttempt({
    userId: new mongoose.Types.ObjectId(),
    topics: ["Percentages"],
    difficulty: "medium",
    perTopic: 1,
    score: 0,
    totalQuestions: 1,
    questions: [
      {
        topic: "Percentages",
        question: "What is 10% of 50?",
        options: ["5", "10", "15", "20"],
        answer: "5",
        selectedAnswer: null,
        explain: "10% is one tenth.",
        isCorrect: false,
      },
    ],
  });

  await attempt.validate();
  assert.equal(attempt.questions[0].selectedAnswer, null);
});

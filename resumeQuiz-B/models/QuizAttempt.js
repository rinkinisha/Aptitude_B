const mongoose = require("mongoose");

const questionSchema = new mongoose.Schema(
  {
    topic: { type: String, required: true, maxlength: 100 },
    question: { type: String, required: true, maxlength: 1000 },
    options: {
      type: [{ type: String, maxlength: 250 }],
      validate: {
        validator: (options) => options.length >= 2 && options.length <= 6,
        message: "A question must have between 2 and 6 options",
      },
    },
    answer: { type: String, required: true, maxlength: 250 },
    selectedAnswer: { type: String, default: null, maxlength: 250 },
    explain: { type: String, default: "", maxlength: 1500 },
    isCorrect: { type: Boolean, required: true },
  },
  { _id: false }
);

const quizAttemptSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    topics: {
      type: [{ type: String, maxlength: 100 }],
      required: true,
    },
    difficulty: {
      type: String,
      enum: ["basic", "medium", "advanced"],
      required: true,
    },
    perTopic: { type: Number, min: 1, max: 10, required: true },
    score: { type: Number, min: 0, required: true },
    totalQuestions: { type: Number, min: 1, required: true },
    questions: { type: [questionSchema], required: true },
  },
  { timestamps: true }
);

quizAttemptSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model("QuizAttempt", quizAttemptSchema);

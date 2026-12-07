// backend/server.js
require("dotenv").config();
const express = require("express");
const cors = require("cors");
const Streak = require("./models/Streak");
const authenticate = require("./middleware/authenticate");
const { connectToDatabase } = require("./config/database");
const { generateQuestionsByTopic } = require("./utils/generate-questions");
const { getCurrentStreak, getDayDifference } = require("./utils/streak");
const { buildPrompt } = require("./utils/quiz-prompt");
const { buildAuditPrompt, parseQuizAuditResponse } = require("./utils/quiz-audit");

const app = express();

// ----------------------
// CORS SETTINGS (Correct)
// ----------------------
const allowedOrigins = [
  "http://127.0.0.1:5500",
  "http://localhost:5500",
  "http://127.0.0.1:5173",
  "http://localhost:5173",
  "https://rinki9999.github.io",
  "https://rinki9999.github.io/resumeQuiz-F",
  "https://resume-quiz-b.vercel.app",
  "https://resume-quiz-f.vercel.app",
  "https://resume-quiz-r3s11ebeo-rinkis-projects-cd8c33c6.vercel.app"
];

app.use(
  cors({
    origin: function (origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        console.log("❌ Blocked by CORS:", origin);
        callback(new Error("Not allowed by CORS: " + origin));
      }
    },
    credentials: true,
  })
);


// Parse quiz snapshots with a bounded larger limit; keep other API bodies small.
app.use("/api/quiz-attempts", express.json({ limit: "512kb" }));
app.use(express.json({ limit: "10kb" }));
const PORT = process.env.PORT || 4000;

// ----------------------
// MODELS + ROUTES
// ----------------------
const signupRoute = require("./routes/signup");
const loginRoute = require("./routes/login");
const quizAttemptsRoute = require("./routes/quizAttempts");
const sessionRoute = require("./routes/session");
const leaderboardRoute = require("./routes/leaderboard");
const adminRoute = require("./routes/admin");

// Correct API route prefixes
app.use("/api/signup", signupRoute);
app.use("/api/login", loginRoute);
app.use("/api/quiz-attempts", quizAttemptsRoute);
app.use("/api/session", sessionRoute);
app.use("/api/leaderboard", leaderboardRoute);
app.use("/api/admin", adminRoute);

// ----------------------
// GROQ AI
// ----------------------
const Groq = require("groq-sdk");
let groq;

function getGroqClient(apiKey) {
  const requestApiKey = typeof apiKey === "string" ? apiKey.trim() : "";
  if (requestApiKey) {
    return new Groq({ apiKey: requestApiKey });
  }

  if (!process.env.GROQ_API_KEY) {
    throw new Error("GROQ_API_KEY is not configured");
  }

  if (!groq) {
    groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
  }

  return groq;
}

async function createJsonCompletion(groq, request, retryMaxCompletionTokens) {
  try {
    return await groq.chat.completions.create(request);
  } catch (error) {
    const errorCode = error.error?.error?.code || error.code;
    if (
      errorCode !== "json_validate_failed" ||
      retryMaxCompletionTokens <= request.max_completion_tokens
    ) {
      throw error;
    }

    return groq.chat.completions.create({
      ...request,
      max_completion_tokens: retryMaxCompletionTokens,
    });
  }
}

// ----------------------
// HEALTH CHECK
// ----------------------
app.get("/", (req, res) => {
  res.send({ ok: true, msg: "Aptitude Groq backend running" });
});

// ----------------------
// API TEST ROUTE
// ----------------------
app.get("/api", (req, res) => res.send("API is running🔥"));

// ----------------------
// UPDATE STREAK (fixed)
// ----------------------
app.post("/api/update-streak", authenticate, async (req, res) => {
  try {
    const requestedUserId = req.body?.userId;
    if (!requestedUserId)
      return res.status(400).json({ error: "userId required" });
    if (String(requestedUserId) !== req.auth.userId) {
      return res.status(403).json({ error: "Cannot update another user's streak" });
    }

    await connectToDatabase();
    const userId = req.auth.userId;

    const today = new Date();

    let user = await Streak.findOne({ userId });

    if (!user) {
      user = new Streak({
        userId,
        currentStreak: 1,
        lastQuizDate: today,
      });
    } else {
      const dayDifference = user.lastQuizDate
        ? getDayDifference(today, user.lastQuizDate)
        : null;

      if (dayDifference === 0) {
        // Already counted today.
      } else if (dayDifference === 1) {
        user.currentStreak += 1;
      } else {
        user.currentStreak = 1;
      }

      user.lastQuizDate = today;
    }

    await user.save();

    res.json({
      ok: true,
      currentStreak: user.currentStreak,
    });
  } catch (err) {
    console.error("Streak update failed:", err);
    res
      .status(err.status || 500)
      .json({ error: err.status === 503 ? "Database unavailable" : "Streak update failed" });
  }
});

// ----------------------
// GENERATE QUESTIONS (fixed)
// ----------------------
app.post("/api/generate", async (req, res) => {
  try {
    const { topics = [], difficulty = "basic", perTopic = 3 } = req.body || {};
    const questionCount = Number(perTopic);
    const validDifficulties = ["basic", "medium", "advanced"];
    const apiKey = req.get("x-groq-api-key");

    if (
      !Array.isArray(topics) ||
      topics.length < 1 ||
      topics.length > 12 ||
      topics.some(
        (topic) =>
          typeof topic !== "string" ||
          !topic.trim() ||
          topic.length > 100
      ) ||
      !Number.isInteger(questionCount) ||
      questionCount < 1 ||
      questionCount > 10 ||
      (apiKey !== undefined && (apiKey.length > 500 || !apiKey.trim())) ||
      !validDifficulties.includes(difficulty)
    ) {
      return res.status(400).json({ error: "Invalid quiz settings" });
    }

    const groq = getGroqClient(apiKey);
    const questions = await generateQuestionsByTopic({
      topics,
      difficulty,
      perTopic: questionCount,
      generate: async (topic, _difficulty, count, previousQuestions) => {
        const candidateCount = count + Math.min(count, 2);
        const maxCompletionTokens = Math.min(5000, candidateCount * 500);
        const response = await createJsonCompletion(
          groq,
          {
            model: "openai/gpt-oss-20b",
            messages: [
              { role: "system", content: "Return a quiz as a JSON object with the requested questions." },
              { role: "user", content: buildPrompt([topic], difficulty, candidateCount, previousQuestions) },
            ],
            response_format: { type: "json_object" },
            reasoning_effort: "low",
            max_completion_tokens: maxCompletionTokens,
            temperature: 0.6,
          },
          Math.min(6000, candidateCount * 700),
        );
        return response.choices[0].message.content;
      },
      validate: async (questions) => {
        const maxCompletionTokens = Math.min(
          2500,
          Math.max(1500, questions.length * 220),
        );
        const response = await createJsonCompletion(
          groq,
          {
            model: "openai/gpt-oss-20b",
            messages: [
              {
                role: "system",
                content: "Independently verify every quiz answer and explanation. Return only the requested JSON.",
              },
              { role: "user", content: buildAuditPrompt(questions) },
            ],
            response_format: { type: "json_object" },
            reasoning_effort: "low",
            max_completion_tokens: maxCompletionTokens,
            temperature: 0,
          },
          Math.min(4000, Math.max(2400, questions.length * 320)),
        );
        return parseQuizAuditResponse(
          response.choices[0].message.content,
          questions,
        );
      },
      onValidation: (result) => {
        console.info("Question audit result:", result);
      },
    });
    res.json({ ok: true, questions });
  } catch (err) {
    console.error("Question generation failed:", {
      status: err.status,
      code: err.error?.error?.code,
      message: err.error?.error?.message || err.message,
    });
    const missingServerKey = err.message === "GROQ_API_KEY is not configured";
    const rateLimited =
      err.status === 429 || err.error?.error?.code === "rate_limit_exceeded";
    const insufficientVerifiedQuestions =
      typeof err.message === "string" &&
      err.message.startsWith("AI returned only ");
    res
      .status(rateLimited ? 429 : missingServerKey ? 503 : 502)
      .json({
        error: rateLimited
          ? "The AI service is rate limited. Wait a few seconds, then try again."
          : missingServerKey
            ? "Add your Groq API key to generate questions."
            : insufficientVerifiedQuestions
              ? "Could not verify enough accurate questions. Please try generating the quiz again."
              : "Question generation failed. Check your Groq API key and try again.",
      });
  }
});

// ----------------------
// GET STREAK (fixed)
// ----------------------
app.get("/api/get-streak", authenticate, async (req, res) => {
  try {
    const requestedUserId = req.query.userId;
    if (!requestedUserId) {
      return res.status(400).json({ error: "userId required" });
    }
    if (String(requestedUserId) !== req.auth.userId) {
      return res.status(403).json({ error: "Cannot view another user's streak" });
    }

    await connectToDatabase();
    const userId = req.auth.userId;
    const user = await Streak.findOne({ userId });

    if (!user)
      return res.json({ ok: true, currentStreak: 0 });

    res.json({
      ok: true,
      currentStreak: getCurrentStreak(user, new Date()),
    });
  } catch (err) {
    console.error("Streak lookup failed:", err);
    res
      .status(err.status || 500)
      .json({ error: err.status === 503 ? "Database unavailable" : "Failed to load streak" });
  }
});

// ----------------------
// START SERVER
// ----------------------
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`🚀 Server running on port ${PORT}`);
    connectToDatabase()
      .then(() => console.log("MongoDB connected"))
      .catch((error) => console.error("MongoDB connection failed:", error.message));
  });
}

module.exports = app;

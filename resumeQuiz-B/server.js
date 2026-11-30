// backend/server.js
require("dotenv").config();
const express = require("express");
const cors = require("cors");
const Streak = require("./models/Streak");
const authenticate = require("./middleware/authenticate");
const { connectToDatabase } = require("./config/database");
const { parseQuizResponse } = require("./utils/quiz-response");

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

// Correct API route prefixes
app.use("/api/signup", signupRoute);
app.use("/api/login", loginRoute);
app.use("/api/quiz-attempts", quizAttemptsRoute);

// ----------------------
// GROQ AI
// ----------------------
const Groq = require("groq-sdk");
let groq;

function getGroqClient() {
  if (!process.env.GROQ_API_KEY) {
    throw new Error("GROQ_API_KEY is not configured");
  }

  if (!groq) {
    groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
  }

  return groq;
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
    const todayStr = today.toDateString();

    let user = await Streak.findOne({ userId });

    if (!user) {
      user = new Streak({
        userId,
        currentStreak: 1,
        bestStreak: 1,
        lastQuizDate: today,
      });
    } else {
      const last = user.lastQuizDate
        ? user.lastQuizDate.toDateString()
        : null;

      const yesterdayStr = new Date(Date.now() - 86400000).toDateString();

      if (last === todayStr) {
        // already counted
      } else if (last === yesterdayStr) {
        user.currentStreak += 1;
      } else {
        user.currentStreak = 1;
      }

      if (user.currentStreak > user.bestStreak) {
        user.bestStreak = user.currentStreak;
      }

      user.lastQuizDate = today;
    }

    await user.save();

    res.json({
      ok: true,
      currentStreak: user.currentStreak,
      bestStreak: user.bestStreak,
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

    if (
      !Array.isArray(topics) ||
      topics.some((topic) => typeof topic !== "string" || topic.length > 100) ||
      !Number.isInteger(questionCount) ||
      questionCount < 1 ||
      questionCount > 10 ||
      !validDifficulties.includes(difficulty)
    ) {
      return res.status(400).json({ error: "Invalid quiz settings" });
    }

    const prompt = buildPrompt(topics, difficulty, questionCount);

    const response = await getGroqClient().chat.completions.create({
      model: "openai/gpt-oss-20b",
      messages: [
        { role: "system", content: "Return a quiz as a JSON object with the requested questions." },
        { role: "user", content: prompt },
      ],
      response_format: { type: "json_object" },
      reasoning_effort: "low",
      max_completion_tokens: 6000,
      temperature: 0.6,
    });

    const textOutput = response.choices[0].message.content;
    res.json({ ok: true, questions: parseQuizResponse(textOutput) });
  } catch (err) {
    console.error("Question generation failed:", {
      status: err.status,
      code: err.error?.error?.code,
      message: err.error?.error?.message || err.message,
    });
    res.status(500).json({ error: "Failed to generate questions" });
  }
});

// ----------------------
// PROMPT BUILDER
// ----------------------
function buildPrompt(topics, difficulty, perTopic) {
  const topicsList =
    topics.length > 0
      ? topics.join(", ")
      : "Percentages, Ratio & Proportion, Time & Work, Profit & Loss, Probability";

  return `
Generate ${perTopic} multiple-choice questions PER TOPIC for: ${topicsList}.
Difficulty: ${difficulty}

IMPORTANT:
- Use ONLY Indian currency (₹ / INR), NOT dollars ($)
- Use Indian number format (₹1,000, ₹10,000, ₹1,00,000)
- Questions must be suitable for Indian students

Return a JSON object with a "questions" array:
{
  "questions": [
    {
      "topic": "Percentages",
      "question": "Example question?",
      "options": ["A", "B", "C", "D"],
      "answer": "A",
      "explain": "Short explanation"
    }
  ]
}

Rules:
- No extra text
- No commentary
- Each question must have exactly four unique options
- Answer must match one option
`;
}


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
      return res.json({ ok: true, currentStreak: 0, bestStreak: 0 });

    res.json({
      ok: true,
      currentStreak: user.currentStreak,
      bestStreak: user.bestStreak,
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

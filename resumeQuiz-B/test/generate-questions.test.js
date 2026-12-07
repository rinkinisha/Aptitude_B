const { test } = require("node:test");
const assert = require("node:assert/strict");
const { generateQuestionsByTopic } = require("../utils/generate-questions");

function question(topic, number) {
  return {
    topic,
    question: `Question ${number} for ${topic}?`,
    options: ["A", "B", "C", "D"],
    answer: "A",
    explain: "A is correct.",
  };
}

test("generates the requested number of questions for every selected topic", async () => {
  const generatedTopics = [];
  const topics = ["Algebra", "Probability", "Percentages", "Number System"];

  for (const perTopic of [2, 4]) {
    generatedTopics.length = 0;
    const questions = await generateQuestionsByTopic({
      topics,
      difficulty: "medium",
      perTopic,
      generate: async (topic, difficulty, count) => {
        generatedTopics.push({ topic, difficulty, count });
        return JSON.stringify({
          questions: Array.from({ length: count }, (_, index) =>
            question("Other topic", index + 1),
          ),
        });
      },
    });

    assert.equal(questions.length, topics.length * perTopic);
    assert.deepEqual(
      generatedTopics.map(({ topic }) => topic).sort(),
      ["Algebra", "Number System", "Percentages", "Probability"],
    );
    assert.ok(
      generatedTopics.every(
        ({ difficulty, count }) => difficulty === "medium" && count === perTopic,
      ),
    );
    assert.deepEqual(
      questions.reduce((counts, item) => {
        counts[item.topic] = (counts[item.topic] || 0) + 1;
        return counts;
      }, {}),
      Object.fromEntries(topics.map((topic) => [topic, perTopic])),
    );
  }
});

test("retries a short response to fill missing unique questions", async () => {
  const calls = [];
  const questions = await generateQuestionsByTopic({
    topics: ["Algebra"],
    difficulty: "basic",
    perTopic: 2,
    generate: async (topic, difficulty, count, previousQuestions) => {
      calls.push({ topic, difficulty, count, previousQuestions: [...previousQuestions] });
      return JSON.stringify({
        questions:
          calls.length === 1
            ? [question("Other topic", 1)]
            : [question("Other topic", 1), question("Other topic", 2)],
      });
    },
  });

  assert.equal(questions.length, 2);
  assert.deepEqual(questions.map(({ topic }) => topic), ["Algebra", "Algebra"]);
  assert.deepEqual(calls.map(({ count }) => count), [2, 1]);
  assert.deepEqual(calls[1].previousQuestions.map(({ question: text }) => text), [
    "Question 1 for Other topic?",
  ]);
});

test("keeps audited answers and retries questions rejected by validation", async () => {
  const requestedCounts = [];
  const validationResults = [];
  const questions = await generateQuestionsByTopic({
    topics: ["Algebra"],
    difficulty: "medium",
    perTopic: 2,
    generate: async (topic, difficulty, count) => {
      requestedCounts.push(count);
      const start = requestedCounts.length === 1 ? 1 : 3;
      return JSON.stringify({
        questions: Array.from({ length: count }, (_, index) =>
          question(topic, start + index),
        ),
      });
    },
    validate: async (candidates) =>
      candidates
        .filter(({ question: text }) => text !== "Question 2 for Algebra?")
        .map((candidate) => ({
          ...candidate,
          answer: "B",
          explain: "Verified explanation.",
        })),
    onValidation: (result) => validationResults.push(result),
  });

  assert.deepEqual(requestedCounts, [2, 1]);
  assert.deepEqual(
    questions.map(({ question: text }) => text),
    ["Question 1 for Algebra?", "Question 3 for Algebra?"],
  );
  assert.ok(questions.every(({ answer, explain }) =>
    answer === "B" && explain === "Verified explanation.",
  ));
  assert.deepEqual(
    validationResults.map(({ candidateCount, acceptedCount, rejectedCount }) => ({
      candidateCount,
      acceptedCount,
      rejectedCount,
    })),
    [
      { candidateCount: 2, acceptedCount: 1, rejectedCount: 1 },
      { candidateCount: 1, acceptedCount: 1, rejectedCount: 0 },
    ],
  );
});

test("excludes audit-rejected questions from the next generation attempt", async () => {
  const exclusionsByAttempt = [];
  const questions = await generateQuestionsByTopic({
    topics: ["Time & Work"],
    difficulty: "medium",
    perTopic: 2,
    generate: async (topic, difficulty, count, previousQuestions) => {
      exclusionsByAttempt.push(previousQuestions.map(({ question: text }) => text));
      const start = exclusionsByAttempt.length === 1 ? 1 : 3;
      return JSON.stringify({
        questions: Array.from({ length: count }, (_, index) =>
          question(topic, start + index),
        ),
      });
    },
    validate: async (candidates) =>
      exclusionsByAttempt.length === 1 ? [] : candidates,
  });

  assert.equal(questions.length, 2);
  assert.deepEqual(exclusionsByAttempt, [
    [],
    ["Question 1 for Time & Work?", "Question 2 for Time & Work?"],
  ]);
});

test("fails clearly when retries cannot produce enough unique questions", async () => {
  await assert.rejects(
    generateQuestionsByTopic({
      topics: ["Algebra"],
      difficulty: "basic",
      perTopic: 2,
      generate: async () => JSON.stringify({ questions: [question("Algebra", 1)] }),
    }),
    /only 1 of 2 unique questions for Algebra after 3 attempts/,
  );
});

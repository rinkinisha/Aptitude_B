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

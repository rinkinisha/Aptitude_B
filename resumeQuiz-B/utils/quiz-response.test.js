const { test } = require("node:test");
const assert = require("node:assert/strict");
const { parseQuizResponse } = require("./quiz-response");

const question = {
  topic: "Percentages",
  question: "What is 10% of 50?",
  options: ["5", "10", "15", "20"],
  answer: "5",
  explain: "10% is one tenth.",
};

test("parses schema-shaped and legacy quiz responses", () => {
  assert.deepEqual(parseQuizResponse(JSON.stringify({ questions: [question] })), [question]);
  assert.deepEqual(parseQuizResponse(JSON.stringify([question])), [question]);
});

test("rejects malformed JSON and invalid question shapes", () => {
  assert.throws(() => parseQuizResponse('{"questions":['), /invalid JSON/i);
  assert.throws(() => parseQuizResponse(JSON.stringify({ questions: [{}] })), /invalid question list/i);
  assert.throws(() => parseQuizResponse(JSON.stringify({ questions: [] })), /invalid question list/i);
});

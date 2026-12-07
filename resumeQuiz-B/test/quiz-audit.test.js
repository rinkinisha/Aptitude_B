const { test } = require("node:test");
const assert = require("node:assert/strict");
const {
  buildAuditPrompt,
  parseQuizAuditResponse,
} = require("../utils/quiz-audit");

const questions = [
  {
    topic: "Percentages",
    question: "A price drops from 12,000 to 10,800. What is the discount percentage?",
    options: ["10%", "15%", "20%", "25%"],
    answer: "15%",
    explain: "The discount is 1,200, which is 15% of 12,000.",
  },
  {
    topic: "Percentages",
    question: "If 30% of a number is 45, what is 75% of it?",
    options: ["56.25", "60", "75", "90"],
    answer: "75",
    explain: "The number is 150, so 75% is 112.5.",
  },
];

test("audit prompt requires independent calculation and consistency checks", () => {
  const prompt = buildAuditPrompt(questions);

  assert.match(prompt, /Independently solve/i);
  assert.match(prompt, /Do not trust its supplied answer or explanation/i);
  assert.match(prompt, /If uncertain, ambiguous, or no option is correct/i);
  assert.match(prompt, /at most 20 words/i);
});

test("audit repairs mismatched answers and explanations, and rejects invalid options", () => {
  const audited = parseQuizAuditResponse(
    JSON.stringify({
      results: [
        {
          index: 0,
          valid: true,
          answer: "10%",
          explain: "The discount is 1,200; 1,200 / 12,000 × 100 = 10%.",
        },
        {
          index: 1,
          valid: false,
          answer: "",
          explain: "",
        },
      ],
    }),
    questions,
  );

  assert.equal(audited.length, 1);
  assert.equal(audited[0].answer, "10%");
  assert.match(audited[0].explain, /1,200 \/ 12,000/);
  assert.equal(audited[0].question, questions[0].question);
});

test("audit rejects malformed or inconsistent review results", () => {
  assert.throws(
    () => parseQuizAuditResponse('{"results":[]}', questions),
    /invalid quiz audit/,
  );
  assert.throws(
    () =>
      parseQuizAuditResponse(
        JSON.stringify({
          results: [
            { index: 0, valid: true, answer: "5%", explain: "Working." },
            { index: 1, valid: false, answer: "", explain: "" },
          ],
        }),
        questions,
      ),
    /invalid quiz audit/,
  );
});

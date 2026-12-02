const { test } = require("node:test");
const assert = require("node:assert/strict");
const { buildPrompt } = require("../utils/quiz-prompt");

test("keeps currency out of pure-number questions and asks for verified calculations", () => {
  const prompt = buildPrompt(["LCM & HCF"], "medium", 4);

  assert.match(prompt, /only when a question genuinely involves money/i);
  assert.match(prompt, /Do not add currency symbols to pure-number questions/i);
  assert.match(prompt, /solve the problem before creating options/i);
  assert.match(prompt, /answer and explanation agree with that verified result/i);
  assert.doesNotMatch(prompt, /Use ONLY Indian currency/i);
});

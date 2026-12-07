function buildAuditPrompt(questions) {
  const auditItems = questions.map(({ question, options, answer, explain }) => ({
    question,
    options,
    answer,
    explain,
  }));

  return `
Independently solve each question. Do not trust its supplied answer or explanation.
Return a valid result only if exactly one option is correct and the explanation proves it.
Correct the answer and explanation if needed. If uncertain, ambiguous, or no option is correct, mark invalid.
Keep each explanation to at most 20 words.
Return one result per input question, in the same order:
{"results":[{"index":0,"valid":true,"answer":"exact option text","explain":"correct concise working"}]}
For invalid questions use {"index":0,"valid":false,"answer":"","explain":""}.

Questions:
${JSON.stringify(auditItems)}
`;
}

function parseQuizAuditResponse(content, questions) {
  let parsed;
  try {
    parsed = JSON.parse(content);
  } catch {
    throw new Error("AI returned invalid quiz audit JSON");
  }

  const results = parsed?.results;
  if (
    !Array.isArray(results) ||
    results.length !== questions.length ||
    results.some(
      (result, index) =>
        !result ||
        typeof result !== "object" ||
        result.index !== index ||
        typeof result.valid !== "boolean" ||
        typeof result.answer !== "string" ||
        typeof result.explain !== "string" ||
        (result.valid &&
          (!questions[index].options.includes(result.answer) ||
            !result.explain.trim())),
    )
  ) {
    throw new Error("AI returned an invalid quiz audit");
  }

  return results.flatMap((result, index) =>
    result.valid
      ? [{
          ...questions[index],
          answer: result.answer,
          explain: result.explain,
        }]
      : [],
  );
}

module.exports = { buildAuditPrompt, parseQuizAuditResponse };

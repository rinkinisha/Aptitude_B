function buildPrompt(topics, difficulty, perTopic, previousQuestions = []) {
  const topicsList =
    topics.length > 0
      ? topics.join(", ")
      : "Percentages, Ratio & Proportion, Time & Work, Profit & Loss, Probability";

  const exclusionRule = previousQuestions.length
    ? `Do not repeat or rephrase these already generated questions: ${previousQuestions
        .map((question) => JSON.stringify(question.question))
        .join(", ")}`
    : "";

  return `
Generate ${perTopic} multiple-choice questions PER TOPIC for: ${topicsList}.
Difficulty: ${difficulty}
${exclusionRule}

IMPORTANT:
- Use ₹ / INR and Indian number formatting only when a question genuinely involves money.
- Do not add currency symbols to pure-number questions such as LCM, HCF, sequences, or probability.
- For calculation questions, solve the problem before creating options and verify the result independently.
- Ensure exactly one option is correct, and that the answer and explanation agree with that verified result.
- Questions must be suitable for Indian students.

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

module.exports = { buildPrompt };

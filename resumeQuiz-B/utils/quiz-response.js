function parseQuizResponse(content) {
  let parsed;
  try {
    parsed = JSON.parse(content);
  } catch {
    throw new Error("AI returned invalid JSON");
  }

  const questions = Array.isArray(parsed) ? parsed : parsed?.questions;
  if (
    !Array.isArray(questions) ||
    questions.length === 0 ||
    questions.some(
      (question) =>
        !question ||
        typeof question !== "object" ||
        typeof question.topic !== "string" ||
        !question.topic.trim() ||
        typeof question.question !== "string" ||
        !question.question.trim() ||
        !Array.isArray(question.options) ||
        question.options.length !== 4 ||
        question.options.some((option) => typeof option !== "string") ||
        question.options.some((option) => !option.trim()) ||
        new Set(question.options).size !== question.options.length ||
        typeof question.answer !== "string" ||
        !question.options.includes(question.answer) ||
        typeof question.explain !== "string"
    )
  ) {
    throw new Error("AI returned an invalid question list");
  }

  return questions;
}

module.exports = { parseQuizResponse };

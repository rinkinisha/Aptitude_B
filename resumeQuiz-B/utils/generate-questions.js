const { parseQuizResponse } = require("./quiz-response");

const MAX_ATTEMPTS_PER_TOPIC = 3;

async function generateQuestionsByTopic({
  topics,
  difficulty,
  perTopic,
  generate,
  validate,
  onValidation,
}) {
  const questions = [];

  for (let index = 0; index < topics.length; index += 3) {
    const batch = await Promise.all(
      topics.slice(index, index + 3).map(async (topic) => {
        const topicQuestions = [];
        const seenQuestions = new Set();
        const attemptedQuestions = [];
        const attemptedQuestionTexts = new Set();

        for (let attempt = 0; attempt < MAX_ATTEMPTS_PER_TOPIC; attempt += 1) {
          const missingCount = perTopic - topicQuestions.length;
          const response = await generate(
            topic,
            difficulty,
            missingCount,
            attemptedQuestions,
          );
          let parsedQuestions;
          try {
            parsedQuestions = parseQuizResponse(response);
          } catch (error) {
            if (attempt === MAX_ATTEMPTS_PER_TOPIC - 1) throw error;
            continue;
          }

          for (const question of parsedQuestions) {
            const normalizedQuestion = question.question.trim().toLowerCase().replace(/\s+/g, " ");
            if (attemptedQuestionTexts.has(normalizedQuestion)) continue;
            attemptedQuestionTexts.add(normalizedQuestion);
            attemptedQuestions.push(question);
          }

          if (validate) {
            const candidates = parsedQuestions;
            parsedQuestions = await validate(candidates, topic);
            onValidation?.({
              topic,
              attempt: attempt + 1,
              candidateCount: candidates.length,
              acceptedCount: parsedQuestions.length,
              rejectedCount: candidates.length - parsedQuestions.length,
            });
          }

          for (const question of parsedQuestions) {
            const normalizedQuestion = question.question.trim().toLowerCase().replace(/\s+/g, " ");
            if (seenQuestions.has(normalizedQuestion)) continue;
            seenQuestions.add(normalizedQuestion);
            topicQuestions.push({ ...question, topic });
            if (topicQuestions.length === perTopic) break;
          }
          if (topicQuestions.length === perTopic) break;
        }

        if (topicQuestions.length !== perTopic) {
          throw new Error(
            `AI returned only ${topicQuestions.length} of ${perTopic} unique questions for ${topic} after ${MAX_ATTEMPTS_PER_TOPIC} attempts`,
          );
        }
        return topicQuestions;
      }),
    );
    questions.push(...batch.flat());
  }

  return questions;
}

module.exports = { generateQuestionsByTopic };

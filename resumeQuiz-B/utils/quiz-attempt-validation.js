const DIFFICULTIES = new Set(["basic", "medium", "advanced"]);

function isNonEmptyString(value, maxLength) {
  return typeof value === "string" && value.trim().length > 0 && value.length <= maxLength;
}

function validateQuizAttempt(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Invalid quiz attempt" };
  }

  const { topics, difficulty, perTopic, questions, answers } = body;
  const questionCount = Number(perTopic);

  if (
    !Array.isArray(topics) ||
    topics.length < 1 ||
    topics.length > 12 ||
    topics.some((topic) => !isNonEmptyString(topic, 100)) ||
    !DIFFICULTIES.has(difficulty) ||
    !Number.isInteger(questionCount) ||
    questionCount < 1 ||
    questionCount > 10
  ) {
    return { error: "Invalid quiz settings" };
  }

  if (
    !Array.isArray(questions) ||
    questions.length < 1 ||
    questions.length > 120 ||
    !Array.isArray(answers) ||
    answers.length !== questions.length
  ) {
    return { error: "Invalid quiz questions or answers" };
  }

  const savedQuestions = [];
  for (let index = 0; index < questions.length; index += 1) {
    const question = questions[index];
    if (
      !question ||
      typeof question !== "object" ||
      Array.isArray(question) ||
      !isNonEmptyString(question.topic, 100) ||
      !isNonEmptyString(question.question, 1000) ||
      !Array.isArray(question.options) ||
      question.options.length < 2 ||
      question.options.length > 6 ||
      question.options.some((option) => !isNonEmptyString(option, 250)) ||
      new Set(question.options).size !== question.options.length ||
      !isNonEmptyString(question.answer, 250) ||
      !question.options.includes(question.answer) ||
      (question.explain !== undefined &&
        (typeof question.explain !== "string" || question.explain.length > 1500))
    ) {
      return { error: "Invalid quiz question" };
    }

    const selectedAnswer = answers[index] ?? null;
    if (selectedAnswer !== null && !question.options.includes(selectedAnswer)) {
      return { error: "Invalid selected answer" };
    }

    savedQuestions.push({
      topic: question.topic,
      question: question.question,
      options: question.options,
      answer: question.answer,
      selectedAnswer,
      explain: question.explain || "",
      isCorrect: selectedAnswer === question.answer,
    });
  }

  return {
    value: {
      topics,
      difficulty,
      perTopic: questionCount,
      score: savedQuestions.filter((question) => question.isCorrect).length,
      totalQuestions: savedQuestions.length,
      questions: savedQuestions,
    },
  };
}

module.exports = { validateQuizAttempt };

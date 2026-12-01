const { after, test } = require('node:test')
const assert = require('node:assert/strict')
const bcrypt = require('bcryptjs')
const User = require('../models/User')
const Streak = require('../models/Streak')
const QuizAttempt = require('../models/QuizAttempt')
const database = require('../config/database')

process.env.JWT_SECRET = 'api-test-secret-with-at-least-thirty-two-bytes'
database.connectToDatabase = async () => {}

const users = new Map()
const streaks = new Map()
const quizAttempts = []

User.findOne = async ({ email }) =>
  [...users.values()].find((user) => user.email === email) || null
User.prototype.save = async function saveUser() {
  if ([...users.values()].some((user) => user.email === this.email)) {
    const error = new Error('Duplicate email')
    error.code = 11000
    throw error
  }
  users.set(this._id.toString(), this)
  return this
}
Streak.findOne = async ({ userId }) => streaks.get(userId) || null
Streak.prototype.save = async function saveStreak() {
  streaks.set(this.userId, this)
  return this
}
QuizAttempt.create = async (attempt) => {
  const savedAttempt = {
    ...attempt,
    _id: new User()._id,
    createdAt: new Date(),
  }
  quizAttempts.push(savedAttempt)
  return savedAttempt
}

const app = require('../server')
const server = app.listen(0)

after(async () => {
  await new Promise((resolve) => server.close(resolve))
})

async function request(path, { method = 'GET', body, token } = {}) {
  await new Promise((resolve) => {
    if (server.listening) return resolve()
    server.once('listening', resolve)
  })

  const response = await fetch(`http://127.0.0.1:${server.address().port}${path}`, {
    method,
    headers: {
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
  return { status: response.status, data: await response.json() }
}

test('auth and streak routes preserve their response flow and authorize user data', async () => {
  const health = await request('/')
  assert.equal(health.status, 200)

  const invalidSignup = await request('/api/signup', {
    method: 'POST',
    body: { name: 'Test' },
  })
  assert.equal(invalidSignup.status, 400)

  const signupInput = {
    name: 'Test User',
    email: `test-${Date.now()}@example.test`,
    password: 'secure-test-password',
  }
  const signup = await request('/api/signup', { method: 'POST', body: signupInput })
  assert.equal(signup.status, 200)
  assert.equal(signup.data.ok, true)
  assert.ok(signup.data.token)
  const savedUser = users.get(signup.data.userId)
  assert.match(savedUser.password, /^\$2[aby]\$12\$/)
  assert.equal(await bcrypt.compare(signupInput.password, savedUser.password), true)

  const duplicate = await request('/api/signup', { method: 'POST', body: signupInput })
  assert.equal(duplicate.status, 400)
  assert.equal(duplicate.data.error, 'Email already registered')

  const failedLogin = await request('/api/login', {
    method: 'POST',
    body: { email: signupInput.email, password: 'incorrect-password' },
  })
  assert.equal(failedLogin.status, 400)

  const login = await request('/api/login', {
    method: 'POST',
    body: { email: signupInput.email, password: signupInput.password },
  })
  assert.equal(login.status, 200)
  assert.equal(login.data.userId, signup.data.userId)
  assert.ok(login.data.token)

  const legacyUser = new User({
    name: 'Legacy User',
    email: `legacy-${Date.now()}@example.test`,
    password: await bcrypt.hash('old', 10),
  })
  users.set(legacyUser._id.toString(), legacyUser)
  const legacyLogin = await request('/api/login', {
    method: 'POST',
    body: { email: legacyUser.email, password: 'old' },
  })
  assert.equal(legacyLogin.status, 200)

  const streakPath = `/api/get-streak?userId=${encodeURIComponent(signup.data.userId)}`
  assert.equal((await request(streakPath)).status, 401)
  const emptyStreak = await request(streakPath, { token: login.data.token })
  assert.deepEqual(emptyStreak.data, { ok: true, currentStreak: 0 })

  const update = await request('/api/update-streak', {
    method: 'POST',
    body: { userId: signup.data.userId },
    token: login.data.token,
  })
  assert.equal(update.status, 200)
  assert.equal(update.data.currentStreak, 1)

  const repeat = await request('/api/update-streak', {
    method: 'POST',
    body: { userId: signup.data.userId },
    token: login.data.token,
  })
  assert.equal(repeat.data.currentStreak, 1)

  const savedStreak = streaks.get(signup.data.userId)
  savedStreak.currentStreak = 4
  savedStreak.lastQuizDate = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000)
  const expiredStreak = await request(streakPath, { token: login.data.token })
  assert.equal(expiredStreak.data.currentStreak, 0)

  const restartedStreak = await request('/api/update-streak', {
    method: 'POST',
    body: { userId: signup.data.userId },
    token: login.data.token,
  })
  assert.equal(restartedStreak.data.currentStreak, 1)

  const forbidden = await request('/api/update-streak', {
    method: 'POST',
    body: { userId: 'another-user' },
    token: login.data.token,
  })
  assert.equal(forbidden.status, 403)

  const publicQuizValidation = await request('/api/generate', {
    method: 'POST',
    body: { topics: 'not-an-array' },
  })
  assert.equal(publicQuizValidation.status, 400)
  const emptyTopicQuiz = await request('/api/generate', {
    method: 'POST',
    body: { topics: [] },
  })
  assert.equal(emptyTopicQuiz.status, 400)

  const attemptBody = {
    topics: ['Percentages'],
    difficulty: 'medium',
    perTopic: 1,
    questions: [
      {
        topic: 'Percentages',
        question: 'What is 10% of 50?',
        options: ['5', '10', '15', '20'],
        answer: '5',
        explain: '10% is one tenth.',
      },
      {
        topic: 'Percentages',
        question: 'What is 20% of 50?',
        options: ['5', '10', '15', '20'],
        answer: '10',
      },
    ],
    answers: ['5', '20'],
    score: 2,
    userId: 'not-the-authenticated-user',
  }

  const unauthorizedAttempt = await request('/api/quiz-attempts', {
    method: 'POST',
    body: attemptBody,
  })
  assert.equal(unauthorizedAttempt.status, 401)

  const invalidAttempt = await request('/api/quiz-attempts', {
    method: 'POST',
    body: { ...attemptBody, answers: ['not-an-option', '20'] },
    token: login.data.token,
  })
  assert.equal(invalidAttempt.status, 400)
  assert.equal(quizAttempts.length, 0)

  const savedAttempt = await request('/api/quiz-attempts', {
    method: 'POST',
    body: attemptBody,
    token: login.data.token,
  })
  assert.equal(savedAttempt.status, 201)
  assert.equal(savedAttempt.data.score, 1)
  assert.equal(savedAttempt.data.totalQuestions, 2)
  assert.equal(quizAttempts.length, 1)
  assert.equal(quizAttempts[0].userId, signup.data.userId)
  assert.equal(quizAttempts[0].score, 1)
  assert.equal(quizAttempts[0].questions[0].isCorrect, true)
  assert.equal(quizAttempts[0].questions[1].isCorrect, false)

  const largeAttemptTopics = ['Percentages', 'Ratios']
  const largeAttempt = {
    ...attemptBody,
    topics: largeAttemptTopics,
    perTopic: 5,
    questions: Array.from({ length: 10 }, (_, index) => ({
      ...attemptBody.questions[0],
      topic: largeAttemptTopics[Math.floor(index / 5)],
      explain: 'x'.repeat(1200),
    })),
    answers: Array(10).fill('5'),
  }
  const savedLargeAttempt = await request('/api/quiz-attempts', {
    method: 'POST',
    body: largeAttempt,
    token: login.data.token,
  })
  assert.equal(savedLargeAttempt.status, 201)
  assert.equal(savedLargeAttempt.data.totalQuestions, 10)
})

const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const { validateLoginInput, validateSignupInput } = require('./validation')

describe('signup input validation', () => {
  it('trims names and email addresses without modifying passwords', () => {
    const result = validateSignupInput({
      name: '  Quiz User ',
      email: ' user@example.com ',
      password: ' pass word ',
    })

    assert.deepEqual(result.value, {
      name: 'Quiz User',
      email: 'user@example.com',
      password: ' pass word ',
    })
  })

  it('rejects short passwords and bcrypt-overlong passwords', () => {
    assert.match(
      validateSignupInput({
        name: 'Quiz User',
        email: 'user@example.com',
        password: 'short',
      }).error,
      /at least 8/,
    )
    assert.match(
      validateSignupInput({
        name: 'Quiz User',
        email: 'user@example.com',
        password: 'x'.repeat(73),
      }).error,
      /72 bytes/,
    )
  })

  it('rejects malformed email and non-object input', () => {
    assert.equal(
      validateSignupInput({
        name: 'Quiz User',
        email: 'invalid',
        password: 'long-enough-password',
      }).error,
      'Invalid email address',
    )
    assert.equal(validateSignupInput(null).error, 'All fields required')
  })
})

describe('login input validation', () => {
  it('continues to accept existing non-empty passwords independent of signup rules', () => {
    assert.deepEqual(
      validateLoginInput({ email: 'user@example.com', password: 'old' }).value,
      { email: 'user@example.com', password: 'old' },
    )
  })
})

const { describe, it } = require('node:test')
const assert = require('node:assert/strict')

process.env.JWT_SECRET = 'test-secret-with-more-than-thirty-two-bytes'

const { createAuthToken, verifyAuthToken } = require('./auth-token')

describe('JWT authentication tokens', () => {
  it('round-trips the user id as the token subject', () => {
    const token = createAuthToken('user-123')
    assert.equal(verifyAuthToken(token).sub, 'user-123')
  })

  it('rejects tokens signed with another secret', () => {
    const token = createAuthToken('user-123')
    process.env.JWT_SECRET = 'another-test-secret-with-more-than-thirty-two-bytes'
    assert.throws(() => verifyAuthToken(token), { name: 'JsonWebTokenError' })
    process.env.JWT_SECRET = 'test-secret-with-more-than-thirty-two-bytes'
  })
})

const { describe, it } = require('node:test')
const assert = require('node:assert/strict')

process.env.JWT_SECRET = 'middleware-test-secret-with-more-than-thirty-two-bytes'

const authenticate = require('./authenticate')
const { createAuthToken } = require('../utils/auth-token')

function createResponse() {
  return {
    statusCode: null,
    body: null,
    status(statusCode) {
      this.statusCode = statusCode
      return this
    },
    json(body) {
      this.body = body
      return this
    },
  }
}

describe('authentication middleware', () => {
  it('rejects requests without a bearer token', () => {
    const response = createResponse()
    authenticate({ get: () => '' }, response, () => assert.fail('next should not run'))

    assert.equal(response.statusCode, 401)
    assert.equal(response.body.error, 'Authentication required')
  })

  it('attaches the verified user id to the request', () => {
    const request = {
      get: () => `Bearer ${createAuthToken('user-123')}`,
    }
    const response = createResponse()
    let continued = false

    authenticate(request, response, () => {
      continued = true
    })

    assert.equal(continued, true)
    assert.deepEqual(request.auth, { userId: 'user-123' })
  })
})

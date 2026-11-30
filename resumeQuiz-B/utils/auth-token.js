const jwt = require("jsonwebtoken");

function getSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || Buffer.byteLength(secret, "utf8") < 32) {
    throw new Error("JWT_SECRET must be configured with at least 32 bytes");
  }
  return secret;
}

function createAuthToken(userId) {
  return jwt.sign({}, getSecret(), {
    subject: String(userId),
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });
}

function verifyAuthToken(token) {
  return jwt.verify(token, getSecret(), { algorithms: ["HS256"] });
}

module.exports = { createAuthToken, verifyAuthToken };

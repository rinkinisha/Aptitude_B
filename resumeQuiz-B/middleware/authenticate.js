const { verifyAuthToken } = require("../utils/auth-token");

function authenticate(req, res, next) {
  const authorization = req.get("authorization") || "";
  const [scheme, token] = authorization.split(" ");

  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ error: "Authentication required" });
  }

  try {
    const payload = verifyAuthToken(token);
    req.auth = { userId: payload.sub };
    return next();
  } catch (error) {
    if (error.name === "JsonWebTokenError" || error.name === "TokenExpiredError") {
      return res.status(401).json({ error: "Invalid or expired authentication token" });
    }

    console.error("Authentication configuration error:", error.message);
    return res.status(500).json({ error: "Authentication is not configured" });
  }
}

module.exports = authenticate;

const User = require("../models/User");
const { connectToDatabase } = require("../config/database");
const { getAdminEmails, isAdminEmail } = require("../utils/admin-access");

async function requireAdmin(req, res, next) {
  if (!getAdminEmails().size) {
    return res.status(503).json({ error: "Admin access is not configured" });
  }

  try {
    await connectToDatabase();
    const user = await User.findById(req.auth.userId);
    if (!user || !isAdminEmail(user.email)) {
      return res.status(403).json({ error: "Administrator access required" });
    }

    return next();
  } catch (error) {
    console.error("Admin authorization failed:", error);
    return res.status(error.status === 503 ? 503 : 500).json({
      error: error.status === 503 ? "Database unavailable" : "Admin authorization failed",
    });
  }
}

module.exports = requireAdmin;

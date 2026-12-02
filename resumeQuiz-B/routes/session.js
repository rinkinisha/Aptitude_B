const express = require("express");
const authenticate = require("../middleware/authenticate");
const { connectToDatabase } = require("../config/database");
const User = require("../models/User");
const { isAdminEmail } = require("../utils/admin-access");

const router = express.Router();

router.get("/", authenticate, async (req, res) => {
  try {
    await connectToDatabase();
    const user = await User.findById(req.auth.userId);
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    return res.json({
      ok: true,
      userId: user._id.toString(),
      name: user.name,
      email: user.email,
      isAdmin: isAdminEmail(user.email),
    });
  } catch (error) {
    console.error("Session lookup failed:", error);
    return res.status(error.status === 503 ? 503 : 500).json({
      error: error.status === 503 ? "Database unavailable" : "Failed to load session",
    });
  }
});

module.exports = router;

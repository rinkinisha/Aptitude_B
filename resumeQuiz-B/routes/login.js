const express = require("express");
const router = express.Router();
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const { connectToDatabase } = require("../config/database");
const { createAuthToken } = require("../utils/auth-token");
const { validateLoginInput } = require("../utils/validation");
const { isAdminEmail } = require("../utils/admin-access");

router.post("/", async (req, res) => {
  const validation = validateLoginInput(req.body);
  if (validation.error) {
    return res.status(400).json({ error: validation.error });
  }

  const { email, password } = validation.value;

  try {
    await connectToDatabase();

    const user = await User.findOne({ email });
    if (!user)
      return res.status(400).json({ error: "User not found" });

    const valid = await bcrypt.compare(password, user.password);
    if (!valid)
      return res.status(400).json({ error: "Incorrect password" });

    const userId = user._id.toString();
    res.json({
      ok: true,
      msg: "Login successful",
      userId,
      name: user.name,
      email: user.email,
      token: createAuthToken(userId),
      isAdmin: isAdminEmail(user.email),
    });

  } catch (err) {
    console.error("Login failed:", err);
    if (err.message?.startsWith("JWT_SECRET")) {
      return res.status(500).json({ error: "Authentication is not configured" });
    }
    if (err.status === 503) {
      return res.status(503).json({ error: "Database unavailable" });
    }
    res.status(500).json({ error: "Login failed" });
  }
});

module.exports = router;
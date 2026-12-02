const express = require("express");
const router = express.Router();
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const { connectToDatabase } = require("../config/database");
const { createAuthToken } = require("../utils/auth-token");
const { validateSignupInput } = require("../utils/validation");
const { isAdminEmail } = require("../utils/admin-access");

router.post("/", async (req, res) => {
  const validation = validateSignupInput(req.body);
  if (validation.error) {
    return res.status(400).json({ error: validation.error });
  }

  const { name, email, password } = validation.value;

  try {
    await connectToDatabase();
    const hashed = await bcrypt.hash(password, 12);

    const newUser = new User({
      name,
      email,
      password: hashed
    });

    const userId = newUser._id.toString();
    const token = createAuthToken(userId);
    await newUser.save();

    res.json({
      ok: true,
      msg: "Signup successful",
      userId,
      name: newUser.name,
      email: newUser.email,
      token,
      isAdmin: isAdminEmail(newUser.email),
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(400).json({ error: "Email already registered" });
    }
    console.error("Signup failed:", err);
    if (err.message?.startsWith("JWT_SECRET")) {
      return res.status(500).json({ error: "Authentication is not configured" });
    }
    if (err.status === 503) {
      return res.status(503).json({ error: "Database unavailable" });
    }
    res.status(500).json({ error: "Signup failed!" });
  }
});

module.exports = router;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateEmail(email) {
  return (
    typeof email === "string" &&
    email.length <= 254 &&
    EMAIL_PATTERN.test(email.trim())
  );
}

function validateSignupInput(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "All fields required" };
  }

  const { name, email, password } = body;
  if (
    typeof name !== "string" ||
    !name.trim() ||
    typeof email !== "string" ||
    !email.trim() ||
    typeof password !== "string" ||
    !password
  ) {
    return { error: "All fields required" };
  }
  if (name.trim().length > 100) {
    return { error: "Name must be 100 characters or fewer" };
  }
  if (!validateEmail(email)) {
    return { error: "Invalid email address" };
  }
  if (password.length < 8) {
    return { error: "Password must be at least 8 characters" };
  }
  if (Buffer.byteLength(password, "utf8") > 72) {
    return { error: "Password must be 72 bytes or fewer" };
  }

  return {
    value: {
      name: name.trim(),
      email: email.trim(),
      password,
    },
  };
}

function validateLoginInput(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Both fields required" };
  }

  const { email, password } = body;
  if (typeof email !== "string" || !email.trim() || typeof password !== "string" || !password) {
    return { error: "Both fields required" };
  }
  if (!validateEmail(email)) {
    return { error: "Invalid email address" };
  }

  return { value: { email: email.trim(), password } };
}

module.exports = { validateLoginInput, validateSignupInput };

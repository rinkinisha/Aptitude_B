function getAdminEmails() {
  return new Set(
    (process.env.ADMIN_EMAILS || "")
      .split(",")
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean),
  );
}

function isAdminEmail(email) {
  return getAdminEmails().has(String(email || "").trim().toLowerCase());
}

module.exports = { getAdminEmails, isAdminEmail };

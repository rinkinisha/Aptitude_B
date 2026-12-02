# ResumeQuiz backend

## Local development

Install dependencies, copy `.env.example` to `.env`, configure a reachable MongoDB
URI and Groq API key, then start the server:

```sh
npm ci
npm start
npm test
```

`JWT_SECRET` must be at least 32 bytes. Generate a private value with
`openssl rand -base64 48`; never commit it. Set `MONGODB_URI`, `GROQ_API_KEY`,
`JWT_SECRET`, and `ADMIN_EMAILS` as Vercel environment variables, then redeploy
the backend. `ADMIN_EMAILS` is a comma-separated allowlist of account emails.

## API

| Endpoint | Purpose | Authentication |
| --- | --- | --- |
| `POST /api/signup` | Create an account and return a JWT | Public |
| `POST /api/login` | Verify an account and return a JWT | Public |
| `GET /api/session` | Get the caller's profile and admin status | Bearer JWT |
| `POST /api/generate` | Generate aptitude questions | Public |
| `POST /api/quiz-attempts` | Store a submitted quiz result | Bearer JWT |
| `GET /api/leaderboard` | Read all-time public rankings | Bearer JWT |
| `GET /api/admin/users` | Read all users' quiz totals | Admin Bearer JWT |
| `GET /api/get-streak?userId=...` | Read the caller's streak | Bearer JWT |
| `POST /api/update-streak` | Update the caller's streak | Bearer JWT |
| `GET /` and `GET /api` | Health checks | Public |

Quiz access and question generation remain public. The streak endpoints require
the signed-in user's token and reject requests for another user's ID.
Submitted attempts are stored with their question snapshots, selected answers,
score, topic settings, and creation time. The score is calculated by the backend;
guest attempts are not stored.

The admin endpoint checks the authenticated account against `ADMIN_EMAILS` on
the backend; the frontend's admin link is not an authorization boundary. Admin
totals include every registered account and are calculated from submitted quiz
attempts. The public leaderboard ranks by all-time correct answers and does not
include student email addresses.

Question generation accepts an optional `X-Groq-API-Key` header. When supplied,
the key is used only for that generation request and is not stored by the backend;
otherwise the backend's `GROQ_API_KEY` is used. The quiz UI can save a student's
key in that browser's local storage and sends it with each generation request.
Questions and explanations are generated together in the same request, separately
for every selected topic.

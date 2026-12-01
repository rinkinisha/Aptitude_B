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
`openssl rand -base64 48`; never commit it. Set `MONGODB_URI`, `GROQ_API_KEY`, and
`JWT_SECRET` as Vercel environment variables as well, then redeploy the backend.

## API

| Endpoint | Purpose | Authentication |
| --- | --- | --- |
| `POST /api/signup` | Create an account and return a JWT | Public |
| `POST /api/login` | Verify an account and return a JWT | Public |
| `POST /api/generate` | Generate aptitude questions | Public |
| `POST /api/quiz-attempts` | Store a submitted quiz result | Bearer JWT |
| `GET /api/get-streak?userId=...` | Read the caller's streak | Bearer JWT |
| `POST /api/update-streak` | Update the caller's streak | Bearer JWT |
| `GET /` and `GET /api` | Health checks | Public |

Quiz access and question generation remain public. The streak endpoints require
the signed-in user's token and reject requests for another user's ID.
Submitted attempts are stored with their question snapshots, selected answers,
score, topic settings, and creation time. The score is calculated by the backend;
guest attempts are not stored.

Question generation accepts an optional `X-Groq-API-Key` header. When supplied,
the key is used only for that generation request and is not stored by the backend;
otherwise the backend's `GROQ_API_KEY` is used. The quiz UI can save a student's
key in that browser's local storage and sends it with each generation request.
Questions and explanations are generated together in the same request, separately
for every selected topic.

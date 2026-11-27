# Interview Gym (BackendGym)

Practice technical interviews with questions written for your topic and level, scored against the key points a strong answer must cover.

Topics: DSA, JavaScript, Node.js, System Design, Databases, Caching, Queues, APIs, Concurrency. Levels: Beginner, Intermediate, Advanced. The list comes from the backend (`GET /curriculum`), so adding a topic needs no frontend change.

## Architecture

- **This repo**: Next.js 14 static export (`output: "export"`). Firebase Auth (Google sign-in) in the browser. It calls the backend directly with the user's Firebase ID token.
- **Backend** (separate repo, `interview-gym-backend`): NestJS. Writes questions and grades answers with Gemini, stores sessions in Firestore. See its README for the API and how questions are generated and scored.

The browser never holds the Gemini key or Firebase admin credentials.

## Run locally

```bash
# backend: see interview-gym-backend/README.md, it listens on :3001
npm install
cp env.example .env.local    # fill in the Firebase web config
npm run dev                  # http://localhost:3000
```

`env.example`:

```
NEXT_PUBLIC_BACKEND_API_URL=http://127.0.0.1:3001
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
```

These are baked in at build time because the app is a static export. Set them before `npm run build`.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server on port 3000 |
| `npm run build` | Static export to `out/` |
| `npm test` | Component and logic tests (Vitest) |
| `npm run typecheck` | TypeScript check |
| `npm run lint` | ESLint |

## Where things are

- `components/InterviewSetup.tsx`: 3-step setup wizard
- `components/InterviewBox.tsx`: the interview screen (start, answer, resume after refresh, finish)
- `components/InterviewReportCard.tsx`: report with per-point results and model answers
- `lib/api.ts`: the one API client; maps server error codes to readable messages
- `lib/active-session.ts`: remembers the in-progress session and answer drafts in this tab
- `lib/dashboard.ts`: dashboard statistics from session history

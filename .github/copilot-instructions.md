# CareerMinds Repository Instructions

## Repository layout

- This is a two-package JavaScript monorepo: `client/` is a React 18 + Vite SPA and `server/` is an Express 5 + MongoDB API. There is no root npm workspace or root package script.
- Run frontend and backend commands from their own directories.
- `client/src/pages/`, `layouts/`, and `components/` contain the UI; `client/src/services/` owns Axios calls and `client/src/store/` owns Zustand state.
- `server/src/app.js` registers API route modules. Request flow is normally `routes -> protect middleware -> controllers -> services/models`; `server/src/config/loadApp.js` loads environment variables before importing the app, and `server/server.js` waits for database initialization before listening.
- Docker is an alternate local stack: `docker-compose.yml` runs the Vite/Nginx frontend, Express backend, and MongoDB.

## Build, run, and verify

### Frontend

```bash
cd client
npm ci
npm run dev
npm run build
npm run preview
```

- Vite serves on port `5173`.
- `npm run build` is the only configured frontend validation command and is the build checked by CI.
- There is no frontend test runner or lint script.

### Backend

```bash
cd server
npm ci
npm run dev
npm start
npm run seed
```

- `npm run dev` uses nodemon and starts `server.js`.
- The backend defaults to port `5000`; the client defaults to relative `/api`. Vite proxies `/api` to the local backend, while the Docker frontend uses the Nginx `/api/` proxy.
- `npm run seed` populates the career catalog from `scripts/seedCareers.js`.
- `clearAssessments.js` is an ad hoc database script, not an npm script.
- `npm test` runs the backend's Node.js built-in test suite. Run only the startup tests with `node --test tests/serverStartup.test.js`.
- There is no lint script.

### Testing notes

- Use a dedicated test MongoDB database/instance, never a developer or production database. Isolate and clean test data so test runs cannot affect other environments.
- There is no frontend test runner; verify client changes with `npm run build`. For changes spanning the UI, API, or database, run Docker startup and integration checks when the required services and credentials are available.

### Docker

```bash
docker-compose up --build
```

- The production-style local frontend is exposed on `http://localhost:3000`; the backend is exposed on `http://localhost:5000`.
- Nginx proxies `/api/` to the backend container and rewrites SPA routes to `index.html`.
- Compose waits for MongoDB and backend health checks before starting dependent services.
- MongoDB data is persisted in the `mongo-data` volume.

### CI

`.github/workflows/ci.yml` checks npm installs and runs `npm run build` in `client/`, then builds both Docker images. Backend tests/lint are not currently executed.

## Environment and external services

- Put backend secrets in `server/.env`; do not edit or commit `.env` values.
- Runtime code expects `MONGO_URI`, `JWT_SECRET`, `ALLOWED_ORIGINS`, and `EMAIL_USER`/`EMAIL_PASS` where their features are used.
- The client uses `/api` by default; set `VITE_API_BASE_URL` in `client/.env.local` only when targeting another API origin. Values exposed through `VITE_` are public.
- Google Gemini integration is created in `server/src/services/aiService.js` through `@ai-sdk/google`. Keep the SDK's expected API key variable (`GOOGLE_GENERATIVE_AI_API_KEY`) in server configuration.
- Docker Compose passes `GOOGLE_GENERATIVE_AI_API_KEY`, `ALLOWED_ORIGINS`, and server-only `OTP_SECRET` to the backend. Compose interpolation uses the project-root `.env`; `.env.example` files contain placeholders only.
- CORS defaults to `http://localhost:5173` and `http://127.0.0.1:5173`; production origins must be supplied as a comma-separated `ALLOWED_ORIGINS`.

## Server conventions

- Use ES modules (`import`/`export`) and `.js` extensions in server-relative imports.
- Express route modules declare method/path pairs and attach `protect` for authenticated endpoints. Mount each route module in `server/src/app.js` under `/api/<area>`.
- Controllers validate request-specific inputs and wrap async functions with `asyncHandler`; errors reach the centralized `errorMiddleware.js` response shape.
- `protect` reads `Authorization: Bearer <token>`, verifies the JWT with `JWT_SECRET`, loads the Mongoose user, and sets `req.user`.
- Mongoose models live in `server/src/models/`. Persisted career, roadmap, assessment, resume, portfolio, chat, and user state should follow the existing model/controller/service split rather than adding database logic to route files.
- AI prompt and response handling belongs in `server/src/services/`. The career matcher requires a valid JSON array and has explicit extraction/fallback behavior; preserve output-shape validation when changing Gemini prompts.
- Career matching creates or reuses `Career` documents, stores `SkillAssessment` matches as career IDs plus scores, and computes skill gaps against normalized `user.currentSkills`.
- `ChatHistory` supplies prior mentor messages; mentor responses also incorporate the current user, roadmap, and assessment context.

## Security requirements

- Treat authentication and authorization separately: verify JWTs through the existing middleware, and enforce ownership/role checks for every user-specific resource. Never trust a client-supplied user ID to establish ownership.
- Preserve password hashing for registration and password changes. Password-reset flows must use expiring, single-use credentials, invalidate reset state after success, and avoid revealing whether an account exists.
- OTPs must expire, be invalidated after successful use, and not be reusable. Preserve attempt/rate limits and avoid logging OTPs, reset tokens, passwords, or authorization headers.
- Scope MongoDB reads and writes to the authenticated user for private data; review every query and update when changing controllers or services.
- Validate and constrain request data at the API boundary, reusing existing validators such as Zod where applicable. Return safe client errors without stack traces, secrets, database details, or other internal implementation information.
- Keep secrets in environment configuration, never source, logs, client bundles, tests, or documentation. Anything exposed through a `VITE_` variable is public; do not put server/API secrets there. Never commit credentials or production secrets.

## Client conventions

- Use React function components and the existing page/layout/component hierarchy.
- Register client routes in `client/src/routes/AppRoutes.jsx`. Wrap authenticated pages with `ProtectedRoute`.
- API calls go through `client/src/services/api.js`, which supplies the bearer token and redirects on 401 responses. Feature service modules should call this shared Axios instance rather than creating separate clients.
- Authentication state and token persistence are centralized in `client/src/store/authStore.js`; tokens and user data live in `localStorage`.
- Dashboard pages are composed through `DashboardLayout` and normally use the sidebar navigation.
- Styling is Tailwind utility-based, with additional global rules in `src/index.css`; keep responsive behavior consistent with existing `sm`/`lg` breakpoints.

## Change and documentation workflow

- Inspect the relevant implementation and its callers before modifying it. Make incremental changes that preserve existing functionality and the client/server contracts.
- Follow the existing architecture; avoid unnecessary dependencies, broad rewrites, and unrelated changes. Independently inspect and verify AI-generated changes rather than assuming generated code is correct.
- Explain the files changed in the handoff and run relevant configured tests/builds after modifications. Report only checks actually run and their actual results.
- Keep `README.md` aligned with real setup, commands, and behavior. Maintain `PROJECT_AUDIT.md`, `TESTING.md`, and `docs/CODE0_DEVELOPMENT_LOG.md` as project records; create or update them when the relevant audit, testing, or Code0 work is performed, and record only actual findings and outcomes.
- Never invent Code0 usage, commands, or test results. Document Code0 only when it was actually used, and distinguish unrun checks from passing checks.

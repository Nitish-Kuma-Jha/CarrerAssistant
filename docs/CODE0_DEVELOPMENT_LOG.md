# Code0 Development Log

## Activity 1 — Secure portfolio updates

**Date:** 2026-12-25

### Prompt

> I want to fix the first security issue identified in my CareerMinds MERN project.
>
> The audit found that `server/src/services/portfolioService.js` passes the entire request body to `Portfolio.findOneAndUpdate()`. This could allow users to modify protected fields, including the portfolio owner.
>
> Please:
> 1. Inspect the portfolio model, service, controller, and routes.
> 2. Identify all portfolio update operations.
> 3. Allow only explicitly permitted portfolio fields to be updated.
> 4. Ensure portfolio ownership always comes from the authenticated user's ID.
> 5. Prevent users from changing the owner reference or protected fields.
> 6. Validate incoming data.
> 7. Preserve all existing portfolio functionality.
> 8. Add focused tests if a test framework is available.
> 9. Run relevant checks and show the actual results.
>
> Do not rewrite the application or modify unrelated features.
>
> At the end, list the files inspected, files changed, security improvements, tests performed, and any remaining issues.

### Follow-up prompt

> Before finishing Activity 1, please show me:
>
> 1. The complete updated `portfolioService.js`.
> 2. The portfolio controller and route changes that apply the Zod validation.
> 3. The three tests that passed, including their file names and what each test verifies.
> 4. Confirm that a user cannot update another user's portfolio by submitting a different owner ID.
> 5. Confirm that invalid fields and malformed portfolio data are rejected.
> 6. Run the relevant lint/build checks if configured.
>
> Do not claim database integration coverage because those tests have not been run.
>
> Update `docs/CODE0_DEVELOPMENT_LOG.md` with this actual activity, including the prompt, files changed, test results, and remaining limitations.

### Changes made

- Added a strict Zod allowlist for portfolio updates: `bio`, `headline`, `socialLinks`, `layoutConfig`, `showRoadmap`, `showSkills`, `featuredProjects`, and `customSections`.
- The service validates before updating, scopes the query to the authenticated user's ID, sets that ID on upsert insertion, uses `$set` only for validated editable fields, and enables Mongoose update validators.
- The controller returns HTTP 400 for Zod validation errors. The existing route remains protected by `protect` and routes `PUT /api/portfolio` to that controller; no route change was needed.
- Added focused Node.js built-in test-runner coverage, configured `npm test`, and updated `TESTING.md`.

### Files changed

- `server/src/validators/portfolioValidator.js` (added)
- `server/src/services/portfolioService.js`
- `server/src/controllers/portfolioController.js`
- `server/tests/portfolioService.test.js` (added)
- `server/package.json`
- `TESTING.md`
- `docs/CODE0_DEVELOPMENT_LOG.md` (this log)

### Test results

Command: `npm test` from `server` on 2026-12-25.

- **3 passed, 0 failed.**
- `server/tests/portfolioService.test.js` — “updates validated portfolio fields only for the authenticated user”: verifies allowed portfolio data is passed as `$set`, the query and upsert owner use the authenticated user's ID, and update validators are enabled.
- `server/tests/portfolioService.test.js` — “rejects owner, protected, unknown, and malformed values before updating”: verifies owner/timestamp fields, Mongo operators, unknown nested keys, invalid types, and malformed project IDs are rejected without a database update.
- `server/tests/portfolioService.test.js` — “returns a client error for invalid portfolio updates”: verifies invalid request data receives HTTP 400.

The backend has no configured lint or build script (`npm run` lists only test, start, dev, and seed). No database-backed integration test was run.

### Remaining limitations

- Tests stub the Mongoose update call; actual MongoDB behavior and cross-user integration isolation were not exercised.
- Backend dependency installation reported 21 dependency vulnerabilities (3 critical, 9 high, 3 moderate, 6 low); dependency versions were not changed as part of this activity.

## Activity 2 — Authentication and password recovery security

**Date:** 2026-12-25

### Prompt

> CareerMinds – Code0 Activity 2: Authentication and Password Recovery Security.
>
> Review the authentication implementation identified in PROJECT_AUDIT.md.
>
> The audit identified:
> 1. OTPs generated using Math.random().
> 2. OTPs stored directly in the user document.
> 3. Forgot-password and resend-OTP endpoints reveal whether an email exists.
> 4. Authentication endpoints need stronger per-account attempt and issuance controls.
>
> Please inspect the existing authentication controllers, services, models, validators, and routes before making changes.
>
> Implement these improvements:
> - Use Node.js crypto-secure random generation for OTPs.
> - Store OTP verifiers securely where compatible with the existing authentication flow.
> - Return non-enumerating responses for password recovery.
> - Add appropriate OTP expiry and attempt limits.
> - Preserve existing registration, email verification, login, and password-reset functionality.
> - Avoid breaking the existing frontend API contract.
> - Add focused automated tests for OTP generation, expiry, invalid attempts, and account enumeration protection.
> - Run the relevant tests and report actual results.
>
> Update TESTING.md and docs/CODE0_DEVELOPMENT_LOG.md with actual work performed.
>
> Do not rewrite the authentication system or modify unrelated features. Explain any compatibility concerns before making breaking changes.

### Additional user-directed constraints

> Use only my local CareerMinds project. Do not target or use any public GitHub repository.
>
> Inspect the project for references to Aman, Raj Wadhwa, Rajwadhwa010, and amalkrishnanka. Remove or replace unrelated personal names, usernames, author credits, repository links, and references belonging to other people. Use my own project identity, CareerMinds, consistently.
>
> Do not remove legitimate third-party copyright notices or license attributions; do not change application functionality; do not delete or overwrite Git history; show identity-related changes before applying them; do not invent my name, GitHub username, or repository URL. Use placeholders where details are unknown.
>
> Use a dedicated `OTP_SECRET` environment variable for HMAC-SHA-256 OTP verification instead of `JWT_SECRET`. Add it to `.env.example` and document secure configuration. Never expose it to the frontend or commit actual secret values. Preserve the existing footer copyright statement until ownership is confirmed. The README clone URL may be replaced with a placeholder.

### Approved scope and identity cleanup

- Implemented only in the local checked-out `CarrerAssistant-main` project; no public GitHub repository was used.
- The user specified a dedicated server-side `OTP_SECRET` for HMAC-SHA-256 OTP verification and approved adding an empty placeholder to `server/.env.example`, with secure setup documented. No actual secret was added.
- The user directed that `client/src/components/Footer.jsx` and its copyright statement remain unchanged.
- The user approved replacing the README clone URL with placeholders and directed that the footer attribution remain unchanged.
- The requested names `Aman`, `Raj Wadhwa`, `Rajwadhwa010`, and `amalkrishnanka` had no matches in the scanned first-party source, project docs, manifests, or configuration. The README's old clone owner/path was replaced with the approved placeholders; no personal username or repository URL was invented.

### Changes made

- Replaced `Math.random()` OTP generation with `crypto.randomInt()` and store new OTPs as HMAC-SHA-256 verifiers keyed by `OTP_SECRET`, bound to purpose and normalized email.
- Added expiry checks, atomic per-account attempt increments capped at five, a shared atomic 60-second issuance cooldown and maximum three resend/recovery issuances per hour, while retaining the existing IP-level auth limiter.
- Forgot-password and resend-OTP retain their routes and response object shape but return one generic HTTP 200 message for unknown, verified/ineligible, and throttled accounts.
- Kept valid unexpired legacy plaintext OTP records usable until their existing expiry; legacy values are cleared when replaced or consumed. Missing/expired legacy expiries are rejected. New issuance never persists plaintext OTPs.
- Added input validation for registration, login, OTP verification, resend, recovery, and reset operations. The frontend routes and request fields were not changed.
- Fixed `asyncHandler` to return its promise, allowing async controller completion/rejection to be awaited and reliably tested.
- Added secure `OTP_SECRET` setup instructions and replaced the unconfirmed README clone URL/directory with placeholders. The footer copyright was not edited.
- Passed `OTP_SECRET` through Docker Compose to the backend only; documented that Compose obtains it from the project-root `.env` or process environment.

### Files changed

- `server/.env.example` (added, empty OTP_SECRET placeholder only)
- `docker-compose.yml`
- `server/src/utils/otpSecurity.js` (added)
- `server/src/services/authOtpService.js` (added)
- `server/src/models/User.js`
- `server/src/controllers/authController.js`
- `server/src/validators/authValidator.js`
- `server/src/utils/asyncHandler.js`
- `server/tests/authOtpSecurity.test.js` (added)
- `README.md`
- `TESTING.md`
- `docs/CODE0_DEVELOPMENT_LOG.md`

### Test results

Command: `Set-Location .\\CarrerAssistant-main\\server; npm test` from the checked-out project root on 2026-12-25.

- Final run: **10 tests passed, 0 failed**.
- `server/tests/authOtpSecurity.test.js` — “generates six-digit OTPs and stores only purpose- and account-bound verifiers”: checks six-digit code shape, keyed verifier storage semantics, and that verifier matching is bound to the purpose and account.
- `server/tests/authOtpSecurity.test.js` — “rejects expired OTPs and legacy OTPs without a valid expiry”: checks expiry boundary, missing/expired legacy expiry rejection, and valid unexpired legacy compatibility.
- `server/tests/authOtpSecurity.test.js` — “atomically counts invalid OTP attempts and refuses attempts after the limit”: checks atomic increments and lockout after five attempts.
- `server/tests/authOtpSecurity.test.js` — “enforces per-account issuance cooldown and hourly limits”: checks the 60-second cooldown and three-per-hour limit policy.
- `server/tests/authOtpSecurity.test.js` — “applies atomic cooldown and issuance limits across OTP purposes”: checks the Mongo update filter/pipeline shares account issuance state between verification and password-reset OTPs.
- `server/tests/authOtpSecurity.test.js` — “forgot-password and resend return the same response for absent and ineligible accounts”: checks HTTP 200 and identical generic response bodies for absent and verified/ineligible accounts.
- `server/tests/authOtpSecurity.test.js` — “throttled recovery requests retain the same generic response”: checks HTTP 200 and the same generic response when an existing account's issuance is throttled.
- The three portfolio regression tests in `server/tests/portfolioService.test.js` also passed in the full run.

The first test run reported 8 passing and 1 failing test while the throttled controller response was being checked. That exposed that `asyncHandler` did not return its wrapped promise, so awaiting controller handlers could finish before their asynchronous work. The wrapper was corrected to return the promise; the final full run passed all 10 tests, including the throttled recovery response regression.

### Remaining limitations and compatibility notes

- `OTP_SECRET` must be configured in the server environment with at least 32 bytes before OTP issuance/verification using newly issued codes. This is a deployment prerequisite; the value is intentionally not committed. Secret rotation invalidates outstanding keyed OTP verifiers.
- Existing legacy OTPs remain valid only until their recorded expiry; no-expiry legacy values fail closed. No migration of existing database records was run.
- Tests use Node's built-in runner and mock/stub Mongoose operations; no live MongoDB or end-to-end email integration coverage was run.
- `server/package.json` has no lint or build script; those checks are not configured.
- Docker Compose configuration was updated to forward the required secret, but no Compose validation/startup command was run in this task.
- The project-wide dependency vulnerabilities noted in Activity 1 were not addressed by this scoped change.

## Activity 3 — AI data privacy and secure error handling

**Date:** 2026-12-25

### Prompt

> CareerMinds – Code0 Activity 3: AI Data Privacy and Secure Error Handling.
>
> Review the findings in `PROJECT_AUDIT.md` concerning sensitive AI logging and API error handling.
>
> Work exclusively in my local CareerMinds project. Do not use or clone any public GitHub repository.
>
> Inspect the AI service implementation and related logging, AI controllers and routes, global error middleware, controllers that return raw error messages, and existing tests/error-response conventions. Identify where personal information, user profiles, mentor conversations, prompts, system context, or generated AI responses may be written to logs.
>
> Plan to remove or redact sensitive AI content from production logs; keep request identifiers, operation names, and safe error codes; prevent API errors from exposing internals; preserve status codes and frontend response contracts where possible; keep useful server diagnostics without logging secrets or private conversations; add focused redaction and safe-error tests; and update `TESTING.md` and `docs/CODE0_DEVELOPMENT_LOG.md`.
>
> Do not rewrite the AI service or error architecture, change AI functionality/prompts/models or frontend behavior unnecessarily, modify unrelated features, add unnecessary dependencies, remove copyright/license notices, or expose environment secrets to the frontend. Explain compatibility concerns before proposing breaking changes.
>
> First inspect the project and present a detailed plan listing files, changes, risks, and tests. Do not edit files until explicit approval.

### Inspection findings

- `server/src/services/aiService.js` logged full system prompts, message history, and generated AI text.
- `careerMatchingService.js` logged custom user prompts under `DEBUG`; AI services and chat/roadmap controllers logged raw error messages or error objects.
- User profile/context content enters AI prompts through chat, career recommendations, roadmap, and resume generation.
- The global error middleware logged full stacks and returned raw messages. Portfolio, resume, and profile catches also returned raw 500 messages. The user-controller error path set response statuses before throwing, but the prior middleware did not reliably preserve them.
- `sendEmail.js` logged raw mail-provider responses/errors, `config/db.js` logged raw connection errors, and development Morgan logs included the URL/query string.
- Existing client callers consume the `message` field. Existing backend tests use `node:test` through `npm test`; no lint/build script is configured.

### Changes made

- Added server-generated request IDs and an `X-Request-ID` response header; CORS exposes that header. Development request logs now omit URLs and query strings.
- Added structured safe logging that retains operation, request ID, error name/code, and stack frames without the exception message. AI request/completion logs contain only event/operation/request ID.
- Removed AI prompts, user context, chat history, and generated responses from logs, including the debug custom-prompt log. Threaded request IDs and static operation names through the chat, career, assessment, roadmap, and resume AI paths.
- Replaced raw AI, email, database, and controller error logging with safe diagnostics. Email-provider response text and database connection host/error text are no longer logged.
- Global unexpected errors now retain valid status codes but return a generic message; explicitly marked safe application errors keep their public message. Raw 500 catches in portfolio, resume, and profile handlers now return generic messages. Portfolio validation errors retain the response's `errors` field but omit echoed input data.
- Preserved AI prompts, model selection, generated output, chat and roadmap fallback behavior, frontend payloads, and copyright/license notices.
- No dependencies were added.

### Files changed

- `server/src/middlewares/requestIdMiddleware.js` (added)
- `server/src/utils/safeLogger.js` (added)
- `server/tests/privacyErrorHandling.test.js` (added)
- `server/src/app.js`
- `server/src/middlewares/errorMiddleware.js`
- `server/src/services/aiService.js`
- `server/src/services/careerMatchingService.js`
- `server/src/services/roadmapService.js`
- `server/src/services/resumeService.js`
- `server/src/controllers/chatController.js`
- `server/src/controllers/careerController.js`
- `server/src/controllers/assessmentController.js`
- `server/src/controllers/roadmapController.js`
- `server/src/controllers/resumeController.js`
- `server/src/controllers/portfolioController.js`
- `server/src/controllers/userController.js`
- `server/src/controllers/authController.js`
- `server/src/utils/sendEmail.js`
- `server/src/config/db.js`
- `TESTING.md`
- `docs/CODE0_DEVELOPMENT_LOG.md`

### Test results

Command: `Set-Location .\\CarrerAssistant-main\\server; npm test` from the checked-out repository root on 2026-12-25.

- Final run: **15 tests passed, 0 failed**.
- `server/tests/privacyErrorHandling.test.js` — “safe error logs keep correlation and diagnostics but omit private error text”: checks operation/request ID/error code remain while a sentinel conversation, password, token, and OTP do not.
- `server/tests/privacyErrorHandling.test.js` — “AI operation logs contain only event, operation, and request ID”: checks the structured AI log shape contains no prompt/reply fields.
- `server/tests/privacyErrorHandling.test.js` — “request ID middleware attaches a server-generated ID to request and response”: checks request correlation and response header.
- `server/tests/privacyErrorHandling.test.js` — “unexpected server errors return a generic message and retain safe diagnostics”: checks 500 response does not reveal the database-like exception text.
- `server/tests/privacyErrorHandling.test.js` — “explicit public client errors preserve their status and message”: checks a known 401 response contract is retained.
- The seven Activity 2 auth OTP tests and three Activity 1 portfolio tests also passed in the full run.

### Remaining limitations

- No live MongoDB, AI provider, or email-provider integration tests were run. Logging behavior was tested with local unit tests and manually inspected call sites.
- `server/package.json` has no configured lint or build script; neither was run. Docker startup/Compose validation was not part of this activity.
- Safe diagnostics intentionally omit raw exception messages; stack frames, operation names, request IDs, and safe error codes remain for server-side triage.

## Activity 4 — Docker, environment configuration, and startup reliability

**Date:** 2026-12-25

### Prompt

> Review the local CareerMinds server startup, database connection, environment samples, Docker Compose, frontend API URL, client Dockerfile/Nginx configuration, and setup documentation. Load configuration before environment-dependent modules, wait for MongoDB before listening, handle startup failure and shutdown safely, align local and Docker API routing and environment variable names, preserve server-only secrets including `OTP_SECRET`, add focused tests where practical, and update `README.md`, `TESTING.md`, and this log. Keep the scope focused, preserve functionality and copyright/license notices, and do not claim unrun Docker integration.

### Changes made

- Added dotenv-first dynamic app loading so `ALLOWED_ORIGINS` is available before the Express app is initialized.
- Server startup now awaits MongoDB connection before opening the HTTP listener. Startup failures set a failing process exit code and use safe diagnostics; `SIGINT`/`SIGTERM` close the listener and MongoDB connection.
- Changed the database helper to propagate connection failures and expose a disconnect helper. Updated the seed script to retain its failure behavior while avoiding raw database exception text in logs.
- Made the client use relative `/api` by default, added the Vite development proxy to backend port 5000, and configured the client Docker build's public API base as `/api`.
- Updated Compose to pass `GOOGLE_GENERATIVE_AI_API_KEY` and `ALLOWED_ORIGINS` instead of the mismatched names, keep `OTP_SECRET` backend-only, and wait on MongoDB/backend health checks. The Nginx `/api/` proxy remains the Docker browser route.
- Expanded `server/.env.example` with local-development variables and added a root `.env.example` for Compose placeholders. No real secret values were added; the ignored `server/.env` was not edited.
- Updated setup instructions, repository configuration notes, testing guidance, and this activity log. No application API route or frontend response contract changed.

### Files changed

- `.env.example` (added, Compose placeholders only)
- `.github/copilot-instructions.md`
- `README.md`
- `TESTING.md`
- `client/Dockerfile`
- `client/src/services/api.js`
- `client/vite.config.js`
- `docker-compose.yml`
- `server/.env.example`
- `server/scripts/seedCareers.js`
- `server/server.js`
- `server/src/config/db.js`
- `server/src/config/loadApp.js` (added)
- `server/src/utils/serverStartup.js` (added)
- `server/tests/serverStartup.test.js` (added)
- `docs/CODE0_DEVELOPMENT_LOG.md`

### Test results

- `Set-Location .\\CarrerAssistant-main\\server; npm test` — **18 passed, 0 failed**. The three new tests in `server/tests/serverStartup.test.js` verify dotenv is loaded before CORS configuration is read, the server listens only after database initialization and shuts down cleanly, and database failure does not start a listener.
- `Set-Location .\\CarrerAssistant-main\\client; npm run build` — **passed** in 9.47 seconds. Vite reported the existing mixed static/dynamic import warning for `src/services/api.js` and an existing 680 kB minified JavaScript chunk warning.
- `docker compose --env-file .\\CarrerAssistant-main\\.env.example -f .\\CarrerAssistant-main\\docker-compose.yml config --quiet` — **passed** with exit code 0 using the non-secret sample. Compose warned that the top-level `version` attribute is obsolete.
- Backend lint and a frontend test runner are not configured. No live Docker startup, MongoDB, SMTP, or AI provider integration test was run.

### Remaining limitations

- Compose was syntax-validated only; the containers and health-check behavior were not exercised against a running Docker stack or MongoDB.
- Client routing was verified by build/configuration, not by a browser-to-Nginx integration test.
- The Compose CLI still reports the pre-existing obsolete `version` field warning. The client build retains its mixed-import and large-chunk warnings.

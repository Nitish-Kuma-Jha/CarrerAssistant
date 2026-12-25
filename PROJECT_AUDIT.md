# CareerMinds Technical Audit

**Date:** 2026-12-25  
**Scope:** Read-only review of the client, API, authentication/data flows, dependency locks, and Docker configuration. No application source files were changed.

## Findings

### High: Portfolio updates accept caller-controlled document fields

`server/src/services/portfolioService.js` passes the complete request body to `Portfolio.findOneAndUpdate()` while upserting a record. The route is authenticated, but arbitrary schema fields—including the `user` owner reference—are not allowlisted. Restrict updates to explicitly editable portfolio fields and validate their shapes; keep ownership server-controlled.

### Critical/high: Locked dependencies have unresolved advisories

`npm audit --omit=dev` reports **21 server runtime vulnerabilities** (3 critical, 9 high, 3 moderate, 6 low), including advisories in the MongoDB driver/Mongoose dependency tree and `proxy-addr`. The client runtime audit reports **8 vulnerabilities** (7 high, 1 moderate), including Axios and React Router. The client install audit reported 15 total vulnerabilities including development dependencies. Review and update locked versions deliberately; Nodemailer's reported remediation requires a major-version change.

### High: AI requests and replies are logged with user data

`server/src/services/aiService.js` logs the full system context, message history, and generated response. These payloads can contain profile information and private mentor conversations. Remove payload logging or replace it with minimal, redacted operational metadata.

### Medium: Docker API and provider configuration do not align

The client defaults to `http://localhost:2000/api` in `client/src/services/api.js`; the Compose backend listens on port `5000`, while Nginx proxies `/api/` to that backend. The frontend image does not set a Vite API base URL at build time, so the Docker-served browser client does not use the Nginx proxy by default. Also, Compose supplies `GEMINI_API_KEY` and `CLIENT_URL`, while the Google AI SDK uses `GOOGLE_GENERATIVE_AI_API_KEY` and the API reads `ALLOWED_ORIGINS`. Align the build-time API base URL and environment names across Compose, app configuration, and documentation.

### Medium: Authentication recovery leaks account existence and uses weak OTP generation

Registration and password-reset OTPs are six-digit values generated with `Math.random()` and stored directly on the user document. Password-reset OTPs expire after ten minutes and are cleared after successful use; resend replaces the previous verification OTP. Auth endpoints have a shared per-IP rate limit, but forgot-password and resend-OTP return `404` for unknown emails, enabling account enumeration. Use a cryptographically secure generator, store only a verifier where practical, enforce per-account attempt/issuance limits, and return a non-enumerating recovery response.

### Medium: Error responses can expose internal details

`server/src/middlewares/errorMiddleware.js` returns `err.message` for unhandled failures, and portfolio/resume/profile controllers also return caught error messages with status `500`. Database and validation errors can therefore reveal implementation details. Keep detailed errors in server-side logs and return a generic message for unexpected failures.

### Medium: Local dotenv CORS configuration is read before dotenv is loaded

`server/server.js` calls `dotenv.config()` after its static import of `src/app.js`; `app.js` reads `ALLOWED_ORIGINS` during module initialization. Values present only in `server/.env` may not affect the CORS allowlist. Load configuration before importing the app or defer environment-dependent setup until startup.

### Low: Database connection is not awaited before serving requests

`server/server.js` starts listening immediately after calling `connectDB()` without awaiting it. Requests can arrive before MongoDB is ready. Await successful connection before listening and expose readiness separately if deployment health checks need it.

## Existing protections observed

- Protected API routes use bearer JWT verification, with passwords excluded when the authenticated user is loaded.
- Registration and password changes hash passwords with bcrypt.
- User-owned assessment, roadmap, chat, resume, and portfolio lookups generally use the authenticated user's ID.
- The server configures Helmet and rate limits authentication endpoints.

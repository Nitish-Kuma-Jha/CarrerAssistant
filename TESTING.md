# Testing and Validation

## Current test infrastructure

- The backend uses Node's built-in test runner. Run all backend tests with `npm test` from `server`; focused tests are in `server/tests/`.
- Run the startup-focused tests with `node --test tests/serverStartup.test.js` from `server`.
- No frontend test runner or lint script is configured.
- For database-backed API coverage, use a dedicated test MongoDB database/instance, isolated from developer and production data.

## Server OTP secret

Configure `OTP_SECRET` in the server's private environment before using
registration, email verification, resend, or password-reset OTP flows. Generate
at least 32 random bytes, for example:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Keep the generated value server-side and out of source control; never expose it
through client environment variables or frontend bundles. `server/.env.example`
contains empty placeholders, not usable secrets. Rotating the secret
invalidates OTPs issued before the rotation. Docker Compose reads `OTP_SECRET`
from the project-root `.env` file or process environment and passes it to the
backend container only. The root `.env.example` is a Compose template; replace
its secret placeholders before starting containers.

## Local API and Docker configuration

- The client defaults to the relative `/api` path. Vite proxies it to
  `http://localhost:5000` in local development; the Docker-built client uses
  the same path through the existing Nginx `/api/` proxy.
- Compose passes `GOOGLE_GENERATIVE_AI_API_KEY` and `ALLOWED_ORIGINS` to the
  backend. `VITE_API_BASE_URL` is a public build-time setting and must never
  contain server credentials.
- Backend startup loads dotenv before importing the Express app and waits for
  MongoDB before listening. `SIGINT` and `SIGTERM` close the HTTP listener and
  database connection.

## Activity 4 checks run on 2026-12-25

| Check | Result |
|---|---|
| Backend tests (`npm test`, `server/`) | Passed: 18 tests, 0 failures, including environment-before-app configuration, database-before-listen/shutdown, and no-listener-on-database-failure cases. |
| Client production build (`npm run build`, `client/`) | Passed. Vite reported the existing mixed static/dynamic import warning for `src/services/api.js` and a 680 kB minified JavaScript chunk. |
| Docker Compose syntax (`docker compose --env-file .\CarrerAssistant-main\.env.example -f .\CarrerAssistant-main\docker-compose.yml config --quiet`) | Passed with exit code 0 using the non-secret sample environment; Compose warned that the existing top-level `version` attribute is obsolete. |
| Docker startup / database integration | Not run. Compose configuration validation does not start containers or verify live MongoDB/network behavior. |
| Lint | Not configured in the client or server package manifests; not run. |

## Checks run on 2026-12-25

| Check | Result |
|---|---|
| Client dependency install (`npm ci`) | Passed. npm reported 15 vulnerabilities across installed dependencies (1 low, 4 moderate, 9 high, 1 critical). |
| Client production build (`npm run build`) | Passed. Vite reported a mixed static/dynamic import warning for `src/services/api.js` and a 680 kB minified JavaScript chunk. |
| Client runtime dependency audit (`npm audit --omit=dev`) | Reported 8 vulnerabilities: 7 high and 1 moderate. |
| Server runtime dependency audit (`npm audit --omit=dev`) | Reported 21 vulnerabilities: 3 critical, 9 high, 3 moderate, 6 low. |
| Docker Compose configuration (`docker compose ... config --quiet`) | Passed syntax validation. Compose warned that required environment values were unset and that the top-level `version` attribute is obsolete. |
| Docker startup/integration | Not run; Compose configuration reported unset runtime environment values. |
| Backend tests (`npm test`, Activity 3) | Passed: 15 tests, 0 failures (5 privacy/error tests, 7 OTP tests, and 3 portfolio tests). No database-backed or provider integration coverage. |
| Backend lint/build | Not configured in `server/package.json`; not run. |

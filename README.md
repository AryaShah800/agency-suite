# Freelance Agency Suite — Client Management & Ops Platform

[![CI](https://github.com/AryaShah800/agency-suite/actions/workflows/ci-cd.yml/badge.svg)](https://github.com/AryaShah800/agency-suite/actions/workflows/ci-cd.yml)

**[Live recruiter demo](https://freelance-agency-demo-tau.vercel.app)** (press *Try the recruiter demo*; shared synthetic workspace on in-memory H2, API on Render's free tier, so the first request can take up to a minute) · Java 21 · Spring Boot · React · PostgreSQL

A full-stack agency management suite: CRM pipeline, project/task tracking with
live comments, GST-compliant invoicing with a Razorpay checkout, AI-drafted
proposals, and a token-based public client portal for reviewing proposals,
recording acceptance, and creating projects with milestone invoices.

Designed for freelance agencies to manage client relationships, delivery,
proposals, and billing in one workspace.

The [contract-drafting evaluation](docs/CONTRACT_EVALUATION.md) compares versioned prompts on 30 synthetic cases each: v2 has 30/30 structural and clause coverage and 18/30 passing every strict check. Generated drafts that omit supplied commercial facts are rejected in favor of an explicitly labeled local template. See [measured results](eval/REPORT.md); these checks do not establish legal adequacy.

## Screenshots

![Demo tour: dashboard, CRM, projects, task board, invoices, proposals](docs/screenshots/demo-tour.gif)

| Dashboard | Invoices on mobile |
| --- | --- |
| ![Dashboard](docs/screenshots/dashboard-desktop.png) | ![Invoice cards on mobile](docs/screenshots/invoices-mobile.png) |

## Stack

**Backend** — Java 21, Spring Boot 4, Spring Security (JWT with server-side revocation), Spring
Data JPA, PostgreSQL (H2 in-memory for local dev), STOMP over WebSocket
(SockJS) for live comments, OpenPDF for invoice and proposal-acceptance PDFs.

**Frontend** — React 18 + Vite 7, Tailwind CSS 4, `@stomp/stompjs` for
the live comment feed, Razorpay Checkout.js.

## Features

- **CRM pipeline** — clients tracked through deal stages (Lead → Contacted →
  Proposal Sent → Won/Lost).
- **Projects & tasks** — Kanban-style task board that updates live, with persisted
  comments broadcast over WebSocket to the agency team (owner, admins, members)
  viewing the same project. Clients are kept off these feeds because they can
  include internal-only tasks; subscriptions are deny-by-default.
- **GST invoicing** — CGST/SGST/IGST-aware invoices, rendered as downloadable
  PDFs.
- **Online payments** — Razorpay Checkout for client-side payment, backed by a
  **server-to-server webhook** (`payment.captured`) as the source of truth, so
  a payment is reconciled even if the browser tab closes before the client
  gets a chance to confirm it.
- **AI proposal drafting** — Gemini-drafted proposal sections from a scope,
  budget, and timeline brief (agency-side, authenticated).
- **Public client portal** — a tokenized, unauthenticated link where a client
  can review a proposal, record acceptance with their typed name and email,
  and convert it into a project with invoices matching the agreed payment
  milestones.
- **Audit trail** — every sensitive action (proposal viewed/accepted, project
  converted, etc.) is logged per-agency.

## Getting started

### Prerequisites

- Java 21+, Maven
- Node.js 20.19+ or 22.12+
- (Optional) A Google AI Studio key, Razorpay test keys — the app runs fine
  without either; those features just report "not configured" until you add
  them.

### Backend

#### Windows PowerShell

```bash
cd backend
Copy-Item .env.example .env
# Set JWT_SECRET in backend/.env to a private value of at least 32 characters.
.\run-dev.ps1
```

The Windows launcher reads `backend/.env` and always uses disposable in-memory
H2, even if the file contains staging database settings.

#### macOS or Linux

```bash
cd backend
export JWT_SECRET="$(openssl rand -hex 32)"
mvn spring-boot:run -Dspring-boot.run.profiles=dev
```

The backend runs on `http://localhost:8080` with an in-memory H2 database
when run with the `dev` profile. On first run it seeds a demo agency,
users, clients, projects, and a signable demo proposal.

**Local development login:** `owner@agency.com` / `password123`. The dev profile
seeds sample accounts and must never be used with production data.

### Public recruiter demo without provider keys

For a recruiter walkthrough, deploy a separate backend with
`SPRING_PROFILES_ACTIVE=demo` and a separate frontend build with
`VITE_DEMO_ACCESS_ENABLED=true`. The demo backend uses disposable in-memory H2,
synthetic sample records, a local proposal template instead of Gemini, and no
Resend or Razorpay credentials. The login page exposes a public demo button, so
the demo account is intentionally shared. The workspace is writable and changes
can be seen by other visitors until the demo service restarts; never enter real
client data. Email flows and real online payments are unavailable in this mode.

Use these public demo credentials only on that isolated demo backend:
`demo@agency.test` / `DemoAccess2026!`.

The demo workspace (`DemoWorkspaceSeeder`) is a small fictional agency: 8 clients across every deal stage, 12 projects with margins between 24% and 61% (hard expenses plus logged labour), 36 tasks across all board columns, 22 invoices (paid, sent, overdue and draft; CGST+SGST for same-state clients, IGST otherwise), 4 proposals (one open public link at `/p/demo-proposal-token-2026`) and an activity feed. `DemoWorkspaceSeedTest` asserts these shapes through the HTTP API. Without `CORS_ALLOWED_ORIGINS`, the demo profile accepts localhost on ports 5173-5175 and 3000 only; set the variable (comma-separated origins) for any other frontend host.

For a hosted demo, create a **separate Render Web Service** from the repository
with root directory `backend`, Dockerfile path `backend/Dockerfile`, and set:

- `SPRING_PROFILES_ACTIVE=demo`
- Optionally set `JWT_SECRET` to a random private value of at least 32 characters;
  otherwise the demo backend generates an ephemeral one at startup
- `CORS_ALLOWED_ORIGINS` to the exact HTTPS origin of the separate demo frontend

Do not set `SPRING_DATASOURCE_URL` on this service; demo startup rejects anything
except H2. Do not attach the production Neon database. Then create a separate
Vercel project rooted at `frontend`, pointed at the demo backend. Set
`VITE_API_BASE_URL=https://<demo-backend-host>/api/v1`, leave `VITE_WS_URL` blank
so SockJS derives the demo backend host, and set `VITE_DEMO_ACCESS_ENABLED=true`
plus the demo site's required public metadata. Keep the existing business
frontend and backend deployment on the `prod` profile.

**H2 console:** `http://localhost:8080/h2-console` (JDBC URL
`jdbc:h2:mem:freelancedb`, user `sa`, no password).

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Runs on `http://localhost:5173`.

Or use `run_app.bat` (Windows) to launch both at once.

### Environment variables

See `backend/.env.example` for local development variables and
`DEPLOYMENT.md` for production requirements. Production requires PostgreSQL,
HTTPS frontend origins, a JWT signing secret, and a configured email sender for
public signup verification, invitations, and recovery. New agency owners can
register without a bootstrap or provider API key; provider credentials remain
private backend configuration. Payment and AI integrations are optional.

| Variable | Required? | Purpose |
|---|---|---|
| `JWT_SECRET` | **Yes** | Signs/validates auth tokens. Generate with `openssl rand -hex 32`. |
| `GEMINI_API_KEY` | No | Enables AI proposal drafting. |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` | No | Enables the Razorpay checkout flow. |
| `RAZORPAY_WEBHOOK_SECRET` | Required when either Razorpay key is set | Separate webhook signing secret used to verify captured payments. |
| `CORS_ALLOWED_ORIGINS` | Yes in production | Exact frontend origins allowed to call the API and open a WebSocket. |

### Testing the Razorpay webhook locally

For staging, add your backend's public HTTPS URL ending in
`/api/v1/public/payments/webhook` in the Razorpay Dashboard (test mode), and
subscribe to `payment.captured`. Choose a strong webhook secret in Razorpay and
set the exact same value in `RAZORPAY_WEBHOOK_SECRET`; this is separate from
`RAZORPAY_KEY_SECRET`. For local development, forward port 8080 with the
Razorpay CLI or a public tunnel (e.g. `ngrok http 8080`) and use the tunnel's
HTTPS URL with the same webhook path. Razorpay cannot call `localhost` directly.

## Tests and release checks

```bash
cd backend
mvn test

cd ../frontend
npm ci
npm audit --audit-level=high
npm run build
```

The GitHub Actions workflow runs the backend test suite, checks frontend
dependencies for high severity advisories, and builds the production bundle on
pushes and pull requests to `main` or `master`.

End-to-end (Playwright, 5 specs, runs against the `demo` profile and Vite; also a CI job):

```bash
cd e2e && npm ci && npx playwright install chromium
npx playwright test    # starts the backend (demo profile) and the frontend itself
```

Set `E2E_CHANNEL=msedge` (or `chrome`) to reuse an installed browser.

## Architecture notes

```mermaid
flowchart LR
  Browser["React 18 + Vite SPA (Vercel)"] -- "REST + JWT" --> API["Spring Boot 4 API (Render)"]
  Browser <-- "STOMP over SockJS: live task comments" --> API
  API --> DB[("PostgreSQL / H2 in demo")]
  API -- "proposal drafting" --> Gemini
  Client["Client (public link)"] -- "/p/:token, /portal/share/:token" --> API
  Razorpay -- "payment.captured webhook (HMAC-SHA256)" --> API
  API -- "PDF: invoices, acceptance record" --> Browser
```

- **Auth**: signed JWTs with no server session, but not purely stateless on
  purpose. `JwtAuthenticationFilter` loads the user on each request (one
  primary-key read) and rejects the token if the account is disabled or its
  `tokenVersion` has changed, so logout-everywhere, password resets and
  deactivation take effect immediately instead of when the token expires.
  `JwtChannelInterceptor` does the same on STOMP CONNECT; subscriptions to a
  project's task and comment feeds require the owner, or staff with a task
  assigned on that project.
- **Errors**: missing records, including other tenants' records, return 404
  (`ResourceNotFoundException`); role and ownership failures return 403.
- **Offline time tracking**: a timer run while offline is queued with the
  browser's start and end times and saved through
  `POST /api/v1/time-entries/offline-sessions`, which rejects future, stale
  (over 7 days), over-12-hour and overlapping sessions.
- **Multi-tenancy**: enforced at the service layer — every query that returns
  agency-owned data is scoped by the authenticated user's `agencyId`.
- **Payments**: `PaymentService` verifies Razorpay's HMAC-SHA256 signature
  using a constant-time comparison (`HmacSignatureUtil`), shared between the
  client-triggered `/verify` endpoint and the `/webhook` endpoint, with
  idempotent payment recording so a retried webhook or a webhook + client
  confirmation racing each other can't double-record a payment.
- **Acceptance record**: proposals are persisted (`Proposal` entity). The
  acceptance hash includes the proposal content, signer name, contact email,
  and timestamp. A PDF record is generated at acceptance time.

- **Roles**: each role sees only its own areas. `ApiWorkflowIntegrationTest.eachRoleReachesOnlyItsOwnAreas`
  checks this table against the real API, and the live task feeds over STOMP follow the same rules.

  | Role | Clients & proposals | Projects & tasks | Invoices | Team, settings, audit log |
  |---|---|---|---|---|
  | OWNER | ✓ | ✓ | ✓ | ✓ |
  | ADMIN (sales) | ✓ | — | — | — |
  | MEMBER (staff) | — | assigned work only | — | — |
  | CLIENT | — | own projects, client-visible tasks | own invoices, pay | — |
- **Money**: amounts and hourly rates are `NUMERIC`/`BigDecimal`. One rule, in `LaborCost`, turns
  logged minutes into rupees for profitability, logged value and invoices. Owners set each member's
  hourly rate on the Team page, and time from a member with no rate is never invoiced at a guessed rate.
- **Side effects after commit**: live task/comment broadcasts and account emails go through
  `AfterCommit`, so clients never see a change that rolled back, and no row lock is held while
  the email provider responds.
- **Paging**: the audit log is paged (`?page=&size=`, max 100 per request, `PageResponse`).
- **Rate limits**: the public portal (20/min per IP) and sign-up (10/hour per IP) use
  `FixedWindowRateLimiter`, which stores each window's start time, so a steady client gets a fresh
  window instead of being locked out for good.

## Launch scope and limitations

Review these product limitations before selling or onboarding an agency:
- The public portal records a typed name, contact email, timestamp, and a
  content-bound SHA-256 audit hash. It does not verify signer identity or
  provide a legally certified signature workflow. Do not market it as a
  legally binding e-signature service without jurisdiction-specific review.
- The SPA keeps its JWT in `localStorage`. The API and SPA live on different sites (Render and
  Vercel), so `HttpOnly` cookies would need `SameSite=None` plus CSRF protection. Instead,
  `frontend/vercel.json` sends a Content-Security-Policy that allows scripts only from this
  site, Razorpay and the optional Sentry/Plausible hosts, so injected inline scripts cannot run,
  and all proposal HTML is sanitised before rendering.
- Single-database, single-region; no queueing/retry layer for the Gemini or
  Razorpay API calls beyond what the HTTP client itself does.

## License

MIT. See [LICENSE](LICENSE).

# LendLoop

> Borrow what you need. Lend what you don't.

A neighborhood tool-lending board. Neighbors list tools, request to borrow them for a date range, approve or decline requests, and mark loans returned. Two n8n workflows handle notifications and overdue reminders. Every call between the app and n8n is HMAC-signed.

**Stack:** Next.js 16 (App Router) · Clerk · Convex · n8n (n8n Cloud in production, Docker locally) · TypeScript

## Live demo

**https://lendloop-prateek-mahapatras-projects.vercel.app**

| Piece | Where it runs |
|---|---|
| Frontend | Vercel; each build also deploys the Convex functions (`vercel.json`) |
| Backend and database | Convex production deployment |
| Automations | n8n Cloud: *Loan event notification*, *Overdue reminders* (daily, 09:00 UTC) and *Error handler*, all published |

Sign up with any email to try it: list a tool, request someone else's, then approve, decline or mark returned. Each loan action triggers the n8n workflow, and within a second or two the loan card shows "Notification sent". Delivery uses a mock channel that logs a masked address instead of sending real email. Admin pages need an email in `ADMIN_EMAILS`; ask me if you want access. Authentication uses Clerk development keys, so a small "Development mode" badge appears.

---

## Contents

- [Live demo](#live-demo)
- [Quick start](#quick-start)
- [Environment variables](#environment-variables)
- [Architecture](#architecture)
- [Roles and access control](#roles-and-access-control)
- [Automations](#automations)
- [Security decisions](#security-decisions)
- [Data minimisation](#data-minimisation)
- [Reliability and error handling](#reliability-and-error-handling)
- [Beyond the brief](#beyond-the-brief)
- [Testing it](#testing-it)
- [What I'd change for production](docs/PRODUCTION.md)

---

## Quick start

Prerequisites: Node 20+, Docker, a free [Clerk](https://clerk.com) app and a [Convex](https://convex.dev) account. Convex can also run fully locally with no account (see step 2).

### 1. App

```bash
npm install
cp .env.example .env.local      # then fill in the Clerk keys
# or, without a Clerk account yet: npx clerk@latest init   (writes temporary dev keys)
```

### 2. Convex

```bash
npx convex dev                  # creates a deployment and writes NEXT_PUBLIC_CONVEX_URL to .env.local
# No Convex account? Run fully local instead:
#   CONVEX_AGENT_MODE=anonymous npx convex dev
```

### 3. Clerk → Convex

1. In Clerk, go to **Developer → Integrations → Convex** and switch it on. This makes Clerk's session token carry `"aud": "convex"`. You don't need a JWT template.
2. Under **Sessions → Customize session token**, add the profile claims. Keep the managed `aud` claim:

   ```json
   {
     "name": "{{user.full_name}}",
     "given_name": "{{user.first_name}}",
     "email": "{{user.primary_email_address}}",
     "email_verified": "{{user.email_verified}}"
   }
   ```

   Without these, Convex gets no name or email. Users then show up as "Neighbor", get no notifications, and can't be made admin through `ADMIN_EMAILS`. After changing the claims, sign out and back in to get a new token.
3. Your Clerk **Frontend API URL** (Developer → API keys, e.g. `https://<your-app>.clerk.accounts.dev`) is the issuer. Set the Convex environment (these values live in Convex, not in `.env.local`):

```bash
npx convex env set CLERK_JWT_ISSUER_DOMAIN https://<your-app>.clerk.accounts.dev
npx convex env set ADMIN_EMAILS you@example.com
npx convex env set LENDLOOP_HMAC_SECRET "$(openssl rand -hex 32)"
npx convex env set N8N_LOAN_EVENT_WEBHOOK_URL http://localhost:5678/webhook/lendloop-loan-event
```

> **Convex cloud can't reach `localhost`.** With a cloud deployment, expose n8n through a tunnel (`cloudflared tunnel --url http://localhost:5678` or ngrok) and use that URL. A local Convex backend reaches `localhost:5678` directly.

### 4. n8n

The workflows come in two versions. The only difference is where the Code and HTTP nodes read the HMAC secret and the Convex URL from.

| | Self-hosted (Docker) | n8n Cloud |
|---|---|---|
| Workflow files | `n8n/workflows/*.json` | `n8n/workflows/cloud/*.json` |
| Secret and URL come from | `$env.LENDLOOP_*`, set in `n8n/.env` | `$vars.LENDLOOP_*`, set in **n8n Variables** |
| Why | Env access is turned on in `docker-compose.yml` | n8n Cloud blocks `$env` in Code nodes |
| Convex it can reach | Local backend (via `host.docker.internal`) or cloud | **Cloud deployment only** (`*.convex.site`) |

#### 4a. Self-hosted (Docker)

```bash
cp n8n/.env.example n8n/.env
# set N8N_ENCRYPTION_KEY (openssl rand -hex 32)
# set LENDLOOP_HMAC_SECRET to the SAME value as in Convex:  npx convex env get LENDLOOP_HMAC_SECRET
# set LENDLOOP_CONVEX_SITE_URL to your .convex.site URL (local backend: http://host.docker.internal:3211)

npm run n8n:up
# wait until http://localhost:5678/healthz returns ok, then:
docker compose -f n8n/docker-compose.yml exec n8n n8n import:workflow --separate --input=/workflows
docker compose -f n8n/docker-compose.yml exec n8n n8n publish:workflow --id=lendloopLoanEvt1
docker compose -f n8n/docker-compose.yml exec n8n n8n publish:workflow --id=lendloopOverdue1
docker compose -f n8n/docker-compose.yml restart n8n
```

You can also open http://localhost:5678, create the owner account and import the three JSON files from `n8n/workflows/` through the UI. Then set **Settings → Error workflow** on the two main workflows to "LendLoop – Error handler". The CLI import keeps the workflow IDs, so this link is already set if you used the CLI.

#### 4b. n8n Cloud

1. Deploy Convex to the cloud (`npx convex deploy`, or a cloud dev deployment). n8n Cloud can't reach a backend running on your machine.
2. In n8n, open **Overview → Variables** and create:
   - `LENDLOOP_HMAC_SECRET`: the same value as the Convex env var
   - `LENDLOOP_CONVEX_SITE_URL`: `https://<deployment>.convex.site`
3. Import the three files from `n8n/workflows/cloud/`, using **Workflows → Import from file**.
4. In **Settings → Error workflow** on *Loan event notification* and on *Overdue reminders*, choose *LendLoop – Error handler*. The Cloud files leave this unset because workflow IDs differ between instances.
5. Publish *Loan event notification* and *Overdue reminders*.
6. Point Convex at the Cloud webhook:

```bash
npx convex env set N8N_LOAN_EVENT_WEBHOOK_URL https://<your-instance>.app.n8n.cloud/webhook/lendloop-loan-event
```

> Variables are available on some n8n Cloud plans only. Anyone with access to the instance can read them, and they aren't encrypted at rest the way credentials are. That's acceptable for a demo with a single owner. For production, see [docs/PRODUCTION.md](docs/PRODUCTION.md).

### 5. Run

```bash
npm run dev                     # Next.js + convex dev together
npx convex run seed:demo        # optional demo data (2 neighbors, 3 tools, 1 overdue loan)
npx convex run seed:clear       # remove the demo data again (real users are kept)
```

Open http://localhost:3000.

---

## Environment variables

| Variable | Where | Purpose |
|---|---|---|
| `NEXT_PUBLIC_CONVEX_URL` | `.env.local` | Convex client URL (written by `convex dev`) |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | `.env.local` | Clerk frontend key |
| `CLERK_SECRET_KEY` | `.env.local` | Clerk server key (used by `proxy.ts`) |
| `CLERK_JWT_ISSUER_DOMAIN` | Convex env | Clerk Frontend API URL (the session-token issuer) |
| `ADMIN_EMAILS` | Convex env | Comma-separated verified emails that get `role=admin` |
| `LENDLOOP_HMAC_SECRET` | Convex env **and** `n8n/.env` (self-hosted) or n8n Variables (Cloud) | Shared secret for signing in both directions |
| `N8N_LOAN_EVENT_WEBHOOK_URL` | Convex env | n8n production webhook URL for loan events |
| `N8N_ENCRYPTION_KEY` | `n8n/.env` | Encrypts n8n's stored credentials |
| `LENDLOOP_CONVEX_SITE_URL` | `n8n/.env` (self-hosted) or n8n Variables (Cloud) | Convex HTTP-actions base (`*.convex.site`) |
| `ANTHROPIC_API_KEY` | Convex env (optional) | Turns on the AI listing helper. Without it the button is hidden. |

Nothing secret is committed. `.env*`, `n8n/.env` and `.env.local` are git-ignored. The exported workflows read the secret at runtime, from `$env` when self-hosted or from `$vars` on Cloud, so the JSON contains no secrets.

---

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[Next.js App Router<br/>public page + signed-in views]
  end
  Clerk[(Clerk)]
  subgraph Convex
    Q[queries / mutations<br/>RBAC enforced here]
    A[notify.sendLoanEvent<br/>action, retries w/ backoff]
    H[HTTP actions<br/>/n8n/*  HMAC-verified]
    DB[(users · tools · loans<br/>automationEvents)]
  end
  subgraph n8n
    W1[Loan event notification<br/>webhook → verify → deliver]
    W2[Overdue reminders<br/>daily 09:00 UTC]
    W3[Error handler]
  end

  UI -- sign in --> Clerk
  UI -- JWT --> Q
  Q --> DB
  Q -- scheduler --> A
  A -- signed POST --> W1
  W2 -- signed POST /n8n/overdue-loans --> H
  W2 -- signed POST /n8n/reminders --> H
  W3 -- signed POST /n8n/automation-failures --> H
  H --> DB
```

| Path | What it is |
|---|---|
| `app/page.tsx` | Public landing page. Server-rendered with `fetchQuery`, no auth |
| `app/(app)/*` | Signed-in views: board, my listings, my requests, incoming, admin |
| `proxy.ts` | Clerk middleware (Next 16 name). Redirects signed-out users only. It is **not** the security boundary |
| `convex/schema.ts` | Data model and indexes |
| `convex/lib/auth.ts` | `requireUser` / `requireAdmin`. Every public function starts with one of these |
| `convex/tools.ts`, `convex/loans.ts`, `convex/admin.ts` | Domain functions |
| `convex/notify.ts` | Signed outbound webhook with retry and backoff |
| `convex/http.ts` | Signed inbound endpoints for n8n |
| `convex/automation.ts` | Idempotent event log, overdue query, reminder write-back |
| `convex/lib/hmac.ts` | Signing scheme (Web Crypto, constant-time compare) |
| `n8n/workflows/*.json` | Exported workflows for self-hosted n8n (`$env`, no secrets) |
| `n8n/workflows/cloud/*.json` | The same workflows for n8n Cloud (`$vars`) |
| `scripts/signed-request.mjs` | Sends a signed request the way n8n does, for manual testing |

**Loan lifecycle:** `pending → approved → returned`, or `pending → declined | cancelled`.
- Approving checks for date clashes with other approved loans and automatically declines overlapping pending requests.
- A tool counts as "on loan" while it has an approved loan whose start date has passed and that hasn't been returned.
- A loan is "overdue" when it is approved and its `endDate` is before today.

---

## Roles and access control

Roles are stored on the Convex `users` row. They are **assigned on the server** from `ADMIN_EMAILS`, using Clerk's verified email, each time the user row is synced, so the client can never choose its own role.

| Action | user | admin | Enforced in |
|---|---|---|---|
| See public available-tools list (name, category) | ✓ (signed out too) | ✓ | `tools.listPublic` |
| Browse board, filter by category | ✓ | ✓ | `tools.list` |
| List a tool | ✓ | ✓ | `tools.create` |
| Edit a listing | own only | own only | `tools.update` |
| Remove a listing | own only, if no active loan | **any** | `tools.remove` |
| Request to borrow | not own tool | not own tool | `loans.request` |
| Approve / decline | lender of that tool | lender of that tool | `loans.decide` |
| Cancel a request | borrower, while pending | borrower, while pending | `loans.cancel` |
| Mark returned | lender | lender | `loans.markReturned` |
| View all loans | ✗ | ✓ | `loans.all` |
| Mark "Trusted Lender" | ✗ | ✓ | `admin.setTrustedLender` |
| View automation failures | ✗ | ✓ | `admin.recentFailures` |

Hiding admin links in the UI is only cosmetic. Every function above checks the caller's identity and ownership itself. Internal functions (`internal.*`) can't be called from a browser at all.

---

## Automations

### 1. Loan event notification: Convex → n8n

Each of these events schedules `notify.sendLoanEvent` from inside the mutation's transaction, so a mutation that rolls back sends nothing:
- `requested`, `cancelled` (sent to the lender)
- `approved`, `declined`, `returned` (sent to the borrower)

The action POSTs a signed JSON payload to the n8n webhook. The workflow does the following:

1. Verifies the HMAC signature over the **raw body bytes** (the Webhook node's *Raw Body* option) and rejects timestamps older than 5 minutes.
2. Builds the message from first names, tool name and dates only.
3. Delivers it through a **mock channel**, logged with the email masked. Swap that node for Send Email, Slack or Discord.
4. Returns 200, or 401 for anything unsigned or forged.

### 2. Overdue reminders: n8n → Convex → n8n → Convex

A daily schedule (09:00 UTC) runs the steps below. A **Run now** manual trigger is included for testing.

1. Signed `POST /n8n/overdue-loans {asOf}` gets the overdue loans. Convex **skips loans already reminded for `asOf`**, so re-running the job does nothing.
2. Each borrower gets a reminder. Each loan is handled on its own, so one failure doesn't block the rest.
3. Signed `POST /n8n/reminders {loanId, asOf, status}` writes the outcome back. It is idempotent: the key `overdue_reminder:<loanId>:<asOf>` is **derived on the server**, so a retried or replayed write-back updates one row instead of adding another.

### 3. Error handler

Both workflows set `errorWorkflow` to this one. It logs the failure and reports it with a signed request to `POST /n8n/automation-failures`, which is idempotent on the execution ID. Admins see the failure on the **Admin** page.

### Activity on each loan (bonus)

Every notification and reminder outcome lands in `automationEvents`. The request and incoming views show the latest entries on each loan, for example *"Reminder sent 2 days ago"* or *"Notification failed 5 minutes ago"*.

---

## Beyond the brief

Extra features aimed at what the role asks for: auditability, AI with guardrails, observability and privacy.

### Audit log (CloudTrail-style)

`convex/lib/audit.ts` appends one `auditLog` row from inside every mutation that changes state: listings created, edited or removed, every loan transition, Trusted Lender changes, manual retries, data exports and blocked AI calls. The row is written in the same transaction as the change, so a change can't happen without its record. Rows carry the actor id, a role (`user`, `admin` or `system` for automatic actions), an action such as `loan.approved`, and a short summary written by the server. They never carry emails or free text beyond a tool name. Admins browse and filter it under **Admin → Audit log**.

### AI listing helper with guardrails

**Draft with AI** in the listing form fills in category, condition and a description from the tool's name (`convex/ai.ts`, Anthropic TypeScript SDK, `claude-opus-5-5` at low effort). The layers, in order:

1. **Auth and rate limit.** The action resolves the user and spends one unit of a 10-per-hour budget in a single mutation.
2. **Input checks** (`convex/lib/guardrails.ts`) run before any model call: length limits, no emails, phone numbers or links, and a block list for items that shouldn't be lent.
3. **Prompt-injection hygiene.** The system prompt is fixed, and the user's text goes inside `<item>` tags that are treated as data.
4. **Structured output.** A JSON schema limits category and condition to the allowed enums, and the model can answer `allowed: false` with a reason.
5. **Output checks.** The action handles `refusal` and `max_tokens` stop reasons, re-checks the enums, redacts any contact details and caps the length. A server-side refusal fallback is enabled.
6. **Logging.** One `aiRequests` row per call records outcome, reason, tokens and latency. It never stores the prompt or the draft. **Admin → AI** shows outcomes, guardrail blocks, p95 latency and token use.

Without `ANTHROPIC_API_KEY` the form hides the button (`ai.enabled` reports only whether a key is set, never the key). A direct call to the action still returns `disabled` and is logged.

### Rate limiting

`convex/lib/rateLimit.ts` is a fixed-window counter kept in Convex. Its check and increment happen in one transaction, so concurrent calls can't both slip under the limit. The limits are 10 borrow requests per hour, 20 new listings per day and 10 AI drafts per hour.

### Automation health and manual retry

**Admin → Automation** acts like a small monitoring panel for the n8n integration: delivery success rate over 7 days, a per-day sent/failed chart, how many deliveries needed a retry, and every failure. A failed loan notification can be re-sent with **Retry**, which reuses its idempotency key and is written to the audit log. Overdue reminders re-run on the next daily schedule.

### Privacy and data export

**Privacy & data** lists what LendLoop stores and who can see it, shows your own recent activity, and **Export my data** downloads everything held about you as JSON: profile, listings, loans with notification history, AI usage and activity trail. The other person on each loan appears by first name only. The export is itself audited.

### Lazy loading

Long lists render 12 items at a time and load more as you scroll, using an `IntersectionObserver` with a 400px head start and a "Show more" button as a fallback. This applies to the catalogue, borrowing and requests lists, and the admin tables.

---

## Security decisions

- **Authorization lives in Convex, not the UI.** Every public query or mutation resolves the caller from the Clerk JWT (`ctx.auth`) and checks role and ownership. The client never supplies user IDs. `proxy.ts` only improves UX.
- **Roles come from the server.** Admin status comes from `ADMIN_EMAILS` matched against Clerk's *verified* email.
- **Both directions of webhook traffic are signed.** The signature is `sha256=HMAC(secret, "<unix-ts>.<raw body>")` in the `x-lendloop-signature` header, with the timestamp in `x-lendloop-timestamp`.
  - The receiver recomputes the signature over the exact raw bytes and compares in constant time (`crypto.timingSafeEqual` in n8n, a XOR loop in Convex).
  - It rejects timestamps more than 5 minutes off.
  - Failures return a bare 401 with no detail.
- **Replays are harmless.** Within the 5-minute window a replay is possible, but every write is idempotent and the only read endpoint returns data that's already minimised.
- **Secrets stay out of code and workflow JSON.**
  - Convex reads `process.env`.
  - n8n Code nodes read `$env.LENDLOOP_HMAC_SECRET` from `n8n/.env` when self-hosted, or `$vars.LENDLOOP_HMAC_SECRET` from n8n Variables on Cloud.
  - `N8N_ENCRYPTION_KEY` protects anything stored as an n8n credential.
  - The exported JSON was checked to contain no secrets.
- **Untrusted input is validated.**
  - Convex validators check argument types.
  - IDs that arrive over HTTP go through `ctx.db.normalizeId`, so a bogus ID returns 404 instead of a 500.
  - Request bodies are capped at 64 KB.
  - Strings are trimmed and length-limited, and dates are checked against `YYYY-MM-DD`.
- **Limited exposure.**
  - n8n binds to `127.0.0.1` only.
  - Execution data is pruned after 7 days, because executions contain recipient emails.
  - Next.js sends `X-Frame-Options: DENY`, `nosniff`, a strict Referrer-Policy and a restrictive Permissions-Policy.
- **Soft delete.** Removed tools keep their loan history, which helps auditing.

## Data minimisation

| Who sees what | Data |
|---|---|
| Signed-out visitors | Tool **name and category** only, and only tools available right now. No owner, condition or description |
| Signed-in users | Owner **display name** and Trusted badge. **No emails** of other users anywhere in the UI |
| n8n loan event | Recipient first name and email, counterparty **first name**, tool name, dates, status. No user IDs, descriptions or counterparty email |
| n8n overdue list | Borrower first name and email, tool name, end date, days overdue. Nothing about the lender |
| Logs | Emails masked (`b***@example.com`) |

---

## Reliability and error handling

| Failure | What happens |
|---|---|
| n8n is down or returns non-2xx for a loan event | Convex retries with exponential backoff (30 s, 1 m, 2 m, 4 m, up to 5 attempts). Each attempt updates one `automationEvents` row and the final failure is visible on the Admin page |
| Delivery node fails inside n8n | The node retries 3 times. If it still fails, the webhook returns 5xx, so Convex retries too, and the error workflow reports to Convex |
| Convex HTTP call from n8n fails | The HTTP Request nodes retry 3 times, 5 s apart, then the error workflow takes over |
| Daily job runs twice, or the write-back is retried | Idempotent. Already-reminded loans are filtered out, and the write-back key is derived on the server |
| Secrets not configured | The notification is recorded as `failed` with the reason. It never silently does nothing |

The event IDs (`request_notification:<loanId>:<event>`) stay the same across retries, so a real email or Slack node in n8n could deduplicate on them too.

---

## Testing it

Everything below was run against a local Convex backend and n8n in Docker.

```bash
SITE=$(grep NEXT_PUBLIC_CONVEX_SITE_URL .env.local | cut -d= -f2)
export LENDLOOP_HMAC_SECRET=$(npx convex env get LENDLOOP_HMAC_SECRET)

node scripts/signed-request.mjs $SITE/n8n/overdue-loans '{}'       # 200, overdue loans
LENDLOOP_HMAC_SECRET=wrong node scripts/signed-request.mjs $SITE/n8n/overdue-loans '{}'   # 401
curl -X POST $SITE/n8n/overdue-loans -d '{}'                         # 401 (unsigned)

# Act as a seeded user to exercise RBAC and loan events:
npx convex run loans:request '{"toolId":"<id>","startDate":"2026-12-10","endDate":"2026-12-11"}' \
  --identity '{"issuer":"seed","subject":"bo"}'
npx convex run loans:all --identity '{"issuer":"seed","subject":"bo"}'   # "Admins only."

# Run the reminder workflow now (separate ports so it doesn't clash with the running server):
npx convex run seed:overdueLoan
docker compose -f n8n/docker-compose.yml exec -e N8N_RUNNERS_BROKER_PORT=5690 -e N8N_PORT=5691 \
  n8n n8n execute --id=lendloopOverdue1
npx convex data automationEvents
```

Results checked:
- An unsigned or forged request to n8n or Convex returns 401.
- A loan event was delivered after n8n came back up, on Convex's second attempt.
- An overdue reminder was written back as `sent`.
- A second run sent nothing and created no duplicate row.

---

## Using LLMs

The assignment allows LLM help, and I used it to speed up writing the scaffold. I made the design choices myself and checked them by hand: the signing scheme, where idempotency keys come from, which fields cross the boundary, and the RBAC matrix.

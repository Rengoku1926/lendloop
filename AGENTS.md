# AGENTS.md — LendLoop

Instructions for coding agents working in this repo. Read this before changing anything. Human-facing setup lives in [README.md](README.md), and production notes are in [docs/PRODUCTION.md](docs/PRODUCTION.md).

LendLoop is a neighborhood tool-lending board built with **Next.js 16 (App Router) + Clerk + Convex + n8n**. It's a take-home assignment, and reviewers grade it on security thinking, RBAC, n8n integration reliability, and documentation, so keep changes in that spirit.

## Commands

Run everything from the repo root, `lendloop/`. `npx convex …` run from any other folder targets the wrong project, or none at all.

| Task | Command |
|---|---|
| Install | `npm install` |
| Dev (Next + Convex) | `npm run dev` (or `npx convex dev` and `npx next dev` separately) |
| Type check | `npm run typecheck` |
| Production build | `npm run build` (needs Clerk keys in `.env.local`) |
| Convex env vars | `npx convex env list` / `npx convex env set NAME value` |
| Load or remove demo data | `npx convex run seed:rich` (or the smaller `seed:demo`) / `npx convex run seed:clear` |
| Make an overdue loan | `npx convex run seed:overdueLoan` |
| Run a function as a user | `npx convex run loans:all --identity '{"issuer":"seed","subject":"bo"}'` |
| Inspect a table | `npx convex data <table>` |
| n8n up/down | `npm run n8n:up` / `npm run n8n:down` |
| Signed request like n8n | `LENDLOOP_HMAC_SECRET=… node scripts/signed-request.mjs <site-url>/n8n/overdue-loans '{}'` |

**Done means:** `npm run typecheck` passes and `npx convex dev` deploys without errors. There are no unit tests yet. If you add them, use `convex-test`.

## Layout

```
app/page.tsx            public landing page (server component, fetchQuery, no auth)
app/(app)/*             signed-in pages: board, listings, requests, incoming, admin, privacy
components/             client components (Sidebar, Topbar, ToolForm, LoanCard, EnsureUser, ui/LazyList)
lib/format.ts           UI helpers (labels, timeAgo, errorMessage)
proxy.ts                Clerk middleware (Next 16 name; NOT middleware.ts)
convex/schema.ts        tables + indexes
convex/lib/auth.ts      getViewer / requireUser / requireAdmin
convex/lib/hmac.ts      signing scheme shared with n8n
convex/lib/validators.ts  enums shared by Convex and the UI
convex/lib/audit.ts     audit(): append an auditLog row inside the changing mutation
convex/lib/rateLimit.ts consume(): per-user fixed-window limits
convex/lib/guardrails.ts  pure input/output checks for the AI helper
convex/ai.ts            AI listing draft action (Anthropic SDK); convex/aiLog.ts logs metadata only
convex/tools.ts, loans.ts, admin.ts, users.ts   public functions
convex/notify.ts        outbound signed webhook to n8n (retry/backoff)
convex/http.ts          inbound signed endpoints for n8n
convex/automation.ts    idempotent event log, overdue query, reminder write-back
convex/seed.ts          demo/test data (internal only)
n8n/workflows/*.json        self-hosted workflows (read secrets via $env)
n8n/workflows/cloud/*.json  n8n Cloud variants (read secrets via $vars)
```

## Non-negotiable rules

### Authorization
- **Every public Convex query and mutation must start with `requireUser`, `requireAdmin` or `getViewer`** from `convex/lib/auth.ts`, and then check ownership against `user._id`. The UI and `proxy.ts` are never the security boundary.
- Never accept a user ID, role or email from client arguments. Get the caller from `ctx.auth` only.
- Roles are set on the server in `users.store`, from `ADMIN_EMAILS` matched against the verified email. Don't add any client path that changes a role.
- Anything n8n or seed scripts call must be `internalQuery`, `internalMutation` or `internalAction`, never public.
- Queries a signed-in page uses return `null` while the user row doesn't exist yet. `EnsureUser` creates it. Keep that pattern rather than throwing.

### Audit and limits
- Every public mutation that changes state calls `audit(...)` from `convex/lib/audit.ts` in the same mutation. Summaries are server-written; never put emails, descriptions or other free text in them.
- New user-triggered write paths that could be spammed get a bucket in `convex/lib/rateLimit.ts`.
- AI calls log metadata only (`aiRequests`). Never store prompts or model output.

### Data minimisation
- Never return another user's email to the browser. Users see display names and the Trusted badge only.
- `tools.listPublic` (signed-out) returns only `name` and `category` of available tools. Don't widen it.
- Payloads to n8n carry first names, one recipient email, tool name and dates, and nothing else. If you add a field, justify it in the README's data-minimisation table.

### n8n integration
- All traffic between Convex and n8n is signed: `x-lendloop-signature: sha256=HMAC(secret, "<ts>.<rawBody>")` plus `x-lendloop-timestamp`, with a 5-minute window. Use `signatureHeaders` and `verifySignature` from `convex/lib/hmac.ts`. The n8n Code nodes implement the same scheme. Change both sides together or neither.
- Signatures cover the **raw body bytes**. Don't parse and re-serialise before verifying.
- Writes from n8n must be **idempotent**. Derive idempotency keys on the server (see `reminderKey`). Never trust a key sent by the caller. Never downgrade a `sent` event to `failed`.
- Every automation outcome, success or failure, is recorded in `automationEvents` so nothing fails silently.
- Outbound sends go through `ctx.scheduler.runAfter` from inside the mutation, so a rolled-back mutation sends nothing.

### Secrets
- Never put secrets in code, workflow JSON, logs or commits. `.env*` and `n8n/.env` are git-ignored, so keep them that way.
- Convex reads secrets from `process.env`, which you set with `npx convex env set`, not with `.env.local`.
- Self-hosted n8n reads `$env.LENDLOOP_*`. n8n Cloud reads `$vars.LENDLOOP_*` because it blocks `$env`. When you change a workflow, update **both** `n8n/workflows/` and `n8n/workflows/cloud/`.
- Don't read or print `.env.local` or `n8n/.env` values. Checking which variable names exist is fine.

## Conventions

- TypeScript strict mode. No `any` in Convex functions. Use validators from `convex/lib/validators.ts` for enums so the UI and backend share one source.
- Throw `ConvexError("Human-readable message")` for errors the user should see. The UI shows them through `errorMessage()`.
- Dates are `YYYY-MM-DD` strings in UTC. Compare them as strings, and use helpers from `convex/lib/dates.ts`.
- Removing a tool is a soft delete (`removedAt`), which keeps loan history.
- The loan lifecycle is `pending → approved → returned`, or `pending → declined | cancelled`. Only the lender approves, declines or marks returned. Only the borrower cancels.
- Read indexes with `.withIndex(...)`. Add any new index to `convex/schema.ts`.
- `convex/_generated/` is committed. Regenerate it by running `npx convex dev`, and never edit it by hand.
- Keep the UI plain: `app/globals.css` and simple components, with no UI library unless asked.

## Version gotchas (the installed versions are newer than most training data)

- **Next.js 16:** the middleware file is `proxy.ts`. `next lint` no longer exists. Read `node_modules/next/dist/docs/` before using unfamiliar APIs (see the block below).
- **Clerk v7 (`@clerk/nextjs`):** `<SignedIn>` and `<SignedOut>` have been removed, so use `<Show when="signed-in" | "signed-out">`. Without keys, `next start` fails. Only `next dev` has keyless mode.
- **Clerk ↔ Convex:** auth uses Clerk's **native Convex integration**, where the session token has `aud: "convex"`, not a JWT template. Name and email reach Convex only through the custom session-token claims (`name`, `given_name`, `email`, `email_verified`). If users show up as "Neighbor", those claims are missing.
- **Convex:** `CLERK_JWT_ISSUER_DOMAIN` is the Clerk Frontend API URL. Running Convex locally with no account: `CONVEX_AGENT_MODE=anonymous npx convex dev`.
- **n8n 2.x/3.x CLI:** use `publish:workflow`, because `update:workflow --active` is deprecated. Importing right after the first boot can race the database migration, so wait for `/healthz` first. `n8n execute` while the server is running needs `-e N8N_RUNNERS_BROKER_PORT=5690 -e N8N_PORT=5691`, and only works on workflows with a Manual Trigger.
- **Networking:** n8n in Docker reaches local Convex at `http://host.docker.internal:3211`. n8n Cloud and Convex cloud can't reach `localhost`, so use a cloud deployment or a tunnel.

## Git

- Commit as the repo owner, with **no `Co-Authored-By` or "Generated with" trailers**.
- Commit or push only when asked. Before committing, make sure `git status` shows no env files staged.
- Write commit messages in the imperative mood, with a summary line under about 72 characters and a body explaining why.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

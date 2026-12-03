# What I'd change for production

This scaffold is built to show the design. Before real neighbors use it, I would change the following, roughly in priority order.

## Security

- **Rotate secrets without downtime.** Accept two HMAC secrets (`current` and `next`) during rotation. Keep them in a secrets manager (AWS Secrets Manager or Doppler) instead of `.env` files.
- **Close the replay window.** Store each seen `eventId` or signature for 5 minutes and reject repeats. Every write is already idempotent, so this is defence in depth.
- **Restrict who can reach the network paths.** Put n8n behind TLS and auth: a reverse proxy, with the editor reachable only over VPN or SSO. Expose only `/webhook/lendloop-*` to Convex, ideally limited to Convex's egress IPs.
- **Rate limits.** The built-in fixed-window limiter covers borrow requests, new listings and AI drafts. In production I would move to the `@convex-dev/rate-limiter` component (token bucket, sharded counters) and add per-IP limits on the HTTP endpoints.
- **Audit log retention.** Ship `auditLog` rows to write-once storage (for example S3 with Object Lock, or CloudTrail Lake) so even an admin cannot edit history.
- **AI.** Add an eval set for the drafting prompt, a per-organisation spend cap, and run the model through AWS Bedrock if data residency requires it.
- **Manage roles properly.** Move admin roles to Clerk organization roles or `publicMetadata`, managed through an admin UI with an audit trail, instead of the `ADMIN_EMAILS` env var.
- **Add a CSP header** with nonces for Clerk and Convex origins.
- **Separate the n8n environments.** Give staging and production their own n8n instances and secrets, and use n8n credentials (or external secrets) instead of `$env` where the edition supports it.

## Reliability

- **Use a real outbox.** Write an `outbox` row in the same mutation and have a cron drain it, rather than relying only on scheduled actions. Alternatively use the `@convex-dev/workpool` component for retry, backoff and concurrency limits.
- **Run n8n in queue mode** (Redis plus workers) on Postgres instead of SQLite, with persistent volumes and backups.
- **Alert on failures.** The error workflow should page someone (Slack or PagerDuty) as well as writing to Convex. Add a dead-letter view with a "retry now" admin action.
- **Handle reminders at scale.** Paginate the overdue endpoint instead of capping at 200, and run the reminder job per timezone.
- **Add observability.** Use Sentry for Next.js and Convex errors. Add structured logs with an event-ID correlation that runs Convex → n8n → write-back, plus a dashboard for delivery success rate and latency.

## Product / data

- **Use real channels.** Replace the mock with email through a provider such as Postmark or SES, using templates, an unsubscribe link and per-user notification preferences.
- **Handle timezones.** Store each user's timezone and compute "overdue" and the reminder time in local time instead of UTC.
- **Data retention.** Purge `automationEvents` after N days, delete or export user data on request, and anonymise loan history when an account is deleted. Clerk's `user.deleted` webhook should trigger the cleanup.
- **Search and pagination** on the board, using a Convex search index on tool name.
- **Add tests.** Use `convex-test` unit tests for every RBAC rule and state transition. Add Playwright tests for the main flows and a CI job that imports the workflows into a throwaway n8n container and runs them against a test deployment.

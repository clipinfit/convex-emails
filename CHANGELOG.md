# Changelog

## 0.0.2 — 2026-12-19

- Add Postmark and Mailgun adapters with HTML, plain text, reply addresses, and custom headers.
- Track deliveries, hard bounces, and complaints through authenticated webhooks. Return HTTP 200 for these two adapters.
- Retry rate limits and stop for review when acceptance is unclear.
- Extend the offline example, provider demo, tests, and package export checks.

## 0.0.1 — 2026-11-01

- Add the provider-neutral Convex queue and host worker.
- Add Plunk and Resend adapters with distinct retry and webhook policies.
- Add future sends, per-route pacing, bounded recovery, and uncertain-outcome reconciliation.
- Add delivery history and persistent recipient restrictions.
- Add offline and mocked-provider tests, a two-provider example, and a packed-consumer check.
- Add the marketing website and Fumadocs documentation.

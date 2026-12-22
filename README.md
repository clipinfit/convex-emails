# convex-emails

**Queue transactional email in the same Convex mutation that saves your data.** If the mutation fails, the email job rolls back too. After it commits, Convex schedules the worker and keeps the delivery record.

Suppose two payment notifications arrive for one order. Give the receipt a key such as `receipt:1042`. A matching request returns the same email ID while the record exists. If the provider times out, the worker retries only when it can safely repeat the request. Otherwise it records `uncertain` for review.

Use **Plunk, Resend, Postmark, or Mailgun**, or [build a custom adapter](https://convex-emails.vercel.app/docs/custom-adapters). Keep your React Email templates, delivery history, and recipient blocks when you switch providers on the same component.

[Try the offline example](https://convex-emails.vercel.app/docs/getting-started) · [Simulate a timeout](https://convex-emails.vercel.app/#providers) · [Request a provider](https://github.com/clipinfit/convex-emails/issues/new?title=Provider%20request%3A%20)

Version **0.0.2**. Apache-2.0. This repository contains the package, example backend, marketing website, and searchable documentation.

[Website](https://convex-emails.vercel.app) · [Documentation](https://convex-emails.vercel.app/docs) · [API reference](https://convex-emails.vercel.app/docs/api)

## Invitation email storage

`sendEmail()` stores the complete message for delivery and retries. Invitation
URLs in HTML or text remain readable in the queue. The component does not add
application-level encryption. This follows the storage model of the official
[Convex Resend component](https://github.com/convex/resend).

Use this path when the host permits a trusted delivery queue to retain token-bearing
messages. Keep invitation records hash-only. Keep tokens out of logs and unrelated
business records. Create the invitation inside the host delivery action instead
of passing its token through application scheduled arguments.

`getStatus()` returns the full stored record, including content. Authenticate and
authorize host queries, then return only the fields the caller needs.
Queue acceptance does not confirm inbox delivery. Track invitation IDs and email
IDs separately, and reconcile uncertain delivery before an explicit resend.

Configure cleanup. Token expiry and invitation pruning do not delete email
content. Queued, processing, and uncertain emails need separate review because
normal cleanup preserves them. See the [operations guide](https://convex-emails.vercel.app/docs/operations).

## What it does

- Enqueues email with the application mutation and schedules a host worker automatically.
- Deduplicates business keys and binds each record to one provider route.
- Paces each route and retries according to the selected adapter's policy.
- Records unclear outcomes as `uncertain` for review.
- Verifies provider webhooks and tracks delivery, bounces, and complaints.
- Preserves local recipient restrictions across all adapters.
- Runs offline by default.

A route identifies one provider account or transport. It is not a recipient segment. Do not change the account behind a route while it has pending messages.

## Example

Install the package and Convex:

```sh
npm install @clipin/convex-emails convex
```

```ts
// convex/convex.config.ts
import { defineApp } from "convex/server";
import emails from "@clipin/convex-emails/convex.config.js";

const app = defineApp();
app.use(emails);
export default app;
```

```ts
// convex/emails.ts
import { Emails } from "@clipin/convex-emails";
import { resend } from "@clipin/convex-emails/resend";
import { components, internal } from "./_generated/api";
import { internalMutation } from "./_generated/server";

const email = new Emails(components.emails, {
  adapter: resend({ route: "resend-primary" }),
  // The default records a test result without an HTTP send.
  testMode: true,
});
export const deliver = email.worker();
export const example = internalMutation({
  args: {},
  handler: async (ctx): Promise<string> =>
    email.sendEmail(ctx, {
      worker: internal.emails.deliver,
      idempotencyKey: "welcome:example-user",
      from: "hello@example.com",
      to: "reader@example.com",
      subject: "Welcome aboard",
      html: "<h1>You're in.</h1>",
    }),
});
```

## Provider configuration

Import the adapter from its package path. Configure only the selected provider in the host deployment.

| Import path                      | Adapter                                   | Send credentials                    |
| -------------------------------- | ----------------------------------------- | ----------------------------------- |
| `@clipin/convex-emails/plunk`    | `plunk({ route: "plunk-primary" })`       | `PLUNK_API_KEY`                     |
| `@clipin/convex-emails/resend`   | `resend({ route: "resend-primary" })`     | `RESEND_API_KEY`                    |
| `@clipin/convex-emails/postmark` | `postmark({ route: "postmark-primary" })` | `POSTMARK_SERVER_TOKEN`             |
| `@clipin/convex-emails/mailgun`  | `mailgun({ route: "mailgun-primary" })`   | `MAILGUN_API_KEY`, `MAILGUN_DOMAIN` |

For Mailgun EU, set `apiBaseUrl: "https://api.eu.mailgun.net"`. Configure [webhooks](https://convex-emails.vercel.app/docs/webhooks) and verify your sender before setting `testMode: false`. Postmark and Mailgun retry rate limits. They stop for review after a timeout or server error.

## Local development

Requirements: Node.js 22 or later and Bun 1.4.0.

```sh
bun install --frozen-lockfile
bun run build
bun run typecheck
bun run test
bun run lint
bun run pack:check
```

Run the website and docs at `http://localhost:3017`:

```sh
bun run --cwd apps/web dev
```

Run the example backend in a separate terminal:

```sh
CONVEX_AGENT_MODE=anonymous bunx convex dev
```

The example uses test mode unless `EMAIL_TEST_MODE=false` is set in that local deployment. No provider account is needed for the tests or offline example.

## Repository

| Path                       | Purpose                                           |
| -------------------------- | ------------------------------------------------- |
| `packages/convex-emails`   | Component, client, adapters, and tests            |
| `packages/example-backend` | Four host workers and webhook routes              |
| `apps/web`                 | Next.js marketing site and Fumadocs documentation |

## Scope

Version 0.0.2 sends one HTML transactional email per job. It does not manage campaigns, segments, contact imports, DNS, or subscription pages. It does not add attachments, batch delivery, automatic failover, or provider-side scheduling.

The component does not guarantee exactly-once delivery or inbox placement. Resend retries use its replayable idempotency response within a bounded window. Plunk, Postmark, and Mailgun stop for review when acceptance is unclear. A worker that loses its lease also stops for review.

See the [documentation](https://convex-emails.vercel.app/docs), [contribution guide](CONTRIBUTING.md), and [release procedure](RELEASING.md).

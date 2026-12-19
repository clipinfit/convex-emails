# @clipin/convex-emails

**Queue transactional email in the same Convex mutation that saves your data.** If the mutation fails, the email job rolls back too. After it commits, Convex schedules the worker and keeps the delivery record.

Suppose two payment notifications arrive for one order. Give the receipt a key such as `receipt:1042`. A matching request returns the same email ID while the record exists. If the provider times out, the worker retries only when it can safely repeat the request. Otherwise it records `uncertain` for review.

Use **Plunk, Resend, Postmark, or Mailgun**, or [build a custom adapter](https://convex-emails.vercel.app/docs/custom-adapters). Keep your React Email templates, delivery history, and recipient blocks when you switch providers on the same component.

[Try the offline example](https://convex-emails.vercel.app/docs/getting-started) · [Simulate a timeout](https://convex-emails.vercel.app/#providers) · [Request a provider](https://github.com/clipinfit/convex-emails/issues/new?title=Provider%20request%3A%20)

Version **0.0.2** · Apache-2.0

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

A route must remain bound to one provider account. Keep a separate worker and webhook route for each account. Existing jobs do not move when you select a different adapter.

The default is offline. One recipient is supported per job. This package does not manage marketing campaigns or contacts. An ambiguous result can require manual reconciliation. No exactly-once or inbox-placement guarantee is made.

- [Source and local setup](https://github.com/clipinfit/convex-emails)
- [Website](https://convex-emails.vercel.app)
- [Documentation](https://convex-emails.vercel.app/docs)

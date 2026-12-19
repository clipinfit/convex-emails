# @clipin/convex-emails

Persistent email delivery for Convex with Plunk, Resend, Postmark, and Mailgun adapters. Version **0.0.2**, Apache-2.0.

The component owns scheduling, pacing, deduplication, bounded retries, delivery history, and local suppression. Provider adapters own HTTP requests, webhook verification, and retry classification. React Email can render templates to the `html` field.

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

Install with `npm install @clipin/convex-emails convex`.

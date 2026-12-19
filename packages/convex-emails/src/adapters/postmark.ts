import {
  type Adapter,
  type AdapterOptions,
  apiUrl,
  bearer,
  type EmailEvent,
  isEmail,
  record,
} from "../client/types.js";
import { sendWithoutReplay } from "./send.js";

export function postmark(options: AdapterOptions): Adapter {
  const url = apiUrl(options.apiBaseUrl ?? "https://api.postmarkapp.com");
  return {
    name: "postmark",
    route: options.route,
    retryWindowMs: 23 * 60 * 60 * 1000,
    capabilities: { text: true },
    webhookSuccessStatus: 200,
    async send(message, _key, attempt) {
      const apiKey = options.apiKey ?? process.env.POSTMARK_SERVER_TOKEN;
      if (!apiKey)
        return { kind: "failed", error: "POSTMARK_SERVER_TOKEN is missing" };
      return sendWithoutReplay({
        provider: "Postmark",
        url: `${url}/email`,
        attempt,
        headers: {
          "X-Postmark-Server-Token": apiKey,
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          From: message.from,
          To: message.to,
          Subject: message.subject,
          HtmlBody: message.html,
          TextBody: message.text,
          ReplyTo: message.replyTo,
          Headers:
            message.headers &&
            Object.entries(message.headers).map(([Name, Value]) => ({
              Name,
              Value,
            })),
        }),
        readId: (data) =>
          record(data) &&
          data.ErrorCode === 0 &&
          typeof data.MessageID === "string"
            ? data.MessageID
            : undefined,
      });
    },
    async verifyWebhook(raw, headers) {
      bearer(
        headers,
        options.webhookSecret ?? process.env.POSTMARK_WEBHOOK_SECRET,
      );
      return parsePostmarkEvent(JSON.parse(raw));
    },
  };
}

export function parsePostmarkEvent(input: unknown): EmailEvent[] {
  if (!record(input) || typeof input.RecordType !== "string")
    throw new Error("Invalid Postmark event");
  let type: EmailEvent["type"];
  switch (input.RecordType) {
    case "Delivery":
      type = "delivered";
      break;
    case "SpamComplaint":
      type = "complained";
      break;
    case "Bounce":
      if (typeof input.Type !== "string")
        throw new Error("Missing Postmark bounce type");
      // A component bounce blocks future sends across all routes.
      if (input.Type !== "HardBounce") return [];
      type = "bounced";
      break;
    default:
      return [];
  }
  const email = type === "delivered" ? input.Recipient : input.Email;
  const providerId = input.MessageID;
  if (
    typeof email !== "string" ||
    !isEmail(email) ||
    typeof providerId !== "string" ||
    !providerId.trim()
  )
    throw new Error("Invalid Postmark recipient or message ID");
  return [{ type, email, providerId }];
}

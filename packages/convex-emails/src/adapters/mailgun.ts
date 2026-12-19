import {
  type Adapter,
  type AdapterOptions,
  apiUrl,
  type EmailEvent,
  isEmail,
  record,
  WebhookError,
} from "../client/types.js";
import { sendWithoutReplay } from "./send.js";

export type MailgunOptions = AdapterOptions & { domain?: string };

function sendingDomain(options: MailgunOptions) {
  const domain = (options.domain ?? process.env.MAILGUN_DOMAIN)?.toLowerCase();
  if (
    !domain ||
    domain.length > 253 ||
    !domain.includes(".") ||
    !domain
      .split(".")
      .every((label) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))
  )
    return undefined;
  return domain;
}

// Mailgun encloses send IDs in angle brackets but omits them in events.
function messageId(id: unknown) {
  if (typeof id !== "string") return undefined;
  const value = id.startsWith("<") && id.endsWith(">") ? id.slice(1, -1) : id;
  return /^[^<>\s]+$/.test(value) ? value : undefined;
}

export function mailgun(options: MailgunOptions): Adapter {
  const url = apiUrl(options.apiBaseUrl ?? "https://api.mailgun.net");
  return {
    name: "mailgun",
    route: options.route,
    retryWindowMs: 23 * 60 * 60 * 1000,
    capabilities: { text: true },
    webhookSuccessStatus: 200,
    async send(message, _key, attempt) {
      const apiKey = options.apiKey ?? process.env.MAILGUN_API_KEY;
      const domain = sendingDomain(options);
      if (!apiKey)
        return { kind: "failed", error: "MAILGUN_API_KEY is missing" };
      if (!domain)
        return { kind: "failed", error: "Invalid or missing MAILGUN_DOMAIN" };
      const body = new FormData();
      body.set("from", message.from);
      body.set("to", message.to);
      body.set("subject", message.subject);
      body.set("html", message.html);
      if (message.text !== undefined) body.set("text", message.text);
      if (message.replyTo) body.set("h:Reply-To", message.replyTo);
      for (const [name, value] of Object.entries(message.headers ?? {}))
        body.set(`h:${name}`, value);
      return sendWithoutReplay({
        provider: "Mailgun",
        url: `${url}/v3/${domain}/messages`,
        attempt,
        headers: { Authorization: `Basic ${btoa(`api:${apiKey}`)}` },
        body,
        readId: (data) => (record(data) ? messageId(data.id) : undefined),
      });
    },
    async verifyWebhook(raw) {
      const secret =
        options.webhookSecret ?? process.env.MAILGUN_WEBHOOK_SIGNING_KEY;
      const domain = sendingDomain(options);
      if (!secret || !domain)
        throw new WebhookError(503, "Webhook is not configured");
      const payload: unknown = JSON.parse(raw);
      if (!record(payload)) throw new Error("Invalid Mailgun payload");
      const token = await verifySignature(payload.signature, secret);
      const event = payload["event-data"];
      if (
        !record(event) ||
        !record(event.domain) ||
        event.domain.name !== domain
      )
        throw new WebhookError(401, "Invalid Mailgun domain");
      return parseMailgunEvent(event).map((item) => ({
        ...item,
        deduplicationKey: token,
      }));
    },
  };
}

async function verifySignature(input: unknown, secret: string) {
  const invalid = new WebhookError(401, "Invalid Mailgun signature");
  if (!record(input)) throw invalid;
  const { timestamp, token, signature } = input;
  if (
    (typeof timestamp !== "string" && typeof timestamp !== "number") ||
    !/^\d{10}$/.test(String(timestamp)) ||
    Math.abs(Date.now() / 1000 - Number(timestamp)) > 300 ||
    typeof token !== "string" ||
    token.length !== 50 ||
    typeof signature !== "string" ||
    !/^[a-f0-9]{64}$/i.test(signature)
  )
    throw invalid;
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const bytes = new Uint8Array(32);
  for (let i = 0; i < bytes.length; i++)
    bytes[i] = Number.parseInt(signature.slice(i * 2, i * 2 + 2), 16);
  if (
    !(await crypto.subtle.verify(
      "HMAC",
      key,
      bytes,
      encoder.encode(`${timestamp}${token}`),
    ))
  )
    throw invalid;
  return token;
}

/** Parse the event-data object after authenticating the webhook envelope. */
export function parseMailgunEvent(input: unknown): EmailEvent[] {
  if (!record(input) || typeof input.event !== "string")
    throw new Error("Invalid Mailgun event");
  let type: EmailEvent["type"];
  switch (input.event) {
    case "delivered":
      type = "delivered";
      break;
    case "complained":
      type = "complained";
      break;
    case "failed": {
      if (input.severity === "temporary") return [];
      if (input.severity !== "permanent" || typeof input.reason !== "string")
        throw new Error("Invalid Mailgun failure");
      const status = input["delivery-status"];
      if (
        input.reason !== "bounce" ||
        (record(status) && status["bounce-type"] === "soft")
      )
        return [];
      type = "bounced";
      break;
    }
    default:
      return [];
  }
  const { recipient, message } = input;
  const providerId =
    record(message) &&
    record(message.headers) &&
    messageId(message.headers["message-id"]);
  if (typeof recipient !== "string" || !isEmail(recipient) || !providerId)
    throw new Error("Invalid Mailgun recipient or message ID");
  return [{ type, email: recipient, providerId }];
}

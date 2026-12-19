import { createHmac } from "node:crypto";
import { afterEach, expect, it, vi } from "vitest";
import { mailgun, parseMailgunEvent } from "./mailgun.js";
import { parsePostmarkEvent, postmark } from "./postmark.js";

const message = {
  from: "sender@example.com",
  to: "reader@example.com",
  subject: "Hello",
  html: "<p>Hello</p>",
  text: "Hello",
  replyTo: "reply@example.com",
  headers: { "X-Test": "value" },
};
const options = {
  route: "primary",
  apiKey: "test-key",
  webhookSecret: "test-secret",
  domain: "mg.example.com",
};
const adapters = [postmark(options), mailgun(options)];
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("sends Postmark JSON using the server token and requires a successful result", async () => {
  const send = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json({ ErrorCode: 0, MessageID: "pm1" }))
    .mockResolvedValueOnce(Response.json({ ErrorCode: 300, MessageID: "pm1" }));
  vi.stubGlobal("fetch", send);
  vi.stubEnv("POSTMARK_SERVER_TOKEN", options.apiKey);
  const adapter = postmark({ route: options.route });
  expect(await adapter.send(message, "key", 1)).toEqual({
    kind: "accepted",
    providerId: "pm1",
  });
  const [url, init] = send.mock.calls[0];
  expect(url).toBe("https://api.postmarkapp.com/email");
  expect(init).toMatchObject({
    method: "POST",
    redirect: "error",
    headers: { "X-Postmark-Server-Token": options.apiKey },
  });
  expect(JSON.parse(String(init?.body))).toEqual({
    From: message.from,
    To: message.to,
    Subject: message.subject,
    HtmlBody: message.html,
    TextBody: message.text,
    ReplyTo: message.replyTo,
    Headers: [{ Name: "X-Test", Value: "value" }],
  });
  expect((await adapter.send(message, "key", 1)).kind).toBe("uncertain");
});

it("sends multipart data to the selected Mailgun region and normalizes the ID", async () => {
  const send = vi
    .fn<typeof fetch>()
    .mockResolvedValue(Response.json({ id: "<mg1@example.com>" }));
  vi.stubGlobal("fetch", send);
  vi.stubEnv("MAILGUN_DOMAIN", options.domain);
  vi.stubEnv("MAILGUN_API_KEY", options.apiKey);
  const adapter = mailgun({
    route: options.route,
    apiBaseUrl: "https://api.eu.mailgun.net/",
  });
  expect(await adapter.send(message, "key", 1)).toEqual({
    kind: "accepted",
    providerId: "mg1@example.com",
  });
  const [url, init] = send.mock.calls[0];
  expect(url).toBe("https://api.eu.mailgun.net/v3/mg.example.com/messages");
  expect(init).toMatchObject({
    method: "POST",
    redirect: "error",
    headers: { Authorization: `Basic ${btoa("api:test-key")}` },
  });
  const request = new Request(String(url), init);
  expect(request.headers.get("content-type")).toMatch(
    /^multipart\/form-data; boundary=/,
  );
  expect(Object.fromEntries(await request.formData())).toEqual({
    from: message.from,
    to: message.to,
    subject: message.subject,
    html: message.html,
    text: message.text,
    "h:Reply-To": message.replyTo,
    "h:X-Test": "value",
  });
});

it("refuses missing credentials and invalid domains before HTTP", async () => {
  const send = vi.fn();
  vi.stubGlobal("fetch", send);
  for (const adapter of [
    postmark({ ...options, apiKey: "" }),
    mailgun({ ...options, apiKey: "" }),
    mailgun({ ...options, domain: "../invalid" }),
  ])
    expect((await adapter.send(message, "key", 1)).kind).toBe("failed");
  expect(send).not.toHaveBeenCalled();
  expect(() =>
    mailgun({ ...options, apiBaseUrl: "http://example.com" }),
  ).toThrow();
});

it.each(adapters)(
  "$name only retries a rate limit and honors Retry-After",
  async (adapter) => {
    vi.stubGlobal(
      "fetch",
      async () =>
        new Response(null, { status: 429, headers: { "Retry-After": "120" } }),
    );
    expect(await adapter.send(message, "key", 1)).toEqual({
      kind: "retry",
      ambiguous: false,
      delayMs: 120000,
    });
    for (const status of [400, 401, 422, 408, 409, 500, 503]) {
      vi.stubGlobal("fetch", async () => new Response(null, { status }));
      expect((await adapter.send(message, "key", 1)).kind).toBe(
        [400, 401, 422].includes(status) ? "failed" : "uncertain",
      );
    }
    for (const response of [
      new Response("invalid"),
      Response.json({}),
      Response.json({ ErrorCode: 0, MessageID: " ", id: "<>" }),
    ]) {
      vi.stubGlobal("fetch", async () => response);
      expect((await adapter.send(message, "key", 1)).kind).toBe("uncertain");
    }
    vi.stubGlobal("fetch", async () => {
      throw new Error("network timeout");
    });
    expect((await adapter.send(message, "key", 1)).kind).toBe("uncertain");
  },
);

it("authenticates Postmark and only blocks hard bounces and complaints", async () => {
  const adapter = postmark(options);
  const payload = {
    RecordType: "Delivery",
    Recipient: message.to,
    MessageID: "pm1",
  };
  await expect(
    adapter.verifyWebhook("bad", new Headers()),
  ).rejects.toMatchObject({ status: 401 });
  expect(
    await adapter.verifyWebhook(
      JSON.stringify(payload),
      new Headers({ authorization: "Bearer test-secret" }),
    ),
  ).toEqual([{ type: "delivered", email: message.to, providerId: "pm1" }]);
  const bounce = { RecordType: "Bounce", Email: message.to, MessageID: "pm1" };
  expect(
    parsePostmarkEvent({ ...bounce, Type: "SoftBounce", Inactive: false }),
  ).toEqual([]);
  expect(parsePostmarkEvent({ ...bounce, Type: "HardBounce" })).toEqual([
    { type: "bounced", email: message.to, providerId: "pm1" },
  ]);
  expect(
    parsePostmarkEvent({ ...bounce, RecordType: "SpamComplaint" })[0].type,
  ).toBe("complained");
  expect(() => parsePostmarkEvent({ ...payload, MessageID: "" })).toThrow();
  expect(() => parsePostmarkEvent({ ...payload, Recipient: "bad" })).toThrow();
});

const event = {
  domain: { name: options.domain },
  event: "delivered",
  recipient: message.to,
  message: { headers: { "message-id": "mg1@example.com" } },
};
it("checks Mailgun signature, age, domain and signing key", async () => {
  const adapter = mailgun(options);
  const token = "a".repeat(50);
  const timestamp = Math.floor(Date.now() / 1000);
  function payload(
    time: number,
    key = options.webhookSecret,
    domain = options.domain,
  ) {
    const signature = createHmac("sha256", key)
      .update(`${time}${token}`)
      .digest("hex");
    return JSON.stringify({
      signature: { timestamp: String(time), token, signature },
      "event-data": { ...event, domain: { name: domain } },
    });
  }
  expect(
    await adapter.verifyWebhook(payload(timestamp), new Headers()),
  ).toEqual([
    {
      type: "delivered",
      email: message.to,
      providerId: "mg1@example.com",
      deduplicationKey: token,
    },
  ]);
  for (const body of [
    "{}",
    payload(timestamp, "wrong"),
    payload(timestamp - 3600),
    payload(timestamp + 3600),
    payload(timestamp, options.webhookSecret, "other.example.com"),
  ])
    await expect(
      adapter.verifyWebhook(body, new Headers()),
    ).rejects.toMatchObject({ status: 401 });
  await expect(
    mailgun({ ...options, webhookSecret: "" }).verifyWebhook(
      payload(timestamp),
      new Headers(),
    ),
  ).rejects.toMatchObject({ status: 503 });
});

it("ignores Mailgun temporary and non-bounce failures and validates correlation", () => {
  const failed = {
    ...event,
    event: "failed",
    severity: "permanent",
    reason: "bounce",
  };
  expect(parseMailgunEvent({ ...failed, severity: "temporary" })).toEqual([]);
  expect(parseMailgunEvent({ ...failed, reason: "generic" })).toEqual([]);
  expect(
    parseMailgunEvent({
      ...failed,
      "delivery-status": { "bounce-type": "soft" },
    }),
  ).toEqual([]);
  expect(parseMailgunEvent(failed)[0].type).toBe("bounced");
  expect(parseMailgunEvent({ ...event, event: "complained" })[0].type).toBe(
    "complained",
  );
  expect(parseMailgunEvent({ ...event, event: "opened" })).toEqual([]);
  expect(() => parseMailgunEvent({ ...event, message: {} })).toThrow();
  expect(() => parseMailgunEvent({ ...event, recipient: "bad" })).toThrow();
});

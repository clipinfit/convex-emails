import { httpRouter } from "convex/server";
import {
  mailgunWebhook,
  postmarkWebhook,
  resendWebhook,
  webhook,
} from "./emails.js";

const http = httpRouter();
http.route({ path: "/plunk-webhook", method: "POST", handler: webhook });
http.route({ path: "/resend-webhook", method: "POST", handler: resendWebhook });
http.route({
  path: "/postmark-webhook",
  method: "POST",
  handler: postmarkWebhook,
});
http.route({
  path: "/mailgun-webhook",
  method: "POST",
  handler: mailgunWebhook,
});
export default http;

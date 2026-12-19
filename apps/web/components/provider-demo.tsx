"use client";
import { ArrowRight, Check, Copy } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

const providers = [
  { id: "plunk", name: "Plunk" },
  { id: "resend", name: "Resend" },
  { id: "postmark", name: "Postmark" },
  { id: "mailgun", name: "Mailgun" },
] as const;
const scenarios = ["Timeout", "Rate limit", "Delivery", "Hard bounce"] as const;
type Provider = (typeof providers)[number];
type Scenario = (typeof scenarios)[number];

function simulate(provider: Provider, scenario: Scenario) {
  switch (scenario) {
    case "Timeout":
      return provider.id === "resend"
        ? {
            states: ["queued", "processing", "queued"],
            title: "Retry with the same key",
            detail:
              "Resend can return the original result for the same key. The worker retries within its time and attempt limits. If the result stays unclear, the record becomes uncertain.",
            href: "/docs/delivery",
          }
        : {
            states: ["queued", "processing", "uncertain"],
            title: "Check before sending again",
            detail: `${provider.name} may have accepted the receipt. The worker stops here. Check the provider’s records and resolve the outcome in Convex before you decide to resend.`,
            href: "/docs/delivery#resolve-an-uncertain-record",
          };
    case "Rate limit":
      return {
        states: ["queued", "processing", "queued"],
        title: "Wait for the next attempt",
        detail: `${provider.name} returned HTTP 429. If the retry budget allows, the worker schedules another attempt on the same account. It respects the provider’s Retry-After header when present.`,
        href: "/docs/delivery#retries-and-recovery",
      };
    case "Delivery":
      return {
        states: ["queued", "processing", "accepted", "delivered"],
        title: "Confirm delivery in two steps",
        detail: `${provider.name} returned a message ID. A verified webhook then confirmed that the recipient’s mail server accepted the receipt. Inbox placement is still up to that server.`,
        href: "/docs/webhooks",
      };
    case "Hard bounce":
      return {
        states: ["queued", "processing", "accepted", "bounced"],
        title: "Block the next send",
        detail: `${provider.name} reported a permanent bounce. Convex blocks this address. Even if you switch providers, workers on the same component check the block before sending.`,
        href: "/docs/suppression",
      };
  }
}

export function ProviderDemo() {
  const [selected, setSelected] = useState<Provider>(providers[0]);
  const [scenario, setScenario] = useState<Scenario>("Timeout");
  const provider = selected.id;
  const result = simulate(selected, scenario);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "error">(
    "idle",
  );
  const code = `import { Emails } from "@clipin/convex-emails";
import { ${provider} } from "@clipin/convex-emails/${provider}";
import { components } from "./_generated/api";

const email = new Emails(components.emails, {
  adapter: ${provider}({ route: "${provider}-primary" }),
  testMode: true,
});

export const deliver = email.worker();`;
  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopyState("copied");
    } catch {
      setCopyState("error");
    }
  }
  return (
    <div className="demo">
      <div className="demo-top">
        <fieldset>
          <legend className="mono">01 / PROVIDER</legend>
          {providers.map((p) => (
            <button
              type="button"
              aria-pressed={provider === p.id}
              key={p.id}
              onClick={() => {
                setSelected(p);
                setCopyState("idle");
              }}
            >
              {p.name}
            </button>
          ))}
        </fieldset>
        <fieldset>
          <legend className="mono">02 / FIRST ATTEMPT</legend>
          {scenarios.map((item) => (
            <button
              type="button"
              aria-pressed={scenario === item}
              key={item}
              onClick={() => setScenario(item)}
            >
              {item}
            </button>
          ))}
        </fieldset>
      </div>
      <div className="demo-bottom">
        <div className="policy-pane" aria-live="polite" aria-atomic="true">
          <span className="mono">
            RECEIPT #1042 · {selected.name.toUpperCase()}
          </span>
          <ol className="demo-flow" aria-label="Simulated email states">
            {result.states.map((state, index) => (
              <li key={result.states.slice(0, index + 1).join("-")}>
                {index > 0 && <ArrowRight size={14} aria-hidden="true" />}
                <code data-review={state === "uncertain"}>{state}</code>
              </li>
            ))}
          </ol>
          <h3>{result.title}</h3>
          <p>{result.detail}</p>
          <Link className="text-link" href={result.href}>
            Read the guide <ArrowRight size={15} />
          </Link>
        </div>
        <div className="code-pane">
          <div className="code-top">
            <span>convex/emails.ts</span>
            <button type="button" onClick={copy} aria-label="Copy setup code">
              {copyState === "copied" ? (
                <Check size={16} />
              ) : (
                <Copy size={16} />
              )}
            </button>
          </div>
          <pre>
            <code>{code}</code>
          </pre>
          <span className="copy-status" aria-live="polite">
            {copyState === "copied"
              ? "Copied"
              : copyState === "error"
                ? "Select the code to copy it"
                : "Test mode runs the worker without contacting the provider."}
          </span>
        </div>
      </div>
    </div>
  );
}

import { type Outcome, retryDelay } from "../client/types.js";

// Without safe replay, only an explicit rate limit permits another attempt.
export async function sendWithoutReplay({
  provider,
  url,
  headers,
  body,
  attempt,
  readId,
}: {
  provider: string;
  url: string;
  headers: HeadersInit;
  body: BodyInit;
  attempt: number;
  readId: (data: unknown) => string | undefined;
}): Promise<Outcome> {
  try {
    const response = await fetch(url, {
      method: "POST",
      headers,
      body,
      signal: AbortSignal.timeout(20000),
      redirect: "error",
    });
    const { status } = response;
    if (status === 429)
      return {
        kind: "retry",
        delayMs: retryDelay(response, attempt),
        ambiguous: false,
      };
    if (status === 408 || status === 409 || status >= 500)
      return { kind: "uncertain", error: `${provider} HTTP ${status}` };
    if (!response.ok)
      return { kind: "failed", error: `${provider} HTTP ${status}` };
    const providerId = readId(await response.json());
    if (providerId?.trim()) return { kind: "accepted", providerId };
    return { kind: "uncertain", error: `Unrecognized ${provider} response` };
  } catch {
    return {
      kind: "uncertain",
      error: `${provider} request or response error`,
    };
  }
}

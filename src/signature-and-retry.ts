import { createHmac, timingSafeEqual } from "node:crypto";

export function signWebhookPayload(payload: string, secret: string, timestampIso: string): string {
  const signedBody = `${timestampIso}.${payload}`;
  const digest = createHmac("sha256", secret).update(signedBody).digest("hex");
  return `sha256=${digest}`;
}

export function verifyWebhookSignature(
  payload: string,
  secret: string,
  timestampIso: string,
  signatureHeader: string,
): boolean {
  const expected = signWebhookPayload(payload, secret, timestampIso);
  const expectedBuf = Buffer.from(expected, "utf8");
  const actualBuf = Buffer.from(signatureHeader, "utf8");
  if (expectedBuf.length !== actualBuf.length) {
    return false;
  }
  return timingSafeEqual(expectedBuf, actualBuf);
}

export interface RetryDecision {
  shouldRetry: boolean;
  delayMs: number;
}

export function computeBackoff(attempt: number, maxAttempts = 5, baseDelayMs = 1_000): RetryDecision {
  if (attempt >= maxAttempts) {
    return { shouldRetry: false, delayMs: 0 };
  }
  const delayMs = baseDelayMs * Math.pow(2, Math.max(0, attempt - 1));
  return { shouldRetry: true, delayMs };
}

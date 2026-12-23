import { describe, expect, it } from "vitest";
import { computeBackoff, signWebhookPayload, verifyWebhookSignature } from "./signature-and-retry";

describe("webhook signature & retry engine", () => {
  const secret = "whsec_test_secret_key";
  const timestamp = "2026-12-23T01:00:00Z";
  const payload = JSON.stringify({ event: "invoice.paid", id: "inv_123" });

  it("signs and verifies valid HMAC-SHA256 signatures with timing-safe compare", () => {
    const sig = signWebhookPayload(payload, secret, timestamp);
    expect(sig.startsWith("sha256=")).toBe(true);
    expect(verifyWebhookSignature(payload, secret, timestamp, sig)).toBe(true);
    expect(verifyWebhookSignature(payload, "wrong_secret", timestamp, sig)).toBe(false);
    expect(verifyWebhookSignature(payload, secret, timestamp, "sha256=bad")).toBe(false);
  });

  it("computes exponential backoff and stops after maxAttempts", () => {
    expect(computeBackoff(1, 4, 500)).toEqual({ shouldRetry: true, delayMs: 500 });
    expect(computeBackoff(2, 4, 500)).toEqual({ shouldRetry: true, delayMs: 1000 });
    expect(computeBackoff(3, 4, 500)).toEqual({ shouldRetry: true, delayMs: 2000 });
    expect(computeBackoff(4, 4, 500)).toEqual({ shouldRetry: false, delayMs: 0 });
  });
});

import { describe, expect, it } from "vitest";
import { createHmac } from "node:crypto";
import { razorpay } from "../server/payments.js";
import { watermarkFor } from "../server/drm.js";

const env = { RAZORPAY_KEY_ID: "rzp_test_x", RAZORPAY_KEY_SECRET: "secret_k", RAZORPAY_WEBHOOK_SECRET: "whsec" } as any;
describe("razorpay signatures", () => {
  const p = razorpay(env);
  it("accepts a valid payment signature", () => {
    const sig = createHmac("sha256", "secret_k").update("order_1|pay_1").digest("hex");
    expect(p.verifyPaymentSignature({ providerOrderId: "order_1", providerPaymentId: "pay_1", signature: sig })).toBe(true);
  });
  it("rejects a tampered payment", () => {
    const sig = createHmac("sha256", "secret_k").update("order_1|pay_1").digest("hex");
    expect(p.verifyPaymentSignature({ providerOrderId: "order_1", providerPaymentId: "pay_2", signature: sig })).toBe(false);
  });
  it("verifies webhooks on the raw body", () => {
    const body = '{"event":"payment.captured"}';
    const sig = createHmac("sha256", "whsec").update(body).digest("hex");
    expect(p.verifyWebhook(body, sig)).toBe(true);
    expect(p.verifyWebhook(body + " ", sig)).toBe(false);
    expect(p.verifyWebhook(body, undefined)).toBe(false);
  });
  it("is unconfigured without secrets", () => expect(razorpay({} as any).configured()).toBe(false));
});
describe("watermark", () => {
  it("masks the email", () => expect(watermarkFor("12345678-aaaa", "director@example.com", new Date("2026-12-03T10:00:00Z"))).toBe("12345678 di***@example.com 2026-12-03 10:00Z"));
});

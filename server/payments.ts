/**
 * Payment provider abstraction (Razorpay first). Server-only.
 * Amounts are integer paise; the server computes them from DB prices — never the client.
 */
import { createHmac, timingSafeEqual } from "node:crypto";

export interface PaymentProvider {
  readonly name: string;
  configured(): boolean;
  createOrder(input: { amountPaise: number; currency: string; receipt: string; notes?: Record<string, string> }): Promise<{ providerOrderId: string }>;
  verifyPaymentSignature(input: { providerOrderId: string; providerPaymentId: string; signature: string }): boolean;
  verifyWebhook(rawBody: string, signatureHeader: string | undefined): boolean;
  fetchPayment(id: string): Promise<any>;
  capture(id: string, amount: number, currency: string): Promise<any>;
  keyId(): string;
}

const safeEqualHex = (a: string, b: string) => {
  const x = Buffer.from(a, "hex");
  const y = Buffer.from(b, "hex");
  return x.length === y.length && x.length > 0 && timingSafeEqual(x, y);
};

export function razorpay(env = process.env): PaymentProvider {
  const keyId = env.RAZORPAY_KEY_ID;
  const secret = env.RAZORPAY_KEY_SECRET;
  const webhookSecret = env.RAZORPAY_WEBHOOK_SECRET;
  return {
    name: "razorpay",
    configured: () => Boolean(keyId && secret && webhookSecret),
    async createOrder({ amountPaise, currency, receipt, notes }) {
      if (!keyId || !secret) throw new Error("payments_not_configured");
      if (!Number.isInteger(amountPaise) || amountPaise <= 0) throw new Error("invalid_amount");
      const res = await fetch("https://api.razorpay.com/v1/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Basic ${Buffer.from(`${keyId}:${secret}`).toString("base64")}` },
        body: JSON.stringify({ amount: amountPaise, currency, receipt: receipt.slice(0, 40), notes }),
      });
      if (!res.ok) throw new Error(`provider_error_${res.status}`);
      const j = (await res.json()) as { id: string };
      return { providerOrderId: j.id };
    },
    keyId: () => keyId || "",
    async fetchPayment(id) {
      const r = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(id)}`, { headers: { Authorization: `Basic ${Buffer.from(`${keyId}:${secret}`).toString("base64")}` } });
      if (!r.ok) throw new Error(`provider_error_${r.status}`);
      return r.json();
    },
    async capture(id, amount, currency) {
      const r = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(id)}/capture`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Basic ${Buffer.from(`${keyId}:${secret}`).toString("base64")}` }, body: JSON.stringify({ amount, currency }) });
      if (!r.ok) throw new Error(`provider_error_${r.status}`);
      return r.json();
    },
    verifyPaymentSignature({ providerOrderId, providerPaymentId, signature }) {
      if (!secret) return false;
      const expected = createHmac("sha256", secret).update(`${providerOrderId}|${providerPaymentId}`).digest("hex");
      return safeEqualHex(expected, signature);
    },
    verifyWebhook(rawBody, signatureHeader) {
      if (!webhookSecret || !signatureHeader) return false;
      const expected = createHmac("sha256", webhookSecret).update(rawBody).digest("hex");
      return safeEqualHex(expected, signatureHeader);
    },
  };
}

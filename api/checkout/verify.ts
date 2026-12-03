/**
 * POST /api/checkout/verify { razorpay_order_id, razorpay_payment_id, razorpay_signature }
 * Verifies the signature, confirms the payment with Razorpay (captures if only authorised),
 * then marks the order paid and grants access — idempotent with the webhook.
 */
import type { IncomingMessage, ServerResponse } from "node:http";
import { z } from "zod";
import { razorpay } from "../../server/payments.js";
import { jsonBody, send } from "../../server/http.js";
import { serverClient, serverToken } from "../../server/supabase.js";

const Body = z.object({ razorpay_order_id: z.string().max(60), razorpay_payment_id: z.string().max(60), razorpay_signature: z.string().max(200) });

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== "POST") return send(res, 405, { error: "method_not_allowed" });
  const provider = razorpay();
  if (!provider.configured() || !serverToken()) return send(res, 503, { error: "checkout_unavailable" });
  const parsed = Body.safeParse(await jsonBody(req));
  if (!parsed.success) return send(res, 400, { error: "invalid_body" });
  const b = parsed.data;
  if (!provider.verifyPaymentSignature({ providerOrderId: b.razorpay_order_id, providerPaymentId: b.razorpay_payment_id, signature: b.razorpay_signature })) return send(res, 400, { error: "invalid_signature", message: "We couldn't verify this payment. If you were charged, contact us." });
  try {
    let p = await provider.fetchPayment(b.razorpay_payment_id);
    if (p.order_id !== b.razorpay_order_id) return send(res, 400, { error: "mismatch" });
    if (p.status === "authorized") p = await provider.capture(p.id, p.amount, p.currency);
    if (p.status !== "captured") return send(res, 202, { status: p.status, message: "Payment is still being confirmed. Access appears as soon as Razorpay confirms it." });
    const { data, error } = await serverClient().rpc("server_mark_paid", { p_token: serverToken(), p_provider_order: p.order_id, p_payment: p.id, p_amount: p.amount, p_currency: p.currency, p_method: p.method || null });
    if (error || !data?.ok) return send(res, 500, { error: data?.error || "record_failed", message: "Payment received but we couldn't record it yet — contact us and we'll fix it right away." });
    return send(res, 200, { ok: true, orderId: data.order_id });
  } catch {
    return send(res, 502, { error: "provider_unavailable", message: "Payment received; confirming with Razorpay. Refresh in a minute." });
  }
}

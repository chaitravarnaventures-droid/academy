/**
 * POST /api/checkout/create-order { courseSlug, couponCode? }
 * Price is computed in the database (checkout_create_order); the client's idea of a price is never used.
 */
import type { IncomingMessage, ServerResponse } from "node:http";
import { z } from "zod";
import { razorpay } from "../../server/payments.js";
import { bearer, jsonBody, send } from "../../server/http.js";
import { serverClient, serverToken, userClient } from "../../server/supabase.js";

const Body = z.object({ courseSlug: z.string().regex(/^[a-z0-9-]{1,80}$/), couponCode: z.string().max(40).optional() });
const MSG: Record<string, string> = {
  checkout_off: "Enrolment isn't open yet.",
  not_for_sale: "This program isn't on sale right now.",
  not_published: "This program isn't open for enrolment yet. Join the waitlist to hear when it opens.",
  too_few_lessons: "This program isn't open for enrolment yet. Join the waitlist to hear when it opens.",
  already_owned: "You already have access to this program.",
  bad_coupon: "That code isn't valid for this program.",
  total_too_low: "That code brings the total below ₹1. Contact us for complimentary access.",
  sign_in_required: "Please sign in to enrol.",
};

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== "POST") return send(res, 405, { error: "method_not_allowed" });
  const provider = razorpay();
  if (!provider.configured() || !serverToken()) return send(res, 503, { error: "checkout_unavailable", message: MSG.checkout_off });
  const token = bearer(req);
  if (!token) return send(res, 401, { error: "sign_in_required", message: MSG.sign_in_required });
  const parsed = Body.safeParse(await jsonBody(req));
  if (!parsed.success) return send(res, 400, { error: "invalid_body" });
  try {
    const sb = userClient(token);
    const { data: u } = await sb.auth.getUser(token);
    const { data: o, error } = await sb.rpc("checkout_create_order", { p_slug: parsed.data.courseSlug, p_coupon: parsed.data.couponCode || null });
    if (error) return send(res, 500, { error: "order_failed", message: "Couldn't start checkout. Try again." });
    if (!o?.ok) return send(res, 400, { error: o?.error, message: MSG[o?.error] || "Couldn't start checkout." });
    const test = provider.keyId().startsWith("rzp_test_");
    const { providerOrderId } = await provider.createOrder({ amountPaise: o.total, currency: o.currency, receipt: o.order_id, notes: { order_id: o.order_id, user_id: u.user?.id || "" } });
    const { data: ok } = await serverClient().rpc("server_attach_order", { p_token: serverToken(), p_order: o.order_id, p_provider_order: providerOrderId, p_test: test });
    if (!ok) return send(res, 500, { error: "order_failed", message: "Couldn't start checkout. Try again." });
    return send(res, 200, { keyId: provider.keyId(), providerOrderId, amount: o.total, discount: o.discount, currency: o.currency, title: o.title, email: u.user?.email || "", test });
  } catch {
    return send(res, 502, { error: "provider_unavailable", message: "The payment service didn't respond. Try again in a moment." });
  }
}

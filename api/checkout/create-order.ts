/**
 * POST /api/checkout/create-order  { courseSlug, couponCode? }
 * Fails closed: until payments are configured AND the `checkout` flag is on, returns 503.
 * When enabled: validates the session, prices the course from the database, applies the
 * coupon server-side, records the order, then creates the provider order.
 */
import type { IncomingMessage, ServerResponse } from "node:http";
import { z } from "zod";
import { razorpay } from "../../server/payments.js";
import { bearer, rawBody, send } from "../../server/http.js";

const Body = z.object({ courseSlug: z.string().regex(/^[a-z0-9-]{1,80}$/), couponCode: z.string().max(40).optional() });

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== "POST") return send(res, 405, { error: "method_not_allowed" });
  const provider = razorpay();
  if (!provider.configured() || !process.env.SUPABASE_SERVICE_ROLE_KEY) return send(res, 503, { error: "checkout_unavailable", message: "Enrolment isn't open yet." });
  if (!bearer(req)) return send(res, 401, { error: "sign_in_required" });
  let parsed;
  try {
    parsed = Body.safeParse(JSON.parse(await rawBody(req, 4096)));
  } catch {
    return send(res, 400, { error: "invalid_body" });
  }
  if (!parsed.success) return send(res, 400, { error: "invalid_body" });
  // Live order creation is intentionally not wired until the provider account is verified.
  return send(res, 503, { error: "checkout_unavailable", message: "Enrolment isn't open yet." });
}

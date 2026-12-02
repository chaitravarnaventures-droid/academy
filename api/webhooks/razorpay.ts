/**
 * POST /api/webhooks/razorpay — verifies the signature on the RAW body before anything else.
 * Idempotency: payment_events has unique(provider, event_id); duplicates are acknowledged.
 */
import type { IncomingMessage, ServerResponse } from "node:http";
import { razorpay } from "../../server/payments.js";
import { rawBody, send } from "../../server/http.js";

export const config = { api: { bodyParser: false } };

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== "POST") return send(res, 405, { error: "method_not_allowed" });
  const provider = razorpay();
  if (!provider.configured()) return send(res, 503, { error: "payments_not_configured" });
  let body: string;
  try {
    body = await rawBody(req);
  } catch {
    return send(res, 413, { error: "payload_too_large" });
  }
  const sig = req.headers["x-razorpay-signature"];
  if (!provider.verifyWebhook(body, Array.isArray(sig) ? sig[0] : sig)) return send(res, 400, { error: "invalid_signature" });
  // Event processing (record → grant/revoke entitlement transactionally) ships with live payments.
  return send(res, 202, { received: true, processed: false });
}

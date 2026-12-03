/**
 * POST /api/webhooks/razorpay — signature verified on the RAW body first; events de-duplicated by
 * x-razorpay-event-id. payment.captured / order.paid → paid + access; payment.failed → recorded;
 * refund.processed → refund recorded, access revoked on full refund.
 */
import type { IncomingMessage, ServerResponse } from "node:http";
import { razorpay } from "../../server/payments.js";
import { rawBody, send } from "../../server/http.js";
import { serverClient, serverToken } from "../../server/supabase.js";

export const config = { api: { bodyParser: false } };

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== "POST") return send(res, 405, { error: "method_not_allowed" });
  const provider = razorpay();
  if (!provider.configured() || !serverToken()) return send(res, 503, { error: "payments_not_configured" });
  let body: string;
  try {
    body = await rawBody(req);
  } catch {
    return send(res, 413, { error: "payload_too_large" });
  }
  const h = (k: string) => { const v = req.headers[k]; return Array.isArray(v) ? v[0] : v; };
  if (!provider.verifyWebhook(body, h("x-razorpay-signature"))) return send(res, 400, { error: "invalid_signature" });
  const ev = JSON.parse(body);
  const sb = serverClient();
  const tok = serverToken();
  const eventId = h("x-razorpay-event-id") || `${ev.event}:${ev.payload?.payment?.entity?.id || ev.payload?.refund?.entity?.id || ev.created_at}`;
  const { data: fresh, error: le } = await sb.rpc("server_log_event", { p_token: tok, p_event: eventId, p_type: String(ev.event || ""), p_payload: ev });
  if (le) return send(res, 500, { error: "log_failed" });
  if (!fresh) return send(res, 200, { duplicate: true });
  const p = ev.payload?.payment?.entity;
  let r: any = { data: null, error: null };
  if ((ev.event === "payment.captured" || ev.event === "order.paid") && p?.order_id) {
    r = await sb.rpc("server_mark_paid", { p_token: tok, p_provider_order: p.order_id, p_payment: p.id, p_amount: p.amount, p_currency: p.currency, p_method: p.method || null });
  } else if (ev.event === "payment.failed" && p?.order_id) {
    r = await sb.rpc("server_mark_failed", { p_token: tok, p_provider_order: p.order_id, p_payment: p.id, p_amount: p.amount, p_currency: p.currency, p_method: p.method || null });
  } else if (ev.event?.startsWith("refund.")) {
    const rf = ev.payload?.refund?.entity;
    if (rf) r = await sb.rpc("server_record_refund", { p_token: tok, p_payment: rf.payment_id, p_refund: rf.id, p_amount: rf.amount, p_status: rf.status });
  }
  if (r.error) return send(res, 500, { error: "process_failed" });
  return send(res, 200, { received: true });
}

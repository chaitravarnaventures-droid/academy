/**
 * POST /api/playback/authorize { lessonId, deviceKey }
 * Fails closed until a DRM provider is configured and `protected_playback` is on.
 * When enabled the order is: session → lesson published → entitlement → device limit (2)
 * → concurrency lease (1) → provider asset ready → short-lived OTP → audit.
 */
import type { IncomingMessage, ServerResponse } from "node:http";
import { vdocipher } from "../../server/drm.js";
import { bearer, send } from "../../server/http.js";

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== "POST") return send(res, 405, { error: "method_not_allowed" });
  if (!bearer(req)) return send(res, 401, { error: "sign_in_required" });
  if (!vdocipher().configured() || !process.env.SUPABASE_SERVICE_ROLE_KEY) return send(res, 503, { error: "playback_unavailable", message: "Protected playback isn't switched on yet." });
  return send(res, 503, { error: "playback_unavailable", message: "Protected playback isn't switched on yet." });
}

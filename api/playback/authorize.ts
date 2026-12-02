/**
 * POST /api/playback/authorize { lessonId, deviceHash, deviceLabel }
 * session → playback_authorize() [published? access? device limit 2? one stream?] → VdoCipher OTP (90 s TTL lease, 5 min OTP)
 */
import type { IncomingMessage, ServerResponse } from "node:http";
import { z } from "zod";
import { vdocipher, watermarkFor } from "../../server/drm.js";
import { bearer, jsonBody, send } from "../../server/http.js";
import { userClient } from "../../server/supabase.js";

const Body = z.object({ lessonId: z.string().uuid(), deviceHash: z.string().regex(/^[a-f0-9]{64}$/), deviceLabel: z.string().max(60).optional() });
const MESSAGES: Record<string, string> = {
  sign_in_required: "Please sign in again.",
  suspended: "Your account is paused. Contact support.",
  playback_disabled: "Protected playback isn't switched on yet.",
  not_published: "This lesson isn't published yet.",
  no_access: "You don't have access to this video.",
  no_video: "No video is attached yet.",
  video_processing: "This video is still being prepared. Please try again in a few minutes.",
  device_limit: "You've reached the limit of 2 devices. Remove one in Devices to continue.",
  concurrent_stream: "Another of your devices is playing right now. Stop it there, then try again.",
  bad_device: "Couldn't identify this device.",
  not_found: "Video not found.",
};

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== "POST") return send(res, 405, { error: "method_not_allowed" });
  const token = bearer(req);
  if (!token) return send(res, 401, { error: "sign_in_required", message: MESSAGES.sign_in_required });
  const drm = vdocipher();
  if (!drm.configured()) return send(res, 503, { error: "playback_unavailable", message: MESSAGES.playback_disabled });
  const parsed = Body.safeParse(await jsonBody(req));
  if (!parsed.success) return send(res, 400, { error: "invalid_body" });
  try {
    const sb = userClient(token);
    const { data: u, error: ue } = await sb.auth.getUser(token);
    if (ue || !u.user) return send(res, 401, { error: "sign_in_required", message: MESSAGES.sign_in_required });
    const { data, error } = await sb.rpc("playback_authorize", { p_lesson: parsed.data.lessonId, p_device_hash: parsed.data.deviceHash, p_device_label: parsed.data.deviceLabel || "Browser" });
    if (error) return send(res, 500, { error: "authorize_failed" });
    if (!data?.ok) return send(res, 403, { error: data?.error || "denied", message: MESSAGES[data?.error] || "Playback isn't available." });
    const cred = await drm.playbackCredential({ assetId: data.asset, watermarkText: watermarkFor(u.user.id, u.user.email || undefined), ttlSeconds: 300 });
    return send(res, 200, { otp: cred.otp, playbackInfo: cred.playbackInfo, session: data.session, leaseSeconds: data.lease_seconds });
  } catch {
    return send(res, 502, { error: "provider_unavailable", message: "The video service didn't respond. Try again in a moment." });
  }
}

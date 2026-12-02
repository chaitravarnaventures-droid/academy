/**
 * POST /api/media { action: "ping" | "upload" | "status", title?, mediaId? } — content editors only.
 *  ping   → checks the VdoCipher key works
 *  upload → creates the video at VdoCipher + a media_assets row; returns a one-time S3 upload form
 *  status → refreshes processing status (and duration) from VdoCipher
 */
import type { IncomingMessage, ServerResponse } from "node:http";
import { z } from "zod";
import { vdocipher } from "../../server/drm.js";
import { bearer, jsonBody, send } from "../../server/http.js";
import { userClient } from "../../server/supabase.js";

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("ping") }),
  z.object({ action: z.literal("upload"), title: z.string().min(1).max(120) }),
  z.object({ action: z.literal("status"), mediaId: z.string().uuid() }),
]);

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== "POST") return send(res, 405, { error: "method_not_allowed" });
  const token = bearer(req);
  if (!token) return send(res, 401, { error: "sign_in_required" });
  const parsed = Body.safeParse(await jsonBody(req));
  if (!parsed.success) return send(res, 400, { error: "invalid_body" });
  const sb = userClient(token);
  const { data: editor } = await sb.rpc("i_am_content_editor");
  if (editor !== true) return send(res, 403, { error: "forbidden" });
  const drm = vdocipher();
  if (!drm.configured()) return send(res, 503, { error: "drm_not_configured" });
  const b = parsed.data;
  try {
    if (b.action === "ping") return send(res, 200, { ok: await drm.ping() });
    if (b.action === "upload") {
      const up = await drm.uploadCredentials(b.title);
      const { data, error } = await sb.from("media_assets").insert({ title: b.title, provider: "vdocipher", provider_asset_id: up.videoId, status: "uploading" }).select("id").single();
      if (error) return send(res, 500, { error: "record_failed" });
      return send(res, 200, { mediaId: data.id, uploadLink: up.uploadLink, fields: up.fields });
    }
    const { data: m } = await sb.from("media_assets").select("id, provider_asset_id").eq("id", b.mediaId).maybeSingle();
    if (!m?.provider_asset_id) return send(res, 404, { error: "not_found" });
    const st = await drm.status(m.provider_asset_id);
    const status = st.ready ? "ready" : /fail|error/i.test(st.status) ? "failed" : /pre-upload/i.test(st.status) ? "uploading" : "processing";
    await sb.from("media_assets").update({ status, duration_sec: st.durationSec, error: status === "failed" ? st.status : null }).eq("id", m.id);
    return send(res, 200, { status, providerStatus: st.status, durationSec: st.durationSec });
  } catch (e: any) {
    return send(res, 502, { error: "provider_error", message: String(e?.message || "").slice(0, 80) });
  }
}

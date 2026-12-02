/**
 * POST /api/media { action: "ping" | "upload" | "status", title?, mediaId? } — content editors only.
 *  ping   → checks the VdoCipher key works
 *  upload → creates the video at VdoCipher + a media_assets row; returns a one-time S3 upload form
 *  status  → refreshes processing status (and duration) from VdoCipher
 *  sync    → refreshes every video not yet ready (Media Vault calls this on open and while waiting)
 *  preview → short-lived OTP so an editor can watch the video inside the platform
 */
import type { IncomingMessage, ServerResponse } from "node:http";
import { z } from "zod";
import { vdocipher, watermarkFor, type DrmProvider } from "../../server/drm.js";
import type { SupabaseClient } from "@supabase/supabase-js";
import { bearer, jsonBody, send } from "../../server/http.js";
import { userClient } from "../../server/supabase.js";

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("ping") }),
  z.object({ action: z.literal("upload"), title: z.string().min(1).max(120) }),
  z.object({ action: z.literal("status"), mediaId: z.string().uuid() }),
  z.object({ action: z.literal("sync") }),
  z.object({ action: z.literal("preview"), mediaId: z.string().uuid() }),
]);

async function refresh(sb: SupabaseClient, drm: DrmProvider, m: { id: string; provider_asset_id: string }) {
  const st = await drm.status(m.provider_asset_id);
  const status = st.ready ? "ready" : st.failed ? "failed" : /pre-?upload/i.test(st.status) ? "uploading" : "processing";
  const patch: Record<string, unknown> = { status, error: status === "failed" ? st.status.slice(0, 200) : null };
  if (st.durationSec) patch.duration_sec = st.durationSec;
  const { error } = await sb.from("media_assets").update(patch).eq("id", m.id);
  if (error) throw new Error("save_failed");
  return { id: m.id, status, providerStatus: st.status, durationSec: st.durationSec };
}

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
    if (b.action === "sync") {
      const { data: rows } = await sb.from("media_assets").select("id, provider_asset_id").in("status", ["pending", "uploading", "processing"]).not("provider_asset_id", "is", null).limit(25);
      const results = await Promise.all((rows || []).map((m: any) => refresh(sb, drm, m).catch((e) => ({ id: m.id, error: String(e?.message || "failed").slice(0, 60) }))));
      return send(res, 200, { results });
    }
    const { data: m } = await sb.from("media_assets").select("id, title, provider_asset_id").eq("id", b.mediaId).maybeSingle();
    if (!m?.provider_asset_id) return send(res, 404, { error: "not_found" });
    if (b.action === "preview") {
      // Ask VdoCipher directly so a preview works even before our row has caught up.
      const r = await refresh(sb, drm, m as any);
      if (r.status !== "ready") return send(res, 409, { error: "not_ready", message: `VdoCipher reports “${r.providerStatus}”.`, status: r.status });
      const { data: u } = await sb.auth.getUser(token);
      const cred = await drm.playbackCredential({ assetId: m.provider_asset_id, watermarkText: `PREVIEW ${watermarkFor(u.user?.id || "editor", u.user?.email || undefined)}`, ttlSeconds: 300 });
      return send(res, 200, { otp: cred.otp, playbackInfo: cred.playbackInfo, status: r.status, durationSec: r.durationSec });
    }
    return send(res, 200, await refresh(sb, drm, m as any));
  } catch (e: any) {
    const m = String(e?.message || "");
    return send(res, 502, { error: "provider_error", message: m === "save_failed" ? "Couldn't save the new status." : /404/.test(m) ? "VdoCipher doesn't know this video id." : "VdoCipher didn't respond. Try again in a moment." });
  }
}

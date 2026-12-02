/** POST /api/playback/renew { session, release? } — keeps (or ends) the one-stream lease. */
import type { IncomingMessage, ServerResponse } from "node:http";
import { z } from "zod";
import { bearer, jsonBody, send } from "../../server/http.js";
import { userClient } from "../../server/supabase.js";

const Body = z.object({ session: z.string().uuid(), release: z.boolean().optional() });

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== "POST") return send(res, 405, { error: "method_not_allowed" });
  const token = bearer(req);
  if (!token) return send(res, 401, { error: "sign_in_required" });
  const parsed = Body.safeParse(await jsonBody(req));
  if (!parsed.success) return send(res, 400, { error: "invalid_body" });
  const sb = userClient(token);
  if (parsed.data.release) {
    await sb.rpc("playback_release", { p_session: parsed.data.session });
    return send(res, 200, { ok: true });
  }
  const { data, error } = await sb.rpc("playback_renew", { p_session: parsed.data.session });
  if (error) return send(res, 500, { error: "renew_failed" });
  return send(res, data?.ok ? 200 : 409, data?.ok ? { ok: true } : { error: "lease_lost", message: "Playback moved to another device." });
}

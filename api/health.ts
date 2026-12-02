/** GET /api/health — reports whether integrations respond. Never returns secrets or ids. */
import type { IncomingMessage, ServerResponse } from "node:http";
import { vdocipher } from "../server/drm.js";
import { razorpay } from "../server/payments.js";
import { send } from "../server/http.js";

export default async function handler(_req: IncomingMessage, res: ServerResponse) {
  const drm = vdocipher();
  let video: "ok" | "unconfigured" | "error" = drm.configured() ? "error" : "unconfigured";
  if (drm.configured()) {
    try {
      await drm.ping();
      video = "ok";
    } catch {
      video = "error";
    }
  }
  return send(res, 200, { video, payments: razorpay().configured() ? "configured" : "unconfigured", database: process.env.VITE_SUPABASE_URL ? "configured" : "unconfigured" });
}

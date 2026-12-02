/**
 * Protected-video provider (VdoCipher). Server-only: the API secret never reaches the browser,
 * which only ever gets a short-lived OTP + playbackInfo for one video.
 */
const API = "https://dev.vdocipher.com/api";

export interface DrmProvider {
  readonly name: string;
  configured(): boolean;
  playbackCredential(input: { assetId: string; watermarkText: string; ttlSeconds: number }): Promise<{ otp: string; playbackInfo: string }>;
  uploadCredentials(title: string): Promise<{ videoId: string; uploadLink: string; fields: Record<string, string> }>;
  status(assetId: string): Promise<{ status: string; ready: boolean; durationSec: number | null }>;
  ping(): Promise<boolean>;
}

export function vdocipher(env = process.env): DrmProvider {
  const secret = env.VDOCIPHER_API_SECRET;
  const call = async (path: string, init: RequestInit = {}) => {
    if (!secret) throw new Error("drm_not_configured");
    const res = await fetch(`${API}${path}`, { ...init, headers: { Accept: "application/json", "Content-Type": "application/json", Authorization: `Apisecret ${secret}`, ...(init.headers || {}) } });
    if (!res.ok) throw new Error(`provider_error_${res.status}`);
    return res.json() as Promise<any>;
  };
  return {
    name: "vdocipher",
    configured: () => Boolean(secret),
    async playbackCredential({ assetId, watermarkText, ttlSeconds }) {
      // Moving personal watermark (rtext), low alpha so it doesn't spoil the lesson.
      const annotate = JSON.stringify([{ type: "rtext", text: watermarkText, alpha: "0.45", color: "0xFFFFFF", size: "13", interval: "5000" }]);
      const j = await call(`/videos/${encodeURIComponent(assetId)}/otp`, { method: "POST", body: JSON.stringify({ ttl: ttlSeconds, annotate }) });
      return { otp: j.otp, playbackInfo: j.playbackInfo };
    },
    async uploadCredentials(title) {
      const j = await call(`/videos?title=${encodeURIComponent(title.slice(0, 120))}`, { method: "PUT" });
      const p = j.clientPayload || {};
      return {
        videoId: j.videoId,
        uploadLink: p.uploadLink,
        fields: { policy: p.policy, key: p.key, "x-amz-signature": p["x-amz-signature"], "x-amz-algorithm": p["x-amz-algorithm"], "x-amz-date": p["x-amz-date"], "x-amz-credential": p["x-amz-credential"], success_action_status: "201", success_action_redirect: "" },
      };
    },
    async status(assetId) {
      const j = await call(`/meta/${encodeURIComponent(assetId)}`);
      const status = String(j.status || "unknown");
      return { status, ready: status.toLowerCase() === "ready", durationSec: j.length ? Math.round(Number(j.length)) : null };
    },
    async ping() {
      await call(`/videos?page=1&limit=1`);
      return true;
    },
  };
}

/** Privacy-conscious watermark: short id + masked email + time. */
export function watermarkFor(userId: string, email: string | undefined, now = new Date()) {
  const [u, d] = (email || "").split("@");
  const masked = u ? `${u.slice(0, 2)}***@${d || ""}` : "";
  return `${userId.slice(0, 8)} ${masked} ${now.toISOString().slice(0, 16).replace("T", " ")}Z`.trim();
}

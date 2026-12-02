/**
 * Protected-video provider abstraction (VdoCipher planned). Server-only.
 * The browser only ever receives a short-lived playback credential.
 */
export interface DrmProvider {
  readonly name: string;
  configured(): boolean;
  playbackCredential(input: { assetId: string; watermarkText: string; ttlSeconds: number }): Promise<{ otp: string; playbackInfo: string }>;
}

export function vdocipher(env = process.env): DrmProvider {
  const secret = env.VDOCIPHER_API_SECRET;
  return {
    name: "vdocipher",
    configured: () => Boolean(secret),
    async playbackCredential({ assetId, watermarkText, ttlSeconds }) {
      if (!secret) throw new Error("drm_not_configured");
      const annotate = JSON.stringify([{ type: "rtext", text: watermarkText, alpha: "0.55", color: "0xFFFFFF", size: "13", interval: "5000" }]);
      const res = await fetch(`https://dev.vdocipher.com/api/videos/${encodeURIComponent(assetId)}/otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json", Authorization: `Apisecret ${secret}` },
        body: JSON.stringify({ ttl: ttlSeconds, annotate }),
      });
      if (!res.ok) throw new Error(`provider_error_${res.status}`);
      return (await res.json()) as { otp: string; playbackInfo: string };
    },
  };
}

/** Privacy-conscious watermark: short id + masked email + time. */
export function watermarkFor(userId: string, email: string | undefined, now = new Date()) {
  const [u, d] = (email || "").split("@");
  const masked = u ? `${u.slice(0, 2)}***@${d || ""}` : "";
  return `${userId.slice(0, 8)} ${masked} ${now.toISOString().slice(0, 16).replace("T", " ")}Z`.trim();
}

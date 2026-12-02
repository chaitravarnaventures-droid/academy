/**
 * DRM lesson player (VdoCipher). The browser never sees a video URL: it asks our server for a
 * one-time OTP after the database has checked access, device limit (2) and one-stream lease.
 * While playing, the lease is renewed every 45 s and released on close; observed watch time is
 * reported so completion can't be faked by seeking.
 */
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Lock, MonitorSmartphone, PlayCircle, RefreshCw } from "lucide-react";
import { supabase } from "../lib/supabase";
import { Button, ButtonLink } from "./ui";

const DEVICE_KEY = "academy:device";
async function deviceHash(): Promise<string> {
  let k = "";
  try {
    k = localStorage.getItem(DEVICE_KEY) || "";
    if (!k) {
      k = crypto.randomUUID();
      localStorage.setItem(DEVICE_KEY, k);
    }
  } catch {
    k = "ephemeral";
  }
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`academy-device:${k}`));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
const deviceLabel = () => {
  const ua = navigator.userAgent;
  const os = /iPhone|iPad/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Mac/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : "Device";
  const br = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : /Firefox\//.test(ua) ? "Firefox" : "Browser";
  return `${br} on ${os}`;
};

async function api(path: string, body: unknown) {
  const { data } = (await supabase?.auth.getSession()) || { data: { session: null } };
  const res = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session?.access_token || ""}` }, body: JSON.stringify(body) });
  const j = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, ...j };
}

declare global {
  interface Window { VdoPlayer?: { getInstance: (iframe: HTMLIFrameElement) => any } }
}
let apiScript: Promise<void> | null = null;
const loadPlayerApi = () =>
  (apiScript ??= new Promise((resolve) => {
    const s = document.createElement("script");
    s.src = "https://player.vdocipher.com/v2/api.js";
    s.onload = () => resolve();
    s.onerror = () => resolve();
    document.head.appendChild(s);
  }));

export const ProtectedPlayer: React.FC<{
  itemId: string;
  onWatch?: (beat: { position_sec: number; elapsed_sec: number; duration_sec: number | null }) => void;
  /** Called with the error code when there's nothing to play (e.g. "no_video"). */
  onUnavailable?: (code: string) => void;
}> = ({ itemId, onWatch, onUnavailable }) => {
  const [state, setState] = useState<{ phase: "idle" | "loading" | "playing" | "error"; message?: string; code?: string; src?: string; session?: string }>({ phase: "idle" });
  const iframe = useRef<HTMLIFrameElement>(null);
  const sessionRef = useRef<string | undefined>(undefined);

  const start = useCallback(async () => {
    setState({ phase: "loading" });
    const r: any = await api("/api/playback/authorize", { lessonId: itemId, deviceHash: await deviceHash(), deviceLabel: deviceLabel() });
    if (!r.ok) {
      onUnavailable?.(r.error);
      return setState({ phase: "error", code: r.error, message: r.message || "Playback isn't available right now." });
    }
    sessionRef.current = r.session;
    setState({ phase: "playing", session: r.session, src: `https://player.vdocipher.com/v2/?otp=${encodeURIComponent(r.otp)}&playbackInfo=${encodeURIComponent(r.playbackInfo)}` });
  }, [itemId]);

  // Lease renewal + release.
  useEffect(() => {
    if (state.phase !== "playing" || !state.session) return;
    const t = setInterval(async () => {
      const r: any = await api("/api/playback/renew", { session: state.session });
      if (!r.ok) setState({ phase: "error", code: "lease_lost", message: r.message || "Playback moved to another device." });
    }, 45_000);
    const release = () => {
      const s = sessionRef.current;
      if (!s) return;
      sessionRef.current = undefined;
      void api("/api/playback/renew", { session: s, release: true });
    };
    window.addEventListener("pagehide", release);
    return () => {
      clearInterval(t);
      window.removeEventListener("pagehide", release);
      release();
    };
  }, [state.phase, state.session]);

  // Observed watch time via the player API (only real playback counts).
  useEffect(() => {
    if (state.phase !== "playing" || !onWatch) return;
    let alive = true;
    let timer: ReturnType<typeof setInterval> | undefined;
    void loadPlayerApi().then(() => {
      if (!alive || !iframe.current || !window.VdoPlayer) return;
      const p = window.VdoPlayer.getInstance(iframe.current);
      let last = Date.now();
      timer = setInterval(() => {
        const v = p?.video;
        if (!v || v.paused) {
          last = Date.now();
          return;
        }
        const now = Date.now();
        onWatch({ position_sec: Math.floor(v.currentTime || 0), elapsed_sec: Math.round((now - last) / 1000), duration_sec: v.duration ? Math.round(v.duration) : null });
        last = now;
      }, 15_000);
    });
    return () => {
      alive = false;
      if (timer) clearInterval(timer);
    };
  }, [state.phase, onWatch]);

  return (
    <div className="sos-card aspect-video overflow-hidden relative" style={{ background: "#0B0B0F", borderColor: "transparent", padding: 0 }}>
      {state.phase === "playing" && state.src ? (
        <iframe ref={iframe} src={state.src} title="Lesson video" className="absolute inset-0 w-full h-full border-0" allow="encrypted-media; fullscreen; picture-in-picture" allowFullScreen referrerPolicy="strict-origin" />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center text-center p-6">
          {state.phase === "error" ? (
            <div className="text-white/85 max-w-md space-y-3">
              {state.code === "device_limit" ? <MonitorSmartphone className="w-8 h-8 mx-auto" /> : <Lock className="w-8 h-8 mx-auto" />}
              <p className="text-[15px] font-semibold">{state.message}</p>
              <div className="flex justify-center gap-2">
                {state.code === "device_limit" && <ButtonLink href="/learn/devices" size="sm">Manage devices</ButtonLink>}
                {!["no_access", "not_published", "no_video", "device_limit"].includes(state.code || "") && <Button size="sm" icon={<RefreshCw className="w-4 h-4" />} onClick={start}>Try again</Button>}
              </div>
            </div>
          ) : (
            <button type="button" onClick={start} disabled={state.phase === "loading"} className="group flex flex-col items-center gap-3 text-white/90" aria-label="Play video">
              <span className="w-20 h-20 rounded-full flex items-center justify-center transition-transform group-hover:scale-105 group-active:scale-95" style={{ background: "rgba(139,118,255,0.9)", boxShadow: "0 18px 40px -12px rgba(124,92,255,0.8)" }}>
                <PlayCircle className={`w-10 h-10 ${state.phase === "loading" ? "animate-pulse" : ""}`} />
              </span>
              <span className="text-[14px] font-semibold">{state.phase === "loading" ? "Securing your stream…" : "Play"}</span>
              <span className="text-[12px] text-white/55">Protected stream · personal watermark</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export { api as academyApi };

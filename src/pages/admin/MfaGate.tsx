/**
 * Admin OS needs a multi-factor (aal2) session. The database enforces it (private.has_role);
 * this screen lets staff enrol an authenticator app (TOTP) or enter today's code.
 */
import React, { useCallback, useEffect, useState } from "react";
import { KeyRound, ShieldCheck } from "lucide-react";
import { Button, Card, ErrorState, Field, Input, Loading } from "../../design-system/ui";
import { supabase } from "../../lib/supabase";
import { adminGate, cleanTotp, isTotp, type Aal, type AdminGate } from "../../lib/mfa";

/** Current assurance level for the signed-in session; re-read whenever the session changes. */
export function useAal(sessionKey: string | undefined) {
  const [aal, setAal] = useState<Aal | null>(null);
  const [error, setError] = useState("");
  const read = useCallback(async () => {
    if (!supabase || !sessionKey) return setAal(null);
    const { data, error: e } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (e) return setError("Couldn't check two-step verification. Reload to try again.");
    setError("");
    setAal({ currentLevel: data.currentLevel, nextLevel: data.nextLevel });
  }, [sessionKey]);
  useEffect(() => {
    void read();
  }, [read]);
  return { aal, error, refresh: read };
}

export function useAdminGate(s: { ready: boolean; signedIn: boolean; isStaff: boolean; sessionKey?: string }) {
  const { aal, error, refresh } = useAal(s.signedIn && s.isStaff ? s.sessionKey : undefined);
  return { gate: adminGate({ ...s, aal }) as AdminGate, error, refresh };
}

export const MfaGate: React.FC<{ mode: "mfa_enrol" | "mfa_verify"; email?: string; onDone: () => void; onSignOut: () => void }> = ({ mode, email, onDone, onSignOut }) => {
  const [factorId, setFactorId] = useState<string | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [fatal, setFatal] = useState("");

  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    (async () => {
      const { data, error } = await supabase!.auth.mfa.listFactors();
      if (!alive) return;
      if (error) return setFatal("Couldn't load your sign-in factors.");
      if (mode === "mfa_verify") {
        const f = data.totp.find((x) => x.status === "verified");
        return f ? setFactorId(f.id) : setFatal("No authenticator found for this account.");
      }
      // Clear half-finished enrolments so a fresh QR code can be issued.
      for (const f of data.all.filter((x) => x.factor_type === "totp" && x.status !== "verified")) await supabase!.auth.mfa.unenroll({ factorId: f.id });
      const { data: en, error: enErr } = await supabase!.auth.mfa.enroll({ factorType: "totp", friendlyName: `Academy Admin ${new Date().toISOString().slice(0, 10)}` });
      if (!alive) return;
      if (enErr || !en) return setFatal("Couldn't start authenticator setup. Two-step verification (TOTP) may be switched off for this project in Supabase Auth settings.");
      setFactorId(en.id);
      setQr(en.totp.qr_code);
      setSecret(en.totp.secret);
    })();
    return () => {
      alive = false;
    };
  }, [mode]);

  const verify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !factorId) return;
    if (!isTotp(code)) return setMsg("Enter the 6-digit code from your authenticator app.");
    setBusy(true);
    setMsg("");
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code: cleanTotp(code) });
    setBusy(false);
    if (error) return setMsg("That code didn't work. Check the time on your phone and try the next code.");
    onDone();
  };

  if (fatal) return <div className="p-8 max-w-xl mx-auto"><ErrorState title="Two-step verification" message={fatal} /></div>;
  if (!factorId) return <Loading label="Preparing two-step verification…" />;
  return (
    <div className="min-h-[70vh] grid place-items-center p-6">
      <Card className="w-full max-w-[440px] space-y-4">
        <div className="flex items-center gap-2" style={{ color: "var(--sos-primary)" }}>
          {mode === "mfa_enrol" ? <ShieldCheck className="w-5 h-5" /> : <KeyRound className="w-5 h-5" />}
          <h1 className="text-[20px] font-semibold" style={{ color: "var(--sos-text-1)" }}>{mode === "mfa_enrol" ? "Set up two-step verification" : "Enter your verification code"}</h1>
        </div>
        <p className="text-[14px]" style={{ color: "var(--sos-text-2)" }}>
          {mode === "mfa_enrol"
            ? "Admin OS needs an authenticator app (Google Authenticator, 1Password, Authy…). Scan the code, then enter the 6 digits it shows."
            : `Open your authenticator app and enter the current code for ${email || "this account"}.`}
        </p>
        {mode === "mfa_enrol" && qr && (
          <div className="flex flex-col items-center gap-2">
            <img src={qr} alt="QR code for your authenticator app" width={184} height={184} className="rounded-[12px] bg-white p-2" />
            {secret && <p className="text-[12px] text-center break-all" style={{ color: "var(--sos-text-3)" }}>Can't scan? Enter this key: <code className="sos-tabular">{secret}</code></p>}
          </div>
        )}
        <form onSubmit={verify} className="space-y-3">
          <Field label="6-digit code">{(id) => <Input id={id} inputMode="numeric" autoComplete="one-time-code" maxLength={8} value={code} onChange={(e) => setCode(e.target.value)} autoFocus />}</Field>
          {msg && <p role="alert" className="text-[13px]" style={{ color: "var(--sos-danger, #c0392b)" }}>{msg}</p>}
          <Button type="submit" tone="primary" className="w-full" busy={busy} disabled={busy}>{mode === "mfa_enrol" ? "Verify and continue" : "Continue"}</Button>
        </form>
        <button type="button" className="text-[13px] underline w-full text-center" style={{ color: "var(--sos-text-3)" }} onClick={onSignOut}>Sign out</button>
      </Card>
    </div>
  );
};

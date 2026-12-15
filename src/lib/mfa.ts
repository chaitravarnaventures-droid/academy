/**
 * Admin OS gate. Staff powers in the database need an aal2 (MFA-verified) session
 * (migration 20261215000200); the UI mirrors that so admins see the right screen.
 */
export type AdminGate = "loading" | "signed_out" | "not_staff" | "mfa_enrol" | "mfa_verify" | "ok";
export interface Aal { currentLevel: string | null; nextLevel: string | null }

export function adminGate(s: { ready: boolean; signedIn: boolean; isStaff: boolean; aal: Aal | null | undefined }): AdminGate {
  if (!s.ready) return "loading";
  if (!s.signedIn) return "signed_out";
  if (!s.isStaff) return "not_staff";
  if (!s.aal) return "loading";
  if (s.aal.currentLevel === "aal2") return "ok";
  // A verified factor exists but this session hasn't used it yet.
  if (s.aal.nextLevel === "aal2") return "mfa_verify";
  return "mfa_enrol";
}

/** TOTP codes are exactly six digits; strip spaces people paste in. */
export const cleanTotp = (raw: string) => raw.replace(/\s+/g, "");
export const isTotp = (raw: string) => /^\d{6}$/.test(cleanTotp(raw));

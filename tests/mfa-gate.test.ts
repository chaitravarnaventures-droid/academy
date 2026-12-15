import { describe, expect, it } from "vitest";
import { adminGate, isTotp } from "../src/lib/mfa";

const base = { ready: true, signedIn: true, isStaff: true };
describe("Admin OS MFA gate", () => {
  it("waits until auth and the assurance level are known", () => {
    expect(adminGate({ ...base, ready: false, aal: null })).toBe("loading");
    expect(adminGate({ ...base, aal: null })).toBe("loading");
  });
  it("sends signed-out visitors to sign in and non-staff away", () => {
    expect(adminGate({ ...base, signedIn: false, aal: null })).toBe("signed_out");
    expect(adminGate({ ...base, isStaff: false, aal: { currentLevel: "aal2", nextLevel: "aal2" } })).toBe("not_staff");
  });
  it("refuses a password-only (aal1) staff session: enrol when no factor exists", () => {
    expect(adminGate({ ...base, aal: { currentLevel: "aal1", nextLevel: "aal1" } })).toBe("mfa_enrol");
  });
  it("refuses aal1 when a factor exists: asks for the code", () => {
    expect(adminGate({ ...base, aal: { currentLevel: "aal1", nextLevel: "aal2" } })).toBe("mfa_verify");
  });
  it("opens only for aal2", () => {
    expect(adminGate({ ...base, aal: { currentLevel: "aal2", nextLevel: "aal2" } })).toBe("ok");
    expect(adminGate({ ...base, aal: { currentLevel: null, nextLevel: null } })).toBe("mfa_enrol");
  });
  it("accepts only six-digit codes", () => {
    expect(isTotp("123 456")).toBe(true);
    expect(isTotp("12345")).toBe(false);
    expect(isTotp("abcdef")).toBe(false);
  });
});

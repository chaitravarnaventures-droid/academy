import { describe, expect, it } from "vitest";
import { canOpenLesson, hasCourseAccess, type Entitlement } from "../src/lib/entitlements";

const now = Date.parse("2026-12-03T12:00:00Z");
const day = 86400000;
const iso = (ms: number) => new Date(ms).toISOString();
const ent = (p: Partial<Entitlement>): Entitlement => ({ course_id: "c1", plan_id: null, starts_at: iso(now - day), expires_at: null, revoked_at: null, ...p });

describe("course access", () => {
  it("valid purchase grants access", () => expect(hasCourseAccess("c1", [ent({})], [], [], now)).toBe(true));
  it("expired purchase denies", () => expect(hasCourseAccess("c1", [ent({ expires_at: iso(now - 1) })], [], [], now)).toBe(false));
  it("future start denies", () => expect(hasCourseAccess("c1", [ent({ starts_at: iso(now + day) })], [], [], now)).toBe(false));
  it("revoked (refund) denies", () => expect(hasCourseAccess("c1", [ent({ revoked_at: iso(now - 1) })], [], [], now)).toBe(false));
  it("other course doesn't leak", () => expect(hasCourseAccess("c2", [ent({})], [], [], now)).toBe(false));
  it("expired + separate valid entitlement still grants", () =>
    expect(hasCourseAccess("c1", [ent({ expires_at: iso(now - 1) }), ent({ origin_ref: "x" } as any)], [], [], now)).toBe(true));

  const planEnt = ent({ course_id: null, plan_id: "p1" });
  const pc = [{ plan_id: "p1", course_id: "c1" }];
  it("active membership grants included course", () => expect(hasCourseAccess("c1", [planEnt], [{ plan_id: "p1", status: "active", grace_until: null }], pc, now)).toBe(true));
  it("membership doesn't grant excluded course", () => expect(hasCourseAccess("c9", [planEnt], [{ plan_id: "p1", status: "active", grace_until: null }], pc, now)).toBe(false));
  it("cancelled membership denies", () => expect(hasCourseAccess("c1", [planEnt], [{ plan_id: "p1", status: "cancelled", grace_until: null }], pc, now)).toBe(false));
  it("past_due inside grace grants", () => expect(hasCourseAccess("c1", [planEnt], [{ plan_id: "p1", status: "past_due", grace_until: iso(now + day) }], pc, now)).toBe(true));
  it("past_due after grace denies", () => expect(hasCourseAccess("c1", [planEnt], [{ plan_id: "p1", status: "past_due", grace_until: iso(now - 1) }], pc, now)).toBe(false));
  it("cancelling membership keeps a separately purchased course", () =>
    expect(hasCourseAccess("c1", [planEnt, ent({})], [{ plan_id: "p1", status: "cancelled", grace_until: null }], pc, now)).toBe(true));
});

describe("lesson gate", () => {
  const l = { status: "published", publish_at: null, is_free_preview: false, course_id: "c1" };
  it("free preview opens without access", () => expect(canOpenLesson({ ...l, is_free_preview: true }, false, now)).toBe(true));
  it("paid lesson needs access", () => expect(canOpenLesson(l, false, now)).toBe(false));
  it("unpublished lesson never opens", () => expect(canOpenLesson({ ...l, status: "draft" }, true, now)).toBe(false));
  it("scheduled in the future doesn't open", () => expect(canOpenLesson({ ...l, publish_at: iso(now + day) }, true, now)).toBe(false));
});

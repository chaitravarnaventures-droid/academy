import { describe, expect, it } from "vitest";
import { quote } from "../src/lib/pricing";
import { canMarkComplete, mergeHeartbeat, autoComplete } from "../src/lib/completion";
import { formatMoney } from "../src/lib/format";

const now = Date.parse("2026-12-03T12:00:00Z");
describe("pricing", () => {
  it("no coupon", () => expect(quote(149900, "c1", null, now).total).toBe(149900));
  it("percent coupon floors to paise", () => expect(quote(149900, "c1", { code: "A", kind: "percent", value: 15, active: true }, now)).toMatchObject({ discount: 22485, total: 127415 }));
  it("amount coupon can't go below zero", () => expect(quote(10000, "c1", { code: "B", kind: "amount", value: 50000, active: true }, now).total).toBe(0));
  it("expired coupon ignored", () => expect(quote(10000, "c1", { code: "C", kind: "amount", value: 100, active: true, valid_until: new Date(now - 1).toISOString() }, now)).toMatchObject({ total: 10000, couponApplied: false }));
  it("course-bound coupon rejected elsewhere", () => expect(quote(10000, "c1", { code: "D", kind: "amount", value: 100, active: true, course_id: "c2" }, now).couponApplied).toBe(false));
  it("exhausted coupon rejected", () => expect(quote(10000, "c1", { code: "E", kind: "amount", value: 100, active: true, max_redemptions: 1, redemptions: 1 }, now).couponApplied).toBe(false));
  it("rejects fractional prices", () => expect(() => quote(99.5, "c1")).toThrow());
  it("formats INR", () => expect(formatMoney(149900)).toContain("1,499"));
});

describe("completion", () => {
  it("seeking to the end doesn't count", () => {
    const p = mergeHeartbeat({ position_sec: 0, watched_sec: 0 }, { position_sec: 600, elapsed_sec: 600 });
    expect(p.watched_sec).toBe(30); // capped per heartbeat
    expect(canMarkComplete(p.watched_sec, 600)).toBe(false);
  });
  it("real viewing completes", () => {
    let p = { position_sec: 0, watched_sec: 0 };
    for (let i = 0; i < 20; i++) p = mergeHeartbeat(p, { position_sec: (i + 1) * 25, elapsed_sec: 25 });
    expect(canMarkComplete(p.watched_sec, 600)).toBe(true);
    expect(autoComplete(p.watched_sec, 600)).toBe(false);
  });
  it("duplicate heartbeat with zero elapsed adds nothing", () => expect(mergeHeartbeat({ position_sec: 10, watched_sec: 10 }, { position_sec: 10, elapsed_sec: 0 }).watched_sec).toBe(10));
});

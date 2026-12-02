/** Server-side price calculation (integer paise). The client's idea of a price is never trusted. */
export interface Coupon {
  code: string;
  kind: "percent" | "amount";
  value: number;
  active: boolean;
  valid_from?: string | null;
  valid_until?: string | null;
  max_redemptions?: number | null;
  redemptions?: number;
  course_id?: string | null;
}
export interface Quote { subtotal: number; discount: number; total: number; couponApplied: boolean; reason?: string }

export function couponProblem(c: Coupon, courseId: string, now = Date.now()): string | null {
  if (!c.active) return "This code is no longer active.";
  if (c.valid_from && new Date(c.valid_from).getTime() > now) return "This code isn't valid yet.";
  if (c.valid_until && new Date(c.valid_until).getTime() <= now) return "This code has expired.";
  if (c.max_redemptions != null && (c.redemptions ?? 0) >= c.max_redemptions) return "This code has been fully redeemed.";
  if (c.course_id && c.course_id !== courseId) return "This code doesn't apply to this course.";
  if (!Number.isInteger(c.value) || c.value <= 0) return "Invalid code.";
  if (c.kind === "percent" && c.value > 100) return "Invalid code.";
  return null;
}

export function quote(pricePaise: number, courseId: string, coupon?: Coupon | null, now = Date.now()): Quote {
  if (!Number.isInteger(pricePaise) || pricePaise < 0) throw new Error("Price must be a non-negative integer in paise.");
  if (!coupon) return { subtotal: pricePaise, discount: 0, total: pricePaise, couponApplied: false };
  const problem = couponProblem(coupon, courseId, now);
  if (problem) return { subtotal: pricePaise, discount: 0, total: pricePaise, couponApplied: false, reason: problem };
  const raw = coupon.kind === "percent" ? Math.floor((pricePaise * coupon.value) / 100) : coupon.value;
  const discount = Math.min(raw, pricePaise);
  return { subtotal: pricePaise, discount, total: pricePaise - discount, couponApplied: true };
}

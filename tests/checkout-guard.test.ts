/**
 * Checkout endpoint vs the database sale guard. The guard itself is tested in SQL (tests/rls.sql);
 * here we check the endpoint never creates a provider order when the database refuses.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Readable } from "node:stream";

const rpc = vi.fn();
const createOrder = vi.fn();
vi.mock("../server/supabase.js", () => ({
  userClient: () => ({ rpc, auth: { getUser: async () => ({ data: { user: { id: "u1", email: "s@example.com" } } }) } }),
  serverClient: () => ({ rpc }),
  serverToken: () => "server-token",
}));
vi.mock("../server/payments.js", () => ({
  razorpay: () => ({ configured: () => true, keyId: () => "rzp_test_x", createOrder }),
}));

const { default: handler } = await import("../api/checkout/create-order.js");

function call(body: unknown) {
  const req = Object.assign(Readable.from([Buffer.from(JSON.stringify(body))]), { method: "POST", headers: { authorization: "Bearer jwt" } });
  const res: any = { statusCode: 0, headers: {}, body: "", setHeader(k: string, v: string) { this.headers[k] = v; }, end(b: string) { this.body = b; } };
  return handler(req as any, res).then(() => ({ status: res.statusCode, json: JSON.parse(res.body) }));
}

describe("POST /api/checkout/create-order and the sale guard", () => {
  beforeEach(() => { rpc.mockReset(); createOrder.mockReset(); });

  for (const error of ["not_published", "too_few_lessons", "not_for_sale"]) {
    it(`refuses (${error}) without creating a payment order`, async () => {
      rpc.mockResolvedValueOnce({ data: { ok: false, error }, error: null });
      const r = await call({ courseSlug: "ai-film-foundations" });
      expect(r.status).toBe(400);
      expect(r.json.error).toBe(error);
      expect(r.json.message).toMatch(/isn't (open|on sale)/);
      expect(createOrder).not.toHaveBeenCalled();
    });
  }

  it("creates a provider order only when the database accepts", async () => {
    rpc.mockResolvedValueOnce({ data: { ok: true, order_id: "o1", total: 149900, discount: 0, currency: "INR", title: "AI Film Foundations" }, error: null });
    rpc.mockResolvedValueOnce({ data: true, error: null });
    createOrder.mockResolvedValueOnce({ providerOrderId: "order_X" });
    const r = await call({ courseSlug: "ai-film-foundations" });
    expect(r.status).toBe(200);
    expect(createOrder).toHaveBeenCalledWith(expect.objectContaining({ amountPaise: 149900 }));
  });
});

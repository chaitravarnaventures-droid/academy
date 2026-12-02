import type { IncomingMessage, ServerResponse } from "node:http";

export function send(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(body));
}

export async function rawBody(req: IncomingMessage, limit = 256_000): Promise<string> {
  const pre = (req as any).body;
  if (typeof pre === "string") return pre;
  if (pre && typeof pre === "object") return JSON.stringify(pre);
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const c of req) {
    size += (c as Buffer).length;
    if (size > limit) throw new Error("payload_too_large");
    chunks.push(c as Buffer);
  }
  return Buffer.concat(chunks).toString("utf8");
}

export async function jsonBody<T = any>(req: IncomingMessage, limit = 8192): Promise<T | null> {
  try {
    return JSON.parse(await rawBody(req, limit)) as T;
  } catch {
    return null;
  }
}

export const bearer = (req: IncomingMessage) => {
  const h = req.headers.authorization || "";
  return h.startsWith("Bearer ") ? h.slice(7) : null;
};

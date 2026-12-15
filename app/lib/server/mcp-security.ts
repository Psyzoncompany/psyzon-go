import { createHash, randomBytes } from "node:crypto";

export const mcpOrigin = process.env.NODE_ENV === "production" ? "https://psyzon-go.vercel.app" : "http://localhost:3000";
export const mcpResource = `${mcpOrigin}/api/mcp`;
export const mcpScope = "psyzon:read";
export const digest = (value: string) => createHash("sha256").update(value).digest("hex");
export const secret = () => randomBytes(32).toString("base64url");

export function oauthError(error = "invalid_request", status = 400): never {
  throw Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
}

export function validRedirect(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 2048) return false;
  try {
    const url = new URL(value);
    return !url.username && !url.password && !url.hash &&
      (url.protocol === "https:" || (url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)));
  } catch { return false; }
}

export function requireOrigin(request: Request, sameOrigin = false) {
  const origin = request.headers.get("origin");
  const allowed = [mcpOrigin];
  if (!sameOrigin) allowed.push("https://chatgpt.com", "https://chat.openai.com");
  if ((sameOrigin && !origin) || (origin && !allowed.includes(origin))) oauthError("origin_not_allowed", 403);
}

export function verifyPkce(verifier: string, challenge: string) {
  return /^[A-Za-z0-9._~-]{43,128}$/.test(verifier) &&
    createHash("sha256").update(verifier).digest("base64url") === challenge;
}

export async function limitedJson(request: Request) {
  if (Number(request.headers.get("content-length")) > 32_768) oauthError("request_too_large", 413);
  const reader = request.body?.getReader();
  if (!reader) oauthError();
  const chunks: Uint8Array[] = [];
  let length = 0;
  for (;;) {
    const part = await reader.read();
    if (part.done) break;
    length += part.value.length;
    if (length > 32_768) { await reader.cancel(); oauthError("request_too_large", 413); }
    chunks.push(part.value);
  }
  const text = Buffer.concat(chunks).toString("utf8");
  try {
    const value = request.headers.get("content-type")?.includes("application/x-www-form-urlencoded")
      ? Object.fromEntries(new URLSearchParams(text)) : JSON.parse(text);
    if (!value || typeof value !== "object" || Array.isArray(value)) oauthError();
    return value as Record<string, unknown>;
  } catch { return oauthError(); }
}

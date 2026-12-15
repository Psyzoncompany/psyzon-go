import { authenticateMcp, mcpRateLimit } from "../../lib/server/mcp-auth";
import { handleMcpRequest } from "../../lib/server/mcp-server";
import { limitedJson, mcpOrigin, requireOrigin } from "../../lib/server/mcp-security";

export const runtime = "nodejs";
export const maxDuration = 60;

async function handle(request: Request) {
  try {
    requireOrigin(request);
    const identity = await authenticateMcp(request);
    await mcpRateLimit(`mcp:${identity.uid}`, 60);
    if (request.method !== "POST") return new Response(null, { status: 405, headers: { Allow: "POST" } });
    return await handleMcpRequest(request, await limitedJson(request), identity);
  } catch (error) {
    if (error instanceof Response) {
      if (error.status === 401) error.headers.set("WWW-Authenticate", `Bearer resource_metadata="${mcpOrigin}/.well-known/oauth-protected-resource", scope="psyzon:read"`);
      return error;
    }
    console.error("MCP request failed");
    return Response.json({ error: "temporarily_unavailable" }, { status: 503 });
  }
}

async function secured(request: Request) {
  const response = await handle(request);
  response.headers.set("Cache-Control", "no-store");
  return response;
}
export { secured as POST, secured as GET, secured as DELETE };

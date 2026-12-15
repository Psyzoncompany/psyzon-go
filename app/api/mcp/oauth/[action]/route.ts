import { authorizationRequest, authorizeMcp, exchangeMcpToken, manageMcpConnections, registerMcpClient } from "../../../../lib/server/mcp-auth";
import { requireOrigin } from "../../../../lib/server/mcp-security";

export const runtime = "nodejs";

async function handle(request: Request, context: { params: Promise<{ action: string }> }) {
  try {
    const { action } = await context.params;
    if (action === "authorize" && request.method === "GET") {
      const auth = await authorizationRequest(Object.fromEntries(new URL(request.url).searchParams));
      return Response.json({ clientName: auth.clientName, redirect: auth.redirect }, { headers: { "Cache-Control": "no-store" } });
    }
    if (action === "connections") {
      if (request.method === "DELETE") requireOrigin(request, true);
      if (["GET", "DELETE"].includes(request.method)) return await manageMcpConnections(request);
    }
    if (request.method === "POST") {
      if (action === "register") return await registerMcpClient(request);
      if (action === "token") return await exchangeMcpToken(request);
      if (action === "authorize") { requireOrigin(request, true); return await authorizeMcp(request); }
    }
    return Response.json({ error: "not_found" }, { status: 404 });
  } catch (error) {
    if (error instanceof Response) return error;
    console.error("MCP authorization failed");
    return Response.json({ error: "temporarily_unavailable" }, { status: 503 });
  }
}
export { handle as POST, handle as GET, handle as DELETE };

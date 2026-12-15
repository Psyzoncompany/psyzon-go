import { mcpOrigin, mcpResource, mcpScope } from "../../lib/server/mcp-security";

export async function GET(_request: Request, { params }: { params: Promise<{ document: string }> }) {
  const { document } = await params;
  if (document === "oauth-protected-resource") return Response.json({ resource: mcpResource, authorization_servers: [mcpOrigin], scopes_supported: [mcpScope], bearer_methods_supported: ["header"], resource_name: "Psyzon GO" });
  if (document === "oauth-authorization-server") return Response.json({ issuer: mcpOrigin, authorization_endpoint: `${mcpOrigin}/mcp/connect`, token_endpoint: `${mcpOrigin}/api/mcp/oauth/token`,
    registration_endpoint: `${mcpOrigin}/api/mcp/oauth/register`, response_types_supported: ["code"], grant_types_supported: ["authorization_code", "refresh_token"],
    token_endpoint_auth_methods_supported: ["none"], code_challenge_methods_supported: ["S256"], scopes_supported: [mcpScope] });
  return new Response(null, { status: 404 });
}

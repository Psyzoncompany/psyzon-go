import assert from "node:assert/strict";
import { after, test, mock } from "node:test";
import { createHash } from "node:crypto";
import { initializeApp, deleteApp, applicationDefault } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { getAuth } from "firebase-admin/auth";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { authorizationRequest, authorizeMcp, exchangeMcpToken, authenticateMcp, manageMcpConnections, registerMcpClient } from "../app/lib/server/mcp-auth";
import { digest, mcpOrigin, mcpResource, secret, validRedirect, verifyPkce } from "../app/lib/server/mcp-security";
import { POST } from "../app/api/mcp/route";

if (process.env.FIRESTORE_EMULATOR_HOST !== "127.0.0.1:8080" || !process.env.FIREBASE_AUTH_EMULATOR_HOST?.endsWith(":9099")) throw new Error("MCP_TEST_REQUIRES_LOCAL_EMULATORS");
const credential = applicationDefault();
credential.getAccessToken = async () => ({ access_token: "owner", expires_in: 3600 });
const app = initializeApp({ projectId: "psyzon-go-rules-test", credential });
const db = getFirestore(app);
const auth = getAuth(app);
const verifyToken = auth.verifyIdToken.bind(auth);
// Adapt the emulator's unsigned tokens to the production HTTP guard's JWT shape.
mock.method(auth, "verifyIdToken", (token: string, checkRevoked?: boolean) =>
  verifyToken(token.endsWith(".emulator") ? token.slice(0, -8) : token, checkRevoked));
after(async () => { await db.terminate(); await deleteApp(app); });
const jsonRequest = (path: string, data: unknown, token?: string, method = "POST") => new Request(`${mcpOrigin}${path}`, {
  method, headers: { "Content-Type": "application/json", Origin: mcpOrigin, ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(data),
});
async function expectStatus(action: () => Promise<unknown>, status: number) {
  await assert.rejects(action, error => error instanceof Response && error.status === status);
}

test("MCP rejects unsafe redirects, foreign origins and missing credentials", async () => {
  for (const url of ["javascript:alert(1)", "https://user:password@example.com/cb", "https://example.com/#fragment", "http://example.com/cb"]) assert.equal(validRedirect(url), false);
  assert.equal(validRedirect("https://chatgpt.com/connector/oauth/callback"), true);
  const verifier = secret();
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  assert.equal(verifyPkce(verifier, challenge), true);
  assert.equal(verifyPkce(secret(), challenge), false);
  assert.equal((await POST(new Request(mcpResource, { method: "POST", headers: { Origin: "https://attacker.example" } }))).status, 403);
  const response = await POST(new Request(mcpResource, { method: "POST" }));
  assert.equal(response.status, 401);
  assert.match(response.headers.get("www-authenticate") || "", /oauth-protected-resource/);
});

test("OAuth PKCE, token rotation, tenant isolation, read-only tools and revocation work together", async () => {
  const suffix = secret().slice(0, 12);
  const signup = await fetch("http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=test", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: `mcp-${suffix}@example.com`, password: secret(), returnSecureToken: true }),
  });
  const account = await signup.json();
  assert.ok(account.idToken);
  // The emulator skips signature verification. Keep the three nonempty JWT
  // segments required by the production HTTP authentication guard.
  if (account.idToken.endsWith(".")) account.idToken += "emulator";
  await getAuth(app).verifyIdToken(account.idToken, true);
  const uid = account.localId;
  await db.doc(`users/${uid}/orders/own`).set({ customer: "Cliente autorizado", product: "Camisa", status: "Produção", quantity: 3, total: 150 });
  await db.doc("users/other-mcp-owner/orders/secret").set({ customer: "Cliente de outra conta", quantity: 999 });
  const registration = await registerMcpClient(jsonRequest("/register", { client_name: "Teste MCP", redirect_uris: ["https://chatgpt.com/connector/oauth/callback"] }));
  const client = await registration.json();
  const verifier = secret();
  const params = { client_id: client.client_id, redirect_uri: client.redirect_uris[0], response_type: "code", resource: mcpResource, scope: "psyzon:read", state: "state-mcp",
    code_challenge_method: "S256", code_challenge: createHash("sha256").update(verifier).digest("base64url") };
  await expectStatus(() => authorizationRequest({ ...params, redirect_uri: "https://attacker.example/callback" }), 400);
  const authorization = await authorizeMcp(jsonRequest("/authorize", params, account.idToken)).catch(async error => {
    if (error instanceof Response) throw new Error(`authorize: ${error.status} ${await error.text()}`);
    throw error;
  });
  const callback = new URL((await authorization.json()).redirect);
  assert.equal(callback.searchParams.get("state"), "state-mcp");
  const exchange = { grant_type: "authorization_code", code: callback.searchParams.get("code"), code_verifier: verifier, client_id: client.client_id, redirect_uri: params.redirect_uri, resource: mcpResource };
  await expectStatus(() => exchangeMcpToken(jsonRequest("/token", { ...exchange, code_verifier: secret() })), 400);
  await expectStatus(() => exchangeMcpToken(jsonRequest("/token", { ...exchange, resource: "https://attacker.example" })), 400);
  const tokens = await (await exchangeMcpToken(jsonRequest("/token", exchange))).json();
  const renewal = (await db.doc(`mcpSecurity/refresh-${digest(tokens.refresh_token)}`).get()).data();
  const authorizedGrant = (await db.doc(`mcpSecurity/grant-${renewal!.grantId}`).get()).data();
  assert.equal(authorizedGrant!.expiresAt - authorizedGrant!.createdAt, 365 * 86400_000);
  assert.equal(renewal!.expiresAt, authorizedGrant!.expiresAt);
  assert.equal(tokens.expires_in, 3600);
  await expectStatus(() => exchangeMcpToken(jsonRequest("/token", exchange)), 400);
  const identity = await authenticateMcp(new Request(mcpResource, { headers: { Authorization: `Bearer ${tokens.access_token}` } }));
  assert.equal(identity.uid, uid);
  assert.equal((await db.doc(`mcpSecurity/access-${digest(tokens.access_token)}`).get()).get("access_token"), undefined);

  const sdk = new Client({ name: "test-client", version: "1.0" });
  const transport = new StreamableHTTPClientTransport(new URL(mcpResource), {
    requestInit: { headers: { Authorization: `Bearer ${tokens.access_token}` } },
    fetch: async (input, init) => POST(new Request(input, init)),
  });
  await sdk.connect(transport);
  const listed = await sdk.listTools();
  assert.equal(listed.tools.length, 16);
  assert.ok(listed.tools.every(tool => tool.annotations?.readOnlyHint));
  assert.ok(!listed.tools.some(tool => /update_|delete_|create_/.test(tool.name)));
  const result = await sdk.callTool({ name: "get_orders", arguments: {} });
  const text = JSON.stringify(result);
  assert.match(text, /Cliente autorizado/);
  assert.doesNotMatch(text, /Cliente de outra conta/);
  await assert.rejects(() => sdk.callTool({ name: "delete_transaction", arguments: { transactionId: "secret" } }));
  await assert.rejects(() => sdk.callTool({ name: "get_orders", arguments: { uid: "other-mcp-owner" } }));
  await assert.rejects(() => sdk.callTool({ name: "get_orders", arguments: { limit: 500 } }));
  await db.doc(`users/${uid}/aiSettings/settings`).set({ financialAnalysis: false });
  await assert.rejects(() => sdk.callTool({ name: "get_open_finance", arguments: {} }));
  assert.match(JSON.stringify(await sdk.callTool({ name: "get_orders", arguments: {} })), /Cliente autorizado/);
  await db.doc(`users/${uid}/aiSettings/settings`).set({ enabled: false });
  await assert.rejects(() => sdk.listTools());
  await db.doc(`users/${uid}/aiSettings/settings`).set({ enabled: true, financialAnalysis: true });
  await sdk.close();

  const refresh = { grant_type: "refresh_token", refresh_token: tokens.refresh_token, client_id: client.client_id, resource: mcpResource };
  const next = await (await exchangeMcpToken(jsonRequest("/token", refresh))).json();
  assert.equal((await db.doc(`mcpSecurity/refresh-${digest(next.refresh_token)}`).get()).get("expiresAt"), authorizedGrant!.expiresAt);
  await expectStatus(() => exchangeMcpToken(jsonRequest("/token", refresh)), 400);
  assert.notEqual(next.access_token, tokens.access_token);
  const connections = await (await manageMcpConnections(new Request(`${mcpOrigin}/connections`, { headers: { Authorization: `Bearer ${account.idToken}` } }))).json();
  const grantId = connections.connections[0].id;
  assert.ok(grantId);
  const other = await getAuth(app).createUser({ uid: `other-${suffix}` });
  await db.doc(`mcpSecurity/grant-other-${suffix}`).set({ uid: other.uid, expiresAt: Date.now() + 3600_000, revoked: false });
  await expectStatus(() => manageMcpConnections(jsonRequest("/connections", { id: `grant-other-${suffix}` }, account.idToken, "DELETE")), 404);
  await manageMcpConnections(jsonRequest("/connections", { id: grantId }, account.idToken, "DELETE"));
  for (const access of [tokens.access_token, next.access_token]) await expectStatus(() => authenticateMcp(new Request(mcpResource, { headers: { Authorization: `Bearer ${access}` } })), 401);
  await expectStatus(() => exchangeMcpToken(jsonRequest("/token", { ...refresh, refresh_token: next.refresh_token })), 400);
});

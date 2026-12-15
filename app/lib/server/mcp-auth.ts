import { Timestamp } from "firebase-admin/firestore";
import { getAdminAuth, getAdminFirestore, type FirebaseIdentity } from "./firebase-admin";
import { authenticateFirebaseRequest } from "./firebase-rest";
import { digest, limitedJson, mcpResource, mcpScope, oauthError, secret, validRedirect, verifyPkce } from "./mcp-security";

const store = () => getAdminFirestore().collection("mcpSecurity");
const response = (data: unknown) => Response.json(data, { headers: { "Cache-Control": "no-store", Pragma: "no-cache" } });
const string = (value: unknown) => typeof value === "string" ? value : "";

export async function mcpRateLimit(key: string, limit: number) {
  const minute = Math.floor(Date.now() / 60_000);
  const ref = store().doc(`rate-${digest(key)}-${minute}`);
  await getAdminFirestore().runTransaction(async tx => {
    const count = Number((await tx.get(ref)).get("count") || 0);
    if (count >= limit) oauthError("rate_limit_exceeded", 429);
    tx.set(ref, { count: count + 1, expiresAt: Timestamp.fromMillis((minute + 2) * 60_000) });
  });
}

export async function registerMcpClient(request: Request) {
  await mcpRateLimit(`register:${request.headers.get("x-forwarded-for") || "unknown"}`, 10);
  const body = await limitedJson(request);
  const uris = body.redirect_uris;
  if (!Array.isArray(uris) || !uris.length || uris.length > 5 || !uris.every(validRedirect)) oauthError("invalid_redirect_uri");
  if (body.token_endpoint_auth_method && body.token_endpoint_auth_method !== "none") oauthError("invalid_client_metadata");
  const client = { client_id: secret(), client_name: string(body.client_name).slice(0, 100) || "Cliente MCP", redirect_uris: uris,
    token_endpoint_auth_method: "none", grant_types: ["authorization_code", "refresh_token"], response_types: ["code"] };
  await store().doc(`client-${client.client_id}`).set(client);
  return response(client);
}

export async function authorizationRequest(params: Record<string, unknown>) {
  const clientId = string(params.client_id);
  if (!/^[\w-]{43}$/.test(clientId)) oauthError("invalid_client");
  const client = (await store().doc(`client-${clientId}`).get()).data();
  const redirect = string(params.redirect_uri);
  if (!client || !validRedirect(redirect) || !client.redirect_uris.includes(redirect)) oauthError("invalid_redirect_uri");
  if (params.response_type !== "code" || params.code_challenge_method !== "S256" ||
      !/^[\w-]{43}$/.test(string(params.code_challenge)) || string(params.state).length > 2048) oauthError();
  if (params.resource !== mcpResource) oauthError("invalid_target");
  if (params.scope && params.scope !== mcpScope) oauthError("invalid_scope");
  return { clientId, clientName: String(client.client_name), redirect, challenge: string(params.code_challenge), state: string(params.state) };
}

export async function authorizeMcp(request: Request) {
  const identity = await authenticateFirebaseRequest(request);
  await mcpRateLimit(`authorize:${identity.uid}`, 12);
  const auth = await authorizationRequest(await limitedJson(request));
  const grantId = secret();
  const code = secret();
  const now = Date.now();
  const batch = getAdminFirestore().batch();
  batch.set(store().doc(`grant-${grantId}`), { uid: identity.uid, clientId: auth.clientId, clientName: auth.clientName, createdAt: now, expiresAt: now + 365 * 86400_000, revoked: false });
  batch.set(store().doc(`code-${digest(code)}`), { grantId, clientId: auth.clientId, redirect: auth.redirect, challenge: auth.challenge, expiresAt: now + 300_000 });
  await batch.commit();
  const redirect = new URL(auth.redirect);
  redirect.searchParams.set("code", code);
  if (auth.state) redirect.searchParams.set("state", auth.state);
  return response({ redirect: redirect.href });
}

export async function exchangeMcpToken(request: Request) {
  await mcpRateLimit(`token:${request.headers.get("x-forwarded-for") || "unknown"}`, 60);
  const body = await limitedJson(request);
  if (body.resource !== mcpResource) oauthError("invalid_target");
  const refresh = body.grant_type === "refresh_token";
  if (!refresh && body.grant_type !== "authorization_code") oauthError("unsupported_grant_type");
  const credential = string(refresh ? body.refresh_token : body.code);
  if (!/^[\w-]{43}$/.test(credential)) oauthError("invalid_grant");
  const source = store().doc(`${refresh ? "refresh" : "code"}-${digest(credential)}`);
  const accessToken = secret(), refreshToken = secret();
  const now = Date.now();
  await getAdminFirestore().runTransaction(async tx => {
    const data = (await tx.get(source)).data();
    if (!data || data.expiresAt <= now || data.clientId !== body.client_id) oauthError("invalid_grant");
    if (!refresh && (data.redirect !== body.redirect_uri || !verifyPkce(string(body.code_verifier), data.challenge))) oauthError("invalid_grant");
    const grantRef = store().doc(`grant-${data.grantId}`);
    const grant = (await tx.get(grantRef)).data();
    if (!grant || grant.revoked || grant.expiresAt <= now) oauthError("invalid_grant");
    tx.delete(source);
    const tokenData = { grantId: data.grantId, clientId: data.clientId, resource: mcpResource };
    tx.set(store().doc(`access-${digest(accessToken)}`), { ...tokenData, expiresAt: now + 3600_000 });
    tx.set(store().doc(`refresh-${digest(refreshToken)}`), { ...tokenData, expiresAt: grant.expiresAt });
    tx.update(grantRef, { lastUsedAt: now });
  });
  return response({ access_token: accessToken, refresh_token: refreshToken, token_type: "Bearer", expires_in: 3600, scope: mcpScope });
}

export async function authenticateMcp(request: Request): Promise<FirebaseIdentity> {
  const token = request.headers.get("authorization")?.match(/^Bearer ([\w-]{43})$/)?.[1];
  if (!token) oauthError("invalid_token", 401);
  const data = (await store().doc(`access-${digest(token)}`).get()).data();
  if (!data || data.resource !== mcpResource || data.expiresAt <= Date.now()) oauthError("invalid_token", 401);
  const grant = (await store().doc(`grant-${data.grantId}`).get()).data();
  if (!grant || grant.revoked || grant.expiresAt <= Date.now()) oauthError("invalid_token", 401);
  const user = await getAdminAuth().getUser(grant.uid);
  if (user.disabled || new Date(user.tokensValidAfterTime || 0).getTime() > grant.createdAt) oauthError("invalid_token", 401);
  const lock = await getAdminFirestore().collection("backupLocks").doc(user.uid).get();
  if (lock.get("operation") === "restore" && lock.get("status") === "working" && lock.get("expiresAt")?.toMillis() > Date.now()) oauthError("restore_in_progress", 423);
  return { uid: user.uid, email: user.email || "", displayName: user.displayName || "", emailVerified: user.emailVerified,
    signInProvider: user.providerData.some(provider => provider.providerId === "google.com") ? "google.com" : "", admin: user.customClaims?.admin === true,
    idToken: "", decodedToken: { ...user.customClaims, uid: user.uid } as FirebaseIdentity["decodedToken"] };
}

export async function manageMcpConnections(request: Request) {
  const identity = await authenticateFirebaseRequest(request);
  const grants = await store().where("uid", "==", identity.uid).get();
  if (request.method === "DELETE") {
    const id = string((await limitedJson(request)).id);
    const grant = grants.docs.find(doc => doc.id === id);
    if (!grant) oauthError("not_found", 404);
    await grant.ref.update({ revoked: true });
    return response({ revoked: true });
  }
  return response({ connections: grants.docs.filter(doc => !doc.get("revoked") && doc.get("expiresAt") > Date.now()).map(doc => ({ id: doc.id, name: doc.get("clientName"), createdAt: doc.get("createdAt"), expiresAt: doc.get("expiresAt") })) });
}

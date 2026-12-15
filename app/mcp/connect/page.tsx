"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { getApps, initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, type User } from "firebase/auth";
import { Link2, ShieldCheck } from "lucide-react";
import "./connect.css";

type Connection = { id: string; name: string; expiresAt: number };
export default function McpConnect() {
  const [user, setUser] = useState<User | null>(null);
  const [client, setClient] = useState<{ clientName: string; redirect: string } | null>(null);
  const [connections, setConnections] = useState<Connection[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const params = useSearchParams();
  const connecting = params.has("client_id");
  const query = params.toString();

  useEffect(() => {
    const app = getApps()[0] ?? initializeApp({ apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY, authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID, appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID });
    return onAuthStateChanged(getAuth(app), account => { setUser(account); setReady(true); });
  }, []);

  useEffect(() => {
    if (!connecting) return;
    let active = true;
    fetch(`/api/mcp/oauth/authorize?${query}`).then(async response => {
      if (!response.ok) throw new Error("A solicitação de conexão é inválida ou expirou.");
      const value = await response.json();
      if (active) setClient(value);
    }).catch(reason => { if (active) setError(reason.message); });
    return () => { active = false; };
  }, [connecting, query]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    user.getIdToken().then(token => fetch("/api/mcp/oauth/connections", { headers: { Authorization: `Bearer ${token}` } })).then(async response => {
      if (!response.ok) throw new Error("Não foi possível consultar as conexões.");
      const value = await response.json();
      if (active) setConnections(value.connections);
    }).catch(reason => { if (active) setError(reason.message); });
    return () => { active = false; };
  }, [user]);

  async function run(action: () => Promise<void>) {
    setBusy(true); setError("");
    try { await action(); } catch (reason) { setError(reason instanceof Error ? reason.message : "Tente novamente."); }
    finally { setBusy(false); }
  }

  async function authorize() {
    if (!user || !client) return;
    const response = await fetch("/api/mcp/oauth/authorize", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` },
      body: JSON.stringify(Object.fromEntries(new URLSearchParams(window.location.search))) });
    if (!response.ok) throw new Error("Não foi possível autorizar. Entre novamente e tente outra vez.");
    window.location.assign((await response.json()).redirect);
  }

  async function revoke(id: string) {
    if (!user) return;
    const response = await fetch("/api/mcp/oauth/connections", { method: "DELETE", headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` }, body: JSON.stringify({ id }) });
    if (!response.ok) throw new Error("Não foi possível remover a conexão.");
    setConnections(previous => previous.filter(connection => connection.id !== id));
  }

  return <main className="mcp-connect"><section className="panel mcp-connect-card">
    <ShieldCheck size={32} aria-hidden="true" /><h1>{connecting ? "Conectar ao Psyzon GO" : "Conexões de IA"}</h1>
    {!ready && <p role="status">Verificando sua conta…</p>}
    {error && <p role="alert">{error}</p>}
    {ready && !user && <button className="primary" disabled={busy} onClick={() => void run(async () => { await signInWithPopup(getAuth(), new GoogleAuthProvider()); })}>Entrar com Google</button>}
    {user && <><p>Conta conectada <strong>{user.email}</strong></p>
      {client && <><h2>{client.clientName}</h2><p>Poderá consultar pedidos, clientes, contas a pagar e receber, materiais, costureiras, notas e afazeres desta conta.</p>
        <p>Acesso válido por 30 dias. Você pode removê-lo a qualquer momento.</p><p className="mcp-destination">Retorno para {client.redirect}</p>
        <button className="primary" disabled={busy} onClick={() => void run(authorize)}><Link2 size={18} /> {busy ? "Autorizando…" : "Permitir consultas"}</button></>}
      {!connecting && <><p>Endereço para adicionar ao seu aplicativo de IA</p><code>https://psyzon-go.vercel.app/api/mcp</code>
        <h2>Acessos autorizados</h2>{!connections.length && <p>Nenhuma conexão ativa.</p>}
        {connections.map(connection => <div className="mcp-connection" key={connection.id}><div><strong>{connection.name}</strong><small>Até {new Date(connection.expiresAt).toLocaleDateString("pt-BR")}</small></div>
          <button className="secondary" disabled={busy} onClick={() => void run(() => revoke(connection.id))}>Remover acesso</button></div>)}</>}
    </>}
    <Link href="/#mais">Voltar ao Psyzon GO</Link>
  </section></main>;
}

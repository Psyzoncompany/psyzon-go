"use client";

import { Check, ChevronRight } from "lucide-react";

export default function AuthScreenV2({
  error,
  onSignIn,
}: {
  error: string;
  onSignIn: () => void;
}) {
  return (
    <main className="auth-screen auth-screen-v2">
      <section className="auth-shell">
        <div className="auth-showcase">
          <div className="auth-logo">
            <img
              src="/brand-mark.webp"
              width="54"
              height="54"
              alt="PSYZON GO"
            />
            <span>
              <b>PSYZON</b>
              <small>GO</small>
            </span>
          </div>
          <div className="auth-message">
            <span className="auth-kicker">
              GESTÃO QUE ACOMPANHA SUA PRODUÇÃO
            </span>
            <h1>
              Controle a empresa.
              <br />
              Sem perder o ritmo.
            </h1>
            <p>
              Pedidos, clientes, produção e financeiro trabalhando juntos em uma
              visão simples.
            </p>
          </div>
          <div className="auth-benefits">
            <span>
              <Check size={15} />
              <b>Dados privados por conta</b>
            </span>
            <span>
              <Check size={15} />
              <b>Sincronização em tempo real</b>
            </span>
            <span>
              <Check size={15} />
              <b>Custos e prazos sob controle</b>
            </span>
          </div>
        </div>
        <div className="auth-access">
          <div>
            <span className="auth-kicker">ACESSO SEGURO</span>
            <h2>Bem-vindo ao seu centro de operação.</h2>
            <p>
              Entre com sua conta Google para acessar seus dados no Firestore.
            </p>
          </div>
          <button className="google-button" onClick={onSignIn}>
            <span>G</span>
            <b>Continuar com Google</b>
            <ChevronRight size={17} />
          </button>
          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}
          <div className="auth-security">
            <span>
              <span />
            </span>
            <div>
              <b>Conexão protegida</b>
              <small>Seus dados ficam vinculados somente à sua conta.</small>
            </div>
          </div>
          <small className="auth-version">
            PSYZON COMPANY · OPERAÇÃO EM TEMPO REAL
          </small>
        </div>
      </section>
    </main>
  );
}

"use client";

import { Check, RotateCcw } from "lucide-react";

export default function ConnectionErrorScreen({
  message,
}: {
  message: string;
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
              <b>Dados centralizados</b>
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
            <span className="auth-kicker">CONFIGURAÇÃO DO FIRESTORE</span>
            <h2>Não foi possível abrir os dados.</h2>
            <p>{message}</p>
          </div>
          <button
            className="google-button"
            onClick={() => window.location.reload()}
          >
            <RotateCcw size={17} />
            <b>Tentar novamente</b>
          </button>
          <div className="auth-security">
            <span>
              <span />
            </span>
            <div>
              <b>Cloud Firestore</b>
              <small>O login Google foi removido nesta etapa.</small>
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

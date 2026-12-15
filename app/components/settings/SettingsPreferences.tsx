"use client";
/* eslint jsx-a11y/label-has-associated-control: ["error", { "depth": 3 }] */
import dynamic from "next/dynamic";
import { Capacitor } from "@capacitor/core";
import {
  AlertTriangle,
  Bell,
  BriefcaseBusiness,
  LogOut,
  RotateCcw,
  Settings,
} from "lucide-react";
import type { User } from "firebase/auth";
import type useInterfaceAppearance from "../../useInterfaceAppearance";
const AppearanceSettings = dynamic(() => import("../../AppearanceSettings"), {
  ssr: false,
});
export type UISize = "compact" | "comfortable" | "large" | "extra-large";
export type SettingsPreferencesProps = {
  interfaceAppearance: ReturnType<typeof useInterfaceAppearance>;
  firebaseState: "connecting" | "live" | "error" | "unconfigured";
  dark: boolean;
  setDark: (value: boolean) => void;
  privateValues: boolean;
  requestPrivacy: (value: boolean) => void;
  uiSize: UISize;
  setUiSize: (size: UISize) => void;
  notificationsEnabled: boolean;
  setNotificationsEnabled: (enabled: boolean) => void;
  notificationBusy: boolean;
  webPushReady: boolean;
  webPushMessage: string;
  testNotifications: () => void;
  user: User;
  onSignOut: () => void;
  onReset: () => void;
  resetting: boolean;
};

export default function SettingsPreferences({
  interfaceAppearance,
  firebaseState,
  dark,
  setDark,
  privateValues,
  requestPrivacy,
  uiSize,
  setUiSize,
  notificationsEnabled,
  setNotificationsEnabled,
  notificationBusy,
  webPushReady,
  webPushMessage,
  testNotifications,
  user,
  onSignOut,
  onReset,
  resetting,
}: SettingsPreferencesProps) {
  const sizes: { value: UISize; label: string; hint: string }[] = [
    { value: "compact", label: "Pequena", hint: "90%" },
    { value: "comfortable", label: "Normal", hint: "100%" },
    { value: "large", label: "Grande", hint: "114%" },
    { value: "extra-large", label: "Muito grande", hint: "128%" },
  ];
  return (
    <>
      <div className="page-heading compact">
        <div>
          <span className="eyebrow">PREFERÊNCIAS</span>
          <h1>Configurações</h1>
        </div>
      </div>
      <AppearanceSettings {...interfaceAppearance} />
      <div className="settings-grid">
        <section className="panel settings-card">
          <div className="settings-icon">
            <Settings size={20} />
          </div>
          <div>
            <h3>Aparência e privacidade</h3>
          </div>
          <label>
            <span>
              <b>Tema escuro</b>
              <small>Mais confortável à noite</small>
            </span>
            <input
              type="checkbox"
              checked={dark}
              onChange={(event) => setDark(event.target.checked)}
            />
          </label>
          <label>
            <span>
              <b>Ocultar totais financeiros</b>
              <small>Somente A pagar e A receber</small>
            </span>
            <input
              type="checkbox"
              checked={privateValues}
              onChange={(event) => requestPrivacy(event.target.checked)}
            />
          </label>
          <div className="interface-size">
            <span>
              <b>Tamanho das letras</b>
              <small>
                Escolha um tamanho confortável para ler sem forçar a vista
              </small>
            </span>
            <div>
              {sizes.map((size) => (
                <button
                  key={size.value}
                  type="button"
                  aria-pressed={uiSize === size.value}
                  className={uiSize === size.value ? "active" : ""}
                  onClick={() => setUiSize(size.value)}
                >
                  <b>{size.label}</b>
                  <small>{size.hint}</small>
                </button>
              ))}
            </div>
          </div>
        </section>
        <section className="panel settings-card">
          <div className="settings-icon">
            <Bell size={20} />
          </div>
          <div>
            <h3>Alertas importantes</h3>
          </div>
          <label>
            <span>
              <b>Notificações do sistema</b>
              <small>
                {Capacitor.isNativePlatform()
                  ? "Lembretes às 08:00, 14:00 e 19:00"
                  : "Aviso diário de pendências a partir das 08:00, mesmo com o site fechado"}
              </small>
            </span>
            <input
              type="checkbox"
              checked={notificationsEnabled}
              disabled={
                notificationBusy ||
                (!Capacitor.isNativePlatform() && !webPushReady)
              }
              onChange={(event) =>
                setNotificationsEnabled(event.target.checked)
              }
            />
          </label>
          {!Capacitor.isNativePlatform() && (
            <>
              {webPushMessage && (
                <div className="settings-note" role="status">
                  <AlertTriangle size={16} />
                  <span>{webPushMessage}</span>
                </div>
              )}
              {notificationsEnabled && (
                <button
                  className="secondary"
                  type="button"
                  disabled={notificationBusy}
                  onClick={testNotifications}
                >
                  <Bell size={16} /> Enviar teste neste dispositivo
                </button>
              )}
            </>
          )}
        </section>
        <section className="panel settings-card settings-data">
          <div className="settings-icon">
            <BriefcaseBusiness size={20} />
          </div>
          <div>
            <h3>Dados e sincronização</h3>
          </div>
          <div className={`connection-box ${firebaseState}`}>
            <span />
            <div>
              <b>
                {firebaseState === "live"
                  ? "Firestore conectado"
                  : firebaseState === "error"
                    ? "Falha na sincronização"
                    : "Conectando ao Firestore"}
              </b>
              <small>
                {firebaseState === "live"
                  ? "Alterações sincronizadas em tempo real"
                  : "Verificando a conexão com os dados"}
              </small>
            </div>
          </div>
          <div className="account-row">
            <span>
              <b>{user.displayName || "Conta Google"}</b>
              <small>{user.email}</small>
            </span>
            <button className="secondary" onClick={onSignOut}>
              <LogOut size={16} /> Sair
            </button>
          </div>
          <div className="danger-zone">
            <div>
              <b>Resetar todos os dados</b>
              <small>
                Apaga pedidos, clientes, contas e movimentações desta conta.
              </small>
            </div>
            <button
              className="danger-button"
              onClick={onReset}
              disabled={resetting}
            >
              <RotateCcw size={16} /> {resetting ? "Apagando…" : "Resetar tudo"}
            </button>
          </div>
        </section>
      </div>
    </>
  );
}

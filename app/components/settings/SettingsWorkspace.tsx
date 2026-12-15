"use client";

import dynamic from "next/dynamic";
import { Settings } from "lucide-react";
import { PaymentFeedbackSettings } from "../../PaymentFeedback";
import type useInterfaceSounds from "../../useInterfaceSounds";
import SettingsPreferences, {
  type SettingsPreferencesProps,
} from "./SettingsPreferences";

const BackupSettings = dynamic(() => import("../../BackupSettings"));
const InterfaceSoundSettings = dynamic(
  () => import("../../InterfaceSoundSettings"),
  { ssr: false },
);

type Props = SettingsPreferencesProps & {
  uid: string;
  consoleTheme: boolean;
  interfaceSounds: ReturnType<typeof useInterfaceSounds>;
};

export default function SettingsWorkspace({
  uid,
  consoleTheme,
  interfaceSounds,
  ...preferences
}: Props) {
  return (
    <>
      <SettingsPreferences {...preferences} />
      <section className="panel settings-card">
        <div className="settings-icon">
          <Settings size={20} />
        </div>
        <h3>Conexões de IA</h3>
        <a className="secondary" href="/mcp/connect">
          Gerenciar acesso ao Psyzon GO
        </a>
      </section>
      <BackupSettings key={`backup-${uid}`} user={preferences.user} />
      <InterfaceSoundSettings
        {...interfaceSounds}
        consoleTheme={consoleTheme}
      />
      <PaymentFeedbackSettings key={`feedback-${uid}`} uid={uid} />
    </>
  );
}

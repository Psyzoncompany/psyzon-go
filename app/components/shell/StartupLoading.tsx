"use client";

import Image from "next/image";

export default function StartupLoading({ firstName }: { firstName?: string }) {
  return (
    <main
      className="loading-state"
      role="status"
      aria-label="Carregando Psyzon GO"
    >
      <div className="loading-brand">
        <Image
          src="/brand-mark.webp"
          alt="Psyzon GO"
          width={72}
          height={72}
          priority
        />
        <h1>
          {firstName
            ? `Boas-vindas, ${firstName}!`
            : "Boas-vindas ao Psyzon GO"}
        </h1>
        <div className="loading-track" aria-hidden="true">
          <span />
        </div>
      </div>
    </main>
  );
}

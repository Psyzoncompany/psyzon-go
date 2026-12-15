"use client";

import type { LucideIcon } from "lucide-react";

export default function NavButton({
  item,
  active,
  onClick,
}: {
  item: { label: string; icon: LucideIcon };
  active: boolean;
  onClick: () => void;
}) {
  const Icon = item.icon;
  return (
    <button
      className={active ? "active" : ""}
      aria-current={active ? "page" : undefined}
      onClick={onClick}
      title={item.label}
      aria-label={item.label}
    >
      <Icon size={20} />
      <span>{item.label}</span>
    </button>
  );
}

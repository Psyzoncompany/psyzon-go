"use client";

import { ChevronRight, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export default function Metric({
  icon: Icon,
  label,
  value,
  detail,
  onClick,
}: {
  icon: LucideIcon;
  label: string;
  value: ReactNode;
  detail: ReactNode;
  onClick?: () => void;
}) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag className="metric-card" onClick={onClick}>
      <div className="metric-top">
        <span>
          <Icon size={19} />
        </span>
        <small>{label}</small>
        {onClick && <ChevronRight size={16} />}
      </div>
      <strong>{value}</strong>
      <div className="metric-detail">{detail}</div>
    </Tag>
  );
}

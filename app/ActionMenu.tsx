"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import "./action-menu.css";

export default function ActionMenu({ label, children, icon }: { label: string; children: ReactNode; icon?: ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const root = ref.current;
    const doc = root?.ownerDocument;
    if (!root || !doc) return;
    const outside = (event: Event) => {
      const target = event.target as Element | null;
      if (target && !root.contains(target) && !target.closest(".themed-select-menu")) root.open = false;
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault(); event.stopPropagation();
      root.open = false;
      root.querySelector("summary")?.focus();
    };
    doc.addEventListener("pointerdown", outside, true);
    doc.addEventListener("focusin", outside, true);
    doc.addEventListener("keydown", escape);
    return () => { doc.removeEventListener("pointerdown", outside, true); doc.removeEventListener("focusin", outside, true); doc.removeEventListener("keydown", escape); };
  }, [open]);
  return <details ref={ref} className="action-menu" onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>{icon}{label}<ChevronDown size={14} aria-hidden="true" /></summary>
    <div className="action-menu-content">{children}</div>
  </details>;
}

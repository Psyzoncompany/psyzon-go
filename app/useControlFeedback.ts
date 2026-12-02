"use client";

import { useEffect } from "react";
import type { InterfaceAppearance } from "./interface-appearance";

const controls = 'button, a[href], summary, select, input:is([type="button"],[type="submit"],[type="reset"],[type="checkbox"],[type="radio"]), [role="button"], [role="tab"], [role="switch"], [role="checkbox"], [role="radio"], [role="menuitem"]';
const enabled = `:root[data-control-feedback="on"] :is(${controls}):not(:disabled):not([aria-disabled="true"]):not(.modal-dismiss):not([data-control-motion="off"])`;
const feedbackStyles = `
@media screen and (prefers-reduced-motion: no-preference) {
  ${enabled} {
    -webkit-tap-highlight-color: transparent;
    transition: scale 260ms cubic-bezier(.22,1.35,.36,1), background-color 160ms ease, border-color 160ms ease, color 160ms ease, box-shadow 220ms ease, translate 220ms ease, transform 220ms ease, opacity 160ms ease;
  }
  ${enabled}:active { scale: .955; transition-duration: 90ms; }
}
`;

/** One delegated listener also covers lazy pages, portals and the floating window. */
export default function useControlFeedback(motion: InterfaceAppearance["motion"], floatingHost: Window | null) {
  useEffect(() => {
    if (motion === "reduced") return;
    const documents = [document, ...(floatingHost && !floatingHost.closed ? [floatingHost.document] : [])];
    const cleanups = documents.map(installFeedback);
    return () => cleanups.forEach(cleanup => cleanup());
  }, [motion, floatingHost]);
}

function installFeedback(doc: Document) {
  const context = doc.defaultView;
  if (!context) return () => {};
  const host: Window = context;
  const preference = host.matchMedia("(prefers-reduced-motion: reduce)");
  const printing = host.matchMedia("print");
  const animations = new Map<Element, Animation>();
  const recent = new WeakMap<Element, { at: number; forwarded: boolean }>();
  const sheet = doc.createElement("style");
  sheet.dataset.controlFeedback = "";
  sheet.textContent = feedbackStyles;
  doc.head.append(sheet);
  doc.documentElement.dataset.controlFeedback = "on";

  function clear() {
    for (const animation of animations.values()) animation.cancel();
    animations.clear();
  }

  function pulse(event: Event) {
    if (!event.isTrusted || preference.matches || printing.matches || doc.hidden || doc.documentElement.dataset.glassMotion === "reduced") return;
    // A PiP window has a different Element constructor from the main document.
    const target = event.target as Element | null;
    if (target?.nodeType !== 1) return;
    const label = target.closest("label") as HTMLLabelElement | null;
    const direct = target.closest(controls);
    const control = direct ?? label?.control;
    if (!control || !control.matches(controls) || control.matches(':disabled, [aria-disabled="true"], .modal-dismiss') || control.closest('[inert], [data-control-motion="off"]') || typeof control.animate !== "function") return;
    const key = event as KeyboardEvent;
    if (event.type === "keydown" && (key.repeat || !["Enter", " "].includes(key.key) || !control.matches('[role="button"], [role="tab"], [role="switch"], [role="checkbox"], [role="radio"], [role="menuitem"]'))) return;
    const now = host.performance.now();
    // Labels forward a second click to their input; keyboard controls may do the same.
    const previous = recent.get(control);
    if (event.type === "click" && previous?.forwarded && now - previous.at < 100) return;
    recent.set(control, { at: now, forwarded: event.type === "keydown" || !direct });
    animations.get(control)?.cancel();
    const style = host.getComputedStyle(control);
    const shadow = style.boxShadow === "none" ? "" : style.boxShadow + ", ";
    const accent = style.getPropertyValue("--blue").trim() || style.getPropertyValue("--accent").trim() || style.color;
    try {
      // Shadow feedback leaves transforms, swipe gestures and fixed panels intact.
      const animation = control.animate([
        { boxShadow: `${shadow}0 0 0 0 color-mix(in srgb, ${accent} 36%, transparent)`, offset: 0 },
        { boxShadow: `${shadow}0 0 0 4px color-mix(in srgb, ${accent} 18%, transparent)`, offset: .4 },
        { boxShadow: `${shadow}0 0 0 7px transparent`, offset: 1 },
      ], { duration: 380, easing: "cubic-bezier(.2,.8,.2,1)" });
      animations.set(control, animation);
      const finish = () => { if (animations.get(control) === animation) animations.delete(control); };
      animation.finished.then(finish, finish);
    } catch { /* Native controls remain usable when animation is unavailable. */ }
  }

  doc.addEventListener("click", pulse, true);
  doc.addEventListener("keydown", pulse, true);
  doc.addEventListener("visibilitychange", clear);
  preference.addEventListener("change", clear);
  printing.addEventListener("change", clear);
  host.addEventListener("beforeprint", clear);
  host.addEventListener("pagehide", clear);
  return () => {
    clear();
    sheet.remove();
    delete doc.documentElement.dataset.controlFeedback;
    doc.removeEventListener("click", pulse, true);
    doc.removeEventListener("keydown", pulse, true);
    doc.removeEventListener("visibilitychange", clear);
    preference.removeEventListener("change", clear);
    printing.removeEventListener("change", clear);
    host.removeEventListener("beforeprint", clear);
    host.removeEventListener("pagehide", clear);
  };
}

"use client";

import { useEffect } from "react";
import type { InterfaceAppearance } from "./interface-appearance";

const controls = 'button, a[href], summary, select, input:is([type="button"],[type="submit"],[type="reset"],[type="checkbox"],[type="radio"]), [role="button"], [role="tab"], [role="switch"], [role="checkbox"], [role="radio"], [role="menuitem"]';
const hoverControls = controls + ', .appearance-option, .kanban-drag, label:has(> input[type="file"])';
const excluded = ':not(:disabled):not([aria-disabled="true"]):not(.modal-dismiss):not(.production-checklist-dismiss):not([data-control-motion="off"]):not(:where([inert] *, [data-control-motion="off"] *, [data-moving="true"] *))';
const root = ':root[data-control-feedback="on"]:not([data-glass-motion="reduced"])';
const hoverable = `${root}[data-control-pointer="mouse"] :is(${hoverControls})${excluded}`;
const focusable = `${root} :is(${hoverControls})${excluded}`;
const feedbackStyles = `
@media screen and (prefers-reduced-motion: no-preference) {
  ${focusable} {
    --control-hover-accent: var(--blue, var(--accent, currentColor));
    --control-hover-scale: 1.035;
    --control-hover-lift: -1px;
    -webkit-tap-highlight-color: transparent;
    transition: scale 260ms cubic-bezier(.22,1.35,.36,1), background-color 160ms ease, border-color 160ms ease, color 160ms ease, box-shadow 220ms ease, translate 220ms ease, transform 220ms ease, opacity 160ms ease, filter 180ms ease;
  }
  ${focusable}[data-control-size="icon"] { --control-hover-scale: 1.12; }
  ${focusable}[data-control-size="wide"] { --control-hover-scale: 1.008; --control-hover-lift: 0px; }
  ${focusable}:is(.kanban-alert-button[data-pending="true"], .checklist-warning-button) { --control-hover-accent: var(--yellow, var(--blue)); }
  ${focusable}:is(.danger, .danger-button, .dtf-delete, .sewing-delete-link) { --control-hover-accent: var(--red, var(--blue)); }
  ${focusable} > svg { transition: scale 180ms cubic-bezier(.22,1,.36,1); }
  ${focusable}:focus-visible {
    scale: var(--control-hover-scale);
    box-shadow: 0 4px 14px color-mix(in srgb, var(--control-hover-accent) 18%, transparent), inset 0 0 0 1px color-mix(in srgb, var(--control-hover-accent) 32%, transparent);
  }
  ${focusable}:active { scale: .955; transition-duration: 90ms; }
}
@media screen and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference) {
  ${hoverable}:hover:not(:active) {
    scale: var(--control-hover-scale);
    translate: 0 var(--control-hover-lift);
    box-shadow: 0 5px 16px color-mix(in srgb, var(--control-hover-accent) 20%, transparent), inset 0 0 0 1px color-mix(in srgb, var(--control-hover-accent) 30%, transparent);
  }
  ${hoverable}[data-control-size="icon"]:hover:not(:active) {
    background-color: color-mix(in srgb, var(--control-hover-accent) 12%, var(--card, transparent));
    color: var(--control-hover-accent);
  }
  ${hoverable}:hover > svg { scale: 1.08; }
  /* Native Safari selects do not paint CSS box shadows; retain their native menu. */
  ${hoverable}:is(select):hover:not(:active) { filter: drop-shadow(0 3px 6px color-mix(in srgb, var(--control-hover-accent) 30%, transparent)); }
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

  function locate(target: EventTarget | null, selector: string) {
    const element = target as Element | null;
    if (element?.nodeType !== 1) return null;
    const control = element.closest(selector);
    return control?.matches(excluded) ? control : null;
  }

  function classify(control: Element | null) {
    if (!control) return;
    // Layout widths avoid reclassifying a growing icon while it is hovered.
    const width = (control as HTMLElement).offsetWidth;
    const icon = !control.textContent?.trim() && !!control.querySelector("svg") && width <= 64;
    const wide = width > 260 || control.matches(".kanban-card-open, .finance-row, .metric-card, .an-note-row, .appearance-option");
    const size = icon ? "icon" : wide ? "wide" : "regular";
    if (control.getAttribute("data-control-size") !== size) control.setAttribute("data-control-size", size);
  }

  function pointer(event: PointerEvent) {
    const type = event.pointerType === "touch" ? "touch" : "mouse";
    if (doc.documentElement.dataset.controlPointer !== type) doc.documentElement.dataset.controlPointer = type;
    if (event.pointerType !== "touch") classify(locate(event.target, hoverControls));
  }

  function focus(event: FocusEvent) { classify(locate(event.target, hoverControls)); }

  function pulse(event: Event) {
    if (!event.isTrusted || preference.matches || printing.matches || doc.hidden || doc.documentElement.dataset.glassMotion === "reduced") return;
    // A PiP window has a different Element constructor from the main document.
    const target = event.target as Element | null;
    if (target?.nodeType !== 1) return;
    const label = target.closest("label") as HTMLLabelElement | null;
    const direct = target.closest(controls);
    const control = direct ?? label?.control;
    if (!control || !control.matches(controls) || !control.matches(excluded) || typeof control.animate !== "function") return;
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
    const accent = style.getPropertyValue("--control-hover-accent").trim() || style.getPropertyValue("--blue").trim() || style.getPropertyValue("--accent").trim() || style.color;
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
  doc.addEventListener("pointerover", pointer, { capture: true, passive: true });
  doc.addEventListener("pointerdown", pointer, { capture: true, passive: true });
  doc.addEventListener("focusin", focus, true);
  doc.addEventListener("visibilitychange", clear);
  preference.addEventListener("change", clear);
  printing.addEventListener("change", clear);
  host.addEventListener("beforeprint", clear);
  host.addEventListener("pagehide", clear);
  return () => {
    clear();
    sheet.remove();
    delete doc.documentElement.dataset.controlFeedback;
    delete doc.documentElement.dataset.controlPointer;
    doc.removeEventListener("click", pulse, true);
    doc.removeEventListener("keydown", pulse, true);
    doc.removeEventListener("pointerover", pointer, true);
    doc.removeEventListener("pointerdown", pointer, true);
    doc.removeEventListener("focusin", focus, true);
    doc.removeEventListener("visibilitychange", clear);
    preference.removeEventListener("change", clear);
    printing.removeEventListener("change", clear);
    host.removeEventListener("beforeprint", clear);
    host.removeEventListener("pagehide", clear);
  };
}

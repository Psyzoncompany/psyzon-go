"use client";

import { useEffect } from "react";
import "./themed-select-menus.css";

/** Keep native form values, labels, validation and React change handlers for every select. */
export default function useThemedSelectMenus() {
  useEffect(() => installSelectMenus(document), []);
}

function installSelectMenus(doc: Document) {
  const host = doc.defaultView;
  if (!host || !("showPopover" in host.HTMLElement.prototype)) return () => {};
  const menu = doc.createElement("div");
  menu.className = "themed-select-menu";
  menu.id = `themed-select-${host.crypto.randomUUID()}`;
  menu.setAttribute("popover", "manual");
  menu.setAttribute("role", "listbox");
  let select: HTMLSelectElement | null = null;
  let active = -1;
  let activeValue: string | null = null;
  let query = "";
  let queryAt = 0;
  let originalExpanded: string | null = null;
  let originalControls: string | null = null;

  function targetSelect(target: EventTarget | null) {
    const element = target as Element | null;
    const candidate = element?.nodeType === 1 ? element.closest("select") as HTMLSelectElement | null : null;
    return candidate && !candidate.disabled && !candidate.matches(":disabled") && !candidate.multiple && candidate.size <= 1 ? candidate : null;
  }

  function enabled(option: HTMLOptionElement) {
    return !option.disabled && !option.hidden && option.style.display !== "none" && !option.closest("optgroup[disabled],optgroup[hidden]");
  }

  function close(restoreFocus = false) {
    const previous = select;
    select = null;
    observer.disconnect();
    if (menu.matches(":popover-open")) menu.hidePopover();
    menu.remove();
    if (previous) {
      previous.removeAttribute("data-themed-select-open");
      for (const [name, value] of [["aria-expanded", originalExpanded], ["aria-controls", originalControls]]) {
        if (value === null) previous.removeAttribute(name!);
        else previous.setAttribute(name!, value!);
      }
      if (restoreFocus && previous.isConnected) previous.focus({ preventScroll: true });
    }
    query = "";
    activeValue = null;
  }

  function focusOption(index: number) {
    if (!select) return;
    active = index;
    activeValue = select.options[index]?.value ?? null;
    const item = menu.querySelector<HTMLElement>(`[data-select-index="${index}"]`);
    item?.focus({ preventScroll: true });
    item?.scrollIntoView({ block: "nearest" });
  }

  function render(preserveActive = false) {
    if (!select) return;
    menu.replaceChildren();
    let group: Element | null = null;
    Array.from(select.options).forEach((option, index) => {
      if (option.hidden || option.style.display === "none" || option.closest("optgroup[hidden]")) return;
      if (option.parentElement?.tagName === "OPTGROUP" && option.parentElement !== group) {
        group = option.parentElement;
        const heading = doc.createElement("div");
        heading.className = "themed-select-group";
        heading.setAttribute("role", "presentation");
        heading.textContent = (group as HTMLOptGroupElement).label;
        menu.append(heading);
      }
      const item = doc.createElement("div");
      item.className = "themed-select-option";
      item.setAttribute("role", "option");
      item.setAttribute("aria-selected", String(option.selected));
      item.setAttribute("aria-disabled", String(!enabled(option)));
      item.dataset.selectIndex = String(index);
      item.tabIndex = -1;
      const text = doc.createElement("span");
      text.textContent = option.label || "\u00a0";
      const check = doc.createElement("span");
      check.className = "themed-select-check";
      check.setAttribute("aria-hidden", "true");
      item.append(text, check);
      menu.append(item);
    });
    const options = Array.from(select.options);
    const preserved = preserveActive ? options.findIndex(option => option.value === activeValue && enabled(option)) : -1;
    active = preserved >= 0 ? preserved : select.selectedIndex >= 0 && enabled(select.options[select.selectedIndex])
      ? select.selectedIndex : options.findIndex(enabled);
  }

  function position() {
    if (!select) return;
    const rect = select.getBoundingClientRect();
    const zoom = menu.getBoundingClientRect().width / menu.offsetWidth || 1;
    const viewport = host!.visualViewport;
    const leftEdge = viewport?.offsetLeft ?? 0;
    const topEdge = viewport?.offsetTop ?? 0;
    const width = viewport?.width ?? host!.innerWidth;
    const height = viewport?.height ?? host!.innerHeight;
    const popupWidth = Math.min(Math.max(rect.width, 180 * zoom), width - 16);
    const below = topEdge + height - rect.bottom - 12;
    const above = rect.top - topEdge - 12;
    const upwards = below < Math.min(menu.scrollHeight * zoom, 200) && above > below;
    const maxHeight = Math.max(44, Math.min(320 * zoom, upwards ? above : below));
    menu.style.width = `${popupWidth / zoom}px`;
    menu.style.maxHeight = `${maxHeight / zoom}px`;
    menu.style.left = `${Math.max(leftEdge + 8, Math.min(rect.left, leftEdge + width - popupWidth - 8)) / zoom}px`;
    const popupHeight = Math.min(menu.scrollHeight * zoom, maxHeight);
    menu.style.top = `${(upwards ? rect.top - popupHeight - 6 : rect.bottom + 6) / zoom}px`;
  }

  function open(control: HTMLSelectElement) {
    close();
    select = control;
    originalExpanded = control.getAttribute("aria-expanded");
    originalControls = control.getAttribute("aria-controls");
    control.setAttribute("aria-expanded", "true");
    control.setAttribute("aria-controls", menu.id);
    control.dataset.themedSelectOpen = "";
    const label = control.labels?.[0]?.cloneNode(true) as HTMLElement | undefined;
    label?.querySelectorAll("select,svg").forEach(element => element.remove());
    const labelledBy = control.getAttribute("aria-labelledby")?.split(/\s+/).map(id => doc.getElementById(id)?.textContent ?? "").join(" ").trim();
    menu.setAttribute("aria-label", control.getAttribute("aria-label") || labelledBy || label?.textContent?.trim() || control.title || "Opções");
    menu.style.cssText = "width:180px;visibility:hidden";
    // Stay inside modal focus/inert boundaries while the popover escapes clipping.
    (control.closest('dialog,[role="dialog"]') ?? doc.body).append(menu);
    render();
    control.focus({ preventScroll: true });
    menu.showPopover();
    position();
    menu.style.visibility = "visible";
    if (active >= 0) focusOption(active);
    else { menu.tabIndex = -1; menu.focus(); }
    observer.observe(doc.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["disabled", "hidden", "selected"] });
  }

  function commit(index: number) {
    const control = select;
    const option = control?.options[index];
    if (!control || !option || !enabled(option)) return;
    const changed = control.selectedIndex !== index;
    control.selectedIndex = index;
    close(true);
    if (changed) {
      control.dispatchEvent(new host!.Event("input", { bubbles: true }));
      control.dispatchEvent(new host!.Event("change", { bubbles: true }));
    }
  }

  function search(key: string) {
    if (!select) return;
    const now = host!.performance.now();
    query = now - queryAt > 700 ? key : query + key;
    queryAt = now;
    const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");
    const repeated = query.split("").every(char => char === query[0]);
    const prefix = normalize(repeated ? key : query);
    const options = Array.from(select.options);
    const start = repeated ? active + 1 : active;
    for (let offset = 0; offset < options.length; offset++) {
      const index = (Math.max(0, start) + offset) % options.length;
      if (enabled(options[index]) && normalize(options[index].label).startsWith(prefix)) { focusOption(index); break; }
    }
  }

  function pointer(event: PointerEvent) {
    const control = targetSelect(event.target);
    if (control) {
      event.preventDefault();
      if (select === control) close(true); else open(control);
    } else if (select && !menu.contains(event.target as Node)) close();
  }

  function click(event: MouseEvent) {
    const control = targetSelect(event.target);
    if (control) {
      event.preventDefault();
      if (event.detail === 0 && !select) open(control);
    } else if (select && menu.contains(event.target as Node)) {
      const item = (event.target as Element).closest<HTMLElement>("[data-select-index]");
      if (item) commit(Number(item.dataset.selectIndex));
    }
  }

  function keydown(event: KeyboardEvent) {
    if (!select) {
      const control = targetSelect(event.target);
      if (!control || event.ctrlKey || event.metaKey || event.key === "Tab" || event.key === "Escape") return;
      if (!["ArrowDown", "ArrowUp", "Home", "End", "Enter", " ", "F4"].includes(event.key) && (event.key.length !== 1 || event.altKey)) return;
      event.preventDefault();
      event.stopPropagation();
      open(control);
      if (event.key.length === 1 && event.key !== " ") search(event.key);
      return;
    }
    if (event.key === "Tab") { close(true); return; }
    if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); close(true); return; }
    if (event.key === "Enter" || event.key === " ") { event.preventDefault(); event.stopPropagation(); commit(active); return; }
    if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
      event.preventDefault(); event.stopPropagation();
      const entries = Array.from(select.options).map((option, index) => enabled(option) ? index : -1).filter(index => index >= 0);
      const at = entries.indexOf(active);
      const next = event.key === "Home" ? 0 : event.key === "End" ? entries.length - 1 : (at + (event.key === "ArrowDown" ? 1 : -1) + entries.length) % entries.length;
      if (entries[next] !== undefined) focusOption(entries[next]);
    } else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault(); event.stopPropagation(); search(event.key);
    }
  }

  const observer = new host.MutationObserver(records => {
    if (!select?.isConnected || select.disabled || select.matches(":disabled")) close();
    else if (records.some(record => select!.contains(record.target))) { render(true); position(); if (active >= 0) focusOption(active); }
  });
  const focus = (event: FocusEvent) => { if (select && event.target !== select && !menu.contains(event.target as Node)) close(); };
  const scroll = (event: Event) => { if (select && !menu.contains(event.target as Node)) close(); };
  const resize = () => close();
  doc.addEventListener("pointerdown", pointer, true);
  doc.addEventListener("click", click, true);
  doc.addEventListener("keydown", keydown, true);
  doc.addEventListener("focusin", focus, true);
  doc.addEventListener("scroll", scroll, true);
  host.addEventListener("resize", resize);
  host.addEventListener("pagehide", resize);
  host.addEventListener("beforeprint", resize);
  host.visualViewport?.addEventListener("resize", resize);
  return () => {
    close();
    doc.removeEventListener("pointerdown", pointer, true);
    doc.removeEventListener("click", click, true);
    doc.removeEventListener("keydown", keydown, true);
    doc.removeEventListener("focusin", focus, true);
    doc.removeEventListener("scroll", scroll, true);
    host.removeEventListener("resize", resize);
    host.removeEventListener("pagehide", resize);
    host.removeEventListener("beforeprint", resize);
    host.visualViewport?.removeEventListener("resize", resize);
  };
}

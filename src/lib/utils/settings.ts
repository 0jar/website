import { readStorage, writeStorage } from "./storage";

const fontClasses = [
  "personal-fonts",
  "atkinson-font",
  "be-vietnam-pro-font",
  "dyslexia-font",
  "geist-font",
  "grandstander-font",
  "lexend-font",
  "outfit-font",
  "recursive-font",
  "space-grotesk-font",
  "tiresias-font",
] as const;

export function setToggle(btn: HTMLElement, on: boolean): void {
  btn.setAttribute("aria-checked", String(on));
}

export function bindToggle(id: string, key: string, onUpdate: (on: boolean) => void): void {
  const btn = document.getElementById(id);
  if (!btn) return;
  const on = (readStorage(key) ?? btn.getAttribute("aria-checked")) === "true";
  setToggle(btn, on);
  onUpdate(on);
  btn.addEventListener("click", () => {
    const next = btn.getAttribute("aria-checked") !== "true";
    writeStorage(key, String(next));
    setToggle(btn, next);
    onUpdate(next);
  });
}

export function bindRadioGroup(selector: string, key: string, fallback: string, onUpdate: (value: string) => void): () => void {
  const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>(selector));
  const getValue = (btn: HTMLButtonElement) => Object.values(btn.dataset)[0] ?? "";

  function sync() {
    const current = readStorage(key) || fallback;
    for (const button of buttons) {
      const active = getValue(button) === current;
      button.tabIndex = active ? 0 : -1;
      button.setAttribute("aria-checked", String(active));
    }
  }

  buttons.forEach((button, i) => {
    button.addEventListener("click", () => {
      const value = getValue(button);
      writeStorage(key, value);
      onUpdate(value);
      sync();
    });
    button.addEventListener("keydown", (event) => {
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
      if (!step) return;
      event.preventDefault();
      const next = buttons[(i + step + buttons.length) % buttons.length];
      next.focus();
      next.click();
    });
  });

  sync();
  return sync;
}

export function applyFont(font: string): void {
  document.documentElement.classList.remove(...fontClasses);
  const className = font === "personal" ? "personal-fonts" : font === "system" ? "" : `${font}-font`;
  if (className) document.documentElement.classList.add(className);
}

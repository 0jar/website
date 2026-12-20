import { readStorage, writeStorage } from "./storage";

export const fontClassMap: Record<string, string> = {
  personal: "",
  system: "system-font",
  lexend: "lexend-font",
  atkinson: "atkinson-font",
  "be-vietnam-pro": "be-vietnam-pro-font",
  dyslexia: "dyslexia-font",
  geist: "geist-font",
  grandstander: "grandstander-font",
  outfit: "outfit-font",
  recursive: "recursive-font",
  "space-grotesk": "space-grotesk-font",
  tiresias: "tiresias-font",
};

const allFontClasses = Object.values(fontClassMap).filter(Boolean);

export function setToggle(btn: HTMLElement, on: boolean): void {
  btn.setAttribute("aria-checked", String(on));
}

export function bindToggle(id: string, key: string, onUpdate: (on: boolean) => void, getDefault?: () => boolean): void {
  const btn = document.getElementById(id);
  if (!btn) return;
  const stored = readStorage(key);
  const on = stored !== null ? stored === "true" : getDefault ? getDefault() : btn.getAttribute("aria-checked") === "true";
  setToggle(btn, on);
  onUpdate(on);
  btn.addEventListener("click", () => {
    const next = btn.getAttribute("aria-checked") !== "true";
    writeStorage(key, String(next));
    setToggle(btn, next);
    onUpdate(next);
  });
}

export function bindRadioGroup(selector: string, datasetKey: string, key: string, fallback: string, onUpdate: (value: string) => void): () => void {
  const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>(selector));
  const getValue = (btn: HTMLButtonElement) => btn.dataset[datasetKey] ?? "";

  function sync() {
    const stored = readStorage(key) || fallback;
    const matched = buttons.some((b) => getValue(b) === stored) ? stored : buttons.some((b) => getValue(b) === fallback) ? fallback : getValue(buttons[0]);
    for (const button of buttons) {
      const active = getValue(button) === matched;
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
  document.documentElement.classList.remove(...allFontClasses);
  if (Object.hasOwn(fontClassMap, font) && fontClassMap[font]) {
    document.documentElement.classList.add(fontClassMap[font]);
  }
}

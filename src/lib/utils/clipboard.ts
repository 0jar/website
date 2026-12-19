export function bindCopyFeedback(button: HTMLElement, getText: () => string, onCopied: () => () => void, duration = 2000): void {
  let timer: number | undefined;
  let activeRevert: (() => void) | undefined;
  button.addEventListener("click", async () => {
    const text = getText();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      return;
    }
    clearTimeout(timer);
    if (!activeRevert) activeRevert = onCopied();
    timer = window.setTimeout(() => {
      activeRevert?.();
      activeRevert = undefined;
    }, duration);
  });
}

export function bindIconCopy(button: HTMLElement, getText: () => string, liveEl?: HTMLElement | null, copiedMessage?: string, duration = 2000): void {
  const copyIcon = button.querySelector(".copy-icon");
  const checkIcon = button.querySelector(".check-icon");
  bindCopyFeedback(
    button,
    getText,
    () => {
      button.classList.add("copied");
      copyIcon?.classList.add("hidden");
      checkIcon?.classList.remove("hidden");
      if (liveEl && copiedMessage) liveEl.textContent = copiedMessage;
      return () => {
        button.classList.remove("copied");
        copyIcon?.classList.remove("hidden");
        checkIcon?.classList.add("hidden");
        if (liveEl) liveEl.textContent = "";
      };
    },
    duration,
  );
}

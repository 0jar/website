export async function copyText(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function bindCopyFeedback(button: HTMLElement, getText: () => string, onCopied: () => () => void, duration = 2000): void {
  let timer: number | undefined;
  button.addEventListener("click", async () => {
    if (!(await copyText(getText()))) return;
    clearTimeout(timer);
    const revert = onCopied();
    timer = window.setTimeout(revert, duration);
  });
}

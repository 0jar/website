import QRCode from "qrcode";
import { t } from "@/i18n/client";
import { bindCopyFeedback } from "./clipboard";
import { EmvQrError } from "./emvqr";

export async function renderQrCanvas(
  payload: string,
  qrContainer: HTMLElement,
  downloadLink: HTMLAnchorElement,
  filename: string,
  ariaLabel: string,
): Promise<void> {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", ariaLabel);
  await QRCode.toCanvas(canvas, payload, { width: 300, margin: 2, color: { dark: "#000000", light: "#ffffff" } });
  qrContainer.replaceChildren(canvas);
  downloadLink.download = filename;
  downloadLink.href = canvas.toDataURL("image/png");
}

export function formatEmvError(err: unknown): string {
  return err instanceof EmvQrError ? t(`emvqr.errors.${err.code}`, err.params) : err instanceof Error ? err.message : String(err);
}

export function bindTextCopyButton(button: HTMLButtonElement, getText: () => string): void {
  const origLabel = button.textContent;
  bindCopyFeedback(button, getText, () => {
    button.textContent = button.dataset.copied || "Copied!";
    return () => {
      button.textContent = origLabel;
    };
  });
}

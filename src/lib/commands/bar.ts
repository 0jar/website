import { createIconSvg, getActions, type Action } from "./actions";
import { normalizeSearch } from "@/lib/utils/text";

export function mountPalette(dialog: HTMLDialogElement): void {
  const input = dialog.querySelector<HTMLInputElement>("#command-input")!;
  const listbox = dialog.querySelector<HTMLElement>("#command-results")!;
  const emptyMsg = dialog.querySelector<HTMLElement>("#command-empty")!;

  const actions = getActions().map((action) => ({ action, search: normalizeSearch(action.label) }));
  const controller = new AbortController();
  const { signal } = controller;

  let matches = actions.map((item) => item.action);
  let selected = 0;
  let optionEls: HTMLElement[] = [];

  const run = (action: Action) => {
    dialog.close();
    action.run();
  };

  function syncSelection(scroll = false) {
    optionEls.forEach((opt, i) => {
      const active = i === selected;
      opt.setAttribute("aria-selected", String(active));
      opt.classList.toggle("bg-muted", active);
      opt.classList.toggle("hover:bg-muted/50", !active);
    });
    const activeEl = optionEls[selected];
    if (activeEl) {
      input.setAttribute("aria-activedescendant", activeEl.id);
      if (scroll) activeEl.scrollIntoView({ block: "nearest" });
    } else {
      input.removeAttribute("aria-activedescendant");
    }
  }

  function renderList() {
    const query = normalizeSearch(input.value);
    matches = actions.filter((item) => item.search.includes(query)).map((item) => item.action);
    selected = 0;
    optionEls = [];

    const frag = document.createDocumentFragment();
    matches.forEach((action, i) => {
      if (action.category !== matches[i - 1]?.category) {
        const heading = document.createElement("div");
        heading.className = "px-2 py-1 text-xs text-muted-foreground";
        heading.textContent = action.category;
        heading.setAttribute("aria-hidden", "true");
        frag.appendChild(heading);
      }

      const opt = document.createElement("div");
      opt.id = `command-item-${i}`;
      opt.className = "flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm";
      opt.setAttribute("role", "option");

      const label = document.createElement("span");
      label.className = "flex-1";
      label.textContent = action.label;
      opt.append(createIconSvg(action.icon), label);

      if (action.shortcut) {
        const kbd = document.createElement("kbd");
        kbd.className = "rounded border bg-muted px-1.5 py-0.5 text-xs";
        kbd.textContent = action.shortcut;
        opt.appendChild(kbd);
      }

      opt.addEventListener("click", () => run(action), { signal });
      opt.addEventListener(
        "mouseenter",
        () => {
          selected = i;
          syncSelection();
        },
        { signal },
      );
      optionEls.push(opt);
      frag.appendChild(opt);
    });

    listbox.replaceChildren(frag);
    emptyMsg.classList.toggle("hidden", matches.length > 0);
    syncSelection();
  }

  input.value = "";
  input.addEventListener("input", renderList, { signal });
  input.addEventListener(
    "keydown",
    (event) => {
      if (event.isComposing || !matches.length) return;
      if (event.key === "Enter") {
        run(matches[selected]);
      } else if (event.key === "ArrowDown") {
        selected = (selected + 1) % matches.length;
        syncSelection(true);
      } else if (event.key === "ArrowUp") {
        selected = (selected + matches.length - 1) % matches.length;
        syncSelection(true);
      } else {
        return;
      }
      event.preventDefault();
    },
    { signal },
  );

  renderList();
  dialog.addEventListener(
    "close",
    () => {
      controller.abort();
      listbox.replaceChildren();
    },
    { once: true },
  );
}

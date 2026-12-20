import { createIconSvg, getActions, type Action } from "./actions";
import { normalizeSearch } from "@/lib/utils/text";

export function mountPalette(dialog: HTMLDialogElement): void {
  const rawInput = dialog.querySelector<HTMLInputElement>("#command-input");
  const rawListbox = dialog.querySelector<HTMLElement>("#command-results");
  const rawEmptyMsg = dialog.querySelector<HTMLElement>("#command-empty");
  if (!rawInput || !rawListbox || !rawEmptyMsg) return;
  const input = rawInput;
  const listbox = rawListbox;
  const emptyMsg = rawEmptyMsg;

  const actions = getActions().map((action) => ({ action, search: normalizeSearch(action.label) }));
  const controller = new AbortController();
  const { signal } = controller;

  let matches = actions.map((item) => item.action);
  let selected = 0;
  let optionEls: HTMLElement[] = [];

  const run = (action: Action) => {
    dialog.close();
    requestAnimationFrame(() => action.run());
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
    let currentGroup: HTMLElement | null = null;
    let groupIdx = 0;

    matches.forEach((action, i) => {
      if (action.category !== matches[i - 1]?.category) {
        const headingId = `command-group-${groupIdx++}`;
        currentGroup = document.createElement("div");
        currentGroup.setAttribute("role", "group");
        currentGroup.setAttribute("aria-labelledby", headingId);

        const heading = document.createElement("div");
        heading.id = headingId;
        heading.className = "px-2 py-1 text-xs text-muted-foreground";
        heading.textContent = action.category;
        currentGroup.appendChild(heading);
        frag.appendChild(currentGroup);
      }

      const opt = document.createElement("div");
      opt.id = `command-item-${i}`;
      opt.dataset.idx = String(i);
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

      optionEls.push(opt);
      (currentGroup ?? frag).appendChild(opt);
    });

    listbox.replaceChildren(frag);
    const hasMatches = matches.length > 0;
    input.setAttribute("aria-expanded", String(hasMatches));
    emptyMsg.textContent = hasMatches ? "" : emptyMsg.dataset.empty || "";
    syncSelection();
  }

  listbox.addEventListener(
    "click",
    (e) => {
      const opt = (e.target as HTMLElement).closest<HTMLElement>("[role='option']");
      const idx = opt ? Number(opt.dataset.idx) : -1;
      if (idx >= 0 && matches[idx]) run(matches[idx]);
    },
    { signal },
  );

  listbox.addEventListener(
    "mouseover",
    (e) => {
      const opt = (e.target as HTMLElement).closest<HTMLElement>("[role='option']");
      const idx = opt ? Number(opt.dataset.idx) : -1;
      if (idx >= 0 && idx !== selected) {
        selected = idx;
        syncSelection();
      }
    },
    { signal },
  );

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
      } else if (event.key === "Home") {
        selected = 0;
        syncSelection(true);
      } else if (event.key === "End") {
        selected = matches.length - 1;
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
      input.setAttribute("aria-expanded", "false");
      listbox.replaceChildren();
    },
    { once: true },
  );
}

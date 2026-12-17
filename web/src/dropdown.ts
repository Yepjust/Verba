// Custom pill dropdown. The reference requires that we never show the
// browser's native list: every select is replaced by a translucent menu with a
// check mark on the current choice.

const syncers = new WeakMap<HTMLSelectElement, () => void>();

/** The enhanced button whose menu is currently open, if any. */
let openButton: HTMLButtonElement | null = null;

function closeMenus(): void {
  document.getElementById("dm")?.remove();
  openButton?.setAttribute("aria-expanded", "false");
  openButton = null;
}

document.addEventListener("click", closeMenus);
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeMenus();
});

/** Centre a row inside the open menu without moving the page. */
function scrollRowIntoView(menu: HTMLElement, row: HTMLElement | undefined): void {
  if (!row) return;
  menu.scrollTop =
    row.offsetTop - menu.clientHeight / 2 + row.offsetHeight / 2;
}

/** Move the open menu's highlight and check mark onto the selected row. */
function syncOpenMenu(button: HTMLButtonElement, index: number): void {
  if (openButton !== button) return;
  const menu = document.getElementById("dm");
  if (!menu) return;
  const rows = menu.querySelectorAll<HTMLElement>(".mi");
  rows.forEach((row) => {
    const selected = Number(row.dataset.i) === index;
    row.classList.toggle("on", selected);
    row.setAttribute("aria-selected", String(selected));
    const check = row.querySelector("em");
    if (check) check.textContent = selected ? "✓" : "";
  });
  scrollRowIntoView(menu, rows[index]);
}

export function enhanceSelect(select: HTMLSelectElement): void {
  if (select.dataset.enhanced === "1") return;
  select.dataset.enhanced = "1";
  select.classList.add("in");

  const button = document.createElement("button");
  button.type = "button";
  button.className = "in dd";
  button.setAttribute("aria-haspopup", "listbox");
  button.setAttribute("aria-expanded", "false");
  const icon = select.dataset.icon
    ? `<svg class="i rowi"><use href="#${select.dataset.icon}"/></svg>`
    : "";
  button.innerHTML =
    `${icon}<span></span><svg class="i" style="width:12px;height:12px"><use href="#ic-cv"/></svg>`;

  const label = button.querySelector("span") as HTMLSpanElement;
  const sync = (): void => {
    label.textContent = select.options[select.selectedIndex]?.text ?? "";
    const aria = select.getAttribute("aria-label");
    if (aria) button.setAttribute("aria-label", aria);
    else button.removeAttribute("aria-label");
    const title = select.getAttribute("title");
    if (title) button.title = title;
    else button.removeAttribute("title");
  };
  syncers.set(select, sync);

  select.style.display = "none";
  select.after(button);
  sync();

  const pick = (index: number): void => {
    const clamped = Math.max(0, Math.min(select.options.length - 1, index));
    select.selectedIndex = clamped;
    sync();
    syncOpenMenu(button, clamped);
    select.dispatchEvent(new Event("change", { bubbles: true }));
  };

  button.addEventListener("click", (event) => {
    event.stopPropagation();
    const existing = document.getElementById("dm");
    if (existing) {
      closeMenus();
      return;
    }
    closeMenus();
    const rect = button.getBoundingClientRect();
    const menu = document.createElement("div");
    menu.id = "dm";
    menu.className = "menu show";
    menu.setAttribute("role", "listbox");
    menu.style.cssText = `position:fixed;left:${rect.left}px;top:${rect.bottom + 6}px;min-width:${rect.width}px;`;
    menu.innerHTML = Array.from(select.options)
      .map(
        (option, index) =>
          `<div class="mi${index === select.selectedIndex ? " on" : ""}" role="option" aria-selected="${index === select.selectedIndex}" data-i="${index}"><span>${option.text.replace(/</g, "&lt;")}</span><em>${index === select.selectedIndex ? "✓" : ""}</em></div>`,
      )
      .join("");
    menu.addEventListener("click", (ev) => {
      const item = (ev.target as HTMLElement).closest<HTMLElement>(".mi");
      if (item) {
        pick(Number(item.dataset.i));
        closeMenus();
      }
    });
    document.body.append(menu);
    openButton = button;
    button.setAttribute("aria-expanded", "true");
    scrollRowIntoView(
      menu,
      menu.children[select.selectedIndex] as HTMLElement | undefined,
    );
  });

  button.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      pick(select.selectedIndex + 1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      pick(select.selectedIndex - 1);
    }
  });
}

/** Re-sync a select's pill after its options changed. */
export function refreshSelect(select: HTMLSelectElement): void {
  syncers.get(select)?.();
}

/** Re-sync every enhanced select (e.g. after option text was translated). */
export function refreshAllSelects(): void {
  document
    .querySelectorAll<HTMLSelectElement>("select")
    .forEach((select) => syncers.get(select)?.());
}

export function enhanceAllSelects(root: ParentNode = document): void {
  root.querySelectorAll<HTMLSelectElement>("select.in").forEach(enhanceSelect);
}

/* Every drop-down opens the reference's own styled list (.sel-pop) instead of the browser's, as the reference does (its
 * SelPop): mouse and keyboard both work (arrows, Home / End, Enter / Space, Escape / Tab, first letter). Picking an entry
 * sets the select's value and fires input + change, so React's onChange sees it. Installed once (installSelPop). */
let installed = false;

export function installSelPop() {
  if (installed) return; installed = true;
  let cur: { sel: HTMLSelectElement; pop: HTMLDivElement; key: (e: KeyboardEvent) => void } | null = null;
  const close = () => { if (!cur) return; cur.pop.remove(); cur.sel.classList.remove("sel-open"); cur = null; };
  const setValue = (sel: HTMLSelectElement, v: string) => {
    // through the prototype's setter, so React's value tracking notices the change
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!.call(sel, v);
    sel.dispatchEvent(new Event("input", { bubbles: true })); sel.dispatchEvent(new Event("change", { bubbles: true }));
  };
  const pick = (sel: HTMLSelectElement, o: HTMLOptionElement) => { if (sel.value !== o.value) setValue(sel, o.value); close(); sel.focus(); };
  const el = (cls: string, text?: string) => { const d = document.createElement("div"); d.className = cls; if (text != null) d.textContent = text; return d; };
  const open = (sel: HTMLSelectElement) => {
    close();
    const pop = el("sel-pop") as HTMLDivElement; pop.setAttribute("role", "listbox");
    const items: { a: HTMLDivElement; o: HTMLOptionElement }[] = [];
    let k = 0;
    const mark = (i: number) => { if (i < 0 || !items[i]) return; items.forEach(x => x.a.classList.remove("hov")); k = i; items[k].a.classList.add("hov"); items[k].a.scrollIntoView({ block: "nearest" }); };
    const add = (o: HTMLOptionElement, inGroup: boolean) => {
      if (o.disabled && !o.textContent?.trim()) return;
      const a = el("sel-opt" + (o.selected ? " on" : "") + (o.disabled ? " off" : "") + (inGroup ? " in" : ""), o.textContent?.trim() || " ") as HTMLDivElement;
      a.setAttribute("role", "option");
      if (!o.disabled) { a.onmousedown = ev => { ev.preventDefault(); pick(sel, o); }; a.onmouseenter = () => mark(items.findIndex(x => x.a === a)); items.push({ a, o }); }
      pop.appendChild(a);
    };
    [...sel.children].forEach(ch => {
      if (ch instanceof HTMLOptGroupElement) { pop.appendChild(el("sel-grp", ch.label)); [...ch.children].forEach(o => add(o as HTMLOptionElement, true)); }
      else add(ch as HTMLOptionElement, false);
    });
    if (!items.length) return;
    document.body.appendChild(pop);
    const r = sel.getBoundingClientRect(), below = innerHeight - r.bottom - 12, above = r.top - 12;
    const h = Math.min(pop.scrollHeight + 2, Math.max(below, above, 160), 320);
    pop.style.minWidth = Math.max(r.width, 90) + "px"; pop.style.maxHeight = h + "px";
    pop.style.left = Math.max(8, Math.min(r.left, innerWidth - pop.offsetWidth - 8)) + "px";
    pop.style.top = (below >= h || below >= above ? r.bottom + 4 : r.top - 4 - h) + "px";
    mark(Math.max(0, items.findIndex(x => x.o.selected)));
    cur = { sel, pop, key: e => {
      if (e.key === "ArrowDown") mark(Math.min(items.length - 1, k + 1));
      else if (e.key === "ArrowUp") mark(Math.max(0, k - 1));
      else if (e.key === "Home") mark(0);
      else if (e.key === "End") mark(items.length - 1);
      else if (e.key === "Enter" || e.key === " ") pick(sel, items[k].o);
      else if (e.key === "Escape" || e.key === "Tab") { close(); return; }
      else if (e.key.length === 1) { const c = e.key.toLowerCase(), n = items.length;
        for (let j = 1; j <= n; j++) { const x = items[(k + j) % n]; if ((x.a.textContent || "").trim().toLowerCase().startsWith(c)) { mark((k + j) % n); break; } } }
      else return;
      e.preventDefault(); e.stopPropagation();
    } };
    sel.classList.add("sel-open");
  };
  document.addEventListener("mousedown", e => {
    const t = e.target as Element | null;
    if (cur && t && cur.pop.contains(t)) return;
    const sel = t?.closest?.("select") as HTMLSelectElement | null;
    if (cur && cur.sel === sel) { e.preventDefault(); close(); return; }
    close();
    if (!sel || sel.disabled || sel.multiple || sel.size > 1) return;
    e.preventDefault(); sel.focus(); open(sel);
  }, true);
  document.addEventListener("keydown", e => {
    if (cur) { if (document.activeElement === cur.sel || cur.pop.contains(document.activeElement)) cur.key(e); else close(); return; }
    const sel = document.activeElement;
    // Alt+Down / F4 / Space opens the list from the keyboard, as a native drop-down does
    if (sel instanceof HTMLSelectElement && !sel.disabled && !sel.multiple && ((e.altKey && /Arrow(Down|Up)/.test(e.key)) || e.key === "F4" || (e.key === " " && !e.ctrlKey))) { e.preventDefault(); open(sel); }
  }, true);
  window.addEventListener("resize", close); window.addEventListener("blur", close);
  document.addEventListener("focusout", e => { if (cur && e.target === cur.sel) setTimeout(() => { if (cur && document.activeElement !== cur.sel) close(); }, 0); });
  document.addEventListener("scroll", e => { if (cur && !cur.pop.contains(e.target as Node)) close(); }, true);
}

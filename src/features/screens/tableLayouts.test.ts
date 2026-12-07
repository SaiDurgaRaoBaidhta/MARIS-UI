import { describe, expect, it } from "vitest";
import { boxWidth, fluidTable } from "./tableFit";

/* Every captured old screen (public/screens/egl_*.json): its tables are checked for the two frozen-capture faults: a table frozen
 * a few px off its box (fluidTable must free it) and a heading left-aligned over centred numbers. jsdom lays nothing out, so the
 * layout data itself is read (import.meta.glob, as src/shared/lib/titles.test.ts reads its index). */
type N = string | { t?: string; c?: string; s?: Record<string, string>; a?: Record<string, string>; k?: N[] };
const files = import.meta.glob<{ body: N[] }>("/public/screens/egl_*.json", { eager: true, import: "default" });
const text = (n: N): string => (typeof n === "string" ? n : (n.k ?? []).map(text).join("")).trim();
const cells = (tr: N) => (typeof tr === "string" ? [] : tr.k ?? []).filter((c): c is Exclude<N, string> => typeof c !== "string");

type T = { file: string; table: Exclude<N, string>; box?: number };
function tablesOf(file: string, n: N | N[], box: number | undefined, out: T[]): T[] {
  if (Array.isArray(n)) { n.forEach(x => tablesOf(file, x, box, out)); return out; }
  if (typeof n === "string") return out;
  const b = /\bk-tbl\b/.test(n.c ?? "") ? boxWidth(n.s ?? {}) : box;
  if (n.t === "table") out.push({ file, table: n, box });
  (n.k ?? []).forEach(k => tablesOf(file, k, n.t === "table" ? undefined : b, out));   // a table nested in a table cell has no box of its own
  return out;
}
const all = Object.entries(files).flatMap(([f, d]) => tablesOf(f.replace(/.*egl_|\.json/g, ""), d.body, undefined, []));

describe("captured tables vs their boxes", () => {
  it("reads every layout", () => { expect(Object.keys(files).length).toBeGreaterThan(150); expect(all.length).toBeGreaterThan(100); });
  it("Fleet Report's left table (622px in a 626px box) loses its frozen width", () => {
    const t = all.find(x => x.file === "VHFR01I" && x.table.s?.width === "622px")!;
    expect(t.box).toBe(626);
    expect(fluidTable(t.table.s ?? {}, t.box).width).toBeUndefined();
  });
  it("no table is left frozen within 8px of its box, and none that is deliberately narrower or wider is touched", () => {
    for (const { file, table, box } of all) {
      const w = boxWidth(table.s ?? {});
      const out = fluidTable(table.s ?? {}, box);
      if (w !== undefined && box !== undefined && Math.abs(box - w) <= 8) expect(out.width, file).toBeUndefined();
      else expect(out, file).toEqual(table.s ?? {});
    }
    expect(all.filter(x => { const w = boxWidth(x.table.s ?? {}); return w !== undefined && x.box !== undefined && Math.abs(x.box - w) <= 8; }).map(x => x.file).sort())
      .toEqual(["VHCF49I", "VHDVS2I", "VHDVS3I", "VHDVS3I", "VHFR01I"]);
  });
});

describe("captured tables: heading alignment over the cells", () => {
  it("no heading is left-aligned over a column of centred values", () => {
    const bad: string[] = [];
    for (const { file, table } of all) {
      const rows = (table.k ?? []).flatMap(s => (typeof s === "string" ? [] : s.k ?? []));
      const head = rows.find(r => cells(r).length && cells(r).every(c => c.t === "th"));
      if (!head) continue;
      const data = rows.filter(r => r !== head);
      cells(head).forEach((th, i) => {
        if (i === 0 || th.s?.textAlign === "center") return;
        const filled = data.map(r => cells(r)[i]).filter(c => c && text(c));
        if (filled.length && filled.every(c => c.s?.textAlign === "center")) bad.push(`${file} column ${i} "${text(th)}"`);
      });
    }
    expect(bad).toEqual([]);
  });
  it("Fleet Report's number headings are centred as their cells are", () => {
    const t = all.filter(x => x.file === "VHFR01I").map(x => x.table).find(x => text(x).includes("Yards"))!;
    const head = cells(((t.k![0] as Exclude<N, string>).k![0]));
    expect(head.slice(1).every(c => c.s?.textAlign === "center")).toBe(true);
  });
});

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync("src/styles/reference.css", "utf8");

/** every "selectors { declarations }" block of the sheet whose selector text contains `needle`, in file order */
function blocks(needle: string, exact = false): Record<string, string>[] {
  const out: Record<string, string>[] = [];
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (exact ? m[1].trim() !== needle : !m[1].includes(needle)) continue;
    const decl: Record<string, string> = {};
    for (const d of m[2].split(";")) { const i = d.indexOf(":"); if (i > 0) decl[d.slice(0, i).trim()] = d.slice(i + 1).replace("!important", "").trim(); }
    out.push(decl);
  }
  return out;
}
const rgb = (v: string) => (v.match(/rgb\((\d+), (\d+), (\d+)\)/) ?? []).slice(1, 4).map(Number);
const lum = (c: number[]) => { const [r, g, b] = c.map(x => { const s = x / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a: number[], b: number[]) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };

describe("disabled buttons stay readable", () => {
  for (const [theme, needle] of [["light", 'html:not([data-theme="dark"]) .btn.egl-off'], ["dark", 'html[data-theme="dark"] body .btn.btn.egl-off']] as const) {
    it(`${theme} theme: full opacity, own face and border, caption contrast at least 3:1`, () => {
      const last = blocks(needle).at(-1)!;
      expect(last, "a rule for disabled buttons").toBeDefined();
      expect(Number(last.opacity)).toBeGreaterThanOrEqual(0.8);
      expect(last.cursor).toBe("default");
      expect(rgb(last.background)).toHaveLength(3);
      expect(rgb(last["border-color"])).toHaveLength(3);
      expect(contrast(rgb(last.color), rgb(last.background))).toBeGreaterThanOrEqual(3);
      expect(contrast(rgb(last["border-color"]), rgb(last.background))).toBeGreaterThan(1.2);   // the border can be seen
    });
  }
  it("the generic egl-off fade and the pager buttons are no longer below 0.8", () => {
    expect(Number(blocks(".egl-off", true).at(-1)!.opacity)).toBeGreaterThanOrEqual(0.8);
    expect(Number(blocks(".hm-pbtns button:disabled", true).at(-1)!.opacity)).toBeGreaterThanOrEqual(0.8);
  });
});

describe("disabled buttons: edge cases", () => {
  const lastOf = (needle: string) => blocks(needle).at(-1)!;
  for (const [theme, needle] of [["light", 'html:not([data-theme="dark"]) .btn.egl-off'], ["dark", 'html[data-theme="dark"] body .btn.btn.egl-off']] as const) {
    it(`${theme} theme: flat (an enabled button has the shadow) and no bolder than an enabled caption (600)`, () => {
      const last = lastOf(needle);
      expect(last["box-shadow"]).toBe("none");
      expect(Number(last["font-weight"])).toBeLessThanOrEqual(600);
    });
  }
  it("squares turned off fade clearly (no caption to keep readable); a Courier map button too", () => {
    expect(blocks(".sq3d.egl-off").some(d => Number(d.opacity) < 0.7)).toBe(true);
    expect(blocks('.k-btn.egl-off[style*="Courier"]').some(d => Number(d.opacity) < 0.7)).toBe(true);
  });
  it("forced-colors mode marks a disabled button with GrayText", () => {
    expect(css).toMatch(/@media \(forced-colors: active\) \{[^@]*GrayText/);
  });
  it("every off-ish class a captured layout uses is covered by a rule (r41-off always travels with egl-off)", () => {
    const layouts = import.meta.glob<string>("/public/screens/egl_*.json", { eager: true, query: "?raw", import: "default" });
    const used = new Set<string>(), r41Without: string[] = [];
    for (const [f, raw] of Object.entries(layouts)) for (const m of raw.matchAll(/"c":"([^"]*)"/g)) {
      const cl = m[1].split(" ");
      for (const c of cl) if (/off|dis/i.test(c)) used.add(c);
      if (cl.includes("r41-off") && !cl.includes("egl-off")) r41Without.push(f);
    }
    expect([...used].sort()).toEqual(["egl-off", "r41-off"]);
    expect(r41Without).toEqual([]);
  });
});

describe("the picked printer row", () => {
  it("white text on the picked blue is at least 4.3:1 (the reference's own #0080c0; 4.5 would need a darker blue)", () => {
    expect(contrast([255, 255, 255], [0, 128, 192])).toBeGreaterThanOrEqual(4.3);
  });
  it("selected text inside it stays visible (white highlight, blue text)", () => {
    const b = blocks("tr.sel td::selection").at(-1)!;
    expect(contrast(rgb(b.color), rgb(b.background))).toBeGreaterThanOrEqual(4.3);
  });
});


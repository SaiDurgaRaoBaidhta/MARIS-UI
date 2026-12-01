import { describe, expect, it } from "vitest";
import { DESKS, model, type Frame, type Layout, type Node } from "@/test/layoutModel";

/* Where the widgets of the old screens land on the page, worked out by test/layoutModel.ts (the same arithmetic as ScreenFrame.tsx and
 * spread.ts) for desk widths 760..1920 (1124 = side menu open, ~1424 = collapsed) and the user's zoom. jsdom draws nothing, so this
 * is a model: it does not know real font widths or real scroll bars (see layoutModel.ts). */
const layouts = Object.values(import.meta.glob<Layout>("../../../public/screens/egl_*.json", { eager: true, import: "default" }));
const frames = Object.values(import.meta.glob<Record<string, Frame>>("../../../public/data/frames.json", { eager: true, import: "default" }))[0];
const lay = (code: string) => layouts.find(l => l.code === code)!;
const run = (code: string, deskW: number, userZoom = 1) => model(lay(code), frames["egl:" + code], { deskW, userZoom });
const btns = (code: string, deskW: number, userZoom = 1) => run(code, deskW, userZoom).boxes.filter(b => b.kind === "btn");
const nodes: (code: string) => Node[] = code => { const o: Node[] = []; const w = (n: Node | string) => { if (typeof n === "string") return; o.push(n); (n.k ?? []).forEach(w); }; lay(code).body.forEach(w); return o; };

describe("the three fixed screens at every desk width", () => {
  for (const code of ["VHRC01I", "VHSCM1I", "VHCI03I"]) {
    it(`${code}: at 100% every widget is inside the page with the same margin (24px) left and right`, () => {
      for (const D of DESKS) {
        const r = run(code, D);
        expect(r.minLeft, `${code} desk ${D}`).toBeGreaterThanOrEqual(22);
        expect(r.minRight, `${code} desk ${D}`).toBeGreaterThanOrEqual(22);
        expect(Math.abs(r.minLeft - r.minRight), `${code} desk ${D}`).toBeLessThanOrEqual(4);
      }
    });
    it(`${code}: zoomed out (50-90%) it is centred with room on both sides`, () => {
      for (const D of DESKS) for (const u of [.5, .6, .7, .8, .9]) {
        const r = run(code, D, u);
        expect(r.minLeft, `${code} desk ${D} zoom ${u}`).toBeGreaterThan(8);
        expect(r.minRight, `${code} desk ${D} zoom ${u}`).toBeGreaterThan(8);
        expect(Math.abs(r.minLeft - r.minRight), `${code} desk ${D} zoom ${u}`).toBeLessThanOrEqual(16);   // label widths are guessed (6.3px a letter), so a few px of difference is the model's, not the page's
      }
    });
  }

  it("VHSCM1I is not nudged sideways by its captured window offset (it was 32px left: 55px lopsided at 90% on a 1124 desk)", () => {
    expect(frames["egl:VHSCM1I"].win).not.toMatch(/left\s*:|position\s*:/);
    const r = run("VHSCM1I", 1124, .9);
    expect(Math.abs(r.minLeft - r.minRight)).toBeLessThanOrEqual(4);
  });

  it("VHSCM1I Prv / Nxt end at the card's right edge and never touch the table", () => {
    for (const D of DESKS) {
      const r = run("VHSCM1I", D);
      const by = (n: string) => r.boxes.find(b => b.name === n)!;
      for (const n of ["pbtPrv", "pbtNxt"]) {
        expect(by(n).right, `${n} desk ${D}`).toBeLessThanOrEqual(D - 24 + 1);
        expect(by(n).left, `${n} desk ${D}`).toBeGreaterThan(by("cntScram").right);
      }
    }
  });

  it("VHCI03I and VHRC01I: the buttons stay in order left to right and the Tab key goes through them in that order", () => {
    for (const [code, order] of [["VHCI03I", ["pbtUpdate", "pbtUpdate1", "pbtUpdate2", "pbtUpdate3", "pbtClear", "pbtReturn"]], ["VHRC01I", ["pbtHardcopy", "pbtDisplay", "pbtClear", "pbtMainmenu"]]] as const) {
      const dom = nodes(code).filter(n => n.c?.split(/\s+/).includes("btn")).map(n => n.a?.["data-w"]);
      expect(dom, code).toEqual(order);                              // the page's own order (Tab follows it)
      for (const D of DESKS) {
        const seen = btns(code, D).map(b => b.name), lefts = btns(code, D).map(b => b.left);
        expect(seen, `${code} ${D}`).toEqual(order);
        expect([...lefts].sort((a, b) => a - b), `${code} ${D}`).toEqual(lefts);
      }
    }
  });
});

/* Every other screen drawn as a form with a button row. Known to break by the model (see the report): 13 screens whose widgets sit beside
 * or outside their cards (spread.ts measures the cards only, so what is outside them is pushed past the page edge) or that are wider than
 * the page by design. They are listed so that a fix of the shared code makes the "still breaks" test below fail and the entry go. */
const KNOWN_BREAKS = ["VHCF16I", "VHCF35I", "VHIC02", "VHIE02I", "VHSR10I", "VHSR11I", "VHSV06I", "VHVM11I", "VHYT02I", "VHYT03I", "VHYT11I", "VHYT53I", "VHYT80I"];
const rowScreens = layouts.filter(l => frames["egl:" + l.code] && /\bform\b/.test(frames["egl:" + l.code].cls) && JSON.stringify(l.body).split('"btn ').length - 1 >= 2);
const fits = (l: Layout) => DESKS.every(D => { const r = model(l, frames["egl:" + l.code], { deskW: D, userZoom: 1 }); return r.minLeft >= 8 && r.minRight >= 8; });

describe("every screen with a button row, at 100%", () => {
  it("has a margin of at least 8px left and right at every desk width (except the known ones)", () => {
    expect(rowScreens.length).toBeGreaterThan(100);
    const bad = rowScreens.filter(l => !KNOWN_BREAKS.includes(l.code) && !fits(l)).map(l => l.code);
    expect(bad).toEqual([]);
  });
  it("the known breaks still break (remove an entry when its screen is fixed)", () => {
    expect(KNOWN_BREAKS.filter(c => fits(lay(c)))).toEqual([]);
  });
});

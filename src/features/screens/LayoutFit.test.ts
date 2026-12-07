import { describe, expect, it } from "vitest";
import { DESKS, ZOOMS, model, type Frame, type Layout, type Node } from "@/test/layoutModel";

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
const KNOWN_BREAKS = ["VHCF16I", "VHIE02I", "VHSV06I", "VHYT02I", "VHYT11I", "VHYT53I", "VHYT80I"];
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

/* The button row against the cards (VHCI03I: six buttons under two cards; the user saw the last button cut off at the window's edge while the
 * cards ended inside it). The model stretches the row with the cards (rowsOfButtons in spread.ts), so the row runs from the cards' left edge to
 * their right edge with the same margin each side at every page width, and a zoomed-in screen starts at the page's left edge. */
const PAGES = [760, 950, 1100, 1300, 1600, 1900];
const edges = (code: string, D: number, u = 1) => {
  const r = run(code, D, u), cards = r.boxes.filter(b => b.kind === "grp"), bs = r.boxes.filter(b => b.kind === "btn");
  const cl = Math.min(...cards.map(b => b.left)), cr = Math.max(...cards.map(b => b.right));
  return { r, cl, cr, bl: Math.min(...bs.map(b => b.left)), br: Math.max(...bs.map(b => b.right)) };
};
describe("VHCI03I: the button row spans the cards", () => {
  it("at 100% the first button starts and the last ends inside the cards, with the same margin on both sides, at every page width", () => {
    for (const D of PAGES) {
      const e = edges("VHCI03I", D);
      expect(e.bl, `desk ${D}`).toBeGreaterThanOrEqual(e.cl);
      expect(e.br, `desk ${D}`).toBeLessThanOrEqual(e.cr);
      expect(Math.abs((e.bl - e.cl) - (e.cr - e.br)), `desk ${D}`).toBeLessThanOrEqual(3);
      expect(e.bl - e.cl, `desk ${D}`).toBeLessThanOrEqual(40);       // as close to the card edge as the captured screen has them (32px), not 80-100px in
    }
  });
  it("zoomed 100%-200% (and out to 50%) no button is left of the cards, right of them, or off the left edge of the page (the window starts at the page's edge)", () => {
    for (const D of PAGES) for (const u of ZOOMS.filter(z => z <= 2)) {
      const e = edges("VHCI03I", D, u);
      expect(e.bl, `desk ${D} zoom ${u}`).toBeGreaterThanOrEqual(e.cl - .5);
      expect(e.br, `desk ${D} zoom ${u}`).toBeLessThanOrEqual(e.cr + .5);
      if (u > 1) expect(e.r.winLeft, `desk ${D} zoom ${u}`).toBeGreaterThanOrEqual(0);   // the window never starts left of the page, where nothing can scroll to it
    }
  });
});

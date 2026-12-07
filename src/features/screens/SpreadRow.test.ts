import { afterEach, describe, expect, it } from "vitest";
import { alignCards, spread } from "./spread";

/* The real spread() / stretch() run on the real VHCI03I layout (two cards over a row of six buttons) with a tiny stand-in for the browser's
 * layout: an absolutely placed item's offsets are its style, a card hidden by class has no size, and the screen is drawn at zoom `z` in a page
 * `D` wide (the window is centred in it, as .frame does). The user saw the last button cut off at the window's edge at about 950px. */
type N = { t?: string; c?: string; s?: Record<string, string>; a?: Record<string, string>; k?: (N | string)[] };
const layout = Object.values(import.meta.glob<{ body: N[] }>("../../../public/screens/egl_VHCI03I.json", { eager: true, import: "default" }))[0];
const mk = (n: N | string): Node => {
  if (typeof n === "string") return document.createTextNode(n);
  const e = document.createElement(n.t || "div"); if (n.c) e.className = n.c;
  Object.entries(n.s || {}).forEach(([k, v]) => { (e.style as unknown as Record<string, string>)[k] = v; });
  Object.entries(n.a || {}).forEach(([k, v]) => e.setAttribute(k, String(v)));
  (n.k || []).forEach(c => e.append(mk(c))); return e;
};
const P = HTMLElement.prototype as unknown as Record<string, unknown>;
afterEach(() => { for (const k of ["offsetWidth", "offsetHeight", "offsetLeft", "offsetTop", "getBoundingClientRect"]) delete P[k]; document.body.innerHTML = ""; });

function draw(D: number, z: number, body: N[] = layout.body, baseW = 1181) {
  document.body.innerHTML = "";
  const desk = Object.assign(document.createElement("div"), { id: "desk" });
  const head = document.createElement("div"); head.id = "wv-head"; head.innerHTML = '<div class="wv-title"><h1>Heading</h1></div>';
  const win = document.createElement("div"), cv = document.createElement("div");
  win.append(cv); desk.append(win); document.body.append(head, desk);
  body.forEach(b => cv.append(mk(b))); cv.style.width = baseW + "px"; win.style.width = (baseW + 2) + "px";
  const css = (e: HTMLElement, p: "left" | "top" | "width" | "height") => parseFloat(e.style[p]) || 0;
  const hidden = (e: HTMLElement) => !!e.closest(".msg-gone");
  const wd = (e: HTMLElement): number => e === cv || e === win ? css(e, "width") : e.tagName === "H1" ? 200 : hidden(e) ? 0 : css(e, "width") || (e.classList.contains("k-lbl") ? (e.textContent || "").length * 6.3 : 0);
  const abs = (e: HTMLElement) => { let x = 0, c: HTMLElement | null = e; while (c && c !== cv) { x += css(c, "left") + (parseFloat(c.style.translate) || 0); c = c.parentElement; } return x; };
  const winLeft = () => 24 + (D - 48 - css(win, "width") * z) / 2;
  Object.defineProperty(P, "offsetWidth", { configurable: true, get(this: HTMLElement) { return wd(this); } });
  Object.defineProperty(P, "offsetHeight", { configurable: true, get(this: HTMLElement) { return hidden(this) ? 0 : css(this, "height") || 28; } });
  Object.defineProperty(P, "offsetLeft", { configurable: true, get(this: HTMLElement) { return css(this, "left"); } });
  Object.defineProperty(P, "offsetTop", { configurable: true, get(this: HTMLElement) { return css(this, "top"); } });
  P.getBoundingClientRect = function (this: HTMLElement) {
    const mk2 = (l: number, w: number) => ({ left: l, right: l + w, width: w, top: 0, bottom: 1, height: 1 });
    if (this === desk) return mk2(0, D);
    if (this.tagName === "H1") return mk2(24, 200);
    if (this === cv) return mk2(winLeft() + z, css(cv, "width") * z);
    return mk2(winLeft() + z + abs(this) * z, wd(this) * z);
  };
  const sx = spread(win, cv, baseW); alignCards(cv);
  const box = (sel: string) => { const r = [...cv.querySelectorAll<HTMLElement>(sel)].filter(e => e.offsetWidth).map(e => e.getBoundingClientRect()); return { l: Math.min(...r.map(q => q.left)), r: Math.max(...r.map(q => q.right)) }; };
  return { sx, cards: box(".k-grp"), btns: box(".btn"), all: box(".k-grp, .k-tbl, .btn"), cv };
}
/** the zoom the page picks: as big as 115%, smaller to fit the page's room (ScreenFrame) */
const zoomFor = (D: number) => Math.round(Math.min(1.15, (D - 48) / 1183) * 1000) / 1000;

describe("spread() on VHCI03I: the button row runs with the cards", () => {
  for (const D of [800, 950, 1100, 1300, 1600, 1900]) {
    it(`page ${D}px: the first button starts and the last ends inside the cards with the same margin each side`, () => {
      const d = draw(D, zoomFor(D));
      expect(d.btns.l).toBeGreaterThanOrEqual(d.cards.l);
      expect(d.btns.r).toBeLessThanOrEqual(d.cards.r);
      expect(Math.abs((d.btns.l - d.cards.l) - (d.cards.r - d.btns.r))).toBeLessThanOrEqual(2);
      expect(d.btns.l - d.cards.l).toBeLessThanOrEqual(40);
    });
  }
  it("squeezed hard (page 600px at a zoom that is too big for it) the row still stays inside the cards", () => {
    const d = draw(600, .75);
    expect(d.sx).toBeLessThan(1);
    expect(d.btns.l).toBeGreaterThanOrEqual(d.cards.l);
    expect(d.btns.r).toBeLessThanOrEqual(d.cards.r);
  });
  it("buttons stay in order and never overlap, at every width", () => {
    for (const D of [600, 800, 950, 1300, 1900]) {
      const d = draw(D, zoomFor(D)), b = [...d.cv.querySelectorAll<HTMLElement>(".btn")].map(e => e.getBoundingClientRect());
      b.slice(1).forEach((q, i) => expect(q.left, `page ${D}`).toBeGreaterThan(b[i].right));
    }
  });
  it("a row whose gaps are uneven (two groups of buttons) is left to move as before: not evened out", () => {
    const row = (l: number) => ({ c: "btn k-btn", s: { position: "absolute", left: l + "px", top: "281px", width: "100px", height: "28px" }, k: [] });
    const body: N[] = [{ c: "client", s: { position: "relative" }, k: [
      { c: "k-grp", s: { position: "absolute", left: "24px", top: "26px", width: "1000px", height: "61px" }, k: [] },
      row(56), row(176), row(700), row(820)] }];
    const d = draw(1100, 1, body), b = [...d.cv.querySelectorAll<HTMLElement>(".btn")].map(e => e.getBoundingClientRect());
    const g1 = b[1].left - b[0].right, g2 = b[2].left - b[1].right;
    expect(g2).toBeGreaterThan(g1 * 3);    // the wide gap between the groups is still wide
  });
});

/* VHCF16I (Config Component Inquiry): its List button stands right of the two cards, over the table's right part. Stretching by the cards
 * alone pushed it past the page's right edge, where the canvas hides it (the team's "list button is missing"). */
const cf16 = Object.values(import.meta.glob<{ body: N[]; cw: number }>("../../../public/screens/egl_VHCF16I.json", { eager: true, import: "default" }))[0];
describe("spread() on VHCF16I: nothing, the List button included, is pushed past the page", () => {
  for (const D of [950, 1100, 1300, 1600, 1900]) {
    it(`page ${D}px: the cards, table and every button end inside the page's room`, () => {
      const d = draw(D, Math.round(Math.min(1.15, (D - 48) / (cf16.cw + 2)) * 1000) / 1000, cf16.body, cf16.cw);
      expect(d.all.r).toBeLessThanOrEqual(D - 24 + 1);
      expect(d.btns.r).toBeLessThanOrEqual(D - 24 + 1);
    });
  }
});

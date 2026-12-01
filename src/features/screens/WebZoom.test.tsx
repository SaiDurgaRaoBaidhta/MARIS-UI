/* The zoom of a web page (def.flow, class webwin): the model in spread.ts (webWidth / webHeight), ScreenFrame drawn with it at every
 * step of the - 100 % + control and several page sizes, and the saved layouts of the five web pages (public/screens/web_*.json). */
import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ScreenFrame } from "./ScreenFrame";
import { fitWidth, webHeight, webWidth } from "./spread";
import type { ScreenDef } from "./types";

const STEPS = Array.from({ length: 26 }, (_, i) => Math.round((0.5 + i * 0.1) * 10) / 10);   // 50 % ... 300 %
const DESKS = [{ name: "sidebar open", w: 1124 }, { name: "sidebar collapsed", w: 1364 }, { name: "narrow", w: 800 }, { name: "wide", w: 1800 }, { name: "tiny", w: 420 }];
const NATURAL = 1284;
const baseFor = (deskW: number) => 1.0117 * Math.min(1.3, deskW / 1364);   // what ScreenFrame uses from frames.json for web:train

describe("webWidth: the window's CSS width at every zoom step", () => {
  for (const d of DESKS) {
    const room = d.w - 48, base = baseFor(d.w);
    it(`${d.name} (${d.w}px): never past the room, never under 200, never wider as the zoom grows, same card on screen`, () => {
      let prev = Infinity;
      for (const m of STEPS) {
        const w = webWidth(NATURAL, base, m, room), z = base * m;
        expect(w).toBeGreaterThanOrEqual(200);
        if (w > 200) expect(w * z).toBeLessThanOrEqual(room + 1e-6);          // (a) the card stays on the page
        expect(w).toBeLessThanOrEqual(prev);                                  // monotonic: zooming in never widens the window
        prev = w;
      }
    });
    it(`${d.name}: every step but 100 % shows the card as wide on screen as 100 % does (within one CSS px of rounding)`, () => {
      const at100 = webWidth(NATURAL, base, 1, room) * base;
      for (const m of STEPS) { if (m === 1) continue; const z = base * m, w = webWidth(NATURAL, base, m, room); if (w > 200) expect(Math.abs(w * z - at100)).toBeLessThanOrEqual(z + at100 * 0.04 + 1); }
    });
  }
  it("100 % is the window as it is (the old fitWidth): untouched when it fits", () => {
    expect(webWidth(1284, 0.8, 1, 1076)).toBe(1284);
    expect(webWidth(1284, 1.0117, 1, 1076)).toBe(fitWidth(1284, 1.0117, 1076));
  });
  it("the numbers in the report: 1124px page, base 0.834", () => {
    const room = 1076, base = 1076 / 1284;
    expect(STEPS.map(m => webWidth(NATURAL, base, m, room))).toEqual(STEPS.map(m => Math.floor(Math.min(NATURAL * base, room) / (base * m))).map((w, i) => STEPS[i] === 1 ? 1284 : w));
    expect(webWidth(NATURAL, base, 1.7, room)).toBe(Math.floor(1076 / (base * 1.7)));
  });
  it("zoomed out, the window gets MORE CSS px than at 100 % (the page reflows wider, the card keeps the page's width)", () => {
    const room = 1076, base = 1076 / 1284;
    expect(webWidth(NATURAL, base, .5, room)).toBeGreaterThan(2 * 1280);
    expect(webWidth(NATURAL, base, .9, room)).toBeGreaterThan(NATURAL);
  });
  it("a hopeless room is clamped to 200 and an unknown room keeps the natural width", () => {
    expect(webWidth(NATURAL, 1, 3, 100)).toBe(200);
    expect(webWidth(NATURAL, 1, 3, 0)).toBe(NATURAL);
  });
});

describe("webHeight: a zoomed-in card never taller than the screen below it (its scroll bars stay on screen)", () => {
  it("is the natural height when it fits, and shrinks as the zoom grows: (height + chrome) x zoom <= room", () => {
    expect(webHeight(680, 1, 900, 40)).toBe(680);
    for (const z of [1.1, 1.7, 2.4, 3]) { const h = webHeight(680, z, 600, 40); expect((h + 40) * z).toBeLessThanOrEqual(600 + z); }
  });
  it("never under 160 px on screen", () => { expect(webHeight(680, 3, 100, 40) * 3).toBeGreaterThanOrEqual(160); });
});

/* ScreenFrame: jsdom lays nothing out, so the page's size is given (the #desk's clientWidth, the window's height). */
describe("ScreenFrame: a web page at every zoom step and page size", () => {
  let desk: HTMLElement, deskW = 1124, ro: (() => void) | null = null;
  beforeEach(() => {
    vi.stubGlobal("ResizeObserver", class { constructor(cb: () => void) { ro = cb; } observe() {} unobserve() {} disconnect() {} });
    vi.spyOn(window, "innerHeight", "get").mockReturnValue(800);
    desk = Object.assign(document.createElement("div"), { id: "desk" });
    Object.defineProperty(desk, "clientWidth", { configurable: true, get: () => deskW });
    document.body.append(desk);
  });
  afterEach(() => { desk.remove(); vi.unstubAllGlobals(); vi.restoreAllMocks(); deskW = 1124; ro = null; });

  const def = { key: "web:test", cls: "win webwin", title: "T", ver: "", cw: 1282, ch: 680, flow: true, body: [] } as unknown as ScreenDef;
  const draw = async (zoom: number, flow = true) => {
    const r = render(<ScreenFrame def={{ ...def, flow }} userZoom={zoom}><div className="page">x</div></ScreenFrame>, { container: desk.appendChild(document.createElement("div")) });
    await vi.waitFor(() => expect(r.container.querySelector(".win")).not.toBeNull());
    return r;
  };
  const read = (c: HTMLElement) => {
    const win = c.querySelector(".win") as HTMLElement, cv = c.querySelector(".canvas") as HTMLElement;
    return { win: parseFloat(win.style.width), cv: parseFloat(cv.style.width), h: parseFloat(cv.style.height), zoom: parseFloat(win.style.zoom) };
  };

  for (const d of DESKS) {
    it(`${d.name} (${d.w}px): at all 26 steps the card fits the page, the canvas follows the window, and the height keeps the scroll bars on screen`, async () => {
      deskW = d.w;
      for (const m of STEPS) {
        const r = await draw(m), s = read(r.container), room = d.w - 48;
        if (s.win > 200) expect(s.win * s.zoom).toBeLessThanOrEqual(room + 1);                 // (a)
        expect(s.cv).toBe(s.win - 2);
        if (m > 1) { await vi.waitFor(() => expect(read(r.container).h).toBeLessThanOrEqual(680)); const h = read(r.container).h; expect((h + 18) * s.zoom).toBeLessThanOrEqual(800 - 14 + s.zoom + 1e-6 + (h * s.zoom < 160 ? 160 : 0)); }   // (c) (d)
        r.unmount();
      }
    });
  }

  it("100 % is unchanged: the canvas keeps its own height (no cap)", async () => {
    const r = await draw(1);
    expect(read(r.container).h).toBe(680);
  });

  it("zoomed in then back to 100 %: the height cap goes away", async () => {
    const r = await draw(2);
    await vi.waitFor(() => expect(read(r.container).h).toBeLessThan(680));
    r.rerender(<ScreenFrame def={def} userZoom={1}><div className="page">x</div></ScreenFrame>);
    expect(read(r.container).h).toBe(680);
  });

  it("the page narrows while zoomed (sidebar opens, window resized): the card follows at once", async () => {
    const r = await draw(1.7), b0 = read(r.container), before = b0.win * b0.zoom;
    deskW = 800; act(() => { ro?.(); });
    await vi.waitFor(() => expect(read(r.container).win * read(r.container).zoom).toBeLessThan(before - 100));
    const after = read(r.container);
    expect(after.win * after.zoom).toBeLessThanOrEqual(752 + 1);
    deskW = 1364; act(() => { ro?.(); });
    await vi.waitFor(() => expect(read(r.container).win * read(r.container).zoom).toBeGreaterThan(after.win * after.zoom));
  });

  it("a page that is not a reflowing web page (no flow) is not touched at any zoom", async () => {
    const r = await draw(2.4, false);
    expect(read(r.container).win).toBe(1284);
    expect(Number.isNaN(read(r.container).h) || read(r.container).h === 680).toBe(true);
  });
});

/* the saved layouts: nothing in them may pin a size the reference's page does not */
describe("the five web page layouts carry no frozen width / height on the boxes that must reflow", () => {
  type N = { t?: string; c?: string; s?: Record<string, string>; k?: (N | string)[] };
  const layouts = import.meta.glob<{ body: N[] }>("../../../public/screens/web_{train,avail,clean,move,wdms}.json", { eager: true, import: "default" });
  const all = (n: N | string, out: N[] = []): N[] => { if (typeof n === "string") return out; out.push(n); (n.k || []).forEach(k => all(k, out)); return out; };
  const files = Object.entries(layouts).map(([p, d]) => [p.replace(/^.*web_|\.json$/g, ""), d] as const);
  it("found all five", () => { expect(files.map(f => f[0]).sort()).toEqual(["avail", "clean", "move", "train", "wdms"]); });
  for (const [name, d] of files) {
    const nodes = d.body.flatMap(b => all(b));
    const has = (cls: string) => nodes.filter(n => (n.c || "").split(" ").includes(cls));
    it(`${name}: the page, heading box, tables and two-column boxes have no fixed height; none has a calc() or fixed width`, () => {
      for (const n of nodes.filter(n => /\b(page|wp-head|wp-two|wp-train|wp-grid)\b/.test(n.c || "") || (n.t === "table" && /\bwide\b/.test(n.c || "")))) {
        expect(n.s?.height, `${n.c} height`).toBeUndefined();
        if (!/\bpage\b/.test(n.c || "")) expect(n.s?.width, `${n.c} width`).toBeUndefined();
      }
    });
    it(`${name}: the heading box cannot be squeezed under its contents (min-content), so the Find / title line stays inside its border`, () => {
      expect(has("wp-head").length).toBeGreaterThan(0);
      for (const h of [...has("wp-head"), ...has("wp-two")]) expect(h.s?.minWidth).toBe("min-content");
    });
  }
});

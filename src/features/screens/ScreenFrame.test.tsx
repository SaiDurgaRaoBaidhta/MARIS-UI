import { render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fillsCard, fitWidth } from "./spread";
import { ScreenFrame } from "./ScreenFrame";
import type { ScreenDef } from "./types";

const def = (cls: string): ScreenDef => ({ key: "egl:TESTFRAME", cls, title: "Test", ver: "", cw: 1000, ch: 200, body: [] } as unknown as ScreenDef);

describe("fillsCard", () => {
  it("is true for a web page window (webwin) and false for an ordinary screen window", () => {
    const el = (c: string) => Object.assign(document.createElement("div"), { className: c });
    expect(fillsCard(el("win webwin"))).toBe(true);
    expect(fillsCard(el("win form egl"))).toBe(false);
    expect(fillsCard(el("win"))).toBe(false);
  });
});

/* jsdom lays nothing out, so the sizes cardFit measures are given: the window is 1000px wide and its text sits in the middle
 * (300..500), which cardFit would centre with a sideways shift. */
describe("ScreenFrame: the contents are centred inside an ordinary window, but a web page fills its window", () => {
  const rect = (l: number, r: number) => ({ left: l, right: r, width: r - l, top: 0, bottom: 20, height: 20, x: l, y: 0, toJSON() {} }) as DOMRect;
  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      return this.classList.contains("canvas") || this.id === "desk" || this === document.body ? rect(0, 1000) : rect(300, 500);
    });
    Object.defineProperty(HTMLElement.prototype, "offsetWidth", { configurable: true, get: () => 1000 });
    Object.defineProperty(HTMLElement.prototype, "clientWidth", { configurable: true, get: () => 1000 });
  });
  afterEach(() => { vi.restoreAllMocks(); delete (HTMLElement.prototype as unknown as Record<string, unknown>).offsetWidth; delete (HTMLElement.prototype as unknown as Record<string, unknown>).clientWidth; });

  const shifted = async (cls: string) => {
    const { container } = render(<ScreenFrame def={def(cls)}><div className="page">text <b>here</b></div></ScreenFrame>);
    await vi.waitFor(() => expect(container.querySelector(".canvas")).not.toBeNull());
    await new Promise(r => setTimeout(r, 150));                     // the layout settles after the contents appear
    return (container.querySelector(".canvas > .page") as HTMLElement).style.translate;
  };

  it("an ordinary window slides its contents to the middle (the reference's cardFit)", async () => {
    expect(await shifted("win")).toMatch(/^\d+px/);
  });
  it("a web page window is not slid: its white page stays edge to edge, no blue bar on one side", async () => {
    expect(await shifted("win webwin")).toBe("");
  });
});

describe("Train Summary (web:train): the heading and the table fill the page like the reference", () => {
  const layouts = import.meta.glob<{ body: { c?: string; s?: Record<string, string>; k?: { c?: string; s?: Record<string, string> }[] }[] }>("../../../public/screens/web_train.json", { eager: true, import: "default" });
  const page = Object.values(layouts)[0].body[0];
  it("the heading box and the results table carry no frozen width (the reference gives them none: a block and width: 100%), so they run to the page's padding on both sides", () => {
    const kids = page.k ?? [];
    const head = kids.find(k => k.c === "wp-head")!, table = kids.find(k => k.c === "wp-train")!;
    expect(head).toBeDefined(); expect(table).toBeDefined();
    expect(head.s?.width).toBeUndefined();
    expect(table.s?.width).toBeUndefined();
  });
});

describe("fitWidth: a web page window is capped to the room the page has at the zoom", () => {
  it("is as wide as it is at 100 % when it fits, and narrower as the zoom grows (width x zoom stays within the room)", () => {
    expect(fitWidth(1284, 1, 1400)).toBe(1284);                 // fits: unchanged
    expect(fitWidth(1284, 1.7, 1076)).toBe(632);                // 632 x 1.7 = 1074 <= 1076
    expect(fitWidth(1284, 1.3, 1076)).toBe(827);
    for (const z of [1.1, 1.3, 1.5, 1.7, 2, 3]) expect(fitWidth(1284, z, 1076) * z).toBeLessThanOrEqual(1076);
  });
  it("never goes under 200", () => { expect(fitWidth(1284, 20, 1076)).toBe(200); });
  it("never gets wider than the page's own width", () => { expect(fitWidth(600, 0.5, 1076)).toBe(600); });
});

describe("ScreenFrame: zoomed in, a web page window stays inside the page (no running off the right edge)", () => {
  let desk: HTMLElement;
  beforeEach(() => {
    vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });   // jsdom has none; the page's width never changes in these tests
    desk = Object.assign(document.createElement("div"), { id: "desk" });
    Object.defineProperty(desk, "clientWidth", { configurable: true, get: () => 1124 });   // the room: 1124 - 48 = 1076
    document.body.append(desk);
  });
  afterEach(() => { desk.remove(); vi.unstubAllGlobals(); });

  const widths = async (flow: boolean, userZoom: number) => {
    const d = { ...def("win webwin"), flow } as ScreenDef;
    const { container } = render(<ScreenFrame def={d} userZoom={userZoom}><div className="page">x</div></ScreenFrame>, { container: desk.appendChild(document.createElement("div")) });
    await vi.waitFor(() => expect(container.querySelector(".win")).not.toBeNull());
    const win = container.querySelector(".win") as HTMLElement, cv = container.querySelector(".canvas") as HTMLElement;
    return { win: parseFloat(win.style.width), cv: parseFloat(cv.style.width), zoom: parseFloat(win.style.zoom) };
  };

  it("at 170 % the window is narrow enough that width x zoom fits the room, and the canvas follows it", async () => {
    const w = await widths(true, 1.7);
    expect(w.win * w.zoom).toBeLessThanOrEqual(1076 + 1);
    expect(w.cv).toBe(w.win - 2);
  });
  it("the more it is zoomed the narrower its window, so the table gets fewer pixels but bigger text", async () => {
    const a = await widths(true, 1.3), b = await widths(true, 1.7);
    expect(b.win).toBeLessThan(a.win);
  });
  it("a screen that is not a reflowing web page keeps its own width (its layout is absolute)", async () => {
    const w = await widths(false, 1.7);
    expect(w.win).toBe(1002);       // cw 1000 + 2: untouched
  });
});

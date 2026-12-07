import { waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { fakeMiddleware } from "@/test/fetch";
import { field, onScreen, renderScreen, rowsOf } from "@/test/screens";
import { CSRF, off, press, w } from "./testkit";

const V = "/api/v1/vehicle-queries";

/* The old VHSCM1I: List Details (VHSCM1B) shows one home yard at a time; Prv / Nxt (VHSCM1IS-PRVNXT) step back and forward
 * through the yards and are off (the old pbtPrv / pbtNxt "disable") when there is no yard that way. */
describe("SCRAM report: Prv and Nxt", () => {
  const yard = (h: string) => ({ homeYard: h, rows: [{ homeYard: h, cells: [1, 2, -1, 0, 0, 0, 0, 0, 0, 0, 0, 0] }], totals: [{ scheduled: 1, actual: 2, difference: -1 }], message: null });
  const open = async () => {
    fakeMiddleware({ ...CSRF, [`GET ${V}/scram/options`]: () => ({ body: { title: "", day: "MO", time: "AM", days: [], times: [], homeYards: [], homeYardHeading: "", groups: [], columns: [] } }),
      [`GET ${V}/scram`]: () => ({ body: { day: "MO", time: "AM", yards: [yard("CY"), yard("HY"), yard("RM")] } }) });
    renderScreen("VHSCM1I"); await onScreen("VHSCM1I");
    await waitFor(() => expect(field("txtDay")).toHaveValue("MO"));
  };

  it("are on the screen, shown (not hidden), and grey until a report is listed", async () => {
    await open();
    for (const [n, cap] of [["pbtPrv", "Prv"], ["pbtNxt", "Nxt"]]) {
      const b = w(n);
      expect(b.textContent).toBe(cap);
      expect(b.style.display).not.toBe("none");
      expect(b.style.visibility).not.toBe("hidden");
      expect(off(n)).toBe(true);
    }
  });

  it("List Details turns Nxt on; Nxt and Prv step through the yards and turn off at each end", async () => {
    await open();
    await press("pbtList");
    await waitFor(() => expect(rowsOf("cntScram")[0]?.[0]).toBe("CY"));
    expect(off("pbtPrv")).toBe(true); expect(off("pbtNxt")).toBe(false);
    await press("pbtNxt"); expect(rowsOf("cntScram")[0][0]).toBe("HY");
    expect(off("pbtPrv")).toBe(false); expect(off("pbtNxt")).toBe(false);
    await press("pbtNxt"); expect(rowsOf("cntScram")[0][0]).toBe("RM");
    expect(off("pbtNxt")).toBe(true);
    await press("pbtNxt"); expect(rowsOf("cntScram")[0][0]).toBe("RM");      // off: nothing further
    await press("pbtPrv"); expect(rowsOf("cntScram")[0][0]).toBe("HY");
    await press("pbtPrv"); expect(rowsOf("cntScram")[0][0]).toBe("CY");
    expect(off("pbtPrv")).toBe(true);
  });

  it("Clear turns both off again", async () => {
    await open();
    await press("pbtList");
    await waitFor(() => expect(off("pbtNxt")).toBe(false));
    await press("pbtClear");
    await waitFor(() => expect(off("pbtNxt")).toBe(true));
    expect(off("pbtPrv")).toBe(true);
  });
});

type N = { t?: string; c?: string; s?: Record<string, string>; a?: Record<string, string>; k?: (N | string)[]; h?: number };
const layouts = import.meta.glob<{ body: N[] }>("../../../public/screens/egl_VHSCM1I.json", { eager: true, import: "default" });
const frames = import.meta.glob<Record<string, { cv: string }>>("../../../public/data/frames.json", { eager: true, import: "default" });
const px = (s: Record<string, string> | undefined, k: string) => parseFloat(s?.[k] ?? "") || 0;

/** every drawn box of the screen by its EGL name (or class) as [left, right, top, bottom] in canvas px; a card's contents sit
 *  inside the card (the old screen's groups hold their fields); items captured hidden are left out */
function boxes() {
  const out: { id: string; l: number; r: number; t: number; b: number }[] = [];
  const walk = (n: N | string, ox: number, oy: number) => {
    if (typeof n === "string") return;
    let x = ox, y = oy;
    if (n.s?.position === "absolute" && !n.h && n.s.display !== "none") {
      const l = ox + px(n.s, "left"), t = oy + px(n.s, "top"), wd = px(n.s, "width"), ht = px(n.s, "height");
      if (wd) out.push({ id: n.a?.["data-w"] ?? n.c ?? "?", l, r: l + wd, t, b: t + ht });
      if (n.c === "k-grp") { x = l; y = t; }
    }
    (n.k ?? []).forEach(k => walk(k, x, y));
  };
  Object.values(layouts)[0].body.forEach(n => walk(n, 0, 0));
  return out;
}
const canvasW = () => parseFloat(Object.values(frames)[0]["egl:VHSCM1I"].cv.match(/width:\s*([\d.]+)px/)![1]);

describe("SCRAM report layout: the same padding left and right, Prv / Nxt beside the table", () => {
  const all = boxes();
  const by = (id: string) => all.find(b => b.id === id)!;

  it("every box with a width is inside the screen and the space left of the leftmost equals the space right of the rightmost", () => {
    const left = Math.min(...all.map(b => b.l)), right = Math.max(...all.map(b => b.r)), W = canvasW();
    expect(left).toBeGreaterThan(0);
    expect(right).toBeLessThanOrEqual(W);
    expect(W - right).toBeCloseTo(left, 0);
  });

  it("the criteria card, the table, the Total row, the separators and the buttons are inside the same left and right edges", () => {
    const left = Math.min(...all.map(b => b.l)), right = Math.max(...all.map(b => b.r));
    for (const id of ["cntScram", "pbtPrint", "pbtReturn", "pbtList", "pbtClear", "txtSched1", "txtDiff4", "sepInfo", "Separator1", "pbtPrv", "pbtNxt"]) {
      expect(by(id).l, id).toBeGreaterThanOrEqual(left); expect(by(id).r, id).toBeLessThanOrEqual(right);
    }
    const card = all.find(b => b.id === "k-grp")!;
    expect(card.l).toBe(left);                                         // nothing sticks out to the left of the card
    expect(card.r).toBe(right);
    expect(by("cntScram").l).toBe(card.l);
  });

  it("Prv and Nxt are right of the table, level with it, not touching it, and inside the card's right edge", () => {
    const tbl = by("cntScram"), card = all.find(b => b.id === "k-grp")!;
    for (const id of ["pbtPrv", "pbtNxt"]) {
      const b = by(id);
      expect(b.l, id).toBeGreaterThan(tbl.r);
      expect(b.r, id).toBeLessThanOrEqual(card.r);
      expect(b.t, id).toBeGreaterThanOrEqual(tbl.t); expect(b.b, id).toBeLessThanOrEqual(tbl.b);
    }
    expect(by("pbtNxt").t).toBeGreaterThanOrEqual(by("pbtPrv").b);     // one under the other, not overlapping
  });
});

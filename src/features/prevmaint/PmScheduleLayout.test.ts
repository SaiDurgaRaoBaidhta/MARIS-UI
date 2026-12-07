import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/* PM Scheduling / Rescheduling (VHPMS01I): Car No and PM Type were captured on two rows; the team wants them on one row. jsdom lays nothing out,
 * so the layout data is checked. */
type Node = { s?: Record<string, string>; a?: Record<string, string>; k?: (Node | string)[] };
const layout = JSON.parse(readFileSync("public/screens/egl_VHPMS01I.json", "utf8")) as { cw: number; ch: number; body: Node[] };
const frame = (JSON.parse(readFileSync("public/data/frames.json", "utf8")) as Record<string, { cv: string; win: string; winW: number }>)["egl:VHPMS01I"];
const find = (w: string): Node => {
  const walk = (n: Node | string): Node | undefined => typeof n === "string" ? undefined : n.a?.["data-w"] === w ? n : (n.k ?? []).map(walk).find(Boolean);
  return layout.body.map(walk).find(Boolean)!;
};
const px = (n: Node, p: string) => parseFloat(n.s?.[p] ?? "");

describe("VHPMS01I layout", () => {
  it("has Car No and PM Type (captions and fields) on one row, in order, not overlapping", () => {
    expect(px(find("txtPMType"), "top")).toBe(px(find("txtCarNo"), "top"));
    expect(px(find("lblPMType"), "top")).toBe(px(find("lblCarNo"), "top"));
    expect(px(find("lblPMType"), "left")).toBeGreaterThanOrEqual(px(find("txtCarNo"), "left") + px(find("txtCarNo"), "width") + 8);
    expect(px(find("txtPMType"), "left")).toBeGreaterThan(px(find("lblPMType"), "left"));
  });
  it("keeps the window as tall as its contents: no empty band under the buttons", () => {
    const buttons = ["pbtSave", "pbtClear", "pbtReturn"].map(find), bottom = Math.max(...buttons.map(b => px(b, "top") + px(b, "height")));
    expect(new Set(buttons.map(b => px(b, "top"))).size).toBe(1);
    expect(layout.ch - bottom).toBeLessThanOrEqual(80);
    expect(frame.cv).toContain(`height: ${layout.ch - 8}px`);
  });

  it("is drawn in a window as wide as its cards plus an even margin: zoomed in, scrolling sideways shows no wide empty strip (the cards had 244px to their left and 280px to their right)", () => {
    const cards = (layout.body[0].k as Node[]).filter(n => typeof n !== "string" && n.s?.position === "absolute" && /k-grp/.test((n as Node & { c?: string }).c ?? ""));
    const left = Math.min(...cards.map(c => px(c, "left"))), right = Math.max(...cards.map(c => px(c, "left") + px(c, "width")));
    expect(left).toBeLessThanOrEqual(40);
    expect(Math.abs(left - (layout.cw - right))).toBeLessThanOrEqual(4);
    expect(frame.cv).toContain(`width: ${layout.cw}px`);
    expect(frame.winW).toBe(layout.cw + 2);
    expect(frame.win).not.toMatch(/left\s*:|position\s*:/);
  });
});

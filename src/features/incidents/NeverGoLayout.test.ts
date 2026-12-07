import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/* The captured layout of VHCI03I (Vehicle Tracking Change Incident Never GO): two cards, three field rows and a row of six buttons.
 * The buttons were captured unevenly (Change 10px from the left card edge, Return 24px from the right one) and the window carried a
 * 2px sideways offset, so the row looked pushed to the right and Return seemed cut off. jsdom lays nothing out, so the layout data
 * itself is checked. */
type Node = { c?: string; s?: Record<string, string>; a?: Record<string, string>; k?: (Node | string)[] };
const layout = JSON.parse(readFileSync("public/screens/egl_VHCI03I.json", "utf8")) as { cw: number; body: Node[] };
const frame = (JSON.parse(readFileSync("public/data/frames.json", "utf8")) as Record<string, { win: string; cv: string; winW: number }>)["egl:VHCI03I"];
const px = (n: Node, p: string) => parseFloat(n.s?.[p] ?? "");
const items = (layout.body[0].k as Node[]).filter(n => typeof n !== "string");
const cards = items.filter(n => n.c?.includes("k-grp") && !n.c.includes("msg-gone"));
const widgets = items.filter(n => n.a?.["data-w"] && !n.c?.includes("k-lbl"));
const buttons = ["pbtUpdate", "pbtUpdate1", "pbtUpdate2", "pbtUpdate3", "pbtClear", "pbtReturn"].map(w => items.find(n => n.a?.["data-w"] === w)!);

describe("VHCI03I layout", () => {
  const L = Math.min(...cards.map(c => px(c, "left"))), R = Math.max(...cards.map(c => px(c, "left") + px(c, "width")));

  it("has the two cards and the six buttons", () => {
    expect(cards).toHaveLength(2);
    buttons.forEach(b => expect(b).toBeDefined());
  });

  it("keeps every button and field inside the cards' left and right edges", () => {
    widgets.forEach(b => {
      expect(px(b, "left")).toBeGreaterThanOrEqual(L);
      expect(px(b, "left") + px(b, "width")).toBeLessThanOrEqual(R);
    });
  });

  it("puts the buttons in order, evenly spread, with equal space at both ends of the row", () => {
    const lefts = buttons.map(b => px(b, "left")), last = buttons.length - 1;
    expect([...lefts].sort((a, b) => a - b)).toEqual(lefts);
    const gaps = lefts.slice(1).map((l, i) => l - (lefts[i] + px(buttons[i], "width")));
    expect(Math.max(...gaps) - Math.min(...gaps)).toBeLessThanOrEqual(2);
    expect(Math.abs((lefts[0] - L) - (R - lefts[last] - px(buttons[last], "width")))).toBeLessThanOrEqual(2);
  });

  it("is drawn in a window no wider than its cards plus a small margin, with no sideways offset", () => {
    expect(layout.cw).toBeLessThanOrEqual(R + L + 4);
    expect(frame.cv).toContain(`width: ${layout.cw}px`);
    expect(frame.winW).toBe(layout.cw + 2);
    expect(frame.win).toContain(`width: ${layout.cw + 2}px`);
    expect(frame.win).not.toMatch(/left\s*:|position\s*:/);
  });
});

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/* The captured layout of VHRC01I (Repeater Cars Report Selection Criteria): the two cards and the button row under them. The row was
 * captured 109px right of where the other screens put their cards, inside a canvas 347px wider than the cards, so Hard Copy and
 * Return ran out of the screen. jsdom lays nothing out, so the layout data itself is checked. */
type Node = { c?: string; s?: Record<string, string>; a?: Record<string, string>; k?: (Node | string)[] };
const layout = JSON.parse(readFileSync("public/screens/egl_VHRC01I.json", "utf8")) as { cw: number; body: Node[] };
const frame = (JSON.parse(readFileSync("public/data/frames.json", "utf8")) as Record<string, { win: string; cv: string; winW: number }>)["egl:VHRC01I"];
const px = (n: Node, p: string) => parseFloat(n.s?.[p] ?? "");
const items = (layout.body[0].k as Node[]).filter(n => typeof n !== "string");
const cards = items.filter(n => n.c?.includes("k-grp"));
const buttons = ["pbtHardcopy", "pbtDisplay", "pbtClear", "pbtMainmenu"].map(w => items.find(n => n.a?.["data-w"] === w)!);

describe("VHRC01I layout", () => {
  const L = Math.min(...cards.map(c => px(c, "left"))), R = Math.max(...cards.map(c => px(c, "left") + px(c, "width")));

  it("has the Selection Criteria card, the Printer Selection card and the four buttons", () => {
    expect(cards).toHaveLength(2);
    buttons.forEach(b => expect(b).toBeDefined());
  });

  it("keeps every button inside the cards' left and right edges", () => {
    buttons.forEach(b => {
      expect(px(b, "left")).toBeGreaterThanOrEqual(L);
      expect(px(b, "left") + px(b, "width")).toBeLessThanOrEqual(R);
    });
  });

  it("puts the buttons in order, evenly spread, with equal space at both ends of the row", () => {
    const lefts = buttons.map(b => px(b, "left"));
    expect([...lefts].sort((a, b) => a - b)).toEqual(lefts);
    const gaps = lefts.slice(1).map((l, i) => l - (lefts[i] + px(buttons[i], "width")));
    expect(Math.max(...gaps) - Math.min(...gaps)).toBeLessThanOrEqual(2);
    expect(Math.abs((lefts[0] - L) - (R - lefts[3] - px(buttons[3], "width")))).toBeLessThanOrEqual(2);
  });

  it("is drawn in a window no wider than its cards plus a small margin, with no sideways offset", () => {
    expect(layout.cw).toBeLessThanOrEqual(R + L + 2);
    expect(L).toBeLessThanOrEqual(30);
    expect(frame.cv).toContain(`width: ${layout.cw}px`);
    expect(frame.winW).toBe(layout.cw + 2);
    expect(frame.win).toContain(`width: ${layout.cw + 2}px`);
    expect(frame.win).not.toMatch(/left\s*:/);
  });
});

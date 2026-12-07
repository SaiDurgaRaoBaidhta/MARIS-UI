import { describe, expect, it } from "vitest";
import { boxWidth, fluidTable } from "./tableFit";

describe("fluidTable: a captured table that filled its box follows the box", () => {
  const frozen = { tableLayout: "fixed" as const, width: "622px", minWidth: "0px" };
  it("drops the frozen width when the table spanned its 626px box, so the box's stretch reaches the table", () => {
    const s = fluidTable(frozen, 626);
    expect(s).toEqual({ tableLayout: "fixed" });
    expect("width" in s).toBe(false);
    expect("minWidth" in s).toBe(false);
  });
  it("also when the box and table are the same width, or a numeric width", () => {
    expect(fluidTable({ width: "1098px" }, 1098)).toEqual({});
    expect(fluidTable({ width: 300 }, 304)).toEqual({});
  });
  it("keeps a table that was narrower than its box on purpose, or wider (it scrolls)", () => {
    expect(fluidTable({ width: "400px" }, 626)).toEqual({ width: "400px" });
    expect(fluidTable({ width: "900px" }, 626)).toEqual({ width: "900px" });
  });
  it("leaves a table with no pixel width, or no known box, alone", () => {
    expect(fluidTable({ tableLayout: "fixed" }, 626)).toEqual({ tableLayout: "fixed" });
    expect(fluidTable({ width: "100%" }, 626)).toEqual({ width: "100%" });
    expect(fluidTable(frozen, undefined)).toEqual(frozen);
  });
});

describe("boxWidth", () => {
  it("reads a pixel width and nothing else", () => {
    expect(boxWidth({ width: "626px" })).toBe(626);
    expect(boxWidth({ width: 626 })).toBe(626);
    expect(boxWidth({ width: "auto" })).toBeUndefined();
    expect(boxWidth({ width: "50%" })).toBeUndefined();
    expect(boxWidth({})).toBeUndefined();
  });
});

import { visiblePart } from "./tableFit";
describe("visiblePart: what shows of a cell inside a scrolling table box", () => {
  it("cuts a cell that runs past the box's right or left edge", () => {
    expect(visiblePart({ left: 300, right: 2400 }, { left: 100, right: 600 })).toEqual({ left: 300, right: 600 });
    expect(visiblePart({ left: -900, right: 200 }, { left: 100, right: 600 })).toEqual({ left: 100, right: 200 });
  });
  it("a cell scrolled completely out of the box has no width left (never negative)", () => {
    const v = visiblePart({ left: 700, right: 900 }, { left: 100, right: 600 });
    expect(v.right - v.left).toBe(0);
    const w = visiblePart({ left: -50, right: 90 }, { left: 100, right: 600 });
    expect(w.right - w.left).toBe(0);
  });
  it("a cell inside the box, or with no box, is as it was", () => {
    expect(visiblePart({ left: 150, right: 250 }, { left: 100, right: 600 })).toEqual({ left: 150, right: 250 });
    expect(visiblePart({ left: 150, right: 250 })).toEqual({ left: 150, right: 250 });
  });
});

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

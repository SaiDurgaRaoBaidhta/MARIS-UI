import { describe, expect, it } from "vitest";
import { allFirst } from "./lists";

describe("allFirst", () => {
  it("has ALL once, first", () => {
    expect(allFirst(["CY", "DY", "ALL"])).toEqual(["ALL", "CY", "DY"]);
    expect(allFirst(["ALL", "CY", " ALL "])).toEqual(["ALL", "CY"]);
    expect(allFirst(["CY"])).toEqual(["ALL", "CY"]);
  });
  it("handles ALL first, in the middle, twice, in lower case, and an empty list", () => {
    expect(allFirst(["ALL", "CY"])).toEqual(["ALL", "CY"]);
    expect(allFirst(["CY", "ALL", "DY"])).toEqual(["ALL", "CY", "DY"]);
    expect(allFirst(["ALL", "CY", "ALL"])).toEqual(["ALL", "CY"]);
    expect(allFirst(["All", "CY", "all"])).toEqual(["ALL", "CY"]);
    expect(allFirst([])).toEqual(["ALL"]);
  });
});

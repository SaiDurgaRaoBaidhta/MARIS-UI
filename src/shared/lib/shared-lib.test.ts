import { describe, expect, it } from "vitest";
import { errText } from "./errors";
import { at, pick } from "./lists";
import { bindFields } from "./bind";
import { scalarText, toText } from "./values";

describe("shared helpers keep the behaviour of the copies they replace", () => {
  it("errText: an Error's message, anything else as text", () => {
    expect(errText(new Error("Car not found"))).toBe("Car not found");
    expect(errText("plain")).toBe("plain");
    expect(errText(404)).toBe("404");
    expect(errText(undefined)).toBe("undefined");
  });

  it("at: the 1-based index of a value, spaces ignored; 0 when absent", () => {
    const items = ["HY ", "CY", " DY"];
    expect(at(items, "HY")).toBe(1);
    expect(at(items, "DY ")).toBe(3);
    expect(at(items, "RY")).toBe(0);
    expect(at([], "")).toBe(0);
    expect(at(["", "A"], "")).toBe(1);
  });

  it("pick: the trimmed item at a 1-based index; '' for 0 or past the end", () => {
    const items = [" HY ", "CY"];
    expect(pick(items, 1)).toBe("HY");
    expect(pick(items, 2)).toBe("CY");
    expect(pick(items, 0)).toBe("");
    expect(pick(items, 3)).toBe("");
    expect(pick(items, -1)).toBe("");
  });

  it("bindFields: widget name -> its widget, from the form key", () => {
    const form = { car: "4124", yard: "HY" };
    expect(bindFields({ Text1: "car", Text2: "yard" } as const, k => ({ value: form[k] }))).toEqual({ Text1: { value: "4124" }, Text2: { value: "HY" } });
    expect(bindFields({ Text1: "car" } as const, k => ({ value: form[k], enabled: false }))).toEqual({ Text1: { value: "4124", enabled: false } });
    expect(bindFields({}, () => ({}))).toEqual({});
  });
});

describe("value-to-field text: the two rules the pages use", () => {
  it("toText: null / undefined -> '', anything else as text", () => {
    expect(toText(null)).toBe(""); expect(toText(undefined)).toBe("");
    expect(toText(0)).toBe("0"); expect(toText(" HY ")).toBe(" HY "); expect(toText(false)).toBe("false");
    expect(toText({})).toBe("[object Object]");
  });
  it("scalarText: also an object -> ''", () => {
    expect(scalarText(null)).toBe(""); expect(scalarText(undefined)).toBe(""); expect(scalarText({})).toBe(""); expect(scalarText([1])).toBe("");
    expect(scalarText(0)).toBe("0"); expect(scalarText(" HY ")).toBe(" HY ");
  });
});

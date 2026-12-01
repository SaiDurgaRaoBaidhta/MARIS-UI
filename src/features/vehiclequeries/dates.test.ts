import { describe, expect, it } from "vitest";
import { toIso, toMdy } from "./dates";

describe("dates: MM-DD-YYYY on the screens, yyyy-MM-dd for the API", () => {
  it("shows the API's dates as the old screens did", () => {
    expect(toMdy("2026-09-19")).toBe("09-19-2026");
    expect(toMdy("09-19-2026")).toBe("09-19-2026");
    expect(toMdy("")).toBe("");
    expect(toMdy(undefined)).toBe("");
  });
  it("sends a typed date as yyyy-MM-dd; anything else as typed, for the API's message", () => {
    expect(toIso("09-19-2026")).toBe("2026-09-19");
    expect(toIso(" 9/1/2026 ")).toBe("2026-09-01");
    expect(toIso("2026-09-19")).toBe("2026-09-19");
    expect(toIso("02-30-2026")).toBe("02-30-2026");
    expect(toIso("13-01-2026")).toBe("13-01-2026");
    expect(toIso("abc")).toBe("abc");
    expect(toIso("")).toBe("");
  });
});

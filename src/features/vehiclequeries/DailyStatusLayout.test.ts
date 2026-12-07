import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/* Daily Status (VHDVS1I): the two row captions of the left column, "Production" and "Cars Removed", were captured 12px apart
 * (34px and 22px) so their text started at different places. jsdom lays nothing out, so the layout data is checked. */
type Node = { s?: Record<string, string>; a?: Record<string, string>; k?: (Node | string)[] };
const layout = JSON.parse(readFileSync("public/screens/egl_VHDVS1I.json", "utf8")) as { body: Node[] };
const find = (w: string): Node => {
  const walk = (n: Node | string): Node | undefined => typeof n === "string" ? undefined : n.a?.["data-w"] === w ? n : (n.k ?? []).map(walk).find(Boolean);
  return layout.body.map(walk).find(Boolean)!;
};

describe("VHDVS1I layout", () => {
  it("starts the Production and Cars Removed captions at the same left edge", () => {
    expect(find("Label1").s?.left).toBe(find("Label7").s?.left);
  });
});

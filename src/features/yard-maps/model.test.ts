/* Car placement on the drawn maps: every car the old viewer showed is shown in the same box set, and no car is dropped —
 * the ones no drawn box holds are in `others`. Data: real cars of every yard (fleet VHSW01A) and a test car on every track
 * position the old screens know, with what the old viewer showed for each (captured from it in a browser). */
import { describe, expect, it } from "vitest";
import allPositions from "./__fixtures__/fleet-all-positions.json";
import realFleet from "./__fixtures__/fleet-real.json";
import labelsHy from "./__fixtures__/labels-hy.json";
import viewerShownAll from "./__fixtures__/viewer-shown-all-positions.json";
import viewerShownReal from "./__fixtures__/viewer-shown-real.json";
import { drawnCells, loadDrawing, loadSpec } from "./drawing";
import { buildModel, cellKey, type FleetTrack } from "./model";
import type { MapModel } from "./types";

const YARDS = ["HY", "DY", "BS", "RY", "CY", "DP", "PB", "MB"];
const digits = (s: string) => s.replace(/\D/g, "");

async function modelsOf(yard: string, fleet: FleetTrack[], labels: Record<string, string> = {}) {
  const yd = await loadDrawing(yard, false), sd = await loadDrawing(yard, true);
  const drawnAll = new Set([...drawnCells(yd), ...drawnCells(sd)]);
  const out: { model: MapModel; drawn: Set<string> }[] = [];
  for (const [shop, d] of [[false, yd], [true, sd]] as const) {
    if (!d) continue;
    const spec = (await loadSpec(yard, shop))!;
    out.push({ model: buildModel(yard, shop, spec, fleet, labels, drawnAll), drawn: drawnCells(d) });
  }
  return out;
}

/** the cars a map's drawn boxes show */
function shown(m: MapModel, drawn: Set<string>): Set<string> {
  const s = new Set<string>();
  for (const [track, cars] of Object.entries(m.cells)) cars.forEach((c, i) => { if (c && drawn.has(cellKey(track, i))) s.add(c.car); });
  return s;
}

describe("car placement on the drawn yard / shop maps", () => {
  for (const [name, fleetAll, viewer] of [["real cars", realFleet, viewerShownReal], ["a car on every position", allPositions, viewerShownAll]] as const) {
    it(`${name}: shows every car the old viewer showed, and keeps every other car in 'others'`, async () => {
      for (const y of YARDS) {
        const fleet = ((fleetAll as Record<string, FleetTrack[]>)[y] ?? []);
        const all = new Set(fleet.flatMap(t => t.cars).filter(Boolean).map(c => digits(c!.car)));
        const maps = await modelsOf(y, fleet);
        const visible = new Set<string>(); maps.forEach(({ model, drawn }) => shown(model, drawn).forEach(c => visible.add(c)));
        const others = new Set(maps[0].model.others.map(c => c.car));
        // the same cars as the old viewer - and Millbrae's TM4-TM7 cars, which the old viewer could not place but the old
        // screen VHYT81I does (VHYT81IS-LOAD: TM4 -> the W-S row, TM5 -> W-1, TM6 -> W-4, TM7 -> W-2)
        // (TM6 positions 14 and 15 share one box on VHYT81I: the first is shown, the second listed)
        const tm = y === "MB" ? fleet.filter(t => /^TM[4-7]$/.test(t.id)).flatMap(t => t.cars.filter((c, i) => c && !(t.id === "TM6" && i === 14))).map(c => digits(c!.car)) : [];
        // the same cars as the old viewer
        const old = new Set([...((viewer as Record<string, string[]>)[y] ?? []), ...tm].filter(c => all.has(c)));
        // beyond the old viewer, as the MARIS screen (VHYT90I) draws it: Richmond ST-14 has 17 boxes (ST14TXT16 / ST14TXT17)
        if (y === "RY") fleet.filter(t => t.id === "ST-14").forEach(t => t.cars.slice(15, 17).forEach(c => { if (c) old.add(digits(c.car)); }));
        expect([...visible].filter(c => !old.has(c)), `${y}: shown now, not in the old viewer`).toEqual([]);
        expect([...old].filter(c => !visible.has(c)), `${y}: shown in the old viewer, not now`).toEqual([]);
        // no car dropped: shown or listed, never both
        expect([...all].filter(c => !visible.has(c) && !others.has(c)), `${y}: dropped`).toEqual([]);
        expect([...others].filter(c => visible.has(c)), `${y}: listed and shown`).toEqual([]);
      }
    });
  }

  it("lists the cars no map can show: T-95 everywhere", async () => {
    const tracks = new Set<string>();
    for (const y of YARDS) {
      const maps = await modelsOf(y, (realFleet as Record<string, FleetTrack[]>)[y] ?? []);
      maps[0].model.others.forEach(c => tracks.add(y + ":" + c.track));
    }
    expect([...tracks].sort()).toEqual(["CY:T-95", "DP:T-95", "DY:T-95", "HY:T-95", "MB:T-95", "PB:T-95", "RY:T-95"]);
  });

  it("puts Millbrae's MARIS tracks on the rows the old screen VHYT81I shows them on, each box showing only its mark", async () => {
    const fleet: FleetTrack[] = [
      { id: "TM4", cars: [{ car: "3196", home: "CY", stat: "GO" }] }, { id: "TM5", cars: [{ car: "4452", home: "DY", stat: "GO" }] },
      { id: "TM6", cars: [null, { car: "4674", home: "RY", stat: "GO" }] }, { id: "TM7", cars: [{ car: "4717", home: "HY", stat: "GO" }] },
      { id: "W-3", cars: [{ car: "3001", home: "CY", stat: "GO" }] }];
    const labels = { "3196": "{3196", "4452": "4452V", "4674": "v4674", "4717": "4717}", "3001": "3001" };
    const [yard] = await modelsOf("MB", fleet, labels);
    const { cellText } = await import("./model");
    expect(yard.model.cells["W-S"][0]).toMatchObject({ car: "3196", track: "TM4" });
    expect(yard.model.cells["W-1"][0]).toMatchObject({ car: "4452", track: "TM5" });
    expect(yard.model.cells["W-4"][1]).toMatchObject({ car: "4674", track: "TM6", position: 2 });
    expect(yard.model.cells["W-2"][0]).toMatchObject({ car: "4717", track: "TM7" });
    expect(yard.model.cells["W-SN"][0]).toMatchObject({ car: "3001", track: "W-3" });
    expect(yard.model.others).toEqual([]);
    expect(["W-S", "W-1", "W-2", "W-SN"].map(t => cellText(yard.model.cells[t][0]!, yard.model.spec))).toEqual(["{", "V", "}", "3001"]);
    expect(cellText(yard.model.cells["W-4"][1]!, yard.model.spec)).toBe("v");
  });

  it("puts the Hayward shop's lettered tracks in their boxes with the old map's orientation text", async () => {
    const [, shop] = await modelsOf("HY", (realFleet as Record<string, FleetTrack[]>).HY, (labelsHy as Record<string, Record<string, string>>).HY);
    const box = (t: string, i: number) => shop.model.cells[t]?.[i];
    expect(box("S1", 0)).toMatchObject({ car: "3142", text: "3142}", track: "1A", position: 1 });
    expect(box("2S", 0)).toMatchObject({ car: "4230", text: "v4230", track: "2S-1" });
    expect(box("3N", 2)).toMatchObject({ car: "3130", text: "{3130", track: "3N-3" });
  });
});

describe("car colours (the old screens' rules)", async () => {
  const { carClass, colourByCondition } = await import("./model");
  const car = { car: "3201", text: "3201", home: "CY", status: "GO", track: "S1", position: 1 };
  it("Millbrae: the update map brown on white (VHYT81I), the inquiry map its own home-yard colours (VHYT80IS-COLOR)", async () => {
    const { colourScheme } = await import("./model");
    expect(colourScheme("MB", false, true)).toBe("millbrae-update");
    expect(colourScheme("MB", false, false)).toBe("millbrae");
    expect(carClass(car, "millbrae-update")).toBe("c-MBU");
    expect(carClass(car, "millbrae")).toBe("c-MB-CY");
    expect(carClass({ ...car, home: "BS" }, "millbrae")).toBe("c-MB-XX");
  });
  it("inquiry maps, shop maps and Millbrae by home yard; the yard update maps by condition", () => {
    expect(colourByCondition("DP", false, false)).toBe(false);
    expect(colourByCondition("DP", false, true)).toBe(true);
    expect(colourByCondition("DY", true, true)).toBe(false);
    expect(colourByCondition("MB", false, true)).toBe(false);
  });
  it("home yard: CY / DY / RY / HY, any other yard XX", () => {
    expect(carClass(car)).toBe("c-CY");
    expect(carClass({ ...car, home: "BS" })).toBe("c-XX");
  });
  it("condition: the middleware's GiveAColor first, else the status", () => {
    expect(carClass({ ...car, condition: "go-pm-due" }, true)).toBe("c-HPM");
    expect(carClass({ ...car, condition: "not-usable" }, true)).toBe("c-NOGO");   // e.g. GO with a train incident
    expect(carClass(car, true)).toBe("c-GO");
    expect(carClass({ ...car, status: "USABLE" }, true)).toBe("c-USE");
    expect(carClass({ ...car, status: "NO GO" }, true)).toBe("c-NOGO");
  });
});

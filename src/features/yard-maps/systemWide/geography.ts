/* The System Wide Map's geography and yard counts, copied from the reference (js/maps.js Screens.systemWide for the flat map,
 * its MARIS_NET3D module for the 3D network): station positions, the five lines, the Bay, where each yard sits, and the
 * label each yard gets ("Richmond Yard", its cars and its NO GO count) from MARIS's fleet (GET /api/v1/fleet). */

/** station id -> [longitude, latitude] */
export const STN: Record<string, [number, number]> = {
  RICH: [-122.353, 37.937], ELCN: [-122.317, 37.925], NBRK: [-122.283, 37.874], DBRK: [-122.268, 37.870], ASHB: [-122.270, 37.853],
  MCAR: [-122.267, 37.829], "19TH": [-122.268, 37.808], "12TH": [-122.271, 37.803], WOAK: [-122.295, 37.805], EMBR: [-122.397, 37.793],
  MONT: [-122.401, 37.789], POWL: [-122.408, 37.784], CIVC: [-122.414, 37.780], "16TH": [-122.420, 37.765], "24TH": [-122.418, 37.752],
  GLEN: [-122.434, 37.733], BALB: [-122.447, 37.722], DALY: [-122.469, 37.706], COLM: [-122.466, 37.685], SSAN: [-122.444, 37.664],
  SBRN: [-122.416, 37.637], SFIA: [-122.392, 37.616], MLBR: [-122.387, 37.600], LAKE: [-122.265, 37.797], FTVL: [-122.224, 37.775],
  COLS: [-122.197, 37.754], SANL: [-122.161, 37.722], BAYF: [-122.127, 37.697], HAYW: [-122.087, 37.670], SHAY: [-122.057, 37.634],
  UCTY: [-122.017, 37.591], FRMT: [-121.976, 37.557], WARM: [-121.939, 37.502], MLPT: [-121.891, 37.410], BERY: [-121.875, 37.368],
  CAST: [-122.076, 37.691], WDUB: [-121.928, 37.700], DUBL: [-121.900, 37.702], ROCK: [-122.251, 37.844], ORIN: [-122.184, 37.878],
  LAFY: [-122.124, 37.893], WCRK: [-122.067, 37.906], PHIL: [-122.056, 37.928], CONC: [-122.029, 37.974], NCON: [-122.025, 38.003],
  PITT: [-121.945, 38.019], PCTR: [-121.889, 38.017], ANTC: [-121.780, 37.996],
};

const SF = ["EMBR", "MONT", "POWL", "CIVC", "16TH", "24TH", "GLEN", "BALB", "DALY"];
/** the five lines (yellow, orange, red, green, blue) as colour and the stations they run through */
export const LINES: { colour: number; stations: string[] }[] = [
  { colour: 0xffd21f, stations: ["ANTC", "PCTR", "PITT", "NCON", "CONC", "PHIL", "WCRK", "LAFY", "ORIN", "ROCK", "MCAR", "19TH", "12TH", "WOAK", ...SF, "COLM", "SSAN", "SBRN", "SFIA", "MLBR"] },
  { colour: 0xff8a1f, stations: ["RICH", "ELCN", "NBRK", "DBRK", "ASHB", "MCAR", "19TH", "12TH", "LAKE", "FTVL", "COLS", "SANL", "BAYF", "HAYW", "SHAY", "UCTY", "FRMT", "WARM", "MLPT", "BERY"] },
  { colour: 0xed1c24, stations: ["RICH", "ELCN", "NBRK", "DBRK", "ASHB", "MCAR", "19TH", "12TH", "WOAK", ...SF, "COLM", "SSAN", "SBRN", "MLBR"] },
  { colour: 0x4db848, stations: ["BERY", "MLPT", "WARM", "FRMT", "UCTY", "SHAY", "HAYW", "BAYF", "SANL", "COLS", "FTVL", "LAKE", "WOAK", ...SF] },
  { colour: 0x00aeef, stations: ["DUBL", "WDUB", "CAST", "BAYF", "SANL", "COLS", "FTVL", "LAKE", "WOAK", ...SF] },
];

/** the Bay (water) outline, [longitude, latitude] */
export const BAY: [number, number][] = [[-122.48, 37.83], [-122.42, 37.815], [-122.385, 37.80], [-122.378, 37.74], [-122.372, 37.68], [-122.36, 37.61], [-122.25, 37.55], [-122.13, 37.49], [-122.07, 37.46], [-122.08, 37.52], [-122.17, 37.62], [-122.235, 37.72], [-122.30, 37.775], [-122.315, 37.82], [-122.33, 37.88], [-122.37, 37.925], [-122.43, 37.95], [-122.49, 37.92], [-122.50, 37.86]];

/** the 3D network's ground units: the reference's own scale */
export const project = ([lo, la]: [number, number]): [number, number] => [(lo + 122.15) * 42, -(la - 37.75) * 53];

export interface YardSpot {
  code: string; name: string;
  /** where the 3D column stands */
  ll: [number, number];
  /** where the flat map (the AS-IS screen's own 1840 x 1580 units) puts the yard's station; none for a yard that map does not draw */
  flat?: [number, number];
}
/** the yards that get a label box, in the reference's order (MAP_YARDS) with its names (YARDS) */
export const YARDS: YardSpot[] = [
  { code: "HY", name: "Hayward Yard", ll: [-122.058, 37.640], flat: [1295, 1248] },
  { code: "DY", name: "Daly City Yard", ll: [-122.476, 37.700], flat: [337, 1465] },
  { code: "BS", name: "Berryessa Station", ll: [-121.872, 37.362] },
  { code: "RY", name: "Richmond Yard", ll: [-122.345, 37.946], flat: [398, 418] },
  { code: "CY", name: "Concord Yard", ll: [-122.026, 37.990], flat: [1447, 318] },
  { code: "DP", name: "Dublin/Pleasanton", ll: [-121.888, 37.699], flat: [1648, 1045] },
  { code: "PB", name: "Pittsburg/Baypoint", ll: [-121.940, 38.026], flat: [1647, 148] },
  { code: "MB", name: "Millbrae Storage", ll: [-122.386, 37.594], flat: [951, 1472] },
];

export type Group = "go" | "hi" | "usable" | "nogo";
/** the home page's grouping of a car's status: GO, GO with high PM hours, USABLE, everything else is out (NO GO / holds) */
export const groupOf = (stat: string | undefined): Group => stat === "GO" ? "go" : stat === "USABLE" ? "usable" : /^(HIGH|HPM)$/.test(stat ?? "") ? "hi" : "nogo";

export interface YardCount { code: string; name: string; cars: number; nogo: number; byGroup: Record<Group, number> }
type FleetShape = { fleet?: Record<string, { cars: ({ stat?: string } | null)[] }[]> } | null | undefined;

/** each yard's cars and NO GO count from the fleet; a yard MARIS does not send is left out (never an invented 0) */
export function yardCounts(f: FleetShape): YardCount[] {
  return YARDS.filter(y => f?.fleet?.[y.code]).map(y => {
    const byGroup: Record<Group, number> = { go: 0, hi: 0, usable: 0, nogo: 0 };
    let cars = 0;
    for (const t of f!.fleet![y.code]) for (const c of t.cars) if (c) { cars++; byGroup[groupOf(c.stat)]++; }
    return { code: y.code, name: y.name, cars, nogo: byGroup.nogo, byGroup };
  });
}

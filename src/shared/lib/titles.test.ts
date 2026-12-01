import { describe, expect, it } from "vitest";
import DOC from "@/features/screen-index/screenIndexDoc.json";
import MENUS from "@/features/menu/menus.json";
import screenIndex from "@/features/screens/screenIndex.json";
import { splitTitle } from "./titles";

describe("splitTitle", () => {
  it("takes the code off the front, in whatever letter case the old screen typed it", () => {
    expect(splitTitle("VHRV01I - Vehicle Repair Tracking")).toEqual(["VHRV01I", "Vehicle Repair Tracking"]);
    expect(splitTitle("Vhmt01I - Make Train")).toEqual(["VHMT01I", "Make Train"]);
    expect(splitTitle("vhDVS1 - Daily Vehicle Status")).toEqual(["VHDVS1", "Daily Vehicle Status"]);
    expect(splitTitle("Vhvm06i - Vehicle Incident Status History Maintenance")).toEqual(["VHVM06I", "Vehicle Incident Status History Maintenance"]);
    expect(splitTitle("VHCHR1I- Car Hours Report")).toEqual(["VHCHR1I", "Car Hours Report"]);   // no space before the dash
    expect(splitTitle("VHMARI - Vehicle Management Audit Reports")).toEqual(["VHMARI", "Vehicle Management Audit Reports"]);
  });
  it("takes it off the end too", () => {
    expect(splitTitle("Revenue Incident Log - VHIE01I")).toEqual(["VHIE01I", "Revenue Incident Log"]);
  });
  it("leaves a title with no code alone, including ordinary words and dashes", () => {
    for (const t of ["Home", "Combine Train", "Hayward Yard Map (Update)", "MARIS Screen Index - AS-IS Document", "Change Incident - Service", "Change Incident - Never Go", "Vehicle Trouble Desk"]) {
      expect(splitTitle(t)).toEqual(["", t]);
    }
  });
});

describe("more shapes", () => {
  it("takes a code off in any dash, letter case and spacing", () => {
    expect(splitTitle("VHIE01I \u2013 Event Log")).toEqual(["VHIE01I", "Event Log"]);
    expect(splitTitle("VHIE01I \u2014 Event Log")).toEqual(["VHIE01I", "Event Log"]);
    expect(splitTitle("MRS00 -- New Maris Signon")).toEqual(["MRS00", "New Maris Signon"]);
    expect(splitTitle("VHYT13I-Change Orientation")).toEqual(["VHYT13I", "Change Orientation"]);
    expect(splitTitle("VHIE01I\u00a0-\u00a0Event Log")).toEqual(["VHIE01I", "Event Log"]);   // non-breaking spaces
    expect(splitTitle("  vhcy01 - Change Yard  ")).toEqual(["VHCY01", "Change Yard"]);        // no trailing I
    expect(splitTitle("Event Log \u2013 VHIE01I")).toEqual(["VHIE01I", "Event Log"]);
  });
  it("keeps a trailing version, a dash that is not a code separator and words with digits", () => {
    expect(splitTitle("VHYT10I - Hayward Shop Map - Update V1.NOV01.01")).toEqual(["VHYT10I", "Hayward Shop Map - Update V1.NOV01.01"]);
    expect(splitTitle("Hayward Shop Map - Update - V1.NOV01.01")).toEqual(["", "Hayward Shop Map - Update - V1.NOV01.01"]);
    for (const t of ["Change Incident - Service", "Car Wash - Add", "Consist Wash - Add - Input Values", "Sprint 4 Report", "3D Map", "T-95 Cars", "NoGo Cars Moved from T-95",
      "Yard 2", "ICS2 Messages", "ICS2 - Messages", "Reports - ICS2", "04:00 Fleet Availability", "Pre-Trip Check - Axle", "AS-IS", "Home"]) expect(splitTitle(t)).toEqual(["", t]);
  });
  it("takes out two codes, and a code in the middle", () => {
    expect(splitTitle("VHIE01I - Event Log - VHIE02I")).toEqual(["VHIE01I", "Event Log"]);
    expect(splitTitle("Event Log - VHIE01I - Report")).toEqual(["VHIE01I", "Event Log - Report"]);
  });
  it("never gives an empty name: a code alone, or a code and a dash, is its own name", () => {
    expect(splitTitle("VHCCS05I")).toEqual(["VHCCS05I", "VHCCS05I"]);
    expect(splitTitle("Vhccs18i")).toEqual(["VHCCS18I", "VHCCS18I"]);
    expect(splitTitle("VHCCS05I -")).toEqual(["VHCCS05I", "VHCCS05I"]);
    expect(splitTitle("VHCCS05I - VHCCS06I")).toEqual(["VHCCS05I", "VHCCS05I"]);
    expect(splitTitle("VHEZEI")).toEqual(["VHEZEI", "VHEZEI"]);
    expect(splitTitle("")).toEqual(["", ""]);
    expect(splitTitle("   ")).toEqual(["", "   "]);
  });
});

const screenFiles = import.meta.glob<unknown>("../../../public/screens/*.json", { eager: true, import: "default" });
/** what the screens' text shows, not the names of their widgets: text nodes and tooltips */
function shown(v: unknown, out: string[] = []): string[] {
  if (typeof v === "string") out.push(v);
  else if (Array.isArray(v)) v.forEach(x => shown(x, out));
  else if (v && typeof v === "object") { const n = v as { k?: unknown; a?: { title?: unknown } }; shown(n.k, out); if (typeof n.a?.title === "string") out.push(n.a.title); }
  return out;
}
const codeLike = (w: string) => (/^[A-Za-z]{2,}\d\w*$/.test(w) && w.length >= 5) || /^VH[A-Z]{2,}I$/i.test(w);
/** what a title says once the code is split off must hold no code, be filled, and have lost nothing but the code */
function problems(t: string, leak = true): string[] {
  const [c, n] = splitTitle(t), out: string[] = [];
  if (!n.trim() && t.trim()) out.push("empty name");
  if (leak && n.trim().toUpperCase() !== c && n.split(/[\s()/,]+/).some(codeLike)) out.push("code left in the name");
  if (c) {
    const lost = t.replace(n, "").replace(/[\s\u00a0\-\u2013\u2014]+/g, " ").trim().toUpperCase();
    if (n !== c && !(lost.split(" ").every(w => codeLike(w) || w === "") && lost.split(" ").some(w => w.startsWith(c)))) out.push(`removed "${lost}", not (only) the code`);
  } else if (n !== t) out.push("changed a title that has no code");
  return out;
}

describe("every title and label in the app's data", () => {
  const index = Object.entries(screenIndex as Record<string, { title?: string }>).map(([k, v]) => [`screenIndex ${k}`, v.title ?? ""] as const).filter(([, t]) => t);
  const menuTitles = (MENUS.sections as { title: string; cap: string; groups: { list: { label: string }[] }[] }[]).flatMap(s => [[`menus ${s.cap} title`, s.title] as const, ...s.groups.flatMap(g => g.list.map(it => [`menus ${s.cap} item`, it.label] as const))]);
  const files = Object.entries(screenFiles).flatMap(([f, d]) => shown((d as { body?: unknown })?.body).filter(t => t.trim()).map(t => [f.split("/").pop()!, t] as const));
  const fileTitles = Object.entries(screenFiles).map(([f, d]) => [f.split("/").pop()!, (d as { title?: string })?.title ?? ""] as const).filter(([, t]) => t.trim());
  const check = (rows: readonly (readonly [string, string])[], leak = true) => rows.flatMap(([w, t]) => problems(t, leak).map(p => `${w}: ${JSON.stringify(t)}: ${p}`));

  it("the screen index, the menus, and every layout file (titles, captions, menu items): no code left, no empty name, nothing but the code removed", () => {
    expect(index.length).toBeGreaterThan(100);
    expect(menuTitles.length).toBeGreaterThan(50);
    expect(files.length).toBeGreaterThan(5000);
    expect(fileTitles.length).toBeGreaterThan(200);
    expect([...check(index), ...check(menuTitles), ...check(fileTitles), ...check(files, false)]).toEqual([]);   // body text may hold codes that are data (a server, a reference number): only titles must be free of them
  });
  it("the yard menu and the yard tracking menus (VHYTM*): same", () => {
    const rows = Object.entries(screenFiles).filter(([f]) => /\/(yardmenu|egl_VHYTM\w+)\.json$/.test(f)).flatMap(([f, d]) => shown((d as { body?: unknown }).body).map(t => [f, t] as const));
    expect(rows.length).toBeGreaterThan(20);
    expect(check(rows)).toEqual([]);
  });
  it("every screen title that starts with a code (in any case) gets a badge code", () => {
    const lost = [...index, ...files.filter(([f]) => f.startsWith("egl_")).map(([f, t]) => [f, t] as const)].filter(([, t]) => /^\s*[A-Za-z]{2,}\d[A-Za-z0-9]*\s*[-\u2013\u2014]/.test(t) && !splitTitle(t)[0]);
    expect(lost.filter(([, t]) => /^\s*[A-Za-z]{2,}\d[A-Za-z0-9]{3,}\s*[-\u2013\u2014]/.test(t))).toEqual([]);
  });
  it("the Screen Index document keeps its codes in its own column and its titles never come out empty", () => {
    const rows = (DOC as { rows: { code: string; title: string }[] }[]).flatMap(s => s.rows);
    expect(rows.length).toBeGreaterThan(100);
    expect(rows.filter(r => !splitTitle(r.title).at(1)?.trim() && r.title.trim())).toEqual([]);
  });
});

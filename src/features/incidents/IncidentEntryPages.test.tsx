import { render, screen, waitFor } from "@testing-library/react";
import { useEffect, useRef } from "react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { CLEAN_PAGES } from "@/features/screens/cleanPages";
import { fakeMiddleware } from "@/test/fetch";
import { button, field, onScreen, renderScreen } from "@/test/screens";
import { AppProvider, useApp } from "@/shared/lib/app-state";
import { eglCode } from "@/features/screens/ScreenPage";
import { menuIncidentType } from "./api";

const DEFAULTS = { "GET /api/v1/incidents/train/defaults": () => ({ body: { date: "11-13-2026", time: "1015" } }), "GET /api/v1/auth/csrf": () => ({ status: 204 }) };
const INCIDENT = { incidentNo: "40000001", consistNo: "201", dashNo: "03", symptom: "0120", discovery: "1", date: "11-13-2026", time: "1015", speed: "35",
  direction: "N", location: "A10", narratives: [{ narrNo: 1, userGrp: "VEHSUPR", dateNarr: "11-13-2026", timeNarr: "10:15", narr: "STOPPED" },
    { narrNo: 2, userGrp: "VEHDESK", dateNarr: "11-13-2026", timeNarr: "10:30", narr: "TOWED" }] };
const radio = (set: string, n: number) => document.querySelectorAll<HTMLInputElement>(`.frame input[name="radio:${set}"]`)[n - 1];

describe("Train incident (old VHINC01I), drawn as the old screen", () => {
  it("starts in Add with the revenue date and time, creates the incident and shows the old message", async () => {
    const mw = fakeMiddleware({ ...DEFAULTS,
      "POST /api/v1/incidents/train": () => ({ body: { message: "Incd No T0001234 for Consist 201 was generated successfully", incidentNo: "T0001234" } }) });
    renderScreen("VHINC01I"); await onScreen("VHINC01I");
    await waitFor(() => expect(field("txtDateincd")).toHaveValue("11-13-2026"));
    expect(field("txtTimeincd")).toHaveValue("1015");
    expect(button("Update")).toHaveAttribute("aria-disabled", "true");
    expect(button("Narr Maint")).toHaveAttribute("aria-disabled", "true");
    await userEvent.type(field("txtConsistno"), "201");
    await userEvent.type(field("txtSympcd"), "0120");
    await userEvent.type(field<HTMLTextAreaElement>("mleNarrative"), "SMOKE");
    await userEvent.click(button("Create"));
    expect(await screen.findByText(/T0001234 for Consist 201/)).toBeInTheDocument();
    expect(mw.calls("/api/v1/incidents/train")[0].body).toMatchObject({ consistNo: "201", symptom: "0120", date: "11-13-2026", time: "1015", narrative: "SMOKE" });
    await userEvent.click(button("OK"));
    await userEvent.click(button("Return"));
  });

  it("Update: List shows the incident, Prv / Nxt step through its narratives and Update changes it", async () => {
    const mw = fakeMiddleware({ ...DEFAULTS,
      "GET /api/v1/incidents/train/40000001": () => ({ body: INCIDENT }),
      "POST /api/v1/incidents/train/40000001": () => ({ body: { message: "Incd No 40000001 for Consist 201 was updated successfully.", incidentNo: "40000001" } }) });
    renderScreen("VHINC01I"); await onScreen("VHINC01I");
    await waitFor(() => expect(field("txtDateincd")).toHaveValue("11-13-2026"));
    await userEvent.click(radio("rbtEntrymode", 2));
    expect(field("txtConsistno")).toHaveAttribute("readonly");
    await userEvent.type(field("txtIncdno"), "40000001");
    await userEvent.click(button("List"));
    await waitFor(() => expect(field<HTMLTextAreaElement>("mleNarrative")).toHaveValue("STOPPED"));
    expect(field("txtConsistno")).toHaveValue("201-03");
    expect(field("txtUsergrp")).toHaveValue("VEHSUPR");
    expect(button("Prv")).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(button("Nxt"));
    expect(field<HTMLTextAreaElement>("mleNarrative")).toHaveValue("TOWED");
    expect(field("txtNarrno")).toHaveValue("2");
    const speed = field("txtSpeed");
    await userEvent.clear(speed); await userEvent.type(speed, "40");
    await userEvent.click(button("Update"));
    expect(await screen.findByText(/was updated successfully/)).toBeInTheDocument();
    expect(mw.calls("/api/v1/incidents/train/40000001").find(c => c.method === "POST")?.body).toMatchObject({ speed: "40", narrativeIndex: 2 });
    await userEvent.click(button("OK"));
    await userEvent.click(button("Return"));
  });
});

describe("Revenue incident (old VHINC06I), drawn as the old screen", () => {
  it("shows the old screen's refusal", async () => {
    const mw = fakeMiddleware({ "GET /api/v1/auth/csrf": () => ({ status: 204 }),
      "GET /api/v1/incidents/revenue/defaults": () => ({ body: { date: "11-13-2026", time: "" } }),
      "POST /api/v1/incidents/revenue": () => ({ status: 400, body: { detail: "Invalid symp cd, Invalid time of incident" } }) });
    renderScreen("VHINC06I"); await onScreen("VHINC06I");
    await waitFor(() => expect(field("txtDateincd")).toHaveValue("11-13-2026"));
    expect(field("txtDiscvdur")).toHaveValue("1");
    await userEvent.type(field("txtCarno"), "1101");
    await userEvent.click(button("Create"));
    expect(await screen.findByText("Invalid symp cd, Invalid time of incident")).toBeInTheDocument();
    expect(mw.calls("/api/v1/incidents/revenue")[0].body).toMatchObject({ carNo: "1101", date: "11-13-2026" });
  });
});

describe("Car incident (old VHINC03I), drawn as the old screen", () => {
  it("loads the type's options, fills the symptom's narrative and files the incident", async () => {
    const mw = fakeMiddleware({ "GET /api/v1/auth/csrf": () => ({ status: 204 }),
      "GET /api/v1/incidents/car-incident/options": req => ({ body: { type: req.query.get("type"), title: "VHINC03I - Vehicle Tracking (Incident Veh - Shop)",
        date: "11-13-2026", discoveries: [{ code: "4", description: "SHOP" }], fixedDiscovery: req.query.get("type") === "SHN" ? "4" : "" } }),
      "GET /api/v1/incidents/car-incident/symptoms/0120/narrative": () => ({ body: { narrative: "DOORS DO NOT CLOSE" } }),
      "POST /api/v1/incidents/car-incident": () => ({ body: { message: "Incd No U0000001 for Car 1101 was filed succesfully", incidentNo: "U0000001" } }) });
    renderScreen("VHINC03I?typeInd=SHN"); await onScreen("VHINC03I");
    await waitFor(() => expect(field("txtDiscvdur")).toHaveValue("4"));
    expect(field("txtDiscvdur")).toHaveAttribute("readonly");
    expect(mw.calls("/api/v1/incidents/car-incident/options")[0].query.get("type")).toBe("SHN");
    await userEvent.type(field("txtCarno"), "1101");
    await userEvent.type(field("txtSympcd"), "0120");
    await userEvent.tab();
    await waitFor(() => expect(field<HTMLTextAreaElement>("mleNarrative")).toHaveValue("DOORS DO NOT CLOSE"));
    await userEvent.click(button("Create"));
    expect(await screen.findByText(/U0000001/)).toBeInTheDocument();
    expect(mw.calls("/api/v1/incidents/car-incident")[0].body).toMatchObject({ type: "SHN", carNo: "1101", discovery: "4", narrative: "DOORS DO NOT CLOSE" });
  });

  it("is the page of the old screens", () => {
    for (const code of ["VHINC01I", "VHINC03I", "VHINC06I"]) expect(CLEAN_PAGES[code]).toBeDefined();
  });
});

/** opens a screen by the key the menus use (incd:shop, egl:VHINC03I with a label), as a menu click does */
function OpenByKey({ k, label }: { k: string; label: string }) {
  const app = useApp();
  const opened = useRef(false);
  useEffect(() => { if (opened.current) return; opened.current = true; app.go({ kind: "screen", key: k, label }); });
  const top = app.stack[app.stack.length - 1];
  if (top.kind !== "screen") return <p>{top.kind}</p>;
  const code = eglCode(top.key).toUpperCase();
  return <div data-page={code}>{CLEAN_PAGES[code]?.()}</div>;
}
const byName = (n: RegExp) => { const w = n.source.includes("create") ? "pbtCreate" : n.source.includes("clear") ? "pbtClear" : ""; return w ? document.querySelector<HTMLElement>(`.frame [data-w="${w}"]`)! : screen.getByRole("button", { name: n }); };
const CAR_ROUTES = () => fakeMiddleware({ "GET /api/v1/auth/csrf": () => ({ status: 204 }),
  "GET /api/v1/incidents/car-incident/options": req => { const t = req.query.get("type"); return { body: { type: t, title: "VHINC03I - Vehicle Tracking", date: "11-13-2026",
    discoveries: [{ code: "1", description: "A" }, { code: "4", description: "SHOP" }], fixedDiscovery: t === "SHN" ? "4" : "" } }; },
  "POST /api/v1/incidents/car-incident": () => ({ body: { message: "Incd No U0000001 for Car 1101 was filed succesfully", incidentNo: "U0000001" } }) });

describe("Car incident: Discovered Dur by incident type (old VHINC03IS-CLR-FLDS)", () => {
  it("maps menu entries to the old TYPE-IND", () => {
    expect(menuIncidentType("incd:shop", "Incident Shop", ["EVT", "MSC", "SHN"])).toBe("SHN");
    expect(menuIncidentType("incd:event", "x", ["EVT", "MSC", "SHN"])).toBe("EVT");
    expect(menuIncidentType("incd:misc", "x", ["EVT", "MSC", "SHN"])).toBe("MSC");
    expect(menuIncidentType("egl:VHINC03I", "Incident Shop (U)", ["EVT", "MSC", "SHN"])).toBe("SHN");
    expect(menuIncidentType("egl:VHINC08I", "Incident Shop - NOGO - (J)", ["YRD", "SHP", "REV"])).toBe("SHP");
    expect(menuIncidentType("egl:VHINC08I", "Incident Shop - NOGO - (J)", ["EVT", "MSC", "SHN"])).toBe("");
  });

  it("Shop (menu key incd:shop) opens with 4, read-only, sends 4, and Clear restores 4", async () => {
    const mw = CAR_ROUTES();
    render(<AppProvider><OpenByKey k="incd:shop" label="Incident Shop" /></AppProvider>); await onScreen("VHINC03I");
    await waitFor(() => expect(field("txtDiscvdur")).toHaveValue("4"));
    expect(mw.calls("/api/v1/incidents/car-incident/options")[0].query.get("type")).toBe("SHN");
    expect(field("txtDiscvdur")).toHaveAttribute("readonly");
    expect(field("txtNarrno")).toHaveValue("1");
    await userEvent.type(field("txtCarno"), "1101");
    await userEvent.click(byName(/^clear$/i));
    await waitFor(() => expect(field("txtCarno")).toHaveValue(""));
    expect(field("txtDiscvdur")).toHaveValue("4");
    await userEvent.type(field("txtCarno"), "1101"); await userEvent.type(field("txtSympcd"), "0120");
    await userEvent.click(byName(/^create$/i));
    await screen.findByText(/U0000001/);
    expect(mw.calls("/api/v1/incidents/car-incident")[0].body).toMatchObject({ type: "SHN", discovery: "4" });
  });

  it("Event opens empty and editable; a typed value is sent as typed; Clear empties it again", async () => {
    const mw = CAR_ROUTES();
    render(<AppProvider><OpenByKey k="incd:event" label="Event Incident" /></AppProvider>); await onScreen("VHINC03I");
    await waitFor(() => expect(field("txtDateincd")).toHaveValue("11-13-2026"));
    expect(mw.calls("/api/v1/incidents/car-incident/options")[0].query.get("type")).toBe("EVT");
    expect(field("txtDiscvdur")).toHaveValue("");
    expect(field("txtDiscvdur")).not.toHaveAttribute("readonly");
    await userEvent.type(field("txtDiscvdur"), "x");
    await userEvent.type(field("txtCarno"), "1101");
    await userEvent.click(byName(/^create$/i));
    await screen.findByText(/U0000001/);
    expect(mw.calls("/api/v1/incidents/car-incident")[0].body).toMatchObject({ type: "EVT", discovery: "x" });
    await userEvent.click(byName(/^ok$/i));
    await userEvent.type(field("txtDiscvdur"), "2");
    await userEvent.click(byName(/^clear$/i));
    await waitFor(() => expect(field("txtDiscvdur")).toHaveValue(""));
  });

  it("the Shop Scheduler menu's plain egl:VHINC03I entry labelled Incident Shop (U) is the Shop type", async () => {
    const mw = CAR_ROUTES();
    render(<AppProvider><OpenByKey k="egl:VHINC03I" label="Incident Shop (U)" /></AppProvider>); await onScreen("VHINC03I");
    await waitFor(() => expect(field("txtDiscvdur")).toHaveValue("4"));
    expect(mw.calls("/api/v1/incidents/car-incident/options")[0].query.get("type")).toBe("SHN");
  });
});

describe("VHINC08I opened from the menu keeps its incident type", () => {
  it.each([["incd:nogo", "SHP"], ["incd:yard", "YRD"]])("%s asks the middleware for type %s", async (k, type) => {
    const mw = fakeMiddleware({ "GET /api/v1/auth/csrf": () => ({ status: 204 }),
      "GET /api/v1/incidents/vehicle-incident/options": () => ({ body: { type, title: "VHINC08I", date: "11-14-2026", durations: [], duration: "",
        narrativeDate: "11-14-2026", narrativeTime: "10:20", userGroup: "BRIGHTCO" } }) });
    render(<AppProvider><OpenByKey k={k} label="Incident" /></AppProvider>);
    await waitFor(() => expect(mw.calls("/api/v1/incidents/vehicle-incident/options").length).toBeGreaterThan(0));
    expect(mw.calls("/api/v1/incidents/vehicle-incident/options")[0].query.get("type")).toBe(type);
  });
});

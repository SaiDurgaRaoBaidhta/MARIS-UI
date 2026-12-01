import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { CLEAN_PAGES } from "@/features/screens/cleanPages";
import { fakeMiddleware } from "@/test/fetch";
import { button, field, onScreen, renderScreen } from "@/test/screens";

const OPTIONS = { type: "YRD", title: "VHINC08I - Vehicle Tracking (Incident Veh - Yard)", date: "11-14-2026", durations: [{ code: "2", description: "IN YARD" }],
  duration: "", narrativeDate: "11-14-2026", narrativeTime: "10:20", userGroup: "BRIGHTCO" };
const DETAILS = { incident: "A0012345", car: "1101", consist: "201-03", type: "YRD", status: "OPEN", symptom: "0120", duration: "2", date: "11-10-2026", time: "09:15",
  speed: "", direction: "N", location: "CY0", deferredPriority: "N", cumulativeHours: 12, cumulativeMinutes: 30,
  lastUpdate: { date: "2026-11-11", time: "10:00:00", terminal: "T1" }, maintenanceUpdate: { date: "", time: "", terminal: "" }, carsInConsist: "1101 1102",
  narratives: [{ number: 1, userGroup: "SHOPCY", date: "11-10-2026", time: "09:20:00", text: "DOOR STUCK" }, { number: 2, userGroup: "SHOPCY", date: "11-11-2026", time: "08:00:00", text: "FIXED" }] };
const csrf = { "GET /api/v1/auth/csrf": () => ({ status: 204 }) };

describe("Vehicle incidents (old VHINC08I / VHINC09I / VHINC10I), drawn as the old screens", () => {
  it("VHINC08I files an incident with what was typed and the narrative's date / time", async () => {
    const m = fakeMiddleware({ ...csrf,
      "GET /api/v1/incidents/vehicle-incident/options": () => ({ body: OPTIONS }),
      "POST /api/v1/incidents/vehicle-incident": () => ({ body: { incident: "A0012345", message: "Incd No A0012345 for Car 1101 was filed succesfully", warnings: [] } }) });
    renderScreen("VHINC08I"); await onScreen("VHINC08I");
    await waitFor(() => expect(field("txtDateincd")).toHaveValue("11-14-2026"));
    expect(field("txtUsergrp")).toHaveValue("BRIGHTCO");
    await userEvent.type(field("txtCarno"), "1101");
    await userEvent.type(field("txtSympcd"), "0120");
    await userEvent.type(field("txtDiscvdur"), "2");
    await userEvent.type(field("txtTimeincd"), "0915");
    await userEvent.type(field("txtLocation"), "CY0");
    await userEvent.type(field<HTMLTextAreaElement>("mleNarrative"), "DOOR STUCK");
    await userEvent.click(button("Create"));
    expect(await screen.findByText(/A0012345 for Car 1101/)).toBeInTheDocument();
    expect(m.calls("/api/v1/incidents/vehicle-incident")[0].body).toMatchObject({ type: "YRD", car: "1101", duration: "2", date: "11-14-2026", time: "0915",
      location: "CY0", narrative: "DOOR STUCK", narrativeDate: "11-14-2026", narrativeTime: "10:20" });
  });

  it("VHINC08I shows the old check messages", async () => {
    fakeMiddleware({ ...csrf,
      "GET /api/v1/incidents/vehicle-incident/options": () => ({ body: OPTIONS }),
      "POST /api/v1/incidents/vehicle-incident": () => ({ status: 400, body: { detail: "Invalid car no, Invalid symp cd" } }) });
    renderScreen("VHINC08I"); await onScreen("VHINC08I");
    await waitFor(() => expect(field("txtDateincd")).toHaveValue("11-14-2026"));
    await userEvent.click(button("Create"));
    expect(await screen.findByText("Invalid car no, Invalid symp cd")).toBeInTheDocument();
  });

  it("VHINC09I lists an incident, steps its narratives and changes it", async () => {
    const m = fakeMiddleware({ ...csrf,
      "GET /api/v1/incidents/vehicle-update/A0012345": () => ({ body: { incident: DETAILS, editing: { details: true, speedAndDirection: false, deferredPriority: false, narratives: true } } }),
      "POST /api/v1/incidents/vehicle-update/A0012345": () => ({ body: { message: "Incident A0012345 updated successfully." } }) });
    renderScreen("VHINC09I"); await onScreen("VHINC09I");
    expect(button("Update")).toHaveAttribute("aria-disabled", "true");
    await userEvent.type(field("txtIncdno"), "A0012345");
    await userEvent.click(button("List"));
    await waitFor(() => expect(field("txtCondashno")).toHaveValue("201-03"));
    expect(field<HTMLTextAreaElement>("mleNarrative")).toHaveValue("DOOR STUCK");
    expect(field("txtSpeed")).toHaveAttribute("readonly");                    // not a revenue incident
    expect(field("txtIncdstat")).toHaveValue("OPEN");
    await userEvent.click(button("Nxt"));
    expect(field<HTMLTextAreaElement>("mleNarrative")).toHaveValue("FIXED");
    expect(field("txtNarrno")).toHaveValue("2");
    await userEvent.clear(field("txtLocation"));
    await userEvent.type(field("txtLocation"), "CY2");
    await userEvent.click(button("Update"));
    expect(await screen.findByText("Incident A0012345 updated successfully.")).toBeInTheDocument();
    expect(m.calls("/api/v1/incidents/vehicle-update/A0012345").find(c => c.method === "POST")?.body).toMatchObject({ location: "CY2", narrativeIndex: 1, narrative: "FIXED" });
  });

  it("VHINC10I maintains an incident with its status", async () => {
    const m = fakeMiddleware({ ...csrf,
      "GET /api/v1/incidents/vehicle-maintenance/options": () => ({ body: { statuses: [{ code: "OPEN", description: "OPEN" }, { code: "CLSD", description: "CLOSED" }],
        durations: ["1", "2"], revenueDate: "11-13-2026" } }),
      "GET /api/v1/incidents/vehicle-maintenance/A0012345": () => ({ body: DETAILS }),
      "POST /api/v1/incidents/vehicle-maintenance/A0012345": () => ({ body: { message: "Incident updated." } }) });
    renderScreen("VHINC10I"); await onScreen("VHINC10I");
    await userEvent.type(field("txtIncdno"), "A0012345");
    await userEvent.click(button("List"));
    await waitFor(() => expect(field("txtCarno")).toHaveValue("1101"));
    await userEvent.selectOptions(field<HTMLSelectElement>("ddlIncdstat"), "2");   // CLSD
    await userEvent.click(button("Update"));
    expect(await screen.findByText("Incident updated.")).toBeInTheDocument();
    await userEvent.click(button("OK"));
    expect(m.calls("/api/v1/incidents/vehicle-maintenance/A0012345").find(c => c.method === "POST")?.body).toMatchObject({ status: "CLSD", cumulativeHours: 12, cumulativeMinutes: 30 });
  });

  it("is the page of the old screens", () => {
    for (const code of ["VHINC08I", "VHINC09I", "VHINC10I", "VHCI02I", "VHCI03I"]) expect(CLEAN_PAGES[code]).toBeDefined();
  });
});

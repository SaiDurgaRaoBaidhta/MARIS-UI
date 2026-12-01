import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { fakeMiddleware } from "@/test/fetch";
import { button, field, onScreen, renderScreen, rowsOf } from "@/test/screens";

const row = (incident: string) => ({ incident, eventType: "AWP", eventSubType: "1", status: "OPN", type: "SHP", date: "10-02-2026", symptom: "0120", change: "" });
const base = {
  "GET /api/v1/incidents/tracking-change/options": () => ({ body: { date: "11-14-2026", time: "0930", actions: ["Car Status", "DF - Defer Incd", "DI - Delete Incd",
    "ER - Error NOGO", "UD - Undelete Incd", "FC - Force Close", "MI - Move Incd"], statuses: ["GO", "NO GO", "PM", "USABLE"], defaultStatus: "GO",
    canChangeLocation: true, maintenanceFrom: "VHCI02" } }),
  "POST /api/v1/incidents/tracking-change/incidents": () => ({ body: { message: "", currentStatus: "NO GO STATUS", heading: "Change - Yes/No",
    rows: [row("S0000101"), row("S0000102")], changeEnabled: true } }),
  "GET /api/v1/auth/csrf": () => ({ status: 204 }),
};
const radios = () => [...document.querySelectorAll<HTMLInputElement>('.frame input[type="radio"]')];

describe("Tracking change incident (old VHCI02I), drawn as the old screen", () => {
  it("lists a car's incidents and sends the marked ones", async () => {
    const mw = fakeMiddleware({ ...base, "POST /api/v1/incidents/tracking-change/changes": () => ({ body: { message: "Incidents changed, Status changed to GO",
      currentStatus: "GO", listing: { message: "", currentStatus: "GO", heading: "", rows: [], changeEnabled: false } } }) });
    renderScreen("VHCI02I"); await onScreen("VHCI02I");
    await waitFor(() => expect(field("txtStatChgDate")).toHaveValue("11-14-2026"));
    expect(radios()[0]).toBeChecked();
    await userEvent.type(field("txtCarNo"), "1101");
    await userEvent.click(button("List Incds"));
    await waitFor(() => expect(rowsOf("cntIncdInfo")[1]?.[0]).toBe("S0000102"));
    expect(mw.calls("/api/v1/incidents/tracking-change/incidents")[0].body).toEqual({ action: 1, status: "GO", car: "1101" });
    expect(field("txtCurrentStatus")).toHaveValue("NO GO STATUS");
    await userEvent.click(screen.getByText("S0000102"));
    await userEvent.type(screen.getByLabelText("Change - Yes/No S0000102"), "Y");
    await userEvent.type(field<HTMLTextAreaElement>("mleNarrative"), "FIXED");
    await userEvent.click(button("Change"));
    expect(await screen.findByText("Incidents changed, Status changed to GO")).toBeInTheDocument();
    expect(mw.calls("/api/v1/incidents/tracking-change/changes")[0].body).toMatchObject({ action: 1, status: "GO", car: "1101", changes: { S0000102: "Y" },
      date: "11-14-2026", time: "0930", narrative: "FIXED", selected: "S0000102" });
  });

  it("keeps Change disabled when the old screen would, and hides the status for other actions", async () => {
    fakeMiddleware({ ...base, "POST /api/v1/incidents/tracking-change/incidents": () => ({ body: { message: "Invalid Action for Car", currentStatus: "GO",
      heading: "Change - Yes/No", rows: [], changeEnabled: false } }) });
    renderScreen("VHCI02I"); await onScreen("VHCI02I");
    await waitFor(() => expect(field("txtStatChgDate")).toHaveValue("11-14-2026"));
    await userEvent.click(radios()[2]);                                  // DI - Delete Incd
    expect(field<HTMLSelectElement>("ddlStatus")).not.toBeVisible();
    expect(field<HTMLTextAreaElement>("mleNarrative")).toHaveAttribute("readonly");
    await userEvent.type(field("txtCarNo"), "1101");
    await userEvent.click(button("List Incds"));
    expect(await screen.findByText("Invalid Action for Car")).toBeInTheDocument();
    expect(button("Change")).toHaveAttribute("aria-disabled", "true");
  });
});

import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { fakeMiddleware } from "@/test/fetch";
import { button, field, onScreen, renderScreen } from "@/test/screens";

const base = {
  "GET /api/v1/incidents/tracking-change/never-go/options": () => ({ body: { date: "11-15-2026", time: "0930", statuses: ["NVGO", "STOR"], canChangeLocation: true } }),
  "GET /api/v1/auth/csrf": () => ({ status: 204 }),
};

describe("Never go (old VHCI03I), drawn as the old screen", () => {
  it("sends the change, shows the incident created and opens Maint. Actions on it", async () => {
    const mw = fakeMiddleware({ ...base, "POST /api/v1/incidents/tracking-change/never-go": () => ({ body: { message: "Status of car 1101 changed to NVGO. I1234567 is created.",
      incident: "I1234567", status: "NVGO", statusDescription: "NEVER GO", maintenance: { from: "VHCI03", car: "1101", incident: "I1234567", status: "NVGO", eventType: "AWP", dateInitialized: "11/15/2026" } } }) });
    renderScreen("VHCI03I"); await onScreen("VHCI03I");
    await waitFor(() => expect(field("txtStatChgDate")).toHaveValue("11-15-2026"));
    await userEvent.type(field("txtCarNo"), "1101");
    await userEvent.selectOptions(field<HTMLSelectElement>("cmbCarStatus"), "1");   // NVGO
    await userEvent.type(field<HTMLTextAreaElement>("mleNarrative"), "DOOR");
    expect(button("Maint. Actions")).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(button("Change"));
    expect(await screen.findByText(/I1234567 is created/)).toBeInTheDocument();
    await userEvent.click(button("OK"));
    expect(mw.calls("/api/v1/incidents/tracking-change/never-go")[0].body).toEqual({ car: "1101", status: "NVGO", date: "11-15-2026", time: "0930", narrative: "DOOR" });
    expect(field("txtCurrentStatus")).toHaveValue("NVGO NEVER GO");
    expect(button("Maint. Actions")).not.toHaveAttribute("aria-disabled");
  });

  it("shows the old screen's message when refused", async () => {
    fakeMiddleware({ ...base, "POST /api/v1/incidents/tracking-change/never-go": () => ({ status: 400, body: { detail: "Invalid Car No." } }) });
    renderScreen("VHCI03I"); await onScreen("VHCI03I");
    await waitFor(() => expect(field("txtStatChgDate")).toHaveValue("11-15-2026"));
    await userEvent.click(button("Change"));
    expect(await screen.findByText("Invalid Car No.")).toBeInTheDocument();
  });
});

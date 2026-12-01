import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { CLEAN_PAGES } from "@/features/screens/cleanPages";
import { fakeMiddleware } from "@/test/fetch";
import { button, field, onScreen, renderScreen, rowsOf } from "@/test/screens";

const B = "/api/v1/vehicle-maintenance/tracking-events";
const OPTIONS = {
  runDate: "11-15-2026", dateFrom: "01-01-2025", dateTo: "11-15-2026", searchEvents: [{ type: "ALL", subType: "", label: "ALL" }, { type: "AWP", subType: "1", label: "AWP-1 PARTS" }],
  entryEvents: [{ type: "AWP", subType: "1", label: "AWP-1 PARTS" }], statuses: ["ALL", "OPEN", "CLOSED"], entryStatuses: ["OPEN", "CLOSED"], locations: ["ALL", "HY"],
  carTypes: ["ALL", "C2"], homeYards: ["ALL", "HY"], batteryLocations: ["HY"], sortOrders: ["Car No", "Event Type", "Stock"], defaultSortOrder: "1", queryOnly: false,
  questions: { remove: "Are You Sure You Want To Remove (DELETE) This Event?" },
};
const EVENT = { car: "1101", eventType: "AWP", eventSubType: "1", status: "OPEN", dateInitialized: "10-01-2026", timeInitialized: "10.00.00", trackingRefNo: "123456789",
  dateClosed: "", timeClosed: "", vehicleStatus: "NO GO", dateLastUpdated: "11-01-2026", homeYard: "HY", incident: "", comment: "OLD", location: "HY-T12", locationCompleted: "HY", active: "Y" };
const base = {
  [`GET ${B}/options`]: () => ({ body: OPTIONS }), "GET /api/v1/auth/csrf": () => ({ status: 204 }),
  [`POST ${B}/search`]: () => ({ body: { events: [EVENT], message: "" } }),
  [`POST ${B}/selection`]: () => ({ body: { carType: "C2", batteryReplaced: "", status: "OPEN", location: "HY-T12", entryEventType: "AWP", entryEventSubType: "1", canWorkAssign: true, battery: false } }),
};

describe("Vehicle parts status / mod tracking (old VHVM11I), drawn as the old screen", () => {
  it("lists with the opening dates and sort, then updates the selected event", async () => {
    const mw = fakeMiddleware({ ...base, [`POST ${B}/update`]: () => ({ body: { message: "Event Entry Has Been UPDATED", question: null, incident: null } }) });
    renderScreen("VHVM11I"); await onScreen("VHVM11I");
    await waitFor(() => expect(field("Text12")).toHaveValue("01-01-2025"));
    expect(button("Update")).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(button("List"));
    await waitFor(() => expect(rowsOf("hptdata")[0]?.[4]).toBe("123456789"));
    expect(mw.calls(`${B}/search`)[0].body).toMatchObject({ dateFrom: "01-01-2025", dateTo: "11-15-2026", sortOrder: "1", eventType: "ALL", status: "ALL" });
    await userEvent.click(screen.getByText("123456789"));
    await waitFor(() => expect(field("Text10")).toHaveValue("OLD"));
    expect(field("Text11")).toHaveValue("HY-T12");
    expect(button("Add")).toHaveAttribute("aria-disabled", "true");
    await userEvent.clear(field("Text10"));
    await userEvent.type(field("Text10"), "NEW");
    await userEvent.click(button("Update"));
    expect(await screen.findByText("Event Entry Has Been UPDATED")).toBeInTheDocument();
    expect(mw.calls(`${B}/update`)[0].body).toMatchObject({ event: EVENT, comment: "NEW", entryEventType: "AWP", entryEventSubType: "1" });
  });

  it("answers the backend's question and sends again; Delete asks first", async () => {
    let n = 0;
    const mw = fakeMiddleware({ ...base,
      [`POST ${B}/update`]: () => ({ body: n++ === 0 ? { message: null, question: "Is this car use 5 years battery replacement?", incident: null } : { message: "UPDATED", question: null, incident: null } }),
      [`POST ${B}/remove`]: () => ({ body: { message: "REMOVED", question: null, incident: null } }) });
    renderScreen("VHVM11I"); await onScreen("VHVM11I");
    await waitFor(() => expect(field("Text12")).toHaveValue("01-01-2025"));
    await userEvent.click(button("List"));
    await userEvent.click(await screen.findByText("123456789"));
    await waitFor(() => expect(field("Text10")).toHaveValue("OLD"));
    await userEvent.click(button("Update"));
    await userEvent.click(await screen.findByRole("button", { name: "Yes" }));
    await waitFor(() => expect(mw.calls(`${B}/update`)).toHaveLength(2));
    expect(mw.calls(`${B}/update`)[1].body).toMatchObject({ answer: true });
    await userEvent.click(await screen.findByText("123456789"));
    await waitFor(() => expect(field("Text10")).toHaveValue("OLD"));
    await userEvent.click(button("Delete"));
    await userEvent.click(await screen.findByRole("button", { name: "Yes" }));
    await waitFor(() => expect(mw.calls(`${B}/remove`)).toHaveLength(1));
  });

  it("is the page of the old screen", () => { expect(CLEAN_PAGES.VHVM11I).toBeDefined(); });
});

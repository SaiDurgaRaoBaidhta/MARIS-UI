import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { fakeMiddleware } from "@/test/fetch";
import { button, field, onScreen, renderScreen, rowsOf } from "@/test/screens";

const W = "/api/v1/incident-events/worksheet";
const EVENT = { number: 1, eventId: "2026-11-12-01", hasIncident: false, consist: "197-03", location: "CY01", direction: "N", speed: "35", time: "10:15:00", symptom: "0120",
  car: "4377", technician: "T1", narrative: "DOOR", trackingCode: "K1", actionCode: "A1", actionText: "ADJU", incident: "", dateInServiceRev: "2026-11-12",
  dateInService: "2026-11-12", timeInService: "05:00:00", binDash: 7, userGroup: "" };
const OPTIONS = { revenueDate: "2026-11-12", today: "2026-11-12", symptoms: [{ code: "0120", description: "DOORS WILL NOT CLOSE" }], technicians: [], actions: [], trackingCodes: [],
  createAllowed: true, message: null };
const base = {
  "GET /api/v1/auth/csrf": () => ({ status: 204 }),
  [`GET ${W}/options`]: () => ({ body: OPTIONS }),
  [`GET ${W}/events`]: () => ({ body: { date: "2026-11-12", events: [EVENT], message: null } }),
  [`GET ${W}/events/2026-11-12/1/corrective-action`]: () => ({ body: { hasCorrectiveAction: true, correctiveAction: "RESET BREAKER", narrative: "DOORS WILL NOT CLOSE ON 4377" } }),
  [`POST ${W}/consist-cars`]: () => ({ body: { consist: "", cars: ["{4377", "3198}"], inService: EVENT, message: null } }),
};
const listed = async () => {
  renderScreen("VHIE03I"); await onScreen("VHIE03I");
  await waitFor(() => expect(field("Text1")).toHaveValue("11-12-2026"));
  await userEvent.click(button("List"));
  await waitFor(() => expect(rowsOf("VAGen_Container_Details_DATA_ROW")[0]?.[1]).toBe("2026-11-12-01"));
};

describe("Vehicle desk work sheet (old VHIE03I), drawn as the old screen", () => {
  it("lists the revenue date's events; a picked event fills the form with its corrective action and its train's cars", async () => {
    const mw = fakeMiddleware(base);
    await listed();
    expect(Object.fromEntries(mw.calls(`${W}/events`)[0].query)).toEqual({ date: "2026-11-12" });
    expect(button("Update")).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(screen.getByText("2026-11-12-01"));
    await waitFor(() => expect(field("Text11")).toHaveValue("RESET BREAKER"));
    expect(field("Text2")).toHaveValue("4377");
    expect(field("Text8")).toHaveValue("DOORS WILL NOT CLOSE ON 4377");
    await waitFor(() => expect(field("Text14")).toHaveValue("{4377"));
    expect(mw.calls(`${W}/consist-cars`)[0].body).toMatchObject({ consist: "197-03", date: "2026-11-12", inService: { binDash: 7 } });
    expect(button("Add")).toHaveAttribute("aria-disabled", "true");
  });

  it("Update saves a picked event's changes, shows the old message and lists again", async () => {
    const mw = fakeMiddleware({ ...base, [`POST ${W}/events/2026-11-12/1`]: () => ({ body: { message: "Data was Updated  Successfully" } }) });
    await listed();
    await userEvent.click(screen.getByText("2026-11-12-01"));
    await waitFor(() => expect(field("Text11")).toHaveValue("RESET BREAKER"));
    await userEvent.clear(field("Text721")); await userEvent.type(field("Text721"), "40");
    await userEvent.click(button("Update"));
    expect(await screen.findByText(/Data was Updated/)).toBeInTheDocument();
    expect(mw.calls(`${W}/events/2026-11-12/1`)[0].body).toMatchObject({ car: "4377", speed: "40", narrative: "DOORS WILL NOT CLOSE ON 4377" });
    expect(mw.calls(`${W}/events`)).toHaveLength(2);
  });

  it("Delete is on when the screen opens and stays on; Update, CreMaint and Print start off", async () => {
    fakeMiddleware(base);
    renderScreen("VHIE03I"); await onScreen("VHIE03I");
    await waitFor(() => expect(field("Text1")).toHaveValue("11-12-2026"));
    expect(button("Delete")).not.toHaveAttribute("aria-disabled", "true");
    for (const b of ["Update", "CreMaint", "Print"]) expect(button(b)).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(button("List"));
    await waitFor(() => expect(rowsOf("VAGen_Container_Details_DATA_ROW")[0]?.[1]).toBe("2026-11-12-01"));
    expect(button("Delete")).not.toHaveAttribute("aria-disabled", "true");
    expect(button("Print")).not.toHaveAttribute("aria-disabled", "true");
    expect(button("Update")).toHaveAttribute("aria-disabled", "true");
  });

  it("Delete with no event picked asks the old question (as VHIE03I), deletes nothing, and says the old failure on Yes", async () => {
    const mw = fakeMiddleware(base);
    await listed();
    await userEvent.click(button("Delete"));
    expect(await screen.findByText("Are You Absolutely Sure You Want To Delete This Item")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /yes/i }));
    expect(await screen.findByText("There Was A Problem Adding Data From Your Input")).toBeInTheDocument();
    expect(mw.calls(`${W}/events/2026-11-12/1/delete`)).toHaveLength(0);
  });

  it("Delete with no event picked and answered No / Cancel does nothing at all", async () => {
    const mw = fakeMiddleware(base);
    await listed();
    await userEvent.click(button("Delete"));
    await userEvent.click(await screen.findByRole("button", { name: /^no$/i }));
    expect(screen.queryByText("There Was A Problem Adding Data From Your Input")).not.toBeInTheDocument();
    expect(mw.calls(`${W}/events/2026-11-12/1/delete`)).toHaveLength(0);
  });

  it("answering No to the question for a picked event deletes nothing and keeps the event picked", async () => {
    const mw = fakeMiddleware(base);
    await listed();
    await userEvent.click(screen.getByText("2026-11-12-01"));
    await waitFor(() => expect(field("Text11")).toHaveValue("RESET BREAKER"));
    await userEvent.click(button("Delete"));
    await userEvent.click(await screen.findByRole("button", { name: /^no$/i }));
    expect(mw.calls(`${W}/events/2026-11-12/1/delete`)).toHaveLength(0);
    expect(button("Update")).not.toHaveAttribute("aria-disabled", "true");
  });

  it("a double click on Delete asks once and deletes the event once", async () => {
    const mw = fakeMiddleware({ ...base, [`POST ${W}/events/2026-11-12/1/delete`]: () => ({ body: { message: "Data was Successfully Deleted" } }) });
    await listed();
    await userEvent.click(screen.getByText("2026-11-12-01"));
    await waitFor(() => expect(field("Text11")).toHaveValue("RESET BREAKER"));
    await userEvent.dblClick(button("Delete"));
    expect(await screen.findAllByText("Are You Absolutely Sure You Want To Delete This Item")).toHaveLength(1);
    await userEvent.click(screen.getByRole("button", { name: /yes/i }));
    await waitFor(() => expect(mw.calls(`${W}/events/2026-11-12/1/delete`)).toHaveLength(1));
    await new Promise(r => setTimeout(r, 50));
    expect(mw.calls(`${W}/events/2026-11-12/1/delete`)).toHaveLength(1);
  });

  it("Delete leaves the other buttons' rules alone: Add is off and Update on while an event is picked, back after Clear", async () => {
    fakeMiddleware(base);
    await listed();
    await userEvent.click(screen.getByText("2026-11-12-01"));
    await waitFor(() => expect(field("Text11")).toHaveValue("RESET BREAKER"));
    expect(button("Add")).toHaveAttribute("aria-disabled", "true");
    expect(button("Update")).not.toHaveAttribute("aria-disabled", "true");
    expect(button("Delete")).not.toHaveAttribute("aria-disabled", "true");
    await userEvent.click(button("Clear"));
    expect(button("Add")).not.toHaveAttribute("aria-disabled", "true");
    expect(button("Update")).toHaveAttribute("aria-disabled", "true");
    expect(button("Delete")).not.toHaveAttribute("aria-disabled", "true");
  });

  it("Delete asks the old question first", async () => {
    const mw = fakeMiddleware({ ...base, [`POST ${W}/events/2026-11-12/1/delete`]: () => ({ body: { message: "Data was Successfully Deleted" } }) });
    await listed();
    await userEvent.click(screen.getByText("2026-11-12-01"));
    await waitFor(() => expect(field("Text11")).toHaveValue("RESET BREAKER"));
    await userEvent.click(button("Delete"));
    expect(await screen.findByText("Are You Absolutely Sure You Want To Delete This Item")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /yes/i }));
    await waitFor(() => expect(mw.calls(`${W}/events/2026-11-12/1/delete`)).toHaveLength(1));
  });

  it("Add sends the typed event; the symptom code's text fills in", async () => {
    const mw = fakeMiddleware({ ...base, [`POST ${W}/events`]: () => ({ body: { message: "Data Added Successfully" } }) });
    renderScreen("VHIE03I"); await onScreen("VHIE03I");
    await waitFor(() => expect(field("Text1")).toHaveValue("11-12-2026"));
    await userEvent.type(field("Text9"), "0120"); await userEvent.tab();
    expect(field("Text8")).toHaveValue("DOORS WILL NOT CLOSE");
    await userEvent.click(button("Add"));
    expect(await screen.findByText("Data Added Successfully")).toBeInTheDocument();
    expect(mw.calls(`${W}/events`).find(c => c.method === "POST")?.body).toMatchObject({ symptom: "0120", narrative: "DOORS WILL NOT CLOSE" });
  });

  it("Search opens the symptom history (VHIE07I) for the symptom code, which lists it over 90 days", async () => {
    const mw = fakeMiddleware({ ...base, [`GET ${W}/symptom-history/0120`]: () => ({ body: { symptom: "0120", days: 90, from: "2026-08-14", to: "2026-11-12", events: 1, incidents: 0,
      rows: [{ type: "E", car: "4377", symptom: "0120", dateInService: "2026-11-12", timeInService: "05:00", consist: "197-03", incident: "", cars: ["{4377", "3198}"], narrative: "DOOR" }],
      message: null } }) });
    await listed();
    await userEvent.click(screen.getByText("2026-11-12-01"));
    await waitFor(() => expect(field("Text11")).toHaveValue("RESET BREAKER"));
    await userEvent.click(button("Search"));
    await onScreen("VHIE07I");
    expect(field("Text2")).toHaveValue("90");
    await userEvent.click(button("List"));
    await waitFor(() => expect(rowsOf("VAGen_Container_Details_DATA_ROW")[0]?.[1]).toBe("4377"));
    expect(rowsOf("VAGen_Container_Details_DATA_ROW")[0][8]).toBe("3198}");
    expect(Object.fromEntries(mw.calls(`${W}/symptom-history/0120`)[0].query)).toEqual({ days: "90" });
  });
});

describe("Search Event and Incident Data (VHIE07I) tells the user with pop-ups (there is no message box)", () => {
  const open = async (message: string | null, rows: object[] = []) => {
    fakeMiddleware({ ...base, [`GET ${W}/symptom-history/0120`]: () => ({ body: { symptom: "0120", days: 90, from: "2026-08-14", to: "2026-11-12", events: rows.length, incidents: 0, rows, message } }) });
    await listed();
    await userEvent.click(screen.getByText("2026-11-12-01"));
    await waitFor(() => expect(field("Text11")).toHaveValue("RESET BREAKER"));
    await userEvent.click(button("Search"));
    await onScreen("VHIE07I");
    await userEvent.click(button("List"));
  };
  it("has no message field; the old message of a search with nothing found is an error pop-up", async () => {
    await open("No events found for that symptom");
    const t = await screen.findByText("No events found for that symptom");
    expect(t.closest(".toast")).toHaveClass("t-warn");
    expect(document.querySelector('.frame [name="Text1"]')).toBeNull();
    expect(screen.queryByDisplayValue("No events found for that symptom")).toBeNull();
  });
  it("a note that comes with found rows is a plain pop-up", async () => {
    await open("Done, but there are no incidents for that symptom", [{ type: "E", car: "4377", symptom: "0120", dateInService: "2026-11-12", timeInService: "05:00", consist: "197-03", incident: "", cars: [], narrative: "DOOR" }]);
    const t = await screen.findByText("Done, but there are no incidents for that symptom");
    expect(t.closest(".toast")).toHaveClass("t-info");
  });
});

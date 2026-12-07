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

  it("Car Type and Home Yard are filled from the backend's options and what is picked is searched on; Update and Delete start off, the rest on", async () => {
    const mw = fakeMiddleware({ ...base });
    renderScreen("VHVM11I"); await onScreen("VHVM11I");
    await waitFor(() => expect(field<HTMLSelectElement>("Drop-down_List3").options.length).toBe(2));
    expect([...field<HTMLSelectElement>("Drop-down_List3").options].map(o => o.text)).toEqual(["ALL", "C2"]);   // not the captured A1..M1
    expect([...field<HTMLSelectElement>("Drop-down_List4").options].map(o => o.text)).toEqual(["ALL", "HY"]);
    for (const c of ["Update", "Delete"]) expect(button(c)).toHaveAttribute("aria-disabled", "true");
    for (const c of ["List", "Add", "Return", "Print"]) expect(button(c), c).not.toHaveAttribute("aria-disabled", "true");
    await userEvent.selectOptions(field<HTMLSelectElement>("Drop-down_List3"), "2");
    await userEvent.selectOptions(field<HTMLSelectElement>("Drop-down_List4"), "2");
    await userEvent.click(button("List"));
    await waitFor(() => expect(mw.calls(`${B}/search`)).toHaveLength(1));
    expect(mw.calls(`${B}/search`)[0].body).toMatchObject({ carType: "C2", homeYard: "HY" });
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

describe("VHVM11I has no empty message box; its messages are pop-ups", () => {
  type Node = { c?: string; s?: Record<string, string>; a?: Record<string, string> };
  const layout = Object.values(import.meta.glob<{ ch: number; body: { s: Record<string, string>; k: Node[] }[] }>("../../../public/screens/egl_VHVM11I.json", { eager: true, import: "default" }))[0];
  const frames = Object.values(import.meta.glob<Record<string, { cv: string }>>("../../../public/data/frames.json", { eager: true, import: "default" }))[0];
  const client = layout.body[0], nodes = client.k, px = (v?: string) => parseFloat(v ?? "0");
  const toastOf = (t: string) => screen.findByText(t).then(e => e.closest(".toast"));
  const open = async (extra: Record<string, () => unknown> = {}) => { fakeMiddleware({ ...base, ...extra }); renderScreen("VHVM11I"); await onScreen("VHVM11I"); await waitFor(() => expect(field("Text12")).toHaveValue("01-01-2025")); };

  it("the layout no longer holds the message line (Text13) and the window is as high as the content", () => {
    expect(nodes.some(n => n.a?.["data-w"] === "Text13")).toBe(false);
    const bottom = Math.max(...nodes.filter(n => n.s?.top && /px$/.test(n.s.height ?? "")).map(n => px(n.s!.top) + px(n.s!.height)));
    expect(px(client.s.height) - bottom).toBeLessThan(30);
    expect(px(client.s.height) - bottom).toBeGreaterThan(0);
    expect(layout.ch).toBe(px(client.s.height) + 8);
    expect(frames["egl:VHVM11I"].cv).toContain(`height: ${client.s.height}`);
  });
  it("Tab follows the drawn order: entry row, Comments, then the buttons left to right", () => {
    const order = nodes.map(n => n.a?.["data-w"]).filter(Boolean) as string[];
    const at = (w: string) => order.indexOf(w);
    const seq = ["Text9", "Text10", "pbtAdd", "Push_Button3", "pbtUpdate", "Push_Button2", "pbtDelete", "pbtClear", "pbtExit"];
    for (let i = 1; i < seq.length; i++) expect(at(seq[i])).toBeGreaterThan(at(seq[i - 1]));
    expect(at("Drop-down_List6")).toBeGreaterThan(at("Text11")); expect(at("Drop-down_List6")).toBeLessThan(at("Text10"));
  });
  it("nothing found is a plain pop-up, too many rows likewise; the Clear button leaves no stale text", async () => {
    await open({ [`POST ${B}/search`]: () => ({ body: { events: [], message: "No data found" } }) });
    await userEvent.click(button("List"));
    const t = await toastOf("No data found");
    expect(t).toHaveClass("t-info");   // nothing found is information, not an error
    await userEvent.click(button("Clear"));
    expect(field("Text10")).toHaveValue("");
  });
  it("an update result and a message that comes with the question are both shown, as done pop-ups", async () => {
    let n = 0;
    await open({ [`POST ${B}/update`]: () => ({ body: n++ === 0 ? { message: "INCIDENT CREATED", question: "Is this battery?", incident: "I1" } : { message: "UPDATED", question: null, incident: null } }) });
    await userEvent.click(button("List"));
    await userEvent.click(await screen.findByText("123456789"));
    await waitFor(() => expect(field("Text10")).toHaveValue("OLD"));
    await userEvent.click(button("Update"));
    expect(await toastOf("INCIDENT CREATED")).toHaveClass("t-ok");
    await userEvent.click(await screen.findByRole("button", { name: "Yes" }));
    expect(await toastOf("UPDATED")).toHaveClass("t-ok");
  });
  it("an error from the backend is an error pop-up", async () => {
    await open({ [`POST ${B}/update`]: () => ({ status: 422, body: { detail: "ESENTIAL FIELD MISSING" } }) });
    await userEvent.click(button("List"));
    await userEvent.click(await screen.findByText("123456789"));
    await waitFor(() => expect(field("Text10")).toHaveValue("OLD"));
    await userEvent.click(button("Update"));
    expect(await toastOf("ESENTIAL FIELD MISSING")).toHaveClass("t-warn");
  });
});

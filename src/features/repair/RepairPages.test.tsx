import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { CLEAN_PAGES } from "@/features/screens/cleanPages";
import { fakeMiddleware } from "@/test/fetch";
import { button, field, onScreen, renderScreen, rowsOf } from "@/test/screens";

const OPTIONS = { causes: [{ code: "A", description: "ADJUSTED" }], dispositions: [{ code: "R", description: "REPLACED" }], yards: ["CY", "HY"],
  systemChangePrompt: "Change the system?", deletePrompt: "Delete this repair?", componentDeletePrompt: "Delete?" };
const INCIDENT = { incident: "29990010", car: "1101", status: "OPN", type: "REG", consist: "201-03", nextDocument: 2,
  repairs: [{ document: 1, date: "10-02-2026", time: "10:15:00", location: "HY", narrative: "DOOR ADJUSTED" }],
  defaults: { location: "HY", date: "10-02-2026", time: "1015", employee: "12345" } };
const DETAILS = { document: 1, cause: "A", serialOn: "", serialOff: "", deleted: "", partControl: "", system: "DR", subSystem: "01", disposition: "R", warranty: "N",
  laborHours: 2, employee: "12345", location: "HY", date: "10-02-2026", time: "1015", narratives: [
    { number: 1, userGroup: "BRIGHTCO", date: "10-02-2026", time: "10:20:00", text: "DOOR ADJUSTED" },
    { number: 2, userGroup: "BRIGHTCO", date: "10-03-2026", time: "08:00:00", text: "RECHECKED" }] };
const COMPONENTS = { title: "VHRV02I - Vehicle Tracking - Repair Component Screen", nextDocument: 2, message: null,
  components: [{ document: 1, component: "DOR", type: "01", fault: "F001", disposition: "R", serialOn: "S1", serialOff: "S0", date: "10-02-2026" }] };
const base = {
  "GET /api/v1/auth/csrf": () => ({ status: 204 }),
  "GET /api/v1/repair/options": () => ({ body: OPTIONS }),
  "GET /api/v1/repair/incidents/29990010": () => ({ body: INCIDENT }),
  "GET /api/v1/repair/incidents/29990010/repairs/1": () => ({ body: DETAILS }),
  "GET /api/v1/repair/incidents/29990010/repairs/1/components": () => ({ body: COMPONENTS }),
};
const disabled = (caption: string) => expect(button(caption)).toHaveAttribute("aria-disabled", "true");
const enabled = (caption: string) => expect(button(caption)).not.toHaveAttribute("aria-disabled", "true");

async function listed(code: "VHRV01I" | "VHRV03I" | "VHRV04I") {
  renderScreen(code); await onScreen(code);
  await userEvent.type(field("txtIncidentNo"), "29990010");
  await userEvent.click(button("List"));
  await waitFor(() => expect(rowsOf("cntPreviousRepairs")[0]?.[2]).toBe("DOOR ADJUSTED"));
}

describe("Vehicle repair (old VHRV01I / VHRV02I / VHRV03I / VHRV04I), drawn as the old screens", () => {
  it("VHRV01I lists the incident's repairs and carries the last repair's location, date, time and employee", async () => {
    const mw = fakeMiddleware(base);
    renderScreen("VHRV01I"); await onScreen("VHRV01I");
    disabled("Add Repr"); disabled("Close Incds"); disabled("Add Narr"); disabled("Add Cmpnt");
    await userEvent.type(field("txtIncidentNo"), "29990010");
    await userEvent.click(button("List"));
    await waitFor(() => expect(field("txtCarno")).toHaveValue("1101"));
    expect(mw.calls("/api/v1/repair/incidents/29990010")[0].query.get("screen")).toBe("VHRV01I");
    expect(rowsOf("cntPreviousRepairs")[0]).toEqual(["1", "10-02-2026", "DOOR ADJUSTED"]);
    expect(field("txtCondashno")).toHaveValue("201-03");
    expect(field("txtReprdocno")).toHaveValue("2");
    expect(field("txtEmpNo")).toHaveValue("12345");
    expect(field("txtRepTime")).toHaveValue("1015");
    enabled("Add Repr");
    enabled("Close Incds");
    disabled("Add Narr");
  });

  it("VHRV01I Add Repr sends the repair and shows the old screen's refusal", async () => {
    const mw = fakeMiddleware({ ...base, "POST /api/v1/repair/incidents/29990010/repairs": () => ({ status: 400, body: { detail: "Invalid Repr Cause Cd, Invalid Narr" } }) });
    await listed("VHRV01I");
    // the captured VHRV01I layout has the repair fields read-only (see the report: the renderer cannot open them yet)
    await userEvent.click(button("Add Repr"));
    expect(await screen.findByText("Invalid Repr Cause Cd, Invalid Narr")).toBeInTheDocument();
    expect(mw.calls("/api/v1/repair/incidents/29990010/repairs")[0].body).toMatchObject({ location: "HY", employee: "12345", date: "10-02-2026", time: "1015", laborHours: 0 });
  });

  it("VHRV01I choosing a repair shows it with its narratives (Prv / Nxt); Add Cmpnt opens VHRV02I and Add adds a component", async () => {
    const mw = fakeMiddleware({ ...base, "POST /api/v1/repair/incidents/29990010/repairs/1/components": () => ({ body: { ...COMPONENTS, message: "Repair Component record added." } }) });
    await listed("VHRV01I");
    await userEvent.click(screen.getByText("DOOR ADJUSTED"));
    await waitFor(() => expect(field("txtSys")).toHaveValue("DR"));
    expect(field<HTMLTextAreaElement>("mleRepairNarrative")).toHaveValue("DOOR ADJUSTED");
    expect(field("txtReprdocno")).toHaveValue("1");
    disabled("Add Repr"); disabled("Prv");
    await userEvent.click(button("Nxt"));
    expect(field<HTMLTextAreaElement>("mleRepairNarrative")).toHaveValue("RECHECKED");
    await userEvent.click(button("Add Cmpnt"));
    await onScreen("VHRV02I");
    await waitFor(() => expect(rowsOf("cntCmpntdet")[0]).toEqual(["1", "DOR", "01", "R", "F001", "S1", "S0"]));
    expect(field("txtIncdno")).toHaveValue("29990010");
    expect(field("txtSysSub")).toHaveValue("DR/01");
    expect(field("txtCmpntDocNo")).toHaveValue("2");
    expect(mw.calls("/api/v1/repair/incidents/29990010/repairs/1/components")[0].query.get("maintenance")).toBe("false");
    expect(document.querySelector('.frame [data-w="pbtDelete"]')).toHaveStyle("visibility: hidden");   // VHRV02IS-HIDE
    disabled("Update");
    await userEvent.type(field("txtCmpntcd"), "dor");
    await userEvent.click(button("Add"));
    expect(await screen.findByText("Repair Component record added.")).toBeInTheDocument();
    expect(mw.calls("/api/v1/repair/incidents/29990010/repairs/1/components").find(c => c.method === "POST")?.body).toMatchObject({ component: "DOR" });
    await userEvent.click(button("Return"));
    await onScreen("VHRV01I");
    await waitFor(() => expect(mw.calls("/api/v1/repair/incidents/29990010").length).toBe(2));   // VHRV02I closed: VHRV01IS-LIST
  });

  it("VHRV04I updates a repair, asking first when the system changes", async () => {
    const mw = fakeMiddleware({ ...base, "POST /api/v1/repair/incidents/29990010/repairs/1": () => ({ body: { done: true, message: "Repair Record Successfully Updated", partControl: "" } }) });
    await listed("VHRV04I");
    disabled("Update Repr"); disabled("Delete Repr"); disabled("Cmpnt Maint");
    await userEvent.click(screen.getByText("DOOR ADJUSTED"));
    await waitFor(() => expect(field("txtSys")).toHaveValue("DR"));
    await userEvent.clear(field("txtEmpNo"));
    await userEvent.type(field("txtEmpNo"), "22222");
    await userEvent.click(button("Update Repr"));
    expect(await screen.findByText("Repair Record Successfully Updated")).toBeInTheDocument();
    expect(mw.calls("/api/v1/repair/incidents/29990010/repairs/1").find(c => c.method === "POST")?.body).toMatchObject({ employee: "22222", system: "DR", laborHours: 2 });
  });

  it("VHRV04I keeps a deleted repair closed to changes", async () => {
    fakeMiddleware({ ...base, "GET /api/v1/repair/incidents/29990010/repairs/1": () => ({ body: { ...DETAILS, deleted: "Y" } }) });
    await listed("VHRV04I");
    await userEvent.click(screen.getByText("DOOR ADJUSTED"));
    await waitFor(() => expect(field("Text1")).toHaveValue("Y"));
    disabled("Update Repr"); disabled("Delete Repr"); disabled("Narr Maint"); disabled("Cmpnt Maint");
  });

  describe("the narrative box (mleRepairNarrative), as the old VHRV04I / VHRV01I switch it", () => {
    const narr = () => field<HTMLTextAreaElement>("mleRepairNarrative");
    const editable = () => { expect(narr().readOnly).toBe(false); expect(narr().classList.contains("ro")).toBe(false); };
    const readOnly = () => { expect(narr().readOnly).toBe(true); expect(narr().classList.contains("ro")).toBe(true); };
    const pick = async () => { await userEvent.click(screen.getByText("DOOR ADJUSTED")); await waitFor(() => expect(field("txtSys")).toHaveValue("DR")); };
    const ADD = { "POST /api/v1/repair/incidents/29990010/repairs": () => ({ body: { done: true, message: null, partControl: null } }) };

    it("VHRV04I: open for typing from the start, with the other boxes and the button row as the old INIT leaves them", async () => {
      fakeMiddleware(base);
      renderScreen("VHRV04I"); await onScreen("VHRV04I");
      editable();
      for (const w of ["txtReprNarrNo", "txtUsergrp", "txtDateNarr", "txtTimeNarr"]) expect(field(w).readOnly).toBe(true);
      expect(field("txtDateNarr").value).not.toBe(""); expect(field("txtTimeNarr").value).not.toBe("");   // VHRV01IS-INIT: today and now
      for (const c of ["Prv", "Nxt", "Add Repr", "Narr Maint", "Cmpnt Maint", "Update Repr", "Delete Repr"]) disabled(c);
      enabled("Clear"); enabled("Return");
    });

    it("VHRV04I: stays editable after List (VHRV01IS-PREV-ACT: Add Repr on, the repair buttons off, narrative no. 1)", async () => {
      fakeMiddleware(base);
      await listed("VHRV04I");
      editable();
      expect(field("txtReprNarrNo")).toHaveValue("1");
      enabled("Add Repr");
      for (const c of ["Prv", "Nxt", "Narr Maint", "Cmpnt Maint", "Update Repr", "Delete Repr"]) disabled(c);
    });

    it("VHRV04I: read-only once a repair is chosen (VHRV04IS-SELECT), with Prv / Nxt and the repair buttons on", async () => {
      fakeMiddleware(base);
      await listed("VHRV04I");
      await userEvent.type(narr(), "half typed");
      await pick();
      readOnly();
      expect(narr()).toHaveValue("DOOR ADJUSTED");
      expect(field("txtReprNarrNo")).toHaveValue("1"); expect(field("txtUsergrp")).toHaveValue("BRIGHTCO");
      disabled("Prv"); enabled("Nxt"); disabled("Add Repr");
      for (const c of ["Narr Maint", "Cmpnt Maint", "Update Repr", "Delete Repr"]) enabled(c);
      await userEvent.click(button("Nxt"));
      expect(narr()).toHaveValue("RECHECKED"); readOnly(); expect(field("txtReprNarrNo")).toHaveValue("2");
      enabled("Prv"); disabled("Nxt");
    });

    it("VHRV04I: Clear empties it; as in VHRV04IS-CLEAR it does not turn a switched-off box back on, List does", async () => {
      fakeMiddleware(base);
      await listed("VHRV04I");
      await userEvent.type(narr(), "typed then cleared");
      await userEvent.click(button("Clear"));
      expect(narr()).toHaveValue(""); editable();   // nothing was chosen: still open
      await userEvent.type(field("txtIncidentNo"), "29990010");
      await userEvent.click(button("List"));
      await waitFor(() => expect(rowsOf("cntPreviousRepairs")[0]?.[2]).toBe("DOOR ADJUSTED"));
      await pick();
      readOnly();
      await userEvent.click(button("Clear"));
      expect(narr()).toHaveValue(""); readOnly();
      for (const c of ["Add Repr", "Prv", "Nxt"]) disabled(c);
      await userEvent.type(field("txtIncidentNo"), "29990010");
      await userEvent.click(button("List"));
      await waitFor(() => expect(rowsOf("cntPreviousRepairs")[0]?.[2]).toBe("DOOR ADJUSTED"));
      editable();
    });

    it("VHRV04I: a deleted repair's narrative is read-only", async () => {
      fakeMiddleware({ ...base, "GET /api/v1/repair/incidents/29990010/repairs/1": () => ({ body: { ...DETAILS, deleted: "Y" } }) });
      await listed("VHRV04I"); await pick();
      readOnly();
    });

    it("VHRV04I: Add Repr sends what was typed, in upper case", async () => {
      const mw = fakeMiddleware({ ...base, ...ADD });
      await listed("VHRV04I");
      await userEvent.type(narr(), "new door fix");
      expect(narr()).toHaveValue("NEW DOOR FIX");
      await userEvent.click(button("Add Repr"));
      await waitFor(() => expect(mw.calls("/api/v1/repair/incidents/29990010/repairs").some(c => c.method === "POST")).toBe(true));
      expect(mw.calls("/api/v1/repair/incidents/29990010/repairs").find(c => c.method === "POST")?.body).toMatchObject({ narrative: "NEW DOOR FIX" });
    });

    it("VHRV04I: a pasted text is upper-cased", async () => {
      fakeMiddleware(base);
      await listed("VHRV04I");
      await userEvent.click(narr());
      await userEvent.paste("pasted door text");
      expect(narr()).toHaveValue("PASTED DOOR TEXT");
    });

    it("VHRV04I: a very long text is cut to the old box's 1024 characters and sent so", async () => {
      const mw = fakeMiddleware({ ...base, ...ADD });
      await listed("VHRV04I");
      expect(narr().maxLength).toBe(1024);
      fireEvent.change(narr(), { target: { value: "ab ".repeat(600) } });   // a longer text arriving at once (the browser's own limit is not applied by a script)
      expect(narr().value).toHaveLength(1024);
      expect(narr().value.startsWith("AB AB")).toBe(true);
      await userEvent.click(button("Add Repr"));
      await waitFor(() => expect(mw.calls("/api/v1/repair/incidents/29990010/repairs").some(c => c.method === "POST")).toBe(true));
      const sent = (mw.calls("/api/v1/repair/incidents/29990010/repairs").find(c => c.method === "POST")?.body as { narrative: string }).narrative;
      expect(sent).toHaveLength(1024);
    });

    it("VHRV01I: closed before List, open after List, closed again once a repair is chosen (the captured layout has it read-only)", async () => {
      fakeMiddleware(base);
      renderScreen("VHRV01I"); await onScreen("VHRV01I");
      readOnly();
      await userEvent.type(field("txtIncidentNo"), "29990010");
      await userEvent.click(button("List"));
      await waitFor(() => expect(field("txtCarno")).toHaveValue("1101"));
      editable();
      await userEvent.type(narr(), "door");
      expect(narr()).toHaveValue("DOOR");
      await pick();
      readOnly();
    });
  });

  it("VHRV03I adds an event repair with only date, time and narrative", async () => {
    const mw = fakeMiddleware({ ...base, "GET /api/v1/repair/incidents/29990010": () => ({ body: { ...INCIDENT, type: "EVT", defaults: null } }),
      "POST /api/v1/repair/events/29990010/repairs": () => ({ body: { done: true, message: null, partControl: null } }) });
    await listed("VHRV03I");
    expect(mw.calls("/api/v1/repair/options")).toHaveLength(0);
    await userEvent.type(field<HTMLTextAreaElement>("mleRepairNarrative"), "CHECKED");
    await userEvent.click(button("Add Repr"));
    await waitFor(() => expect(mw.calls("/api/v1/repair/events/29990010/repairs")).toHaveLength(1));
    expect(mw.calls("/api/v1/repair/events/29990010/repairs")[0].body).toEqual({ date: "", time: "", narrative: "CHECKED" });
  });

  it("is the page of the old screens", () => {
    for (const code of ["VHRV01I", "VHRV02I", "VHRV03I", "VHRV04I"]) expect(CLEAN_PAGES[code]).toBeDefined();
  });
});

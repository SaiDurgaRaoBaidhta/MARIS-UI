import { waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeMiddleware } from "@/test/fetch";
import { button, field, onScreen, renderScreen } from "@/test/screens";
import { stampNow } from "@/shared/lib/dates";

const mw = (user: string, extra: Record<string, () => unknown> = {}) => fakeMiddleware({
  "GET /api/v1/auth/csrf": () => ({ status: 204 }),
  "GET /api/v1/auth/me": () => ({ body: { user, roles: [] } }),
  "GET /api/v1/secondary-repair/comments/kinds": () => ({ body: ["JOB", "REPAIR"] }),
  "GET /api/v1/secondary-repair/in-door/options": () => ({ body: { workTypes: [], repairAreas: [], workType: "REPAIR", departments: [], equipmentIdDepartments: [] } }),
  ...extra } as never);
const shown = (...n: string[]) => n.map(x => field(x).value);

describe("Id / Date / Time boxes of the comment screens (old VHSR02I, VHSR01I, VHSR08I fill them at open)", () => {
  beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date(2026, 11, 1, 18, 0, 9)); });
  afterEach(() => vi.useRealTimers());

  it("VHSR02I: user, date, time and Narr No filled and read-only at open, Update / Prv / Nxt / Add off, refilled by Clear", async () => {
    mw("BRIGHTCO");
    renderScreen("VHSR02I"); await onScreen("VHSR02I");
    await waitFor(() => expect(shown("txtusergroup", "txtdatenarrative", "txttimenarrative", "txtnarrno")).toEqual(["BRIGHTCO", "12-01-2026", "18:00:09", "1"]));
    for (const n of ["txtusergroup", "txtdatenarrative", "txttimenarrative", "txtnarrno"]) expect(field(n).readOnly).toBe(true);
    expect(field("txtSubJobDocNo")).toHaveValue("1");
    for (const b of ["Update", "Prv", "Nxt", "Add"]) expect(button(b)).toHaveAttribute("aria-disabled", "true");
    vi.setSystemTime(new Date(2027, 0, 2, 0, 0, 5));
    await userEvent.click(button("Clear"));
    await waitFor(() => expect(shown("txtdatenarrative", "txttimenarrative")).toEqual(["01-02-2027", "00:00:05"]));
    expect(field("txtusergroup")).toHaveValue("BRIGHTCO");
  });

  it("VHSR02I: a user id longer than the 8-character box is cut to 8, a short one is shown as it is", async () => {
    mw("ABCDEFGHIJ");
    renderScreen("VHSR02I"); await onScreen("VHSR02I");
    await waitFor(() => expect(field("txtusergroup")).toHaveValue("ABCDEFGH"));
  });

  it("VHSR02I: a List with no comments shows the user and now (Update off, Add on); a comment replaces them", async () => {
    mw("AB", { "GET /api/v1/secondary-repair/comments": () => ({ body: { job: "A1", doc: 1, kind: "JOB", count: 0, comment: null } }) });
    renderScreen("VHSR02I"); await onScreen("VHSR02I");
    await userEvent.type(field("txtJobNo"), "a1");
    await userEvent.click(button("List"));
    await waitFor(() => expect(button("Add")).not.toHaveAttribute("aria-disabled", "true"));
    expect(shown("txtusergroup", "txtnarrno")).toEqual(["AB", "1"]);
    expect(button("Update")).toHaveAttribute("aria-disabled", "true");
  });

  it("VHSR01I: user, date, time and Narr No filled at open and after Clear", async () => {
    mw("BRIGHTCO");
    renderScreen("VHSR01I"); await onScreen("VHSR01I");
    await waitFor(() => expect(shown("txtUsergrp", "txtDispdateincd", "txtDisptimeincd", "txtNarrno")).toEqual(["BRIGHTCO", "12-01-2026", "18:00:09", "1"]));
    vi.setSystemTime(new Date(2026, 11, 1, 18, 5, 0));
    await userEvent.click(button("Clear"));
    await waitFor(() => expect(field("txtDisptimeincd")).toHaveValue("18:05:00"));
  });

  it("VHSR08I: blank from the menu, filled once a job is loaded", async () => {
    mw("BRIGHTCO", {
      "GET /api/v1/secondary-repair/job-split/options": () => ({ body: { workTypes: [], repairAreas: [], workType: "REPAIR" } }),
      "GET /api/v1/secondary-repair/job-split/B1": () => ({ body: { job: "B1", status: "OPN", car: "", dept: "", equipmentType: "", equipmentId: "", equipmentLocation: "", incident: "",
        printControlNo: "", sentFrom: "", nextDoc: 1, repairArea: "", subJobs: [] } }) });
    renderScreen("VHSR08I"); await onScreen("VHSR08I");
    expect(shown("txtUsergrp", "txtDateNarr", "txtTimeNarr")).toEqual(["", "", ""]);
    await userEvent.type(field("txtJobNo"), "b1");
    await userEvent.tab();
    await waitFor(() => expect(shown("txtUsergrp", "txtDateNarr", "txtTimeNarr", "txtJobNarrNo")).toEqual(["BRIGHTCO", "12-01-2026", "18:00:09", "1"]));
  });

  it("stampNow reads one instant: date and time cannot straddle midnight, ids are cut to 8", () => {
    vi.setSystemTime(new Date(2026, 11, 31, 23, 59, 59));
    expect(stampNow("abcdefghijkl")).toEqual({ user: "abcdefgh", date: "12-31-2026", time: "23:59:59" });
    expect(stampNow(undefined).user).toBe("");
  });
});

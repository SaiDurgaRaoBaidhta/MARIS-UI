import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { CLEAN_PAGES } from "@/features/screens/cleanPages";
import { fakeMiddleware } from "@/test/fetch";
import { button, field, onScreen, renderScreen, rowsOf } from "@/test/screens";

const OPTIONS = {
  carTypes: ["", "B2", "C2"], addCarTypes: ["B2", "C2"], statuses: ["", "GO", "PM", "STOR"], previousStatuses: ["--", "GO", "PM"], homeYards: ["", "CY", "DY", "HY"],
  yesNo: ["", "Y", "N"], batteryLocations: ["CY", "DY", "HY", "RY"], lastPmLocations: ["", "CY"], whereIsCar: ["", "YRD"], locations: ["CY01", "HY02"],
  cameras: [{ code: "H", description: "HIGH DEF" }, { code: "L", description: "LOW DEF" }], orientations: { B2: ["A", "B"], C2: ["<", ">"] }, schedulePms: ["", "1", "2"],
  configStatuses: ["ACTIVE"], configTypes: ["CBTC"], addDefaults: { carType: "B2", vehStat: "GO", homeYrd: "RY", dateBatteryRepl: "2026-11-15", lastPmLoc: "CY" },
};
const base = { "GET /api/v1/vehicle-maintenance/cars/options": () => ({ body: OPTIONS }), "GET /api/v1/auth/csrf": () => ({ status: 204 }) };

describe("Add vehicle (old VHVM02I), drawn as the old screen", () => {
  it("opens with the old defaults and sends the bound fields; the car type's orientations fill Orient", async () => {
    const mw = fakeMiddleware({ ...base, "POST /api/v1/vehicle-maintenance/cars": () => ({ body: { message: "The Vehicle Was Added" } }) });
    renderScreen("VHVM02I"); await onScreen("VHVM02I");
    await waitFor(() => expect(field("Text2")).toHaveValue("B2"));
    expect(field("Text3")).toHaveValue("GO");
    expect(field("Text23")).toHaveValue("11-15-2026");                   // the battery date as the old screen shows it
    await userEvent.type(field("Text1"), "1999");
    await userEvent.clear(field("Text2")); await userEvent.type(field("Text2"), "C2"); await userEvent.tab();
    await waitFor(() => expect(field<HTMLSelectElement>("Drop-down_List1").selectedOptions[0]?.textContent).toBe("<"));
    await userEvent.selectOptions(field<HTMLSelectElement>("Drop-down_List2"), "2");    // LOW DEF
    await userEvent.click(button("Add"));
    expect(await screen.findByText("The Vehicle Was Added")).toBeInTheDocument();
    expect(mw.calls("/api/v1/vehicle-maintenance/cars")[0].body).toEqual({ carNo: "1999", carType: "C2", vehStat: "GO", homeYrd: "RY", dateBatteryRepl: "2026-11-15",
      vagenOrientation: "<", batteryReplLoc: "HY", cameraCd: "L" });
  });

  it("shows a refused add's old message", async () => {
    fakeMiddleware({ ...base, "POST /api/v1/vehicle-maintenance/cars": () => ({ status: 400, body: { detail: "You are missing values" } }) });
    renderScreen("VHVM02I"); await onScreen("VHVM02I");
    await waitFor(() => expect(field("Text2")).toHaveValue("B2"));
    await userEvent.click(button("Add"));
    expect(await screen.findByText("You are missing values")).toBeInTheDocument();
  });
});

describe("Update vehicle (old VHVM03I), drawn as the old screen", () => {
  it("Find Car fills the screen, locks what the group may not change, Update sends only the changes", async () => {
    const mw = fakeMiddleware({
      ...base,
      "GET /api/v1/vehicle-maintenance/cars/1101": () => ({ body: { fields: { carNo: "1101", vehStat: "GO", homeYrd: "CY", carType: "C2", cumHrs: 120, currLoc: "HY02", cameraCd: "H" },
        editable: ["homeYrd", "currLoc"] } }),
      "POST /api/v1/vehicle-maintenance/cars/1101/changes": () => ({ body: { message: "Your Car Has Been Updated" } }),
    });
    renderScreen("VHVM03I"); await onScreen("VHVM03I");
    expect(button("Update")).toHaveAttribute("aria-disabled", "true");
    await userEvent.type(field("Text1"), "1101");
    await userEvent.click(button("Find Car"));
    await waitFor(() => expect(field("Text31")).toHaveValue("120"));
    expect(field<HTMLSelectElement>("Drop-down_List9")).toBeDisabled();
    expect(field<HTMLSelectElement>("Drop-down_List13").selectedOptions[0]?.textContent).toBe("HY02");
    await userEvent.selectOptions(field<HTMLSelectElement>("Drop-down_List2"), "DY");
    await userEvent.click(button("Update"));
    expect(await screen.findByText("Your Car Has Been Updated")).toBeInTheDocument();
    expect(mw.calls("/api/v1/vehicle-maintenance/cars/1101/changes")[0].body).toEqual({ homeYrd: "DY" });
    await waitFor(() => expect(field("Text1")).toHaveValue(""));      // the screen is cleared after the message
  });
});

describe("Update vehicle (old VHVM03I): the drop-downs before and after a car is found", () => {
  const LISTS = ["Drop-down_List1", "Drop-down_List9", "Drop-down_List11", "Drop-down_List3", "Drop-down_List4", "Drop-down_List5", "Drop-down_List16", "Drop-down_List6",
    "Drop-down_List12", "Drop-down_List7", "Drop-down_List8", "Drop-down_List10", "Drop-down_List13", "Drop-down_List14", "Drop-down_List15", "Drop-down_List17", "Drop-down_List18"];
  const ALL = ["carType", "vehStat", "vehStatPrev", "homeYrd", "warInd", "atoPresentInd", "batteryReplInd", "batteryReplLoc", "lastPmLoc", "whereIsCar", "currSchdPmNo", "nextSchdPmNo",
    "lastSchdPmNo", "currLoc", "vagenOrientation", "cameraCd", "configCmpntStat", "configCmpntType", "cumHrs"];
  /** the entries of a drop-down that hold text */
  const entries = (w: string) => Array.from(field<HTMLSelectElement>(w).options).map(o => o.textContent ?? "").filter(t => t !== "");
  const car = (fields: Record<string, string | number>, editable = ALL) => ({ body: { fields: { carNo: "1101", ...fields }, editable } });
  const routes = (c: ReturnType<typeof car>) => ({ ...base, "GET /api/v1/vehicle-maintenance/cars/1101": () => c,
    "POST /api/v1/vehicle-maintenance/cars/1101/changes": () => ({ body: { message: "Your Car Has Been Updated" } }) });
  const find = async () => { await userEvent.type(field("Text1"), "1101"); await userEvent.click(button("Find Car")); await waitFor(() => expect(field("Text31")).toHaveValue("120")); };

  it("opens with entries only in Home Yard; every other drop-down is empty and off", async () => {
    fakeMiddleware(routes(car({})));
    renderScreen("VHVM03I"); await onScreen("VHVM03I");
    await waitFor(() => expect(entries("Drop-down_List2")).toEqual(["CY", "DY", "HY", "RY"]));
    expect(field<HTMLSelectElement>("Drop-down_List2")).toBeEnabled();
    expect(field<HTMLSelectElement>("Drop-down_List2").selectedOptions[0]?.textContent).toBe("");
    for (const w of LISTS) { expect(entries(w), w).toEqual([]); expect(field<HTMLSelectElement>(w), w).toBeDisabled(); }
  });

  it("opens with the lists empty even after the options have arrived (Cur Loc, Camera, PM lists)", async () => {
    fakeMiddleware(routes(car({})));
    renderScreen("VHVM03I"); await onScreen("VHVM03I");
    await waitFor(() => expect(entries("Drop-down_List2")).toHaveLength(4));
    await new Promise(r => setTimeout(r, 20));
    for (const w of ["Drop-down_List13", "Drop-down_List15", "Drop-down_List7", "Drop-down_List17"]) expect(entries(w), w).toEqual([]);
  });

  it("Find Car fills the lists, shows the car's values, and the car type decides the orientations", async () => {
    fakeMiddleware(routes(car({ carType: "B2", vehStat: "PM", homeYrd: "HY", currLoc: "HY02", vagenOrientation: "B", cameraCd: "L", currSchdPmNo: "2", configCmpntStat: "ACTIVE", cumHrs: 120 })));
    renderScreen("VHVM03I"); await onScreen("VHVM03I");
    await find();
    expect(entries("Drop-down_List13")).toEqual(["CY01", "HY02"]);
    expect(entries("Drop-down_List15")).toEqual(["H HIGH DEF", "L LOW DEF"]);
    expect(entries("Drop-down_List7")).toEqual(["1", "2"]);                              // the blank first entry is the empty item
    expect(entries("Drop-down_List14")).toEqual(["A", "B"]);
    expect(field<HTMLSelectElement>("Drop-down_List14").selectedOptions[0]?.textContent).toBe("B");
    expect(field<HTMLSelectElement>("Drop-down_List9").selectedOptions[0]?.textContent).toBe("PM");
    expect(field<HTMLSelectElement>("Drop-down_List15").selectedOptions[0]?.textContent).toBe("L LOW DEF");
    expect(field<HTMLSelectElement>("Drop-down_List17").selectedOptions[0]?.textContent).toBe("ACTIVE");
    for (const w of LISTS) expect(field<HTMLSelectElement>(w), w).toBeEnabled();
    // a new car type: its orientations, the first one chosen
    await userEvent.selectOptions(field<HTMLSelectElement>("Drop-down_List1"), "C2");
    await waitFor(() => expect(entries("Drop-down_List14")).toEqual(["<", ">"]));
    expect(field<HTMLSelectElement>("Drop-down_List14").selectedOptions[0]?.textContent).toBe("<");
  });

  it("Update sends the selected values", async () => {
    const mw = fakeMiddleware(routes(car({ carType: "B2", vehStat: "PM", homeYrd: "HY", vagenOrientation: "A", cumHrs: 120 })));
    renderScreen("VHVM03I"); await onScreen("VHVM03I");
    await find();
    await userEvent.selectOptions(field<HTMLSelectElement>("Drop-down_List1"), "C2");
    await userEvent.selectOptions(field<HTMLSelectElement>("Drop-down_List9"), "GO");
    await userEvent.selectOptions(field<HTMLSelectElement>("Drop-down_List15"), "1");   // H HIGH DEF
    await userEvent.click(button("Update"));
    expect(await screen.findByText("Your Car Has Been Updated")).toBeInTheDocument();
    expect(mw.calls("/api/v1/vehicle-maintenance/cars/1101/changes")[0].body).toEqual({ carType: "C2", vehStat: "GO", vagenOrientation: "<", cameraCd: "H" });
  });

  it("Clear Screen returns every drop-down to the open state", async () => {
    fakeMiddleware(routes(car({ carType: "B2", vehStat: "PM", homeYrd: "HY", currLoc: "HY02", cumHrs: 120 })));
    renderScreen("VHVM03I"); await onScreen("VHVM03I");
    await find();
    await userEvent.click(button("Clear Screen"));
    await waitFor(() => expect(field("Text1")).toHaveValue(""));
    expect(entries("Drop-down_List2")).toEqual(["CY", "DY", "HY", "RY"]);
    expect(field<HTMLSelectElement>("Drop-down_List2").selectedOptions[0]?.textContent).toBe("");
    for (const w of LISTS) { expect(entries(w), w).toEqual([]); expect(field<HTMLSelectElement>(w), w).toBeDisabled(); }
    expect(button("Update")).toHaveAttribute("aria-disabled", "true");
  });

  it("a car that is not found leaves the open state", async () => {
    fakeMiddleware({ ...base, "GET /api/v1/vehicle-maintenance/cars/1101": () => ({ status: 404, body: { detail: "The Car Number does NOT Exist in MRS_Veh" } }) });
    renderScreen("VHVM03I"); await onScreen("VHVM03I");
    await userEvent.type(field("Text1"), "1101"); await userEvent.click(button("Find Car"));
    expect(await screen.findByText("The Car Number does NOT Exist in MRS_Veh")).toBeInTheDocument();
    for (const w of LISTS) expect(entries(w), w).toEqual([]);
  });

  it("a stored value that is not in a list shows blank and is not sent back", async () => {
    const mw = fakeMiddleware(routes(car({ carType: "B2", vehStat: "ZZ", currLoc: "NOPE", cameraCd: "Q", homeYrd: "CY", cumHrs: 120 })));
    renderScreen("VHVM03I"); await onScreen("VHVM03I");
    await find();
    expect(field<HTMLSelectElement>("Drop-down_List9").selectedOptions[0]?.textContent).toBe("");
    expect(field<HTMLSelectElement>("Drop-down_List13").selectedOptions[0]?.textContent).toBe("");
    expect(field<HTMLSelectElement>("Drop-down_List15").selectedOptions[0]?.textContent).toBe("");
    await userEvent.selectOptions(field<HTMLSelectElement>("Drop-down_List2"), "DY");
    await userEvent.click(button("Update"));
    await screen.findByText("Your Car Has Been Updated");
    expect(mw.calls("/api/v1/vehicle-maintenance/cars/1101/changes")[0].body).toEqual({ homeYrd: "DY" });
  });

  it("with the keyboard, Tab skips the empty drop-downs and Home Yard can be chosen", async () => {
    fakeMiddleware(routes(car({})));
    renderScreen("VHVM03I"); await onScreen("VHVM03I");
    await waitFor(() => expect(entries("Drop-down_List2")).toHaveLength(4));
    const seen = new Set<string>();
    for (let i = 0; i < 40; i++) { await userEvent.tab(); const w = document.activeElement?.getAttribute("data-w") ?? ""; if (w.startsWith("Drop-down")) seen.add(w); }
    expect([...seen]).toEqual(["Drop-down_List2"]);
  });
});

describe("Incident status history (old VHVM06I), drawn as the old screen", () => {
  const entry = (timestamp: string, previousStatus: string, newStatus: string) => ({ incident: "29990010", timestamp, date: "2026-11-10", time: "10:15:00",
    previousStatus, newStatus, yard: "", subLocation: "", pseudoConsist: "", moveReason: "", homeYard: "CY", function: "VHVM06", action: "", userGroup: "BRIGHTCO",
    dateLastUpdated: "", terminalLastUpdated: "", timeLastUpdated: "" });
  const routes = {
    "GET /api/v1/auth/csrf": () => ({ status: 204 }),
    "GET /api/v1/vehicle-maintenance/status-history/options": () => ({ body: { yards: ["CY"], statuses: ["OPN", "WIP"], moveReasons: ["M1"] } }),
    "GET /api/v1/vehicle-maintenance/status-history/29990010": () => ({ body: [entry("TS1", "", "OPN"), entry("TS2", "OPN", "WIP")] }),
  };

  it("lists on leaving the incident number, changes a picked entry and deletes one", async () => {
    const mw = fakeMiddleware({ ...routes,
      "POST /api/v1/vehicle-maintenance/status-history/29990010/changes": () => ({ body: { message: "Updated", entries: [entry("TS1", "", "OPN")] } }),
      "POST /api/v1/vehicle-maintenance/status-history/29990010/delete": () => ({ body: { message: "DELETED", entries: [] } }) });
    renderScreen("VHVM06I"); await onScreen("VHVM06I");
    await userEvent.type(field("Text6"), "29990010"); await userEvent.tab();
    await waitFor(() => expect(rowsOf("VAGen_Container_Details_DATA_ROW1")[1]?.[1]).toBe("TS2"));
    expect(button("Update")).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(screen.getByText("TS2"));
    await waitFor(() => expect(field("Text8")).toHaveValue("TS2"));
    expect(field("Text9")).toHaveValue("11-10-2026");
    expect(rowsOf("VAGen_Container_Details_DATA_ROW1")[1]?.[2]).toBe("11-10-2026");
    expect(button("Add")).toHaveAttribute("aria-disabled", "true");
    await userEvent.type(field("Text1"), "201");
    await userEvent.click(button("Update"));
    expect(await screen.findByText("Updated")).toBeInTheDocument();
    expect(mw.calls("/api/v1/vehicle-maintenance/status-history/29990010/changes")[0].body).toMatchObject({ timestamp: "TS2", date: "2026-11-10", pseudoConsist: "201", newStatus: "WIP" });
    await userEvent.click(screen.getByText("TS1"));
    await userEvent.click(button("Delete"));
    await waitFor(() => expect(mw.calls("/api/v1/vehicle-maintenance/status-history/29990010/delete")[0].body).toEqual({ timestamp: "TS1" }));
  });

  it("shows the old screen's checks", async () => {
    fakeMiddleware({ ...routes, "POST /api/v1/vehicle-maintenance/status-history/29990010": () => ({ status: 400, body: { detail: "You have entered an Invalid date" } }) });
    renderScreen("VHVM06I"); await onScreen("VHVM06I");
    await userEvent.type(field("Text6"), "29990010"); await userEvent.tab();
    await waitFor(() => expect(rowsOf("VAGen_Container_Details_DATA_ROW1")).toHaveLength(2));
    await userEvent.click(button("Add"));
    expect(await screen.findByText("You have entered an Invalid date")).toBeInTheDocument();
  });

  it("are the pages of the old screens", () => {
    for (const code of ["VHVM02I", "VHVM03I", "VHVM06I"]) expect(CLEAN_PAGES[code]).toBeDefined();
  });
});

import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { CLEAN_PAGES } from "@/features/screens/cleanPages";
import { fakeMiddleware } from "@/test/fetch";
import { button, field, onScreen, renderScreen, rowsOf } from "@/test/screens";

const OPTIONS = { stocks: [{ stock: "123456789", description: "TRUCK ASSY", text: "123456789 TRUCK ASSY" }] };
const ROW = { stockNo: "123456789", cmpntSerialNo: "SN1", carNo: "1101", homeYrd: "CY", dateAxle: "2020-01-02", serialStat: "ACT" };
const FORM = { form: { ...ROW, dateAxle: "01-02-2020" }, comments: "OLD", lists: { VHCF50B: [{ code: "CY", text: "CY" }, { code: "HY", text: "HY" }] }, warnings: [] };
const base = (extra = {}) => fakeMiddleware({ "GET /api/v1/auth/csrf": () => ({ status: 204 }),
  "GET /api/v1/tables-3/component-serials/options": () => ({ body: OPTIONS }),
  "GET /api/v1/tables-3/component-serials": () => ({ body: { rows: [ROW] } }), ...extra });
const listed = async () => {
  renderScreen("VHCF49I"); await onScreen("VHCF49I");
  await userEvent.click(button("List"));
  await waitFor(() => expect(rowsOf("VAGen_Container_Details1")[0]?.[1]).toBe("SN1"));
};

describe("component serials (old VHCF49I, VHCF50I, VHCF51I, VHCF52I), drawn as the old screens", () => {
  it("are the pages of all four old screens", () => {
    for (const code of ["VHCF49I", "VHCF50I", "VHCF51I", "VHCF52I"]) expect(CLEAN_PAGES[code]).toBeDefined();
  });

  it("lists with the criteria in the old columns and shows the old message", async () => {
    const mw = base({ "GET /api/v1/tables-3/component-serials": () => ({ body: { rows: [ROW], message: "MORE THAN 90 ROWS FOR SELECTED CRITERIA" } }) });
    renderScreen("VHCF49I"); await onScreen("VHCF49I");
    await waitFor(() => expect(field<HTMLSelectElement>("Drop-down_List1").options.length).toBe(2));
    await userEvent.selectOptions(field<HTMLSelectElement>("Drop-down_List1"), "2");
    await userEvent.type(field("Text3"), "1101");
    await userEvent.click(button("List"));
    await waitFor(() => expect(rowsOf("VAGen_Container_Details1")[0]?.slice(0, 3)).toEqual(["123456789", "SN1", "1101"]));
    expect(rowsOf("VAGen_Container_Details1")[0][21]).toBe("CY");                   // HomeYrd column
    expect(await screen.findByText("MORE THAN 90 ROWS FOR SELECTED CRITERIA")).toBeInTheDocument();
    expect(Object.fromEntries(mw.calls("/api/v1/tables-3/component-serials")[0].query)).toEqual({ car: "1101", stock: "123456789", serial: "" });
    expect(button("Delete")).toHaveAttribute("aria-disabled", "true");
  });

  it("shows ALL once in the Stock Number drop-down even when the backend's own list holds an ALL entry (any letter case)", async () => {
    base({ "GET /api/v1/tables-3/component-serials/options": () => ({ body: { stocks: [{ stock: "ALL", description: "", text: "ALL" }, ...OPTIONS.stocks, { stock: "all", description: "", text: "all" }] } }) });
    renderScreen("VHCF49I"); await onScreen("VHCF49I");
    await waitFor(() => expect(field<HTMLSelectElement>("Drop-down_List1").options.length).toBe(2));
    const labels = [...field<HTMLSelectElement>("Drop-down_List1").options].map(o => o.text.trim());
    expect(labels.filter(x => x.toUpperCase() === "ALL")).toHaveLength(1);
    await userEvent.selectOptions(field<HTMLSelectElement>("Drop-down_List1"), "2");
    await userEvent.click(button("List"));
    await waitFor(() => expect(rowsOf("VAGen_Container_Details1")[0]?.[1]).toBe("SN1"));   // the chosen stock is the real one, not shifted by the dropped ALL
  });

  it("Print stays on the list with a message: its old target VHCF36I was never migrated, so no dead 'Print' page opens", async () => {
    base();
    renderScreen("VHCF49I"); await onScreen("VHCF49I");
    await userEvent.click(button("Print"));
    expect(await screen.findByText(/VHCF36I\) was never migrated/)).toBeInTheDocument();
    expect(field<HTMLSelectElement>("Drop-down_List1")).toBeInTheDocument();      // still the list screen
    expect(screen.queryByText(/referenced by the code but not in the source/)).toBeNull();
  });

  it("opens with only Update and Delete off; View Details, Serial No Hrs and Serial Geo Data stay on (View Details asks for a row)", async () => {
    base();
    renderScreen("VHCF49I"); await onScreen("VHCF49I");
    await waitFor(() => expect(field<HTMLSelectElement>("Drop-down_List1").options.length).toBe(2));   // stocks from /options
    for (const c of ["Update", "Delete"]) expect(button(c)).toHaveAttribute("aria-disabled", "true");
    for (const c of ["View Details", "Serial No Hrs", "Serial Geo Data", "List", "Clear", "Return", "Print"]) expect(button(c), c).not.toHaveAttribute("aria-disabled", "true");
    await userEvent.click(button("View Details"));
    expect(await screen.findByText("PLEASE SELECT AN ROW")).toBeInTheDocument();
    await userEvent.click(button("List"));
    await userEvent.click(await screen.findByText("SN1"));
    expect(button("Update")).not.toHaveAttribute("aria-disabled", "true");
    expect(button("Delete")).toHaveAttribute("aria-disabled", "true");
  });

  it("Update opens the row's detail (VHCF50I): sends the row as listed, the edited form and the comments", async () => {
    const mw = base({ "POST /api/v1/tables-3/component-serials/form": () => ({ body: FORM }),
      "POST /api/v1/tables-3/component-serials/update": () => ({ body: { ok: true, message: "UPDATE SUCCESSFUL" } }) });
    await listed();
    await userEvent.click(screen.getByText("SN1"));
    await userEvent.click(button("Update"));
    await onScreen("VHCF50I");
    await waitFor(() => expect(field("Text8")).toHaveValue("01-02-2020"));
    expect(field("Text1")).toHaveAttribute("readonly");
    await userEvent.clear(field("Text8")); await userEvent.type(field("Text8"), "01-05-2020");
    await userEvent.selectOptions(field<HTMLSelectElement>("Drop-down_List1"), "2");   // HY
    await userEvent.click(button("Update"));
    expect(await screen.findByText("UPDATE SUCCESSFUL")).toBeInTheDocument();
    const body = mw.calls("/api/v1/tables-3/component-serials/update")[0].body as { original: Record<string, string>; form: Record<string, string>; comments: string };
    expect(body.original).toEqual(ROW);
    expect(body.form).toMatchObject({ dateAxle: "01-05-2020", homeYrd: "HY" });
    expect(body.comments).toBe("OLD");
  });

  it("View Details shows the row with every field off and Update off", async () => {
    base({ "POST /api/v1/tables-3/component-serials/form": () => ({ body: FORM }) });
    await listed();
    await userEvent.click(screen.getByText("SN1"));
    await userEvent.click(button("View Details"));
    await onScreen("VHCF50I");
    await waitFor(() => expect(field("Text8")).toHaveValue("01-02-2020"));
    expect(field("Text8")).toHaveAttribute("readonly");
    expect(button("Update")).toHaveAttribute("aria-disabled", "true");
  });

  it("shows a refused update's message", async () => {
    base({ "POST /api/v1/tables-3/component-serials/form": () => ({ body: FORM }),
      "POST /api/v1/tables-3/component-serials/update": () => ({ status: 422, body: { ok: false, message: "DATE AXLE NOT VALID", detail: "DATE AXLE NOT VALID" } }) });
    await listed();
    await userEvent.click(screen.getByText("SN1"));
    await userEvent.click(button("Update"));
    await onScreen("VHCF50I");
    await waitFor(() => expect(field("Text8")).toHaveValue("01-02-2020"));
    await userEvent.click(button("Update"));
    expect(await screen.findByText("DATE AXLE NOT VALID")).toBeInTheDocument();
  });

  it("Serial No Hrs with no row picked opens every serial's hours (VHCF51I), and updates one", async () => {
    const mw = base({
      "GET /api/v1/tables-3/serial-hours": () => ({ body: { rows: [{ stockNo: "123456789", cmpntSerialNo: "SN1", cmpntCumHrs: 1200, cmpntCumMin: 30, dateHrsPosted: "02-03-2024" }] } }),
      "POST /api/v1/tables-3/serial-hours/update": () => ({ body: { ok: true, message: "UPDATE SUCCESFUL" } }),
    });
    await listed();
    await userEvent.click(button("Serial No Hrs"));
    await onScreen("VHCF51I");
    await waitFor(() => expect(rowsOf("VAGen_Container_Details1")[0]?.[3]).toBe("1200"));
    expect(Object.fromEntries(mw.calls("/api/v1/tables-3/serial-hours")[0].query)).toEqual({ stock: "", serial: "" });
    await userEvent.click(screen.getByText("1200"));
    expect(field("Text3")).toHaveValue("SN1");
    await userEvent.clear(field("Text5")); await userEvent.type(field("Text5"), "1300");
    await userEvent.click(button("Update"));
    await waitFor(() => expect(mw.calls("/api/v1/tables-3/serial-hours/update")).toHaveLength(1));
    expect(await screen.findByText("UPDATE SUCCESFUL")).toBeInTheDocument();
    expect(mw.calls("/api/v1/tables-3/serial-hours/update")[0].body).toMatchObject({ stock: "123456789", serial: "SN1", cumulativeHours: 1300, cumulativeMinutes: 30, datePosted: "02-03-2024" });
  });

  it("Serial Geo Data for the row picked (VHCF52I) fills the fields from the row and updates it", async () => {
    const GEO = { stockNo: "123456789", cmpntSerialNo: "SN1", geoDataName: "WHEEL DIA", dateMeasured: "01-01-2025", timeMeasured: "10.00.00", measurement: "28.5",
      measuredBy: "JD", inspectorEmplNo: "1234", loc: "HY", posnCd: "A1", carNo: "1101" };
    const mw = base({ "GET /api/v1/tables-3/serial-geo-data": () => ({ body: { rows: [GEO], locations: ["CY", "HY"] } }),
      "POST /api/v1/tables-3/serial-geo-data/update": () => ({ body: { ok: true, message: "UPDATE SUCCESSFUL" } }) });
    await listed();
    await userEvent.click(screen.getByText("SN1"));
    await userEvent.click(button("Serial Geo Data"));
    await onScreen("VHCF52I");
    await waitFor(() => expect(rowsOf("VAGen_Container_Details1")[0]?.[2]).toBe("WHEEL DIA"));
    expect(Object.fromEntries(mw.calls("/api/v1/tables-3/serial-geo-data")[0].query)).toEqual({ stock: "123456789", serial: "SN1" });
    await userEvent.click(screen.getByText("WHEEL DIA"));
    expect(field("Text7")).toHaveValue("28.5");
    await userEvent.clear(field("Text7")); await userEvent.type(field("Text7"), "28.4");
    await userEvent.click(button("Update"));
    expect(await screen.findByText("UPDATE SUCCESSFUL")).toBeInTheDocument();
    expect(mw.calls("/api/v1/tables-3/serial-geo-data/update")[0].body).toMatchObject({ stock: "123456789", serial: "SN1", measurement: "28.4", location: "HY", car: "1101" });
  });
});

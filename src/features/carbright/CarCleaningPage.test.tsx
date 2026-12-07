import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { CLEAN_PAGES } from "@/features/screens/cleanPages";
import { fakeMiddleware } from "@/test/fetch";
import { button, field, onScreen, renderScreen, rowsOf } from "@/test/screens";

const YARDS = ["CY", "DY", "HY", "RY", "ALL"];
const PRINTERS = [{ description: "DUBLIN TMZ", vtam: "DUBLNHP1" }];
const LIST = { homeYard: "CY", option: "overdue", cleaningDate: "2026-08-15", overdueDate: "2026-05-15", count: 3, message: null,
  cars: [{ car: "1101", location: "CY01", status: "GO", trainIncident: "", lastThoroughClean: "2026-07-01" },
         { car: "1102", location: "CY02", status: "NO", trainIncident: "T", lastThoroughClean: "2026-06-01" },
         { car: "1103", location: "CY03", status: "GO", trainIncident: "", lastThoroughClean: "2026-05-01" }] };
const base = { "GET /api/v1/auth/csrf": () => ({ status: 204 }), "GET /api/v1/car-bright/home-yards": () => ({ body: YARDS }),
  "GET /api/v1/car-bright/printers": () => ({ body: PRINTERS }) };

describe("Car Thorough Cleaning Report (old VHCBR1I / VHCBR2I), drawn as the old screens", () => {
  it("lists the cars for a home yard and option, two cars per row as the old table", async () => {
    const mw = fakeMiddleware({ ...base, "GET /api/v1/car-bright/cleaning": () => ({ body: LIST }) });
    renderScreen("VHCBR1I"); await onScreen("VHCBR1I");
    await userEvent.selectOptions(field<HTMLSelectElement>("Drop-down_List1"), "2");
    await userEvent.click(screen.getByLabelText("Cleaning Over Due"));
    await userEvent.click(button("List"));
    await waitFor(() => expect(rowsOf("cntCarInfo")).toHaveLength(2));
    expect(rowsOf("cntCarInfo")[0]).toEqual(["1101", "CY01", "GO", "2026-07-01", "1102", "CY02", "NO T", "2026-06-01"]);
    expect(rowsOf("cntCarInfo")[1].slice(0, 2)).toEqual(["1103", "CY03"]);
    expect(Object.fromEntries(mw.calls("/api/v1/car-bright/cleaning")[0].query)).toEqual({ homeYard: "CY", option: "overdue" });
  });

  it("shows the old message when no car is found, and the middleware's error", async () => {
    let n = 0;
    fakeMiddleware({ ...base, "GET /api/v1/car-bright/cleaning": () => (n++ ? { status: 422, body: { detail: "Date car brit is not retrieved." } }
      : { body: { ...LIST, count: 0, cars: [], message: "No records found." } }) });
    renderScreen("VHCBR1I"); await onScreen("VHCBR1I");
    await userEvent.click(button("List"));
    expect(await screen.findByText("No records found.")).toBeInTheDocument();
    await userEvent.click(button("List"));
    expect(await screen.findByText("Date car brit is not retrieved.")).toBeInTheDocument();
  });

  it("Print asks for a valid home yard, then opens the printer window (VHCBR2I) which submits the report", async () => {
    const mw = fakeMiddleware({ ...base, "POST /api/v1/car-bright/cleaning/print": () => ({ body: { message: "The report is submitted" } }) });
    renderScreen("VHCBR1I"); await onScreen("VHCBR1I");
    await userEvent.click(button("Print"));
    expect(await screen.findByText("Please enter a valid home yard.")).toBeInTheDocument();
    await userEvent.selectOptions(field<HTMLSelectElement>("Drop-down_List1"), "3");
    await userEvent.click(button("Print"));
    await onScreen("VHCBR2I");
    await waitFor(() => expect(rowsOf("cntPrinterdet")[0]).toEqual(["DUBLIN TMZ", "DUBLNHP1"]));
    expect(button("Print")).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(screen.getByText("DUBLIN TMZ"));
    await userEvent.click(button("Print"));
    await waitFor(() => expect(mw.calls("/api/v1/car-bright/cleaning/print")).toHaveLength(1));
    expect(mw.calls("/api/v1/car-bright/cleaning/print")[0].body).toEqual({ homeYard: "DY", option: "last", printer: "DUBLNHP1" });
  });

  it("is the page of the old screens", () => { for (const c of ["VHCBR1I", "VHCBR2I"]) expect(CLEAN_PAGES[c]).toBeDefined(); });
});

describe("Home Yard list shows ALL once, first", () => {
  it("drops the ALL the middleware sends at the end and puts one first", async () => {
    fakeMiddleware(base);
    renderScreen("VHCBR1I"); await onScreen("VHCBR1I");
    const list = field<HTMLSelectElement>("Drop-down_List1");
    await waitFor(() => expect([...list.options].filter(o => o.value !== "0").map(o => o.text)).toEqual(["ALL", "CY", "DY", "HY", "RY"]));
    await userEvent.selectOptions(list, "1");
    expect(list.value).toBe("1");
    expect(list.selectedOptions[0].text).toBe("ALL");
  });

  it("nothing chosen yet shows a blank stand-in, not a copy of a yard of the list: ALL (and every yard) appears once in the opened list", async () => {
    fakeMiddleware(base);
    renderScreen("VHCBR1I"); await onScreen("VHCBR1I");
    const list = field<HTMLSelectElement>("Drop-down_List1");
    await waitFor(() => expect(list.options.length).toBeGreaterThan(2));
    const texts = [...list.options].map(o => o.text.trim());
    expect(texts).toEqual(["", "ALL", "CY", "DY", "HY", "RY"]);
    expect(list.value).toBe("0");                                          // still "nothing chosen"
    await userEvent.selectOptions(list, "1");
    expect([...list.options].map(o => o.text.trim())).toEqual(["ALL", "CY", "DY", "HY", "RY"]);
    expect(list.selectedOptions[0].text.trim()).toBe("ALL");
  });

  const yardList = () => [...field<HTMLSelectElement>("Drop-down_List1").options].filter(o => o.value !== "0").map(o => o.text);

  it("item 1 is ALL and the middleware gets ALL, item 5 is RY (the number maps to the right yard)", async () => {
    const mw = fakeMiddleware({ ...base, "GET /api/v1/car-bright/cleaning": () => ({ body: { ...LIST, cars: [] } }) });
    renderScreen("VHCBR1I"); await onScreen("VHCBR1I");
    await waitFor(() => expect(yardList()).toEqual(["ALL", "CY", "DY", "HY", "RY"]));
    await userEvent.selectOptions(field<HTMLSelectElement>("Drop-down_List1"), "1");
    await userEvent.click(button("List"));
    await waitFor(() => expect(mw.calls("/api/v1/car-bright/cleaning")).toHaveLength(1));
    expect(Object.fromEntries(mw.calls("/api/v1/car-bright/cleaning")[0].query).homeYard).toBe("ALL");
    await userEvent.selectOptions(field<HTMLSelectElement>("Drop-down_List1"), "5");
    await userEvent.click(button("List"));
    await waitFor(() => expect(mw.calls("/api/v1/car-bright/cleaning")).toHaveLength(2));
    expect(Object.fromEntries(mw.calls("/api/v1/car-bright/cleaning")[1].query).homeYard).toBe("RY");
  });

  it("ALL is a valid yard for Print and reaches the printer window and the print request as ALL", async () => {
    const mw = fakeMiddleware({ ...base, "POST /api/v1/car-bright/cleaning/print": () => ({ body: { message: "ok" } }) });
    renderScreen("VHCBR1I"); await onScreen("VHCBR1I");
    await waitFor(() => expect(yardList()).toHaveLength(5));
    await userEvent.selectOptions(field<HTMLSelectElement>("Drop-down_List1"), "1");
    await userEvent.click(button("Print"));
    await onScreen("VHCBR2I");
    await waitFor(() => expect(rowsOf("cntPrinterdet")).toHaveLength(1));
    await userEvent.click(screen.getByText("DUBLIN TMZ"));
    await userEvent.click(button("Print"));
    await waitFor(() => expect(mw.calls("/api/v1/car-bright/cleaning/print")).toHaveLength(1));
    expect(mw.calls("/api/v1/car-bright/cleaning/print")[0].body).toEqual({ homeYard: "ALL", option: "last", printer: "DUBLNHP1" });
  });

  it("Clear empties the choice (placeholder again) and Print then asks for a home yard", async () => {
    fakeMiddleware(base);
    renderScreen("VHCBR1I"); await onScreen("VHCBR1I");
    await waitFor(() => expect(yardList()).toHaveLength(5));
    await userEvent.selectOptions(field<HTMLSelectElement>("Drop-down_List1"), "3");
    await userEvent.click(button("Clear"));
    expect(field<HTMLSelectElement>("Drop-down_List1").value).toBe("0");
    await userEvent.click(button("Print"));
    expect(await screen.findByText("Please enter a valid home yard.")).toBeInTheDocument();
  });

  it("with an empty or failed home-yards answer the fallback list still has ALL once, first, and works", async () => {
    fakeMiddleware({ ...base, "GET /api/v1/car-bright/home-yards": () => ({ body: [] }) });
    renderScreen("VHCBR1I"); await onScreen("VHCBR1I");
    expect(yardList()).toEqual(["ALL", "CY", "DY", "HY", "RY"]);
    await userEvent.selectOptions(field<HTMLSelectElement>("Drop-down_List1"), "1");
    await userEvent.click(button("Print"));
    await onScreen("VHCBR2I");
  });

  it("the home-yard check follows the list the middleware sent (a yard not in it is not valid)", async () => {
    fakeMiddleware({ ...base, "GET /api/v1/car-bright/home-yards": () => ({ body: ["All", "ZZ", "CY"] }) });
    renderScreen("VHCBR1I"); await onScreen("VHCBR1I");
    await waitFor(() => expect(yardList()).toEqual(["ALL", "ZZ", "CY"]));
    await userEvent.selectOptions(field<HTMLSelectElement>("Drop-down_List1"), "2");
    await userEvent.click(button("Print"));
    await onScreen("VHCBR2I");
  });
});

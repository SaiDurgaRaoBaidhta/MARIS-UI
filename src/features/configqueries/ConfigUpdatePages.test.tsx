import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { CLEAN_PAGES } from "@/features/screens/cleanPages";
import { fakeMiddleware } from "@/test/fetch";
import { button, field, onScreen, renderScreen } from "@/test/screens";

const csrf = { "GET /api/v1/auth/csrf": () => ({ status: 204 }) };
const PARTS = [
  { key: "axle1", name: "AXLE1", serial: "AX1", highlighted: false }, { key: "axle2", name: "AXLE2", serial: "", highlighted: false },
];
const TRUCK = { message: "", car: "1101", dateRebuilt: "2020-05-06", status: "REBUILT", location: "HY", comments: "OLD", components: PARTS,
  axleParts: [{ key: "wheel1", name: "W1", serial: "WH1" }, { key: "gearBox2", name: "", serial: "GB2" }], updatable: true, notices: [] };
const TRUCK_OPTIONS = { stocks: [{ stock: "17-35-88520", description: "TRUCK X" }], statuses: ["REPAIR", "REBUILT", "WHEELSCUT"], locations: ["CY", "HY"], notices: [] };

describe("config tracking screens that write (old VHCF21I, VHCF37I, VHCF35I, VHCF06I), drawn as the old screens", () => {
  it("are the pages of the old screens", () => {
    for (const code of ["VHCF21I", "VHCF37I", "VHCF35I", "VHCF06I"]) expect(CLEAN_PAGES[code]).toBeDefined();
  });

  it("VHCF21I adds a serial with the chosen type and stock, and shows the old message", async () => {
    const mw = fakeMiddleware({ ...csrf,
      "GET /api/v1/config-queries/serial-add/options": () => ({ body: { componentTypes: ["AXLE", "GEAR BOX"], actions: ["ADD"], date: "11-16-2026", notices: [] } }),
      "GET /api/v1/config-queries/serial-add/stocks": () => ({ body: { stocks: ["12-34-56789"], notices: [] } }),
      "POST /api/v1/config-queries/serial-add": () => ({ body: { added: true, message: "THE COMPONENT ACTION WAS SUCCESSFULLY PERFORMED", notices: [] } }),
    });
    renderScreen("VHCF21I"); await onScreen("VHCF21I");
    await waitFor(() => expect(field("Text2")).toHaveValue("11-16-2026"));
    await userEvent.selectOptions(field<HTMLSelectElement>("Drop-down_List1"), "1");
    await waitFor(() => expect(field<HTMLSelectElement>("Drop-down_List2").options.length).toBeGreaterThan(0));
    expect(mw.calls("/api/v1/config-queries/serial-add/stocks")[0].query.get("componentType")).toBe("AXLE");
    await userEvent.selectOptions(field<HTMLSelectElement>("Drop-down_List2"), "1");
    await userEvent.type(field("Text3"), "SN9");
    await userEvent.click(button("Update"));
    expect(await screen.findByText("THE COMPONENT ACTION WAS SUCCESSFULLY PERFORMED")).toBeInTheDocument();
    expect(mw.calls("/api/v1/config-queries/serial-add").at(-1)?.body).toEqual({ componentType: "AXLE", stock: "12-34-56789", serial: "SN9", date: "11-16-2026" });
  });

  it("VHCF35I builds a truck: new serials typed and parts taken off go to the build", async () => {
    const mw = fakeMiddleware({ ...csrf,
      "GET /api/v1/config-queries/trucks/options": () => ({ body: TRUCK_OPTIONS }),
      "GET /api/v1/config-queries/trucks": () => ({ body: TRUCK }),
      "POST /api/v1/config-queries/trucks/build": () => ({ body: { ...TRUCK, message: "ALL COMPONENTS WERE ADDED CORRECTLY", updatable: false } }),
    });
    renderScreen("VHCF35I"); await onScreen("VHCF35I");
    expect(button("Update")).toHaveAttribute("aria-disabled", "true");
    await waitFor(() => expect([...field<HTMLSelectElement>("Drop-down_List1").options].map(o => o.textContent)).toContain("17-35-88520 TRUCK X"));
    await userEvent.selectOptions(field<HTMLSelectElement>("Drop-down_List1"), "1");
    await userEvent.type(field("Text1"), "TRK1");
    await userEvent.click(button("Retrieve"));
    await waitFor(() => expect(field("Text2")).toHaveValue("AX1"));
    expect(field("Text19")).toHaveValue("1101");
    expect(field("Text8")).toHaveValue("WH1");
    expect(field("Text17")).toHaveValue("GB2");
    expect(Object.fromEntries(mw.calls("/api/v1/config-queries/trucks")[0].query)).toEqual({ stock: "17-35-88520", serial: "TRK1", forBuild: "true" });
    await userEvent.type(field("Text3"), "NEW2");
    await userEvent.click(button("AXLE1"));
    await userEvent.click(button("Update"));
    expect(await screen.findByText("ALL COMPONENTS WERE ADDED CORRECTLY")).toBeInTheDocument();
    expect(mw.calls("/api/v1/config-queries/trucks/build").at(-1)?.body).toMatchObject({ stock: "17-35-88520", serial: "TRK1", components: { axle2: "NEW2" }, takeOff: ["axle1"] });
  });

  it("VHCF37I shows a truck read-only, with the inquiry flag", async () => {
    const mw = fakeMiddleware({ ...csrf,
      "GET /api/v1/config-queries/trucks/options": () => ({ body: TRUCK_OPTIONS }),
      "GET /api/v1/config-queries/trucks": () => ({ body: TRUCK }),
    });
    renderScreen("VHCF37I"); await onScreen("VHCF37I");
    await waitFor(() => expect([...field<HTMLSelectElement>("Drop-down_List1").options].map(o => o.textContent)).toContain("17-35-88520 TRUCK X"));
    await userEvent.selectOptions(field<HTMLSelectElement>("Drop-down_List1"), "1");
    await userEvent.type(field("Text1"), "TRK1");
    await userEvent.click(button("Retrieve"));
    await waitFor(() => expect(field("Text2")).toHaveValue("AX1"));
    expect(field("Text811")).toHaveValue("WH1");
    expect(field<HTMLTextAreaElement>("mleNarrative1")).toHaveValue("OLD");
    expect(mw.calls("/api/v1/config-queries/trucks")[0].query.get("forBuild")).toBe("false");
    expect(screen.queryByRole("button", { name: "Update" })).toBeNull();
  });

  it("VHCF06I lists an axle and updates it with the changed values, Update only when MARIS enables it", async () => {
    const values = { axleSerial: "AX1", axleStatus: "STO", car: "", homeYard: "HY", axleRebuiltDate: "03-04-2019" };
    const mw = fakeMiddleware({ ...csrf,
      "GET /api/v1/config-queries/axles": () => ({ body: { message: "", values, checkable: ["axleDateUpdate"], updatable: true, notices: [] } }),
      "POST /api/v1/config-queries/axles/update": () => ({ body: { message: "UPDATED", values, checkable: [], updatable: false, notices: [] } }),
    });
    renderScreen("VHCF06I"); await onScreen("VHCF06I");
    expect(button("Update")).toHaveAttribute("aria-disabled", "true");
    await userEvent.type(field("Text1"), "AX1");
    await userEvent.click(button("List"));
    await waitFor(() => expect(field("Text22")).toHaveValue("03-04-2019"));
    expect(field("Text9")).toHaveValue("STO");
    expect(Object.fromEntries(mw.calls("/api/v1/config-queries/axles")[0].query)).toEqual({ kind: "axle", serial: "AX1" });
    await userEvent.clear(field("Text22")); await userEvent.type(field("Text22"), "11-01-2025");
    await userEvent.click(button("Update"));
    expect(await screen.findByText("UPDATED")).toBeInTheDocument();
    expect(mw.calls("/api/v1/config-queries/axles/update").at(-1)?.body).toEqual({ kind: "axle", serial: "AX1", values: { axleRebuiltDate: "11-01-2025" }, checks: [] });
  });
});

import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { CLEAN_PAGES } from "@/features/screens/cleanPages";
import { fakeMiddleware } from "@/test/fetch";
import { button, field, onScreen, renderScreen } from "@/test/screens";

const routes = (extra = {}) => fakeMiddleware({ "GET /api/v1/yard-reports/pseudo-train-move/yards": () => ({ body: ["CY", "RY", "HY"] }),
  "GET /api/v1/auth/csrf": () => ({ status: 204 }), ...extra });

describe("move a pseudo train to another yard (old VHIC03I), drawn as the old screen", () => {
  it("refuses the same yard as VHIC03IS-MOVE did, then moves the passed cars to the chosen yard", async () => {
    const mw = routes({ "POST /api/v1/yard-reports/pseudo-train-move": () => ({ body: { moved: true, message: "Cars are successfully moved from CY, to RY" } }) });
    renderScreen("VHIC03I?fromYrdTrkgYrd=CY&fromPosnNo=3&toPosnNo=5"); await onScreen("VHIC03I");
    await waitFor(() => expect(field<HTMLSelectElement>("Drop-down_List1").options.length).toBeGreaterThan(1));
    await userEvent.selectOptions(field<HTMLSelectElement>("Drop-down_List1"), "1");          // CY: the same yard
    await userEvent.click(button("Move"));
    expect(await screen.findByText(/can not be moved from the same yard/)).toBeInTheDocument();
    await userEvent.selectOptions(field<HTMLSelectElement>("Drop-down_List1"), "2");          // RY
    await userEvent.click(button("Move"));
    expect(await screen.findByText("Cars are successfully moved from CY, to RY")).toBeInTheDocument();
    expect(mw.calls("/api/v1/yard-reports/pseudo-train-move")[0].body).toEqual({ fromYard: "CY", fromPosition: 3, toPosition: 5, toYard: "RY" });
  });

  it("is the page of the old screens", () => {
    for (const code of ["VHIC03I", "VHYT53I", "VHSW01I"]) expect(CLEAN_PAGES[code]).toBeDefined();
  });
});

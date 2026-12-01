import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { CLEAN_PAGES } from "@/features/screens/cleanPages";
import { fakeMiddleware } from "@/test/fetch";
import { field, onScreen, renderScreen, rowsOf } from "@/test/screens";

/** the screen's Search / Clear buttons have no caption (icons): press them by their EGL name */
const press = (w: string) => userEvent.click(document.querySelector<HTMLElement>(`.frame [data-w="${w}"]`)!);
const base = { "GET /api/v1/auth/csrf": () => ({ status: 204 }) };

describe("Search Stock No Table (old WS17I), drawn as the old screen", () => {
  it("searches by the description (WS17A05) and lists Dept Cd / Stock No / Stock Description", async () => {
    const mw = fakeMiddleware({ ...base, "GET /api/v1/wayside/stock-numbers": () => ({ body: { count: 1, message: null,
      stockNumbers: [{ dept: "E", stockNo: "123456789", description: "BRAKE SHOE" }] } }) });
    renderScreen("WS17I"); await onScreen("WS17I");
    expect(field("Text1")).toHaveAttribute("maxLength", "10");
    await userEvent.type(field("Text1"), "BRAKE");
    await press("Search");
    await waitFor(() => expect(rowsOf("Hpt_Container_Details_View1")[0]).toEqual(["E", "123456789", "BRAKE SHOE"]));
    expect(mw.calls("/api/v1/wayside/stock-numbers")[0].query.get("description")).toBe("BRAKE");
  });

  it("shows MARIS's message when nothing is found, and the middleware's error", async () => {
    let n = 0;
    fakeMiddleware({ ...base, "GET /api/v1/wayside/stock-numbers": () => (n++ ? { status: 422, body: { detail: "STOCK Is Not Found" } }
      : { body: { count: 0, stockNumbers: [], message: "STOCK NO Is Not Found" } }) });
    renderScreen("WS17I"); await onScreen("WS17I");
    await press("Search");
    expect(await screen.findByText("STOCK NO Is Not Found")).toBeInTheDocument();
    await press("Search");
    expect(await screen.findByText("STOCK Is Not Found")).toBeInTheDocument();
  });

  it("Clear empties the description and the list", async () => {
    fakeMiddleware({ ...base, "GET /api/v1/wayside/stock-numbers": () => ({ body: { count: 1, message: null, stockNumbers: [{ dept: "E", stockNo: "1", description: "X" }] } }) });
    renderScreen("WS17I"); await onScreen("WS17I");
    await userEvent.type(field("Text1"), "X");
    await press("Search");
    await waitFor(() => expect(rowsOf("Hpt_Container_Details_View1")).toHaveLength(1));
    await press("Clear");
    expect(field("Text1")).toHaveValue("");
    expect(rowsOf("Hpt_Container_Details_View1")).toHaveLength(0);
  });

  it("is the page of the old screen", () => { expect(CLEAN_PAGES.WS17I).toBeDefined(); });
});

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { CLEAN_PAGES } from "@/features/screens/cleanPages";
import { AppProvider } from "@/shared/lib/app-state";
import { fakeMiddleware } from "@/test/fetch";
import { button, field, onScreen } from "@/test/screens";
import { NarrativePage } from "./NarrativePage";

const narr = (row: number) => ({ text: `LINE ${row}`, date: "2026-11-01", time: "10.00.00", userGroup: "WAYSIDE", row, maxRows: 3, hasPrev: row > 1, hasNext: row < 3 });
const base = { "GET /api/v1/auth/csrf": () => ({ status: 204 }), "GET /api/v1/wayside/narratives/latest": () => ({ body: narr(3) }),
  "GET /api/v1/wayside/narratives/step": (r: { query: URLSearchParams }) => ({ body: narr(Number(r.query.get("row")) - 1) }) };
const open = async (context: Record<string, string>) => {
  render(<AppProvider><div data-page="WS13I"><NarrativePage context={context} /></div></AppProvider>);
  await onScreen("WS13I");
};

describe("Add Narrative (old WS13I), drawn as the old screen", () => {
  it("shows the latest narrative of the incident promoted and steps back with Prv", async () => {
    const mw = fakeMiddleware(base);
    await open({ incident: "29990010" });
    await waitFor(() => expect(field<HTMLTextAreaElement>("mleCurrentNarrative")).toHaveValue("LINE 3"));
    expect(button("Nxt")).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(button("Prv"));
    await waitFor(() => expect(field<HTMLTextAreaElement>("mleCurrentNarrative")).toHaveValue("LINE 2"));
    expect(Object.fromEntries(mw.calls("/api/v1/wayside/narratives/step")[0].query)).toEqual({ incident: "29990010", direction: "prev", row: "3", maxRows: "3" });
  });

  it("Add Narrative adds the text typed for the context promoted", async () => {
    const mw = fakeMiddleware({ ...base, "POST /api/v1/wayside/narratives": () => ({ body: { ...narr(3), row: 4, maxRows: 4, text: "CHECKED" } }) });
    await open({ incident: "29990010", repairDoc: "2" });
    await userEvent.type(field<HTMLTextAreaElement>("mleNewNarrative"), "CHECKED");
    await userEvent.click(button("Add Narrative"));
    await waitFor(() => expect(field<HTMLTextAreaElement>("mleCurrentNarrative")).toHaveValue("CHECKED"));
    expect(mw.calls("/api/v1/wayside/narratives")[0].body).toEqual({ incident: "29990010", repairDoc: 2, text: "CHECKED" });
    expect(field<HTMLTextAreaElement>("mleNewNarrative")).toHaveValue("");
  });

  it("shows the middleware's error", async () => {
    fakeMiddleware({ ...base, "GET /api/v1/wayside/narratives/latest": () => ({ status: 400, body: { detail: "INCIDENT NOT FOUND" } }) });
    await open({ incident: "1" });
    expect(await screen.findByText("INCIDENT NOT FOUND")).toBeInTheDocument();
  });

  it("is the page of the old screen", () => { expect(CLEAN_PAGES.WS13I).toBeDefined(); });
});

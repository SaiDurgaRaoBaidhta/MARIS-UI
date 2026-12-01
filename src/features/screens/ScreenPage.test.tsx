import { render, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AppProvider } from "@/shared/lib/app-state";
import { fakeMiddleware } from "@/test/fetch";
import { ScreenPage } from "./ScreenPage";

describe("ScreenPage routing", () => {
  it("opens a screen rebuilt on the clean API as its new page, not through the screen engine", async () => {
    const mw = fakeMiddleware({ "GET /api/v1/ics/options": () => ({ body: { revenueDate: "2026-11-12", printers: [], yards: [], locations: [], messageCodes: [], warnings: [] } }) });
    render(<AppProvider><ScreenPage screenKey="egl:VHIC30I" label="ICS Reports" /></AppProvider>);
    // the old screen's own layout, with the revenue date in its EGL field (Text3) as the old screen shows it (MM-DD-YYYY)
    await waitFor(() => expect(document.querySelector('.frame [name="Text3"]')).toHaveValue("11-12-2026"), { timeout: 5000 });
    expect(mw.calls("/api/v1/ui/open")).toHaveLength(0);
  });
});

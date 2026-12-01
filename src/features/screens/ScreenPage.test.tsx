import { fireEvent, render, waitFor } from "@testing-library/react";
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

  it("a pinch zooms the screen in whole 10 % steps (the head's %), never an in-between value, and cancels the browser's page zoom", async () => {
    fakeMiddleware({ "GET /api/v1/ics/options": () => ({ body: { revenueDate: "2026-11-12", printers: [], yards: [], locations: [], messageCodes: [], warnings: [] } }) });
    render(<AppProvider><ScreenPage screenKey="egl:VHIC30I" label="ICS Reports" /></AppProvider>);
    await waitFor(() => expect(document.querySelector(".frame")).not.toBeNull(), { timeout: 5000 });
    const frame = document.querySelector(".frame") as HTMLElement, pct = () => document.querySelector(".wv-zoom b")!.textContent;
    expect(pct()).toBe("100%");
    expect(fireEvent.wheel(frame, { deltaY: -100 })).toBe(true);                        // plain wheel: left alone
    expect(pct()).toBe("100%");
    expect(fireEvent.wheel(frame, { ctrlKey: true, deltaY: -40 })).toBe(false);          // pinch out: the browser's zoom is cancelled
    await waitFor(() => expect(pct()).toBe("110%"));
    fireEvent.wheel(frame, { ctrlKey: true, deltaY: 40 }); fireEvent.wheel(frame, { ctrlKey: true, deltaY: 40 });
    await waitFor(() => expect(pct()).toBe("90%"));                                      // two steps in: 110 -> 100 -> 90
    fireEvent.click(document.querySelector('.wv-zoom [data-z="zi"]')!);                  // the + button agrees with the pinch
    await waitFor(() => expect(pct()).toBe("100%"));
  });
});

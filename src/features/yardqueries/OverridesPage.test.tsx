import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { fakeMiddleware } from "@/test/fetch";
import { button, field, onScreen, renderScreen, rowsOf } from "@/test/screens";

const STATE = {
  yard: "CY", revenueDate: "11-15-2026", schedule: "WD", message: "Enter Make / Break OR Enter Single Car Override Request",
  times: { amMakeFrom: ["05:00:00", "06:00:00"], amMakeTo: ["05:00:00", "06:00:00"], amBreakFrom: [], amBreakTo: [], pmMakeFrom: [], pmMakeTo: [], pmBreakFrom: [], pmBreakTo: [] },
  statuses: { "ALL-STAT": "", "AM-MAKE-STAT": "Scheduled", "AM-BREAK-STAT": "", "PM-MAKE-STAT": "", "PM-BREAK-STAT": "" },
  trains: ["201", "305"], singleTrains: [{ train: "201", arrival: "09:10:00", breakScheduled: "Y", breakCancelled: "N", makeScheduled: "N", makeCancelled: "Y" }],
};
const toggle = (name: string) => document.querySelector<HTMLInputElement>(`.frame [data-w="${name}"] input`)!;

describe("make / break overrides (old VHYT34I), drawn as the old screen", () => {
  it("opens the window for the yard, saves an AM make cancel between two times and shows the message", async () => {
    const mw = fakeMiddleware({
      "POST /api/v1/yard-queries/make-break-overrides/window": () => ({ body: STATE }),
      "POST /api/v1/yard-queries/make-break-overrides": () => ({ body: { ...STATE, message: "The Make/Break Overrides You Requested Were Added" } }),
      "POST /api/v1/yard-queries/make-break-overrides/train": () => ({ body: { train: "201", arrivals: ["09:10:00"], scheduledFor: "" } }),
      "GET /api/v1/auth/csrf": () => ({ status: 204 }),
    });
    renderScreen("VHYT34I?yrdTrkgYrd=CY"); await onScreen("VHYT34I");
    await waitFor(() => expect(field("Text5")).toHaveValue("11-15-2026"));
    expect(mw.calls("/api/v1/yard-queries/make-break-overrides/window")[0].body).toMatchObject({ yard: "CY" });
    expect(field("Text4")).toHaveValue("CY");
    expect(field("Text311")).toHaveValue("Scheduled");
    expect(rowsOf("VAGen_Container_Details_DATA_ROW")[0]).toEqual(["201", "09:10:00", "Y", "N", "N", "Y"]);
    await userEvent.selectOptions(field<HTMLSelectElement>("Drop-down_List31"), "1");
    await userEvent.selectOptions(field<HTMLSelectElement>("Drop-down_List41"), "2");
    expect(button("Make/Break Overrides")).toHaveAttribute("aria-disabled", "true");
    await waitFor(() => expect(toggle("Toggle_Button12")).toBeTruthy());
    await userEvent.click(toggle("Toggle_Button12"));
    await userEvent.click(button("Make/Break Overrides"));
    expect(await screen.findByText("The Make/Break Overrides You Requested Were Added")).toBeInTheDocument();
    expect(mw.calls("/api/v1/yard-queries/make-break-overrides")[0].body).toMatchObject({ yard: "CY", date: "11-15-2026",
      overrides: { times: { amMakeFrom: "05:00:00", amMakeTo: "06:00:00" }, boxes: { amMakeCancel: true } } });
    await waitFor(() => expect(field("Text5")).toHaveValue("11-15-2026"));
    await userEvent.selectOptions(field<HTMLSelectElement>("Drop-down_List211"), "1");
    await waitFor(() => expect(mw.calls("/api/v1/yard-queries/make-break-overrides/train")[0].body).toMatchObject({ train: "201" }));
  });
});

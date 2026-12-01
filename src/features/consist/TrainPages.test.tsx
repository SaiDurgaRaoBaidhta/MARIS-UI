import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { fakeMiddleware } from "@/test/fetch";
import { button, field, onScreen, renderScreen } from "@/test/screens";

const csrf = { "GET /api/v1/auth/csrf": () => ({ status: 204 }) };

describe("lay-up train (old VHLT01I), drawn as the old screen", () => {
  const routes = (train: object, extra = {}) => fakeMiddleware({
    ...csrf,
    "GET /api/v1/consist/lay-up/options": () => ({ body: { yards: ["CY", "HY"], yard: "HY", time: "2350", revenueDate: "2026-11-14" } }),
    "GET /api/v1/consist/lay-up/tracks": () => ({ body: ["T-10", "T-11"] }),
    "GET /api/v1/consist/lay-up/trains/201": () => ({ body: train }),
    ...extra,
  });

  it("keeps Lay-up Train disabled and shows the old message for a train that cannot be laid up", async () => {
    routes({ consist: "201", layUp: false, pseudoConsist: "", message: "Consist not In Service" });
    renderScreen("VHLT01I"); await onScreen("VHLT01I");
    await userEvent.type(field("Text1"), "201");
    await userEvent.tab();
    expect(await screen.findByText("Consist not In Service")).toBeInTheDocument();
    expect(button("Lay-up Train")).toHaveAttribute("aria-disabled", "true");
  });

  it("proposes the user's yard and time, and lays up the train with the chosen track", async () => {
    const mw = routes({ consist: "201", layUp: true, pseudoConsist: "P01", message: "" },
      { "POST /api/v1/consist/lay-up": () => ({ body: { message: "TRAIN 201 SUCCESSFULLY LAYUP TO HY" } }) });
    renderScreen("VHLT01I"); await onScreen("VHLT01I");
    await waitFor(() => expect(field("Text2")).toHaveValue("2350"));
    await waitFor(() => expect(field<HTMLSelectElement>("Drop-down_List11").options.length).toBeGreaterThan(1));
    await userEvent.type(field("Text1"), "201");
    await userEvent.tab();
    await waitFor(() => expect(field("Text11")).toHaveValue("P01"));
    await userEvent.selectOptions(field<HTMLSelectElement>("Drop-down_List11"), "1");
    await userEvent.click(button("Lay-up Train"));
    expect(await screen.findByText("TRAIN 201 SUCCESSFULLY LAYUP TO HY")).toBeInTheDocument();
    expect(mw.calls("/api/v1/consist/lay-up")[0].body).toEqual({ yard: "HY", track: "T-10", consist: "201", time: "2350" });
  });
});

describe("reconfigure train (old VHTR01I / VHTR02I)", () => {
  const STATE = { cars: ["1101<", "1102", "1103", "1104>"], left: { consist: "201", cars: ["1101<", "1102"] }, right: { consist: "P02", cars: ["1103", "1104>"] },
    newPseudo: "", reconfigure: true, split: true, pseudoEnabled: false, message: "" };

  it("sends the steps, opens VHTR02I on Reconfigure and reconfigures on its Yes", async () => {
    const mw = fakeMiddleware({
      ...csrf,
      "GET /api/v1/consist/reconfigure/options": () => ({ body: { yards: ["HY"], time: "2350", splitPositions: [3, 4] } }),
      "POST /api/v1/consist/reconfigure/state": () => ({ body: STATE }),
      "POST /api/v1/consist/reconfigure": req => ({ body: (req.body as { confirmed: boolean }).confirmed
        ? { message: "TRAIN 201 SUCCESSFULLY RE-CONFIGURATION" } : { message: "", question: "Verify reconfiguration is correct" } }),
    });
    renderScreen("VHTR01I"); await onScreen("VHTR01I");
    await userEvent.type(field("Text1"), "201");
    await userEvent.tab();
    await waitFor(() => expect(field("txtLeftCon1")).toHaveValue("1101<"));
    await userEvent.click(document.querySelector<HTMLElement>('[data-w="pbtSplitButton3"]')!);
    await waitFor(() => expect(mw.calls("/api/v1/consist/reconfigure/state").length).toBeGreaterThanOrEqual(2));
    expect(mw.calls("/api/v1/consist/reconfigure/state").at(-1)?.body).toEqual({ action: 2, consist: "201", splits: [3] });
    expect(field("txtLeftCon1111")).toHaveValue("1103");
    await userEvent.click(button("Reconfigure"));
    await onScreen("VHTR02I");
    await userEvent.click(button("Yes"));
    await onScreen("VHTR01I");
    expect(await screen.findByText("TRAIN 201 SUCCESSFULLY RE-CONFIGURATION")).toBeInTheDocument();
    const sent = mw.calls("/api/v1/consist/reconfigure");
    expect(sent.at(-1)?.body).toMatchObject({ confirmed: true, steps: { consist: "201", splits: [3] }, time: "2350" });
  });
});

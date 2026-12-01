import { waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { fakeMiddleware } from "@/test/fetch";
import { onScreen, renderScreen } from "@/test/screens";

const square = (name: string) => document.querySelector<HTMLElement>(`.frame [data-w="${name}"]`)!;

describe("BART system wide map (old VHSW01I), drawn as the old screen", () => {
  it("marks the places with cars with T; a place opens its track window (VHYT08I) for yard SW", async () => {
    fakeMiddleware({ "GET /api/v1/yard-reports/system-wide": () => ({ body: { yard: "SW", locations: [{ location: "OKS", cars: ["1101"] }, { location: "M90", cars: [] }] } }),
      "GET /api/v1/yard-tracking/tracks/SW/OKS": () => ({ status: 404, body: {} }) });
    renderScreen("VHSW01I"); await onScreen("VHSW01I");
    await waitFor(() => expect(square("Push_Button4141")).toHaveTextContent("T"));
    expect(square("Push_Button4143")).not.toHaveTextContent("T");
    await userEvent.click(square("Push_Button4141"));
    await waitFor(() => expect(document.querySelector('[data-page="VHYT08I"]')).not.toBeNull());
  });
});

/* The "Reports" entry of each yard on the Vehicle Yard Tracking menus (Update and Inquiry) opens that yard's Yard Tracking Report
 * Menu (VHYTM3I) with the yard the old VHYTM1I passes it (VHYTM1I-REPORT-xx: HY, DY, SVB, RY, CY, SW, DPX, PBX, MBX). */
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useEffect } from "react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { ScreenPage } from "@/features/screens/ScreenPage";
import { AppProvider, useApp } from "@/shared/lib/app-state";
import { fakeMiddleware } from "@/test/fetch";

const FILES = import.meta.glob<string>("../../../public/screens/{yardmenu,egl_VHYTM1I,egl_VHYTM2I}.json", { query: "?raw", import: "default", eager: true });
type Menu = { name: string; list: { label: string; to: { kind: string; key?: string } | null }[] }[];
const menuOf = (file: string): Menu => JSON.parse(FILES[`../../../public/screens/${file}.json`]).menu;

const YARDS: Record<string, string> = {
  "Hayward Yard": "HY", "Daly City Yard": "DY", "Berryessa Station": "SVB", "Richmond Yard": "RY", "Concord Yard": "CY", "System Wide": "SW",
  "Dublin/Pleasanton": "DPX", "Pittsburg/Baypoint": "PBX", "Milbrae Storage": "MBX",
};
const MENUS = { "Update menu (yardmenu)": "yardmenu", "Inquiry menu (VHYTM1I)": "egl_VHYTM1I" };

describe("yard menus: Reports entries, from the menu data", () => {
  for (const [name, file] of Object.entries(MENUS)) {
    it(`${name}: every yard's Reports opens the Yard Tracking Report Menu with that yard, never the audit reports`, () => {
      const menu = menuOf(file);
      expect(menu.map(g => g.name).sort()).toEqual(Object.keys(YARDS).sort());
      for (const g of menu) {
        const reports = g.list.filter(it => it.label === "Reports");
        expect(reports, g.name).toHaveLength(1);
        expect(reports[0].to).toEqual({ kind: "screen", key: `egl:VHYTM3I?yrdTrkgYrd=${YARDS[g.name]}` });
      }
    });
  }

  it("the Hayward update menu (VHYTM2I) opens the Hayward reports too", () => {
    const reports = menuOf("egl_VHYTM2I").flatMap(g => g.list).filter(it => it.label === "Reports");
    expect(reports.map(r => r.to)).toEqual([{ kind: "screen", key: "egl:VHYTM3I?yrdTrkgYrd=HY" }]);
  });
});

/** shows the page on top, as the app does */
function Host({ start }: { start: string }) {
  const app = useApp();
  useEffect(() => { app.go({ kind: "screen", key: start, label: "Menu" }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const top = app.stack[app.stack.length - 1];
  return top.kind === "screen" ? <><output aria-label="front">{top.key}</output><ScreenPage key={top.key} screenKey={top.key} label={top.label} /></> : null;
}

describe("yard menus: clicking Reports", () => {
  beforeAll(() => { vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} }); });
  for (const [name, start] of [["Update", "yardmenu"], ["Inquiry", "egl:VHYTM1I"]]) {
    it(`${name} menu: Concord Yard's Reports opens the Yard Tracking Report Menu (VHYTM3I), not Vehicle Management Audit Reports`, async () => {
      fakeMiddleware({ "GET /api/v1/auth/csrf": () => ({ status: 204 }) });
      render(<AppProvider><Host start={start} /></AppProvider>);
      const card = await screen.findByRole("heading", { name: "Concord Yard" }, { timeout: 5000 });
      await userEvent.click(within(card.closest("section") as HTMLElement).getByRole("button", { name: "Reports" }));
      await waitFor(() => expect(screen.getByLabelText("front")).toHaveTextContent("egl:VHYTM3I?yrdTrkgYrd=CY"), { timeout: 5000 });
      await waitFor(() => expect(document.querySelector("#wv-head h1")).toHaveTextContent("Vehicle Yard Tracking Report Menu"), { timeout: 5000 });
      expect(document.querySelector("#wv-head .wv-code")).toHaveTextContent("VHYTM3I");
      expect(screen.queryByText("Vehicle Management Audit Reports")).toBeNull();
      expect(screen.queryByText("Pseudo Trains")).toBeNull();
    });
  }
});

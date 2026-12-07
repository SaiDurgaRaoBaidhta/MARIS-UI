/* The "Pseudo Trains" entry of each yard on the Vehicle Yard Tracking menus (Update and Inquiry) opens PSEUDO STATUS TRAIN
 * (VHYT09I) with the yard the old VHYTM1I passes it (VHYTM1I-PSEUDO-xx: HY, DY, SVB, RY, CY, SW, DPX, PBX, MBX). */
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useEffect } from "react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { ScreenPage } from "@/features/screens/ScreenPage";
import { AppProvider, useApp } from "@/shared/lib/app-state";
import { fakeMiddleware } from "@/test/fetch";
import { field } from "@/test/screens";

const FILES = import.meta.glob<string>("../../../public/screens/{yardmenu,egl_VHYTM1I}.json", { query: "?raw", import: "default", eager: true });
type Menu = { name: string; list: { label: string; to: { kind: string; key?: string } | null }[] }[];
const menuOf = (file: string): Menu => JSON.parse(FILES[`../../../public/screens/${file}.json`]).menu;

const YARDS: Record<string, string> = {
  "Hayward Yard": "HY", "Daly City Yard": "DY", "Berryessa Station": "SVB", "Richmond Yard": "RY", "Concord Yard": "CY", "System Wide": "SW",
  "Dublin/Pleasanton": "DPX", "Pittsburg/Baypoint": "PBX", "Milbrae Storage": "MBX",
};
const MENUS = { "Update menu (yardmenu)": "yardmenu", "Inquiry menu (VHYTM1I)": "egl_VHYTM1I" };

describe("yard menus: Pseudo Trains entries, from the menu data", () => {
  for (const [name, file] of Object.entries(MENUS)) {
    it(`${name}: every yard's Pseudo Trains opens VHYT09I with that yard`, () => {
      const menu = menuOf(file);
      expect(menu.map(g => g.name).sort()).toEqual(Object.keys(YARDS).sort());
      for (const g of menu) {
        const pseudo = g.list.filter(it => it.label === "Pseudo Trains");
        expect(pseudo, g.name).toHaveLength(1);
        expect(pseudo[0].to, g.name).toEqual({ kind: "screen", key: `egl:VHYT09I?yrdTrkgYrd=${YARDS[g.name]}` });
      }
    });
  }
});

/** shows the page on top, as the app does */
function Host({ start }: { start: string }) {
  const app = useApp();
  useEffect(() => { app.go({ kind: "screen", key: start, label: "Menu" }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const top = app.stack[app.stack.length - 1];
  return top.kind === "screen" ? <><output aria-label="front">{top.key}</output><ScreenPage key={top.key} screenKey={top.key} label={top.label} /></> : null;
}

describe("yard menus: clicking Pseudo Trains", () => {
  beforeAll(() => { vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} }); });
  for (const [name, start] of [["Update", "yardmenu"], ["Inquiry", "egl:VHYTM1I"]]) {
    it(`${name} menu: Concord Yard's Pseudo Trains opens PSEUDO STATUS TRAIN for CY, not the under-development pop-up`, async () => {
      fakeMiddleware({ "GET /api/v1/auth/csrf": () => ({ status: 204 }),
        "GET /api/v1/yard-tracking/pseudo-trains/options": () => ({ body: { yards: ["CY", "HY", "ALL"], yard: "CY", message: "Please select the Yard you want to display.", pageSize: 4 } }),
        "GET /api/v1/yard-tracking/pseudo-trains": () => ({ body: { yard: "CY", consists: [], message: "CY  Yard has no consist", printable: false } }) });
      render(<AppProvider><Host start={start} /></AppProvider>);
      const card = await screen.findByRole("heading", { name: "Concord Yard" }, { timeout: 5000 });
      await userEvent.click(within(card.closest("section") as HTMLElement).getByRole("button", { name: "Pseudo Trains" }));
      await waitFor(() => expect(screen.getByLabelText("front")).toHaveTextContent("egl:VHYT09I?yrdTrkgYrd=CY"), { timeout: 5000 });
      await waitFor(() => expect(document.querySelector("#wv-head h1")).toHaveTextContent("PSEUDO STATUS TRAIN"), { timeout: 5000 });
      expect(document.querySelector("#wv-head .wv-code")).toHaveTextContent("VHYT09I");
      await waitFor(() => expect(field("Text1")).toHaveValue("CY  Yard has no consist"), { timeout: 5000 });
      expect(screen.queryByText(/still under development/)).toBeNull();
    });
  }
});

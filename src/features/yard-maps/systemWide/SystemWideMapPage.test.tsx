import { useEffect, useState } from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Router } from "@/app/router";
import { AppProvider, useApp } from "@/shared/lib/app-state";
import { fakeMiddleware } from "@/test/fetch";
import { yardCounts } from "./geography";
import { SystemWideMapPage } from "./SystemWideMapPage";

const car = (n: string, stat = "GO", home = "RY") => ({ car: n, home, stat, from: "", reason: "", consist: "" });
const fleet = { yards: {}, mapYards: [], capacityKnown: false, fleet: {
  RY: [{ id: "T-1", cap: 3, cars: [car("1001"), car("1002", "NO GO"), car("1003", "AWPART"), null] }, { id: "T-2", cap: 2, cars: [car("1004", "USABLE"), car("1005", "NO GO")] }],
  DY: [{ id: "T-1", cap: 2, cars: [car("2001", "GO", "DY"), car("2002", "GO", "DY")] }],
  MB: [{ id: "T-1", cap: 1, cars: [car("3001", "PM", "HY")] }],
} };
// jsdom has no WebGL: the 3D view must fall back to its labels and a note, not break
beforeEach(() => { vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null); vi.spyOn(console, "warn").mockImplementation(() => {}); vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} }); });
afterEach(() => { vi.unstubAllGlobals(); });
const routes = { "GET /api/v1/fleet": () => ({ body: fleet }) };

function Top() { const app = useApp(); const p = app.stack[app.stack.length - 1]; return <output data-testid="top">{p.kind === "map" ? `map:${p.yard}:${p.mode ?? "inquiry"}` : p.kind === "screen" ? p.key : p.kind}</output>; }
const page = () => render(<AppProvider><SystemWideMapPage /><Top /></AppProvider>);

describe("yard counts for the System Wide Map", () => {
  it("counts each yard's cars and its NO GO (everything that is out) from the fleet, and leaves out a yard MARIS did not send", () => {
    const c = yardCounts(fleet);
    expect(c.map(y => [y.code, y.cars, y.nogo])).toEqual([["DY", 2, 0], ["RY", 5, 3], ["MB", 1, 1]]);
    expect(yardCounts(null)).toEqual([]);
  });
});

describe("System Wide Map page (VHYT99I)", () => {
  beforeEach(() => { try { window.localStorage.removeItem("maris.mv.map3d"); } catch { /* no storage */ } });

  it("is titled System Wide Map (Update) with the VHYT99I badge and the ReFresh / Print / Return, 3D / 2D and full screen buttons", async () => {
    fakeMiddleware(routes);
    page();
    expect(await screen.findByRole("heading", { level: 1, name: "System Wide Map (Update)" })).toBeInTheDocument();
    expect(document.querySelector("#wv-head .wv-code")).toHaveTextContent("VHYT99I");
    for (const n of ["ReFresh", "Print", "Return", "Full screen"]) expect(await screen.findByRole("button", { name: n })).toBeInTheDocument();
    const mode = screen.getByRole("group", { name: "Map view" });
    expect(within(mode).getByRole("button", { name: "3D" })).toHaveAttribute("aria-pressed", "true");   // 3D by default
  });

  it("shows a label box over each yard with its cars and NO GO count from the fleet, in 3D and in 2D", async () => {
    const mw = fakeMiddleware(routes);
    page();
    const rich = await screen.findByRole("button", { name: /Richmond Yard/ });
    expect(rich).toHaveTextContent("Richmond Yard5 cars · 3 NO GO");
    expect(screen.getByRole("button", { name: /Daly City Yard/ })).toHaveTextContent("2 cars · 0 NO GO");
    expect(screen.getByRole("button", { name: /Millbrae Storage/ })).toHaveTextContent("1 cars · 1 NO GO");
    expect(screen.queryByRole("button", { name: /Concord Yard/ })).toBeNull();   // no cars sent for it: no invented count
    expect(mw.calls("/api/v1/fleet")).toHaveLength(1);
    await userEvent.click(within(screen.getByRole("group", { name: "Map view" })).getByRole("button", { name: "2D" }));
    expect(await screen.findByTestId("system-wide-2d")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Richmond Yard/ })).toHaveTextContent("5 cars · 3 NO GO");
    expect(screen.getByText("Millbrae")).toBeInTheDocument();                       // the flat map's stations
  });

  it("a click on a yard's label opens that yard's map; ReFresh reads the fleet again", async () => {
    const mw = fakeMiddleware(routes);
    page();
    await userEvent.click(await screen.findByRole("button", { name: /Daly City Yard/ }));
    expect(screen.getByTestId("top")).toHaveTextContent("map:DY:update");
    await userEvent.click(screen.getByRole("button", { name: "ReFresh" }));
    await waitFor(() => expect(mw.calls("/api/v1/fleet")).toHaveLength(2));
  });
});

/** the app: a page opened over the menu, drawn by the router, with the "Information" pop-up shown by the provider */
function Open({ to }: { to: { key: string; label: string }[] }) {
  const app = useApp();
  const [ready, setReady] = useState(false);
  useEffect(() => { to.forEach(p => app.go({ kind: "screen", ...p })); setReady(true); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  return ready ? <Router /> : null;
}

describe("the Vehicle Yard Tracking menus open the System Wide Map instead of the under-development pop-up", () => {
  const menuThenMap = async (menu: { key: string; label: string }, tile: string, heading: string) => {
    fakeMiddleware(routes);
    render(<AppProvider><Open to={[menu]} /></AppProvider>);
    const card = (await screen.findByRole("heading", { level: 3, name: "System Wide" })).closest("section")!;
    await userEvent.click(within(card).getByRole("button", { name: tile }));
    expect(await screen.findByRole("heading", { level: 1, name: heading })).toBeInTheDocument();
    expect(screen.queryByText(/still under development/)).toBeNull();
    expect(document.querySelector("#wv-head .wv-code")).toHaveTextContent("VHYT99I");
  };
  it("update menu: System Wide Map (Update)", () => menuThenMap({ key: "yardmenu", label: "Shop / Yard Tracking" }, "System Wide Map", "System Wide Map (Update)"));
});

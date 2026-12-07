import { useEffect, useState } from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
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

describe("zooming the System Wide Map zooms only the map, never the page or the browser", () => {
  beforeEach(() => { try { window.localStorage.setItem("maris.mv.map3d", "2d"); } catch { /* no storage */ } });
  afterEach(() => { try { window.localStorage.removeItem("maris.mv.map3d"); } catch { /* no storage */ } });
  const fit = () => screen.getByTestId("system-wide-2d");
  const scaleOf = () => Number(/scale\(([\d.]+)\)/.exec(fit().style.transform)?.[1] ?? 1);
  const open = async () => { fakeMiddleware(routes); page(); await screen.findByTestId("system-wide-2d"); await act(async () => {}); };   // let the zoom listeners attach

  it("a pinch or Ctrl / Cmd + wheel over the map zooms the map and is cancelled (so the browser page does not zoom)", async () => {
    await open();
    expect(fireEvent.wheel(fit(), { ctrlKey: true, deltaY: -40 })).toBe(false);
    const a = scaleOf(); expect(a).toBeGreaterThan(1);
    expect(fireEvent.wheel(fit(), { metaKey: true, deltaY: -40 })).toBe(false);
    expect(scaleOf()).toBeGreaterThan(a);
    fireEvent.wheel(fit(), { ctrlKey: true, deltaY: 400 });
    expect(scaleOf()).toBeLessThan(a);
  });
  it("Ctrl / Cmd + plus, minus and 0 zoom the map and are cancelled, with the focus nowhere or on the map", async () => {
    await open();
    expect(fireEvent.keyDown(window, { key: "+", ctrlKey: true })).toBe(false);
    const a = scaleOf(); expect(a).toBeGreaterThan(1);
    expect(fireEvent.keyDown(window, { key: "-", metaKey: true })).toBe(false);
    expect(scaleOf()).toBeLessThan(a);
    expect(fireEvent.keyDown(window, { key: "0", ctrlKey: true })).toBe(false);
    expect(fit().style.transform).toBe("");
  });
  it("Safari's pinch over the map zooms the map and is cancelled", async () => {
    await open();
    const g = (type: string, scale: number) => { const e = new Event(type, { cancelable: true, bubbles: true }) as Event & { scale: number }; e.scale = scale; fit().dispatchEvent(e); return e.defaultPrevented; };
    expect(g("gesturestart", 1)).toBe(true);
    expect(g("gesturechange", 1.5)).toBe(true);
    expect(scaleOf()).toBeCloseTo(1.5);
  });
  it("Ctrl + minus in a text box is left to the browser", async () => {
    await open();
    const box = document.createElement("input"); document.body.appendChild(box); box.focus();
    expect(fireEvent.keyDown(box, { key: "+", ctrlKey: true })).toBe(true);
    expect(fit().style.transform).toBe("");
    box.remove();
  });
  it("in 3D the 2D zoom is off, but the browser's page zoom is still cancelled over the map", async () => {
    try { window.localStorage.setItem("maris.mv.map3d", "3d"); } catch { /* no storage */ }
    fakeMiddleware(routes); page();
    await screen.findByRole("button", { name: /Richmond Yard/ });
    expect(screen.queryByTestId("system-wide-2d")).toBeNull();
    expect(fireEvent.keyDown(window, { key: "+", ctrlKey: true })).toBe(false);
  });
  it("a plain wheel is not cancelled outside the map", async () => {
    await open();
    expect(fireEvent.wheel(document.body, { deltaY: 50 })).toBe(true);
  });
});

/* Edge cases of the System Wide Map page: a fleet that is empty, slow, failing, with a yard that has no cars or a yard the map does not
 * know, ReFresh pressed while the fleet is still coming, Update or Inquiry by role, Return, no WebGL, the same numbers as Home, and the
 * target of every yard label. */
import { useEffect } from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GlobalSearch } from "@/app/shell/GlobalSearch";
import { HomePage } from "@/features/home/HomePage";
import { mapScreen } from "@/features/yard-maps/actions/screens";
import { loadDrawing } from "@/features/yard-maps/drawing";
import { AppProvider, useApp } from "@/shared/lib/app-state";
import { fakeMiddleware } from "@/test/fetch";
import { YARDS } from "./geography";
import { SystemWideMapPage } from "./SystemWideMapPage";

const car = (n: string, stat = "GO", home = "RY") => ({ car: n, home, stat, from: "", reason: "", consist: "" });
const names = { RY: "Richmond Yard", DY: "Daly City Yard", MB: "Millbrae Storage", CY: "Concord Yard" };
const yards = Object.fromEntries(Object.entries(names).map(([code, name]) => [code, { code, name, city: code, pseudo: code }]));
const fleet = { yards, mapYards: ["RY", "DY", "MB", "CY"], capacityKnown: false, fleet: {
  RY: [{ id: "T-1", cap: 3, cars: [car("1001"), car("1002", "NO GO"), car("1003", "AWPART"), car("1006", "HIGH")] }, { id: "T-2", cap: 2, cars: [car("1004", "USABLE"), car("1005", "MODHLD")] }],
  DY: [{ id: "T-1", cap: 2, cars: [car("2001", "GO", "DY"), car("2002", "ENGHLD", "DY")] }],
  MB: [{ id: "T-1", cap: 1, cars: [car("3001", "PM", "HY")] }],
  CY: [{ id: "T-1", cap: 4, cars: [] }],
  ZZ: [{ id: "T-1", cap: 1, cars: [car("9001", "NO GO", "ZZ")] }],          // a yard this map has no label for
} };
const me = (role: string) => ({ "GET /api/v1/auth/me": () => ({ body: { user: "U", role, name: "U", roles: [role] } }) });

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null); vi.spyOn(console, "warn").mockImplementation(() => {}); vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  try { window.localStorage.removeItem("maris.mv.map3d"); } catch { /* no storage */ }
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

let appRef: ReturnType<typeof useApp>;
function Probe() {
  const app = useApp(); appRef = app;
  const p = app.stack[app.stack.length - 1];
  return <output data-testid="top">{p.kind === "map" ? `map:${p.yard}:${p.mode ?? "inquiry"}` : p.kind === "screen" ? p.key : p.kind}|{app.stack.length}</output>;
}
function Opened({ children }: { children: React.ReactNode }) {   // the page opened over Home, as the menu opens it
  const app = useApp();
  useEffect(() => { app.open({ kind: "screen", key: "egl:VHYT99I", label: "System Wide Map" }); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  return <>{children}</>;
}
const page = (routes: Parameters<typeof fakeMiddleware>[0]) => { const mw = fakeMiddleware(routes); render(<AppProvider><Opened><SystemWideMapPage /></Opened><Probe /></AppProvider>); return mw; };
const labelNogo = (name: RegExp) => Number(/(\d+) NO GO/.exec(screen.getByRole("button", { name }).textContent ?? "")?.[1]);

describe("System Wide Map: what the fleet answer can be", () => {
  it("one yard with 0 cars shows '0 cars · 0 NO GO'; a yard the map has no label for gets none", async () => {
    page({ "GET /api/v1/fleet": () => ({ body: fleet }), ...me("TOWER") });
    expect(await screen.findByRole("button", { name: /Concord Yard/ })).toHaveTextContent("0 cars · 0 NO GO");
    expect(screen.queryByText(/ZZ/)).toBeNull();
    expect(screen.getAllByRole("button").filter(b => b.hasAttribute("data-yard")).map(b => b.getAttribute("data-yard")).sort()).toEqual(["CY", "DY", "MB", "RY"]);
  });

  it("an empty answer draws the map with a note that no yard has cars (not a blank page)", async () => {
    page({ "GET /api/v1/fleet": () => ({ body: { yards: {}, mapYards: [], capacityKnown: false, fleet: {} } }), ...me("TOWER") });
    expect(await screen.findByText(/MARIS sent no cars for any yard/)).toBeInTheDocument();
    expect(screen.getByTestId("system-wide-3d")).toBeInTheDocument();
  });

  it("a failing fleet read says why and still draws the map (the 2D line map too)", async () => {
    page({ "GET /api/v1/fleet": () => ({ status: 500, body: { detail: "MARIS is down" } }), ...me("TOWER") });
    expect(await screen.findByRole("alert")).toHaveTextContent(/could not be read from MARIS/);
    expect(await screen.findByTestId("system-wide-3d")).toBeInTheDocument();
    await userEvent.click(within(screen.getByRole("group", { name: "Map view" })).getByRole("button", { name: "2D" }));
    expect(await screen.findByTestId("system-wide-2d")).toBeInTheDocument();
  });

  it("while the fleet is slow it says Loading; ReFresh pressed meanwhile is not a second request, and a ReFresh after the answer is", async () => {
    let release: (r: Response) => void = () => {};
    const slow = new Promise<Response>(r => { release = r; });
    let calls = 0;
    const real = fakeMiddleware({ ...me("TOWER") });
    const spy = vi.mocked(globalThis.fetch);
    const base = spy.getMockImplementation()!;
    spy.mockImplementation((input, init) => String(input).includes("/api/v1/fleet") ? (calls++, calls === 1 ? slow : Promise.resolve(new Response(JSON.stringify(fleet), { status: 200, headers: { "Content-Type": "application/json" } }))) : base(input, init));
    void real;
    render(<AppProvider><Opened><SystemWideMapPage /></Opened><Probe /></AppProvider>);
    expect(await screen.findByText("Loading the map…")).toBeInTheDocument();
    const refresh = await screen.findByRole("button", { name: "ReFresh" });
    fireEvent.click(refresh); fireEvent.click(refresh);
    expect(calls).toBe(1);
    release(new Response(JSON.stringify(fleet), { status: 200, headers: { "Content-Type": "application/json" } }));
    expect(await screen.findByRole("button", { name: /Richmond Yard/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "ReFresh" }));
    await waitFor(() => expect(calls).toBe(2));
  });
});

describe("System Wide Map: the same numbers as Home, the targets, Return", () => {
  it("one fleet gives the same NO GO (every car that is out, holds included) on Home and on every yard label", async () => {
    const routes = { "GET /api/v1/fleet": () => ({ body: fleet }), ...me("TOWER") };
    fakeMiddleware(routes);
    const home = render(<AppProvider><HomePage /></AppProvider>);
    const chip = await home.findByRole("button", { name: /NO GO \/ holds/ }, { timeout: 5000 });
    const homeTotal = Number(chip.querySelector("i")!.textContent);
    home.unmount();
    page(routes);
    await screen.findByRole("button", { name: /Richmond Yard/ });
    const labels = ["Richmond Yard", "Daly City Yard", "Millbrae Storage", "Concord Yard"].map(n => labelNogo(new RegExp(n)));
    expect(labels).toEqual([3, 1, 1, 0]);   // RY: NO GO + AWPART + MODHLD (HIGH is "GO & high PM", not out); DY: ENGHLD; MB: PM
    expect(labels.reduce((a, b) => a + b, 0)).toBe(homeTotal);
  });

  it("every yard label's target map is registered, for the update and the inquiry maps", async () => {
    for (const y of YARDS) {
      expect(mapScreen(y.code as never, false, "update"), y.code).toMatch(/^VH/);
      expect(mapScreen(y.code as never, false, "inquiry"), y.code).toMatch(/^VH/);
      expect(await loadDrawing(y.code as never, false), `${y.code} has a drawing`).toBeTruthy();
    }
  });

  it("a tower's label click opens that yard's update map, a trouble desk user's its inquiry map; the title says which", async () => {
    page({ "GET /api/v1/fleet": () => ({ body: fleet }), ...me("TOWER") });
    expect(await screen.findByRole("heading", { level: 1, name: "System Wide Map (Update)" })).toBeInTheDocument();
    await userEvent.click(await screen.findByRole("button", { name: /Daly City Yard/ }));
    expect(screen.getByTestId("top")).toHaveTextContent("map:DY:update");
  });
  it("trouble desk: Inquiry title and inquiry maps", async () => {
    page({ "GET /api/v1/fleet": () => ({ body: fleet }), ...me("VTD") });
    expect(await screen.findByRole("heading", { level: 1, name: "System Wide Map (Inquiry)" })).toBeInTheDocument();
    await userEvent.click(await screen.findByRole("button", { name: /Daly City Yard/ }));
    expect(screen.getByTestId("top")).toHaveTextContent("map:DY:inquiry");
  });

  it("Return goes back to the page it was opened from", async () => {
    page({ "GET /api/v1/fleet": () => ({ body: fleet }), ...me("TOWER") });
    await screen.findByRole("button", { name: /Richmond Yard/ });
    expect(screen.getByTestId("top")).toHaveTextContent("egl:VHYT99I|2");
    await userEvent.click(screen.getByRole("button", { name: "Return" }));
    expect(screen.getByTestId("top")).toHaveTextContent("home|1");
  });

  it("without WebGL the 3D view says so and still lists the labels; 2D is one click away and the choice is kept", async () => {
    page({ "GET /api/v1/fleet": () => ({ body: fleet }), ...me("TOWER") });
    expect(await screen.findByText(/no WebGL/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Richmond Yard/ })).toBeInTheDocument();
    await userEvent.click(within(screen.getByRole("group", { name: "Map view" })).getByRole("button", { name: "2D" }));
    expect(window.localStorage.getItem("maris.mv.map3d")).toBe("2d");
    expect(screen.queryByText(/no WebGL/)).toBeNull();
  });
});

describe("System Wide Map: found by the global search", () => {
  it("'System Wide' lists the Update page by name, and picking it opens VHYT99I", async () => {
    fakeMiddleware({ ...me("TOWER"), "GET /api/v1/fleet": () => ({ body: fleet }) });
    render(<AppProvider><GlobalSearch /><Probe /></AppProvider>);
    const box = await screen.findByLabelText("Search everything");
    fireEvent.change(box, { target: { value: "VHYT99I" } });
    await screen.findByText("System Wide Map (Update)");
    fireEvent.keyDown(box, { key: "Enter" });
    await waitFor(() => expect(screen.getByTestId("top")).toHaveTextContent("egl:VHYT99I"));
    void appRef;
  });
});

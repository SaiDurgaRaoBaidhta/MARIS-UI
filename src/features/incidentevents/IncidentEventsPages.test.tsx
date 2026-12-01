import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { CLEAN_PAGES } from "@/features/screens/cleanPages";
import { fakeMiddleware } from "@/test/fetch";
import { button, field, onScreen, renderScreen, rowsOf } from "@/test/screens";

const INCIDENT = { revenueDate: "2026-11-10", incident: "29990010", car: "4377", status: "OPN", symptom: "", time: "07:15", speed: "", direction: "", location: "", consist: "197-03", narrative: "BRAKES" };
const base = { "GET /api/v1/auth/csrf": () => ({ status: 204 }), "GET /api/v1/incident-events/revenue-date": () => ({ body: { revenueDate: "2026-11-12" } }),
  "GET /api/v1/incident-events/printers": () => ({ body: [{ description: "DUBLIN TMZ", vtam: "DUBLNHP1" }] }) };

describe("Revenue incident log (old VHIE01I) and its printer selection (VHIE02I), drawn as the old screens", () => {
  it("starts on MARIS's revenue date and lists the incidents in the old table", async () => {
    const mw = fakeMiddleware({ ...base, "GET /api/v1/incident-events/incidents": () => ({ body: { from: "2026-11-01", to: "2026-11-12", count: 1, incidents: [INCIDENT], message: null } }) });
    renderScreen("VHIE01I"); await onScreen("VHIE01I");
    await waitFor(() => expect(field("Text1")).toHaveValue("11-12-2026"));
    await userEvent.clear(field("Text1")); await userEvent.type(field("Text1"), "11-01-2026");
    await userEvent.click(button("List"));
    await waitFor(() => expect(rowsOf("VAGen_Container_Details_DATA_ROW")[0]?.[1]).toBe("29990010"));
    expect(rowsOf("VAGen_Container_Details_DATA_ROW")[0][9]).toBe("197-03");
    expect(Object.fromEntries(mw.calls("/api/v1/incident-events/incidents")[0].query)).toEqual({ from: "2026-11-01", to: "2026-11-12" });
  });

  it("shows a refused list's old message", async () => {
    fakeMiddleware({ ...base, "GET /api/v1/incident-events/incidents": () => ({ status: 400, body: { detail: "Future TO Date is Not Allowed" } }) });
    renderScreen("VHIE01I"); await onScreen("VHIE01I");
    await waitFor(() => expect(field("Text1")).toHaveValue("11-12-2026"));
    await userEvent.click(button("List"));
    expect(await screen.findByText("Future TO Date is Not Allowed")).toBeInTheDocument();
  });

  it("Print opens the printer selection; Hard Copy needs a printer and prints the log", async () => {
    const mw = fakeMiddleware({ ...base, "POST /api/v1/incident-events/incidents/print": () => ({ body: { message: "Your job is submitted" } }) });
    renderScreen("VHIE01I"); await onScreen("VHIE01I");
    await waitFor(() => expect(field("Text1")).toHaveValue("11-12-2026"));
    await userEvent.click(button("Print"));
    await onScreen("VHIE02I");
    expect(field("Text1")).toHaveValue("11-12-2026");
    await waitFor(() => expect(rowsOf("Container_Details1")[0]?.[0]).toBe("DUBLIN TMZ"));
    expect(button("Hard Copy")).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(screen.getByText("DUBLIN TMZ"));
    await userEvent.click(button("Hard Copy"));
    await waitFor(() => expect(mw.calls("/api/v1/incident-events/incidents/print")).toHaveLength(1));
    expect(mw.calls("/api/v1/incident-events/incidents/print")[0].body).toEqual({ from: "2026-11-12", to: "2026-11-12", printer: "DUBLNHP1" });
    expect(await screen.findByText("Your job is submitted")).toBeInTheDocument();
  });
});

describe("Train or car look-up (old VHIE06I)", () => {
  it("Find Train finds the car's train and at once its cars", async () => {
    fakeMiddleware({ "GET /api/v1/incident-events/cars/123/consist": () => ({ body: { car: "0123", consist: "532-01", con: "532", message: null } }),
      "GET /api/v1/incident-events/consists/532-01/cars": () => ({ body: { consist: "532-01", cars: [" 3198}", "{4074"], message: null } }) });
    renderScreen("VHIE06I"); await onScreen("VHIE06I");
    await userEvent.type(field("Text1"), "123");
    await userEvent.click(button("Find Train"));
    await waitFor(() => expect(field("Text2")).toHaveValue("532-01"));
    await waitFor(() => expect(field("Text15")).toHaveValue("{4074"));
    expect(field("Text7")).toHaveValue("532-01");
  });

  it("tells the user with a pop-up message when nothing is found (there is no message box)", async () => {
    fakeMiddleware({ "GET /api/v1/incident-events/cars/9999/consist": () => ({ body: { car: "9999", consist: "", con: "", message: "No Consit Found For That Car Number" } }) });
    renderScreen("VHIE06I"); await onScreen("VHIE06I");
    await userEvent.type(field("Text1"), "9999");
    await userEvent.click(button("Find Train"));
    expect(await screen.findByText("No Consit Found For That Car Number")).toBeInTheDocument();
    expect(screen.queryByDisplayValue("No Consit Found For That Car Number")).toBeNull();
  });

  it("is the page of the old screens", () => {
    for (const code of ["VHIE01I", "VHIE02I", "VHIE03I", "VHIE04I", "VHIE06I", "VHIE07I"]) expect(CLEAN_PAGES[code]).toBeDefined();
  });
});

describe("Train or Car Look Up (VHIE06I) has no empty message box", () => {
  type N = { t: string; c?: string; s?: Record<string, string>; a?: Record<string, string>; k?: unknown[] };
  const layouts = import.meta.glob<{ ch: number; body: { s: Record<string, string>; k?: N[] }[] }>("../../../public/screens/egl_VHIE06I.json", { eager: true, import: "default" });
  const layout = Object.values(layouts)[0];
  const client = layout.body[0].k ?? [];
  const px = (v?: string) => parseFloat(v ?? "0");
  it("the layout no longer holds the old message line (Text3)", () => {
    expect(client.some(n => n.a?.["data-w"] === "Text3")).toBe(false);
  });
  it("the cards end above the buttons and the window ends just under the buttons", () => {
    const buttons = client.filter(n => /\bbtn\b/.test(n.c ?? ""));
    const groups = client.filter(n => n.c === "k-grp");
    expect(buttons).toHaveLength(4);
    const buttonsBottom = Math.max(...buttons.map(n => px(n.s?.top) + px(n.s?.height)));
    for (const g of groups) expect(px(g.s?.top) + px(g.s?.height)).toBeLessThanOrEqual(Math.min(...buttons.map(n => px(n.s?.top))));
    const height = px(layout.body[0].s.height);
    expect(height - buttonsBottom).toBeGreaterThanOrEqual(0);
    expect(height - buttonsBottom).toBeLessThan(25);
    expect(layout.ch - height).toBeLessThan(15);
  });
});

describe("Revenue Incident Log family (VHIE01I, VHIE03I, VHIE04I, VHIE07I) and the look up (VHIE06I): no message box, no empty band, sensible Tab", () => {
  type N = { t: string; c?: string; s?: Record<string, string>; a?: Record<string, string>; k?: N[] };
  type L = { ch: number; body: { s: Record<string, string>; k: N[] }[] };
  const frames = Object.values(import.meta.glob<Record<string, { cv: string }>>("../../../public/data/frames.json", { eager: true, import: "default" }))[0];
  const files = import.meta.glob<L>("../../../public/screens/egl_VHIE0*I.json", { eager: true, import: "default" });
  const layout = (code: string) => files[`../../../public/screens/egl_${code}.json`];
  const flat = (l: L) => { const all: N[] = []; const walk = (n: N) => { all.push(n); n.k?.forEach(m => typeof m === "object" && walk(m)); }; (l.body as unknown as N[]).forEach(walk); return all; };
  const px = (v?: string) => parseFloat(v ?? "0");
  const MESSAGE_LINE = { VHIE01I: "Text3", VHIE03I: "Text3", VHIE04I: "Text3", VHIE07I: "Text1" } as const;

  for (const [code, widget] of Object.entries(MESSAGE_LINE)) {
    it(`${code}: the old message line (${widget}) is gone and the window ends just under its last widget`, () => {
      const l = layout(code), all = flat(l);
      expect(all.some(n => n.a?.["data-w"] === widget)).toBe(false);
      const visible = all.filter(n => n.a?.["data-w"] && n.s?.position === "absolute" && /px$/.test(n.s.top ?? ""));
      const sepOrBtn = visible.filter(n => /\bbtn\b|\bsep\b/.test(n.c ?? ""));
      const lowest = Math.max(...sepOrBtn.map(n => px(n.s!.top) + (px(n.s!.height) || 0)));
      const height = px(l.body[0].s.height);
      expect(height - lowest).toBeGreaterThanOrEqual(0);
      expect(height - lowest).toBeLessThan(30);                       // no empty band where the line was
      expect(frames[`egl:${code}`].cv).toContain(`height: ${height}px`);
      expect(l.ch - height).toBeLessThan(15);
    });
  }

  it("VHIE06I: Tab goes Car No, Train, then Find Train, Find Cars, Clear, Return (the order of the buttons on the screen)", async () => {
    fakeMiddleware({});
    renderScreen("VHIE06I"); await onScreen("VHIE06I");
    field("Text1").focus();
    const order: (string | undefined)[] = [];
    for (let i = 0; i < 5; i++) { await userEvent.tab(); order.push(document.activeElement?.textContent?.trim() || document.activeElement?.getAttribute("name") || undefined); }
    expect(order.slice(-4)).toEqual(["Find Train", "Find Cars", "Clear", "Return"]);
  });
});

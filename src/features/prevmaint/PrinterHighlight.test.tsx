import { waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { fakeMiddleware } from "@/test/fetch";
import { button, onScreen, renderScreen } from "@/test/screens";

const OPTIONS = { revenueDate: "2026-11-12", fromDate: "2026-01-01",
  reports: ["HPR", "HPM", "PMR", "HPD", "HNP"], homeYards: ["ALL", "CY"], locations: ["ALL", "CY"], pmTypes: ["ALL", "1"],
  printers: [{ description: "DUBLIN TMZ", vtam: "DUBLNHP1" }, { description: "LKS-14 Color", vtam: "LKS14HP6" }, { description: "IT test", vtam: "LKS11TST" }] };
const row = (text: string) => [...document.querySelectorAll<HTMLElement>('.frame [data-w="Container_Details1"] tbody tr')].find(tr => tr.textContent?.includes(text))!;

describe("VHHPM1I printer selection", () => {
  it("highlights the clicked printer row (class sel), only one at a time, and turns Hard Copy on", async () => {
    fakeMiddleware({ "GET /api/v1/preventive-maintenance/options": () => ({ body: OPTIONS }), "GET /api/v1/auth/csrf": () => ({ status: 204 }) });
    renderScreen("VHHPM1I"); await onScreen("VHHPM1I");
    await waitFor(() => expect(row("DUBLIN TMZ")).toBeDefined());
    expect(button("Hard Copy")).toHaveAttribute("aria-disabled", "true");
    expect(document.querySelectorAll('.frame [data-w="Container_Details1"] tr.sel')).toHaveLength(0);   // nothing picked: not even the heading row is marked
    expect(document.querySelector('.frame [data-w="Container_Details1"]')).toHaveClass("k-tbl");
    await userEvent.click(row("DUBLIN TMZ"));
    await waitFor(() => expect(row("DUBLIN TMZ")).toHaveClass("sel"));
    expect(button("Hard Copy")).not.toHaveAttribute("aria-disabled", "true");
    await userEvent.click(row("IT test"));
    await waitFor(() => expect(row("IT test")).toHaveClass("sel"));
    expect(row("DUBLIN TMZ")).not.toHaveClass("sel");
    expect(document.querySelectorAll('.frame [data-w="Container_Details1"] tr.sel')).toHaveLength(1);
  });
});

/* every old screen with a printer table draws it in a k-tbl box, the class the style sheet's picked-row rule hangs on */
describe("printer tables in the captured layouts", () => {
  type N = string | { t?: string; c?: string; k?: N[] };
  const text = (n: N): string => (typeof n === "string" ? n : (n.k ?? []).map(text).join(""));
  const boxes = (n: N | N[], out: { c: string }[] = []): { c: string }[] => {
    if (Array.isArray(n)) { for (const x of n) boxes(x, out); return out; }
    if (typeof n === "string") return out;
    for (const k of n.k ?? []) if (typeof k !== "string" && k.t === "table" && text(k).includes("Printer Description")) out.push({ c: n.c ?? "" }); else boxes(k, out);
    return out;
  };
  const layouts = import.meta.glob<string>("/public/screens/egl_*.json", { eager: true, query: "?raw", import: "default" });
  it("wraps every printer table in a k-tbl box", () => {
    const files = Object.entries(layouts).filter(([, raw]) => raw.includes("Printer Description"));
    expect(files.length).toBeGreaterThan(35);
    for (const [f, raw] of files) {
      const found = boxes(JSON.parse(raw).body);
      expect(found.length, f).toBeGreaterThan(0);
      for (const b of found) expect(b.c, f).toMatch(/\bk-tbl\b/);
    }
  });
});

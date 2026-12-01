import { readFileSync } from "node:fs";
import { waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { fakeMiddleware } from "@/test/fetch";
import { button, onScreen, renderScreen } from "@/test/screens";

const PRINTERS = [{ name: "DUBLIN TMZ", vtamName: "DUBLNHP1" }, { name: "IT", vtamName: "LKS11HP1" }, { name: "IT test", vtamName: "LKS11TST" }];
const routes = { "GET /api/v1/auth/csrf": () => ({ status: 204 }), "GET /api/v1/vehicle-queries/daily-status/printers": () => ({ body: PRINTERS }) };
const row = (text: string) => [...document.querySelectorAll<HTMLElement>('.frame [data-w="cntPrinterdet"] tbody tr')].find(tr => tr.textContent?.includes(text))!;

describe("printer window (VHDVS4I)", () => {
  it("picking a printer highlights its row and turns Hard Copy on", async () => {
    fakeMiddleware(routes);
    renderScreen("VHDVS4I"); await onScreen("VHDVS4I");
    await waitFor(() => expect(row("DUBLIN TMZ")).toBeDefined());
    expect(button("Hard Copy")).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(row("IT test"));
    await waitFor(() => expect(row("IT test")).toHaveClass("sel"));
    expect(row("DUBLIN TMZ")).not.toHaveClass("sel");
    expect(button("Hard Copy")).not.toHaveAttribute("aria-disabled", "true");
  });

  it("picking another printer moves the highlight, and only one row is picked", async () => {
    fakeMiddleware(routes);
    renderScreen("VHDVS4I"); await onScreen("VHDVS4I");
    await waitFor(() => expect(row("IT")).toBeDefined());
    await userEvent.click(row("DUBLIN TMZ"));
    await waitFor(() => expect(row("DUBLIN TMZ")).toHaveClass("sel"));
    await userEvent.click(row("IT test"));
    await waitFor(() => expect(row("IT test")).toHaveClass("sel"));
    expect(document.querySelectorAll('.frame [data-w="cntPrinterdet"] tr.sel')).toHaveLength(1);
    expect(row("DUBLIN TMZ")).not.toHaveClass("sel");
  });
});

/* jsdom draws no CSS, so the picked row's look is checked in the style sheet itself: the class is only any use when a rule paints it */
describe("the picked row is painted (the reference's .k-tbl tbody tr.sel td)", () => {
  const rules = readFileSync("src/styles/reference.css", "utf8").split("\n");   // (vitest does not load .css, so read the file)
  const at = (re: RegExp) => rules.map((r, i) => (re.test(r) ? i : -1)).filter(i => i >= 0);
  it("has a light-theme rule that comes after the stripe and hover rules, so a striped or hovered row still shows as picked", () => {
    const sel = at(/^\.k-tbl tbody tr\.sel td\s*\{[^}]*background: rgb\(0, 128, 192\)[^}]*color: rgb\(255, 255, 255\)/);
    expect(sel).toHaveLength(1);
    expect(sel[0]).toBeGreaterThan(Math.max(...at(/^\.k-tbl tbody tr:(hover|nth-child\(2n\)) td/)));
  });
  it("has a dark-theme rule too, that beats the dark stripe and hover rules (they are !important)", () => {
    const sel = at(/^html\[data-theme="dark"\] \.k-tbl tbody tr\.sel td\s*\{[^}]*background: rgb\(0, 128, 192\) !important/);
    expect(sel).toHaveLength(1);
    expect(sel[0]).toBeGreaterThan(Math.max(...at(/^html\[data-theme="dark"\] \.k-tbl tbody tr:(hover|nth-child\(2n\)) td/)));
  });
});

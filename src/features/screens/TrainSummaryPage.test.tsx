import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AppProvider } from "@/shared/lib/app-state";
import { fakeMiddleware } from "@/test/fetch";
import { ScreenPage } from "./ScreenPage";

const open = async () => {
  fakeMiddleware({});
  render(<AppProvider><ScreenPage screenKey="web:train" label="Train Summary" /></AppProvider>);
  await waitFor(() => expect(screen.getByText("MARIS Consist Tracking - Status of Train Summary", { exact: false })).toBeInTheDocument(), { timeout: 5000 });
};
const boxes = () => [document.querySelector<HTMLInputElement>("input.cf")!, document.querySelector<HTMLInputElement>("input.ct")!];
const find = (from: string, to: string) => {
  const [f, t] = boxes();
  fireEvent.change(f, { target: { value: from } }); fireEvent.change(t, { target: { value: to } });
  fireEvent.click(screen.getByRole("button", { name: "Find" }));
};

describe("Train Summary (web:train) opens empty, like the old consistQuery page", () => {
  it("opens with two empty boxes, \"No Consist data!\" and \"end of listing...\" and no table", async () => {
    await open();
    expect(boxes().map(b => b.value)).toEqual(["", ""]);
    expect(screen.getByText("No Consist data!")).toBeInTheDocument();
    expect(screen.getByText("end of listing...")).toBeInTheDocument();
    expect(document.querySelector("table")).toBeNull();
    expect(screen.getByText("Report: Consist Query", { exact: false })).toBeInTheDocument();
  });

  it("Find with a range lists only the matching consists, numbered from 1, under \"Search results\"", async () => {
    await open();
    find("101", "105");
    await waitFor(() => expect(document.querySelector("table")).not.toBeNull());
    const shown = [...document.querySelectorAll(".con b")].map(b => b.textContent);
    expect(shown).toEqual(["101-2", "103-3", "105-2"]);
    expect([...document.querySelectorAll("tr.ch > td:first-child")].map(td => td.textContent)).toEqual(["1", "2", "3"]);
    expect(document.querySelector(".wp-note")!.textContent).toBe("Search results for Consist: from 101 to 105");
    expect(screen.queryByText("No Consist data!")).toBeNull();
  });

  it("a range with no consists (or an empty one) shows the two messages again", async () => {
    await open();
    find("101", "105");
    await waitFor(() => expect(document.querySelector("table")).not.toBeNull());
    find("500", "600");
    await waitFor(() => expect(screen.getByText("No Consist data!")).toBeInTheDocument());
    expect(screen.getByText("end of listing...")).toBeInTheDocument();
    expect(document.querySelector("table")).toBeNull();
    find("101", "105");
    await waitFor(() => expect(document.querySelector("table")).not.toBeNull());
    find("", "");
    await waitFor(() => expect(screen.getByText("No Consist data!")).toBeInTheDocument());
    expect(document.querySelector("table")).toBeNull();
  });
});

import { consistRange } from "./TrainSummaryPage";
import { cleanup } from "@testing-library/react";

const consists = () => [...document.querySelectorAll(".con b")].map(b => b.textContent);
const none = () => expect(screen.getByText("No Consist data!")).toBeInTheDocument();

describe("consistRange: what Find asks for", () => {
  it("both boxes empty or only spaces: nothing (the page opens empty)", () => {
    expect(consistRange("", "")).toBeNull(); expect(consistRange("  ", "\t")).toBeNull();
  });
  it("one number only: the other end is the reference's default (from 100, to 999)", () => {
    expect(consistRange("101", "")).toEqual({ from: "101", to: "999" });
    expect(consistRange("", "105")).toEqual({ from: "100", to: "105" });
  });
  it("spaces around a number are ignored; anything that is not a number finds nothing", () => {
    expect(consistRange(" 101 ", " 105 ")).toEqual({ from: "101", to: "105" });
    for (const bad of ["abc", "10abc", "1,5", "--1"]) expect(consistRange(bad, "105")).toBeNull();
    expect(consistRange("101", "x")).toBeNull();
  });
  it("a very long number is a number (and finds nothing, below)", () => { expect(consistRange("9".repeat(80), "9".repeat(81))).not.toBeNull(); });
});

describe("Train Summary: Find on odd input", () => {
  it("a reversed range (from > to) finds nothing", async () => { await open(); find("105", "101"); await waitFor(none); expect(document.querySelector("table")).toBeNull(); });
  it("a non-numeric box finds nothing", async () => { await open(); find("abc", "105"); await waitFor(none); find("10abc", "105"); await waitFor(none); });
  it("only spaces in both boxes finds nothing", async () => { await open(); find("   ", "  "); await waitFor(none); });
  it("only the from box typed: the to box is read as 999 and shows it, and the matching consists are listed", async () => {
    await open(); find("101", "");
    await waitFor(() => expect(document.querySelector("table")).not.toBeNull());
    expect(boxes().map(b => b.value)).toEqual(["101", "999"]);
    expect(document.querySelector(".wp-note")!.textContent).toBe("Search results for Consist: from 101 to 999");
    expect(consists()[0]).toBe("101-2");
  });
  it("only the to box typed: the from box is read as 100", async () => {
    await open(); find("", "103");
    await waitFor(() => expect(document.querySelector("table")).not.toBeNull());
    expect(boxes().map(b => b.value)).toEqual(["100", "103"]);
    expect(consists()).toEqual(["101-2", "103-3"]);
  });
  it("one consist: a range of one number lists exactly that consist, numbered 1", async () => {
    await open(); find("101", "101");
    await waitFor(() => expect(document.querySelector("table")).not.toBeNull());
    expect(consists()).toEqual(["101-2"]);
    expect(document.querySelectorAll("tr.ch")).toHaveLength(1);
  });
  it("many consists: the whole captured range lists every consist, each with its four rows of twelve columns", async () => {
    await open(); find("100", "999");
    await waitFor(() => expect(document.querySelector("table")).not.toBeNull());
    const n = document.querySelectorAll("tr.ch").length;
    expect(n).toBe(12);
    const cols = (tr: Element) => [...tr.children].reduce((s, td) => s + Number(td.getAttribute("colspan") || 1), 0);
    const rows = [...document.querySelectorAll("table.wp-train tr")];
    expect(rows).toHaveLength(n * 4);
    expect(new Set(rows.map(cols))).toEqual(new Set([12]));    // consists with fewer cars keep their empty cells: the table stays square
  });
  it("a very long number in the box never lands in a table; the note wraps anywhere so it cannot widen the page", async () => {
    await open(); find("101", "9".repeat(60));
    await waitFor(() => expect(document.querySelector("table")).not.toBeNull());
    expect(document.querySelector<HTMLElement>(".wp-note")!.style.overflowWrap).toBe("anywhere");
  });
  it("Enter in a box does nothing (the reference has a Find button only)", async () => {
    await open(); const [f, t] = boxes();
    fireEvent.change(f, { target: { value: "101" } }); fireEvent.change(t, { target: { value: "105" } });
    fireEvent.keyDown(f, { key: "Enter" }); fireEvent.keyDown(t, { key: "Enter" });
    await new Promise(r => setTimeout(r, 50));
    expect(document.querySelector("table")).toBeNull();
  });
  it("pressing Find again with the same range keeps the list (no flicker back to empty)", async () => {
    await open(); find("101", "105");
    await waitFor(() => expect(document.querySelector("table")).not.toBeNull());
    fireEvent.click(screen.getByRole("button", { name: "Find" }));
    expect(consists()).toEqual(["101-2", "103-3", "105-2"]);
  });
});

describe("Train Summary: the − 100 % + control", () => {
  const winZoom = () => parseFloat((document.querySelector(".win") as HTMLElement).style.zoom);
  const label = () => document.querySelector(".wv-zoom b")!.textContent;
  it("is there, starts at 100 % and steps in whole 10 % steps from 50 % to 300 %", async () => {
    await open();
    expect(label()).toBe("100%");
    const zi = screen.getByTitle("Zoom in"), zo = screen.getByTitle("Zoom out");
    for (let i = 0; i < 30; i++) fireEvent.click(zi);
    expect(label()).toBe("300%");
    for (let i = 0; i < 40; i++) fireEvent.click(zo);
    expect(label()).toBe("50%");
  });
  it("zooming keeps the results and the typed boxes, and the window's zoom follows the percentage", async () => {
    await open(); find("101", "105");
    await waitFor(() => expect(document.querySelector("table")).not.toBeNull());
    const z100 = winZoom();
    fireEvent.click(screen.getByTitle("Zoom in")); fireEvent.click(screen.getByTitle("Zoom in"));
    expect(winZoom()).toBeCloseTo(z100 * 1.2, 2);
    expect(consists()).toEqual(["101-2", "103-3", "105-2"]); expect(boxes().map(b => b.value)).toEqual(["101", "105"]);
    find("500", "600"); await waitFor(none);
    expect(label()).toBe("120%"); expect(winZoom()).toBeCloseTo(z100 * 1.2, 2);
  });
  it("opened again after leaving, the page is back at 100 % (as the reference's window)", async () => {
    await open(); fireEvent.click(screen.getByTitle("Zoom in"));
    expect(label()).toBe("110%");
    cleanup(); await open();
    expect(label()).toBe("100%");
  });
  it("the heading box and the table carry no frozen height, so a wrapped heading grows the box instead of overflowing its border", async () => {
    await open(); find("101", "105");
    await waitFor(() => expect(document.querySelector("table")).not.toBeNull());
    expect(document.querySelector<HTMLElement>(".wp-head")!.style.height).toBe("");
    expect(document.querySelector<HTMLElement>("table.wp-train")!.style.height).toBe("");
    expect(document.querySelector<HTMLElement>(".page")!.style.height).toBe("");
  });
});

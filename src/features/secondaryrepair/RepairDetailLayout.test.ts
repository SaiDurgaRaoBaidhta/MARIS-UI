import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/* The captured layout of VHSR09I (Repair Detail): the six rows of entry boxes under the list table, in the table's columns, inside the card. */
type Node = { c?: string; s?: Record<string, string>; a?: Record<string, string>; k?: (Node | string)[] };
const layout = JSON.parse(readFileSync("public/screens/egl_VHSR09I.json", "utf8")) as { ch: number; body: Node[] };
const frame = (JSON.parse(readFileSync("public/data/frames.json", "utf8")) as Record<string, { cv: string }>)["egl:VHSR09I"];
const px = (n: Node, p: string) => parseFloat(n.s?.[p] ?? "");
const all: Node[] = [];
const walk = (n: Node | string) => { if (typeof n === "string") return; all.push(n); n.k?.forEach(walk); };
layout.body.forEach(walk);
const w = (name: string) => all.find(n => n.a?.["data-w"] === name)!;
const card = all.find(n => n.c?.includes("k-plainbg"))!, table = w("DETAILS");
const ths = ((table.k![0] as Node).k![0] as Node).k![0] as Node;
const heads = (ths.k as Node[]).map(h => parseFloat(h.s!.width));
const names = [["txtStockNo1", "txtStockNo11", "txtStockNo12", "txtStockNo13", "txtStockNo14", "txtStockNo15"], ["txtSerNo", "txtSerNo1", "txtSerNo2", "txtSerNo3", "txtSerNo4", "txtSerNo5"],
  ["txtPartCd", "txtPartCd1", "txtPartCd2", "txtPartCd3", "txtPartCd4", "txtPartCd5"], ["txtFaultCd", "txtFaultCd1", "txtFaultCd2", "txtFaultCd3", "txtFaultCd4", "txtFaultCd5"],
  ["txtQty", "txtQty1", "txtQty2", "txtQty3", "txtQty4", "txtQty5"]];

describe("VHSR09I layout", () => {
  const inner = px(table, "width") - 2, total = heads.reduce((a, b) => a + b, 0);
  it("puts each column of boxes under its table column (within 1px), 6px inside it", () => {
    let x = px(table, "left") + 1;
    names.forEach((col, i) => {
      const colW = inner * heads[i] / total;
      col.forEach(nm => { expect(Math.abs(px(w(nm), "left") - (x + 6))).toBeLessThanOrEqual(1); expect(Math.abs(px(w(nm), "width") - (colW - 12))).toBeLessThanOrEqual(1); });
      x += colW;
    });
  });
  it("spaces the rows evenly, below the table, inside the card with equal side margins", () => {
    const tops = names[0].map(n => px(w(n), "top"));
    tops.slice(1).forEach((t, i) => expect(t - tops[i]).toBe(38));
    expect(tops[0]).toBeGreaterThanOrEqual(px(table, "top") + px(table, "height"));
    expect(tops[5] + 30).toBeLessThanOrEqual(px(card, "height"));
    expect(px(card, "height") - (tops[5] + 30)).toBeLessThanOrEqual(20);
    expect(Math.abs(px(table, "left") - (px(card, "width") - px(table, "left") - px(table, "width")))).toBeLessThanOrEqual(2);
  });
  it("keeps the five buttons inside the card with equal margins and leaves no empty band under them", () => {
    const b = ["pbtAddRepair", "Push_Button2", "pbtLaborDetail", "pbtClear", "pbtReturn"].map(w);
    const L = px(card, "left"), R = L + px(card, "width");
    expect(Math.abs((px(b[0], "left") - L) - (R - px(b[4], "left") - px(b[4], "width")))).toBeLessThanOrEqual(2);
    expect(px(card, "top") + px(card, "height")).toBeLessThanOrEqual(px(b[0], "top"));
    expect(layout.ch - (px(b[0], "top") + 28)).toBeLessThanOrEqual(40);
    expect(frame.cv).toContain(`height: ${layout.ch}px`);
  });
});

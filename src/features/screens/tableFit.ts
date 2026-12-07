/* A captured table that filled its box. The capture froze the table at the box's pixel width (width: 622px in a 626px box),
 * but the reference lays the table out against its box (`.k-tbl table { width: auto; min-width: 100% }`), so when the box
 * stretches with the page the table stretches with it and its columns share the room. Without this, the table stays at its
 * captured width and leaves empty white beside its last column. */
import type { CSSProperties } from "react";

/** how close (px) a table's captured width must be to its box's to count as "filling" it: the box's border and scroll bar */
const FILLS = 8;

/** the table's style with its frozen width taken off when it spanned its box, so it follows the box; otherwise as it was */
export function fluidTable(style: CSSProperties, boxWidth?: number): CSSProperties {
  const w = typeof style.width === "string" && /px$/.test(style.width) ? parseFloat(style.width) : typeof style.width === "number" ? style.width : NaN;
  if (!boxWidth || !Number.isFinite(w) || Math.abs(boxWidth - w) > FILLS) return style;
  const { width: _w, minWidth: _m, ...rest } = style;       // eslint-disable-line @typescript-eslint/no-unused-vars
  return rest;
}

/** a box's pixel width from its style, or undefined (auto, a percentage) */
export function boxWidth(style: CSSProperties): number | undefined {
  const w = typeof style.width === "number" ? style.width : typeof style.width === "string" && /px$/.test(style.width) ? parseFloat(style.width) : NaN;
  return Number.isFinite(w) ? w : undefined;
}

/** the part of a cell's box that shows: a table scrolls inside its own box (`.k-tbl { overflow: auto }`), so cells beyond the box's
 *  edge (a 49-column table in a 1161px box) are not on the page, and must not make the page think its content is that wide */
export function visiblePart(cell: { left: number; right: number }, box?: { left: number; right: number }): { left: number; right: number } {
  if (!box) return cell;
  return { left: Math.max(cell.left, box.left), right: Math.max(Math.min(cell.right, box.right), Math.max(cell.left, box.left)) };
}

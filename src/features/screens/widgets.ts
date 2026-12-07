/* A widget's state on a bound screen (the clean API pages draw the old layout with it), by its EGL name, and the
 * VAST colour names the old layouts use. No screen runs on the old screen logic: every page calls the Java APIs. */

/** one widget's state, by its EGL name (the layout's data-w) */
export interface LiveWidget {
  type: string;
  value?: string;            // text fields, labels, button captions
  checked?: boolean;         // toggle buttons
  items?: string[];          // drop-down lists, radio sets
  rows?: string[][];         // tables (container details): one string per column
  columns?: string[];
  selected?: number[];       // 1-based
  enabled?: boolean;         // false: off; true: on even where the layout has it read-only (a page unlocks it)
  visible?: false;
  fg?: string; bg?: string; color?: string;
  focus?: true;
  title?: string;
}

/* VAST colour names the old screens use -> CSS */
const VAST: Record<string, string> = { grey75: "#bfbfbf", grey50: "#7f7f7f", grey25: "#404040", darkgreen: "#006400", darkred: "#8b0000", darkblue: "#00008b",
  darkcyan: "#008b8b", darkmagenta: "#8b008b", darkyellow: "#8b8b00", lightgrey: "#d3d3d3", lightgray: "#d3d3d3" };
export const cssColor = (c?: string) => {
  if (!c) return undefined;
  const k = c.trim().toLowerCase().replace(/\s+/g, "");
  return VAST[k] || k;
};

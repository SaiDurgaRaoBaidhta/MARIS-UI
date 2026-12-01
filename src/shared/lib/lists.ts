/* The old screens' drop-down lists: their selection is a 1-based index into the list's items (0 = nothing chosen). */

/** the 1-based index of a value among the items (spaces ignored), 0 when it is not there */
export const at = (items: string[], v: string) => Math.max(0, items.findIndex(x => x.trim() === v.trim()) + 1);

/** the item at a 1-based index, trimmed; "" for 0 or an index past the end */
export const pick = (items: string[], i: number) => (i > 0 ? (items[i - 1] ?? "").trim() : "");

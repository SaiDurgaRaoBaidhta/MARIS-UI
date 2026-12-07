/* A value from the middleware written into an old screen's field. Two different rules are in use; each page keeps its own. */

/** null / undefined -> "", anything else as text (an object as "[object Object]") */
export const toText = (v: unknown) => (v == null ? "" : String(v));

/** null / undefined and objects -> "", anything else as text */
export const scalarText = (v: unknown) => (v == null || typeof v === "object" ? "" : String(v));

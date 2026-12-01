/* A request's query string. Three different rules are in use; each API file keeps its own. */

/** every entry as it is: "a=1&b=" */
export const queryOf = (o: Record<string, string>) => new URLSearchParams(o).toString();

/** entries left empty ("" or undefined) are not sent; numbers as text */
export const queryOfSet = (o: Record<string, string | number | undefined>) =>
  new URLSearchParams(Object.entries(o).filter(([, v]) => v !== undefined && v !== "").map(([k, v]) => [k, String(v)])).toString();

/** the entries that are not "" (as search params, for a template string) */
export const nonEmptyParams = (o: object) => new URLSearchParams(Object.entries(o).filter(([, v]) => v !== ""));

/* Dates: the old screens show and take MM-DD-YYYY (MM/DD/YYYY too); the clean API speaks yyyy-MM-dd. */

/** yyyy-MM-dd (the API's dates) as the old screens show them, MM-DD-YYYY; anything else as it is */
export const toMdy = (v: string | null | undefined): string => {
  const m = /^\s*(\d{4})-(\d{2})-(\d{2})\s*$/.exec(v ?? "");
  return m ? `${m[2]}-${m[3]}-${m[1]}` : (v ?? "");
};

/** a date typed on the old screen (MM-DD-YYYY or MM/DD/YYYY, or already yyyy-MM-dd) as the API takes it, yyyy-MM-dd;
 * anything that is not a real date goes as typed, so the API answers with the old screen's date message */
export const toIso = (v: string | null | undefined): string => {
  const s = (v ?? "").trim();
  const m = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(s), i = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m && !i) return s;
  const [y, mo, d] = m ? [m[3], m[1].padStart(2, "0"), m[2].padStart(2, "0")] : [i![1], i![2], i![3]];
  const t = new Date(Date.UTC(+y, +mo - 1, +d));
  return t.getUTCFullYear() === +y && t.getUTCMonth() === +mo - 1 && t.getUTCDate() === +d ? `${y}-${mo}-${d}` : s;
};

/** the old screens show and take MM-DD-YYYY (or MM/DD/YYYY); the clean API speaks yyyy-MM-dd */
export const toIso = (v: string) => { const m = /^\s*(\d{2})[-/](\d{2})[-/](\d{4})\s*$/.exec(v); return m ? `${m[3]}-${m[1]}-${m[2]}` : v.trim(); };
export const toMdy = (v: string) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v.trim()); return m ? `${m[2]}-${m[3]}-${m[1]}` : v; };

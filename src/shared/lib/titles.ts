/* A screen's title and its code are two things: the title is shown as the heading and in the path, the code (VHMT01I) is the
 * badge beside the heading. The screens' own titles carry the code as text ("VHMT01I - Make Train"), in whatever letter case
 * the old screen typed it ("Vhmt01I - Make Train", "vhDVS1 - Daily Vehicle Status"), so it is taken out wherever a title is shown. */

/** letters then a digit, five characters or more ("VHMT01I", "Vhct01", "vhDVS1", "VHCY01", "VH001"; not "ICS2" or "Sprint 4"), or a VH code with no digit ("VHMARI") */
const isCode = (s: string) => (/^[A-Za-z]{2,}\d[A-Za-z0-9]*$/.test(s) && s.length >= 5) || /^VH[A-Z]{2,}I$/i.test(s);

const D = "[-\u2013\u2014]{1,2}";   // a dash, an en dash, an em dash, or two dashes ("MRS00 -- New Maris Signon")
const FRONT = new RegExp(`^([A-Za-z0-9]+)\\s*${D}\\s*(.*)$`), END = new RegExp(`^(.*\\S)\\s+${D}\\s*([A-Za-z0-9]+)$`), MID = new RegExp(`\\s+${D}\\s+([A-Za-z0-9]+)(?=\\s+${D}\\s+)`, "g");

/** "VHRV01I - Vehicle Repair Tracking", "Vehicle Repair Tracking - VHRV01I" or "A - VHRV01I - B" -> [CODE, name] (the first code, in capitals, as the badge shows it);
 *  no code in it -> ["", title]. The name is never empty: a title that is only a code (or a code and a dash) keeps the code as its name, there is nothing else to call it. */
export function splitTitle(t: string): [string, string] {
  let name = t.trim(), code = "";
  const take = (c: string) => { code ||= c.toUpperCase(); };
  for (let i = 0; i < 4; i++) {
    const f = FRONT.exec(name); if (f && isCode(f[1])) { take(f[1]); name = f[2].trim(); continue; }
    const e = END.exec(name); if (e && isCode(e[2])) { take(e[2]); name = e[1].trim(); continue; }
    break;
  }
  name = name.replace(MID, (all, c: string) => isCode(c) ? (take(c), "") : all);
  if (isCode(name)) { take(name); name = ""; }   // only a code (or two): the first code is the name
  return code ? [code, name || code] : ["", t];
}

/** the title without its code: what the heading and the path show */
export const plainTitle = (t: string) => splitTitle(t)[1];

/* Old VHYT08I's 30 car positions, three rows of ten: each slot's widgets by their EGL names. */
const COL = ["Text2101", "Text2111", "Text2211", "Text2311", "Text2411", "Text2511", "Text2611", "Text2711", "Text2811", "Text2911"];
const HOME = ["Text212", "Text213", "Text222", "Text232", "Text242", "Text252", "Text262", "Text272", "Text282", "Text292"];
const STAT = ["Push_Button312", "Push_Button313", "Push_Button331", "Push_Button341", "Push_Button351", "Push_Button361", "Push_Button371",
  "Push_Button381", "Push_Button391", "Push_Button3101"];
const ROW = ["2", "1", ""];                                              // slots 1-10, 11-20, 21-30
/** slot (1..30) -> its widgets: position button (LABEL-n), car (CAR-NO-n), home yard (HOME-YRD-n), train (CON-n), status (VEH-STAT-n) */
export function slotWidgets(slot: number) {
  const r = Math.floor((slot - 1) / 10), i = (slot - 1) % 10, s = ROW[r];
  const pos = slot === 1 ? "Push_Button3" : slot <= 12 ? `Push_Button3${slot - 1}` : slot <= 29 ? `Push_Button3${slot + 1}` : "Push_Button332";
  return { pos, car: `${COL[i]}1${s}`, con: `${COL[i]}13${s}`, home: `${HOME[i]}1${s}`, stat: `${STAT[i]}${s}` };
}

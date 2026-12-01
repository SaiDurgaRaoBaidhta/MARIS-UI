/* The old screens this module replaces: old screen code -> its new page (found by features/screens/cleanPages.ts). Each page
 * draws the old screen's own layout (BoundScreen). */
import type { ReactNode } from "react";
import { PmSchedulePage } from "./PmSchedulePage";
import { ByPmTypePage, HoursByYardPage, HoursDescendingPage, HoursToNextPage, MtbiPage, PrevMaintPage } from "./PrevMaintPage";

export const CLEAN_SCREENS: Record<string, () => ReactNode> = {
  VHHPM1I: () => <PrevMaintPage />,         // criteria, printers, Hard Copy; Display opens the report's window:
  VHHPR1I: () => <HoursByYardPage />,       // 1 PM hours by home yard
  VHHPM2I: () => <MtbiPage />,              // 2 PM hours with MTBI
  VHPMR1I: () => <ByPmTypePage />,          // 3 PM hours by PM type
  VHHPD1I: () => <HoursDescendingPage />,   // 4 PM hours descending
  VHHPD2I: () => <HoursToNextPage />,       // 5 hours to next PM
  VHPMS01I: () => <PmSchedulePage />,       // schedule / reschedule a PM (update)
};

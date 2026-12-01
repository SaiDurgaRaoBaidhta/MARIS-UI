/* The old screens this module replaces: old screen code -> its new page. The UI finds this file by itself
 * (features/<module>/screens.tsx). Each page draws the old screen's own layout (BoundScreen). */
import type { ReactNode } from "react";
import { IcsCriteriaPage, IcsMenuPage, IcsReportPage } from "./IcsReportPage";

export const CLEAN_SCREENS: Record<string, () => ReactNode> = {
  VHIC30I: () => <IcsCriteriaPage />,   // ICS reports: criteria, Display and Hard Copy
  VHIC31I: () => <IcsReportPage />,     // ICS reports: the report
  VHIC32I: () => <IcsMenuPage />,       // ICS reports menu: its only square opens VHIC30I
};

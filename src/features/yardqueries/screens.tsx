/* The old screens this module replaces: old screen code -> its new page. The UI finds this file by itself
 * (features/<module>/screens.tsx). Each page draws the old screen's own layout (BoundScreen) and reads what the window that
 * opened it handed over (its params / the query of its key: whichReport, yrdTrkgYrd, startDate, endDate …). */
import type { ReactNode } from "react";
import { HistoryPage } from "./HistoryPage";
import { OutOfServicePage } from "./OutOfServicePage";
import { OverridesPage } from "./OverridesPage";
import { ReportsPage } from "./ReportsPage";
import { ShopStatusPage } from "./ShopStatusPage";
import { YardLocationPage } from "./YardLocationPage";

export const CLEAN_SCREENS: Record<string, () => ReactNode> = {
  VHYT27I: () => <ReportsPage />,               // the reports criteria window
  VHYT25I: () => <ShopStatusPage />,            // shop status report
  VHYT29I: () => <HistoryPage kind="cars" />,    // car location history
  VHYT33I: () => <HistoryPage kind="status" />,  // yard vehicle status history
  VHYT26I: () => <YardLocationPage />,          // yard location status report
  VHYT32I: () => <OutOfServicePage />,          // reason out of service, detail (6) or summary (7)
  VHYT34I: () => <OverridesPage />,             // make / break overrides (update)
};

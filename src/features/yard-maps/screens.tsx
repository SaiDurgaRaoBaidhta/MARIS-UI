/* The old screens this module rebuilds: the System Wide Map (Update), VHYT99I, opened from the Vehicle Yard Tracking Update
 * Menu. (The inquiry menu's System Wide Map is the EGL form VHSW01I, rebuilt in features/yardreports.) Collected by
 * features/screens/cleanPages.ts. */
import type { ReactNode } from "react";
import { SystemWideMapPage } from "./systemWide/SystemWideMapPage";

export const CLEAN_SCREENS: Record<string, () => ReactNode> = {
  VHYT99I: () => <SystemWideMapPage />,
};

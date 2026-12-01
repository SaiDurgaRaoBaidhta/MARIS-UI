/* The old screens this module replaces: old screen code -> its new page. The UI finds this file by itself
 * (features/<module>/screens.tsx). Each page draws the old screen's own layout (BoundScreen). */
import type { ReactNode } from "react";
import { CarLocationPage, ConsistMaintenancePage, SplitConsistPage, TrainSwapPage } from "./ConsistMaintenancePages";
import { LayUpPage, ReconfigureConfirmPage, ReconfigurePage } from "./TrainPages";

export const CLEAN_SCREENS: Record<string, () => ReactNode> = {
  VHMT01I: () => <ConsistMaintenancePage kind="makeTrain" />,   // make train (update)
  VHCM01I: () => <ConsistMaintenancePage kind="combine" />,     // combine trains (update)
  VHCT01I: () => <ConsistMaintenancePage kind="clear" />,       // clear train (update)
  VHCC01I: () => <ConsistMaintenancePage kind="change" />,      // change consist (update)
  VHSC01I: () => <SplitConsistPage />,                          // split consist (update)
  VHTS01I: () => <TrainSwapPage />,                             // train swap (update)
  VHCY01I: () => <CarLocationPage />,                           // change a car's location (update)
  VHLT01I: () => <LayUpPage />,                                 // lay-up a train (update)
  VHTR01I: () => <ReconfigurePage />,                           // reconfigure a train (update)
  VHTR02I: () => <ReconfigureConfirmPage />,                    // its confirmation, opened over it by Reconfigure
};

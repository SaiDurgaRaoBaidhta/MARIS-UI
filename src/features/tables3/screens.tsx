/* The old screens this module replaces: old screen code -> its new page. The UI finds this file by itself
 * (features/<module>/screens.tsx). */
import type { ReactNode } from "react";
import { ComponentSerialsPage, SerialDetailPage, SerialGeoPage, SerialHoursPage } from "./ComponentSerialsPage";

export const CLEAN_SCREENS: Record<string, () => ReactNode> = {
  VHCF49I: () => <ComponentSerialsPage />,   // component serial list
  VHCF50I: () => <SerialDetailPage />,       // its detail view / update
  VHCF51I: () => <SerialHoursPage />,        // its serial hours
  VHCF52I: () => <SerialGeoPage />,          // its serial geo data
};

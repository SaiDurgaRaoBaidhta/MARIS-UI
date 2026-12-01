/* The old screens this module replaces: old screen code -> its new page (found by features/screens/cleanPages.ts). The
 * non-map pages draw the old screen's own layout (BoundScreen); the yard / shop map codes are opened as the drawn map
 * (features/yard-maps, app/router.tsx) and keep their pages here only as a fallback. */
import type { ReactNode } from "react";
import { HaywardYardPage } from "./HaywardYardPage";
import { CarMovePage, OrientationPage, YardPrintPage } from "./MovePages";
import { ConsistVerifyPage, HaywardYardMapPage, PseudoPrintPage, PseudoTrainPage } from "./PseudoTrainPages";
import { ReasonCheckPage, ShopAdminMapPage, ShopMovePage } from "./ShopAdminPages";
import { TrackingMapPage } from "./TrackingMapPage";
import { FixOrderPage, MoveReasonPage, TrackPage, TrackReportPage } from "./TrackPages";
import { CarHistoryPrintPage, ForceClearPage, PseudoCorrectionPage, ShopActivityPage, ShopActivityPrintPage } from "./YardTrackingMiscPages";

export const CLEAN_SCREENS: Record<string, () => ReactNode> = {
  VHYT40I: () => <TrackingMapPage map="dublin" code="VHYT40I" title="Dublin/Pleasanton Yard Map" kind="inquiry" />,
  VHYT41I: () => <TrackingMapPage map="dublin-update" code="VHYT41I" title="Dublin/Pleasanton Yard Map (Update)" kind="update" />,
  VHYT50I: () => <TrackingMapPage map="pittsburg" code="VHYT50I" title="Pittsburg/Bay Point Yard Map" kind="inquiry" />,
  VHYT51I: () => <TrackingMapPage map="pittsburg-update" code="VHYT51I" title="Pittsburg/Bay Point Yard Map (Update)" kind="update" />,
  VHYT04I: () => <TrackingMapPage map="hayward-shop" code="VHYT04I" title="Hayward Shop Map" kind="shop" />,
  VHYT05I: () => <HaywardYardPage />,           // Hayward yard update map
  VHYT08I: () => <TrackPage />,                 // Yard detail inquiry: one track's cars
  VHYT02I: () => <TrackReportPage />,           // yard tracking report printer window
  VHYT06I: () => <MoveReasonPage />,            // change a car's move reason
  VHYT14I: () => <FixOrderPage />,              // fix the order of cars on a track
  VHYT11I: () => <CarMovePage />,               // move cars on a track
  VHYT13I: () => <OrientationPage />,           // a car's orientation
  VHYT24I: () => <YardPrintPage />,             // yard print
  VHYT10I: () => <ShopAdminMapPage map="hayward" code="VHYT10I" title="Hayward Shop Map (Update)" />,
  VHYT95I: () => <ShopAdminMapPage map="richmond" code="VHYT95I" title="Richmond Shop Map (Update)" />,
  VHYT03I: () => <ShopMovePage />,              // shop car move
  VHYT42I: () => <ReasonCheckPage />,           // its "reason not changed" check window
  VHYT09I: () => <PseudoTrainPage />,           // Pseudo status train
  VHYT01I: () => <PseudoPrintPage />,           // its printer window
  VHYT07I: () => <HaywardYardMapPage />,        // Hayward yard map
  VHYT12I: () => <ConsistVerifyPage />,         // Verify / reset a pseudo train (update)
  VHYT60I: () => <TrackingMapPage map="concord-shop" code="VHYT60I" title="Concord Shop Map" kind="shop" />,
  VHYT96I: () => <TrackingMapPage map="richmond-shop" code="VHYT96I" title="Richmond Shop Map" kind="shop" />,
  VHYT31I: () => <ShopActivityPage />,          // shop activity list / print
  VHYT23I: () => <ShopActivityPrintPage />,     // its printer window
  VHYT22I: () => <CarHistoryPrintPage />,       // car history print
  VHYT52I: () => <PseudoCorrectionPage />,      // pseudo train correction (update)
  VHYT54I: () => <ForceClearPage />,            // force clear (update)
};

/* The old screens this module replaces: old screen code -> its new page (found by features/screens/cleanPages.ts). Each page
 * draws the old screen's own layout (BoundScreen); a child window opens as its own page over the one that opened it. */
import type { ReactNode } from "react";
import { BatchReportPage, LAYOUTS } from "./BatchReportPage";
import { CarHoursPage } from "./CarHoursPage";
import { CarInquiryPage, CarInquiryReportPage } from "./CarInquiryPage";
import { CarStatusHistoryPage, CarStatusHistoryPrintPage } from "./CarStatusHistoryPage";
import { ConsistLogListPage, ConsistLogPage } from "./ConsistLogPage";
import { ConsistSymptomPage, ConsistSymptomViewPage, StatusTrainDetailPage, StatusTrainListPage, StatusTrainPage } from "./ConsistTrackingPage";
import { DailyStatusPage, DailyStatusPage2, DailyStatusPage3, DailyStatusPrintPage } from "./DailyStatusPage";
import { FleetReportPage } from "./FleetReportPage";
import { HomeYardFleetPage, HomeYardFleetPrintPage } from "./HomeYardFleetPage";
import { CarStatusChangePage, ConsistOrientationPage, DncSheetPage, ScramPage } from "./MiscPages";
import { RepeaterCarsPage, RepeaterIncidentsPage } from "./RepeaterCarsPage";
import { HomeYardStatusPage, StatusCarsPage, StatusNogoPage, StatusSummaryPage, StatusTypeSummaryPage, YardStatusPage } from "./StatusReportPage";
import { VehicleHistoryPage, VehicleHistoryReportPage, VehicleStatusPage, VehicleStatusReportPage } from "./VehiclePages";

export const CLEAN_SCREENS: Record<string, () => ReactNode> = {
  // the batch print reports (VHCP01I, VHDP01I, VHFO01I, VHMC01I, VHMR01-03I, VHNG01I, VHOT01I, VHPS01I, VHRC03I, VHPT01I, VHYTOTI)
  ...Object.fromEntries(Object.keys(LAYOUTS).map(code => [code, () => <BatchReportPage code={code} />])),
  VHCSH1I: () => <CarStatusHistoryPage />,      // Car status history
  VHCSH2I: () => <CarStatusHistoryPrintPage />, // its printer window
  VHHF01I: () => <HomeYardFleetPage />,         // Home yard fleet summary
  VHHF02I: () => <HomeYardFleetPrintPage />,    // its printer window
  VHCHR1I: () => <CarHoursPage />,              // Car hours report
  VHFR01I: () => <FleetReportPage />,           // Fleet report
  VHRC01I: () => <RepeaterCarsPage />,          // Repeater cars criteria
  VHRC02I: () => <RepeaterIncidentsPage />,     // its incident list
  VHYS01I: () => <HomeYardStatusPage />,        // Home yard status criteria
  VHYS02I: () => <StatusCarsPage family="home-yard-status" />,            // Base / Status report
  VHYS03I: () => <StatusNogoPage family="home-yard-status" />,            // NOGO report
  VHYS04I: () => <StatusSummaryPage family="home-yard-status" />,         // Summary report
  VHYS05I: () => <StatusTypeSummaryPage family="home-yard-status" />,     // summary by car type
  VHYS06I: () => <YardStatusPage />,            // Yard status criteria
  VHYS07I: () => <StatusCarsPage family="yard-status" />,            // Base / Status report
  VHYS08I: () => <StatusNogoPage family="yard-status" />,            // NOGO report
  VHYS09I: () => <StatusSummaryPage family="yard-status" />,         // Summary report
  VHYS10I: () => <StatusTypeSummaryPage family="yard-status" />,     // summary by car type
  VHSV01I: () => <VehicleStatusPage />,         // Vehicle status criteria
  VHSV02I: () => <VehicleStatusReportPage />,   // its report
  VHSV04I: () => <VehicleHistoryPage />,        // Vehicle history criteria
  VHSV05I: () => <VehicleHistoryReportPage />,  // its report
  VHSV07I: () => <CarInquiryPage />,            // Car status / history inquiry (car)
  VHSV06I: () => <CarInquiryReportPage />,      // its report
  VHST05I: () => <StatusTrainPage />,           // Consist tracking: status train criteria
  VHST02I: () => <StatusTrainListPage />,       // its summary list
  VHST04I: () => <StatusTrainDetailPage />,     // its car details
  VHST01I: () => <ConsistSymptomPage />,        // symptom criteria (from VHIE03I)
  VHST03I: () => <ConsistSymptomViewPage />,    // its consist view
  VHCO01I: () => <ConsistOrientationPage />,    // Consist orientation report
  VHDC01I: () => <DncSheetPage />,              // Reprint D & C sheet
  VHSCM1I: () => <ScramPage />,                 // SCRAM report
  VHCHG1I: () => <CarStatusChangePage />,       // Change car status (update)
  VHCL01I: () => <ConsistLogPage />,            // Consist log criteria
  VHCL02I: () => <ConsistLogListPage />,        // its consist list
  VHDVS1I: () => <DailyStatusPage />,           // Daily vehicle status
  VHDVS2I: () => <DailyStatusPage2 />,          // its 2nd page
  VHDVS3I: () => <DailyStatusPage3 />,          // its 3rd page
  VHDVS4I: () => <DailyStatusPrintPage />,      // its printer window
};

/* The old screens this module replaces: old screen code -> its new page (found by features/screens/cleanPages.ts). Each page
 * draws the old screen's own layout (BoundScreen). */
import type { ReactNode } from "react";
import { ConsistLookupPage, IncidentLogPage, ReportPrinterPage } from "./IncidentEventsPages";
import { EventDetailPage, SymptomHistoryPage, WorksheetPage } from "./WorksheetPages";

export const CLEAN_SCREENS: Record<string, () => ReactNode> = {
  VHIE01I: () => <IncidentLogPage />,     // Revenue incident log
  VHIE02I: () => <ReportPrinterPage />,   // its printer selection (also the work sheet's and an event's Print)
  VHIE03I: () => <WorksheetPage />,       // Vehicle desk work sheet (revenue event log)
  VHIE04I: () => <EventDetailPage />,     // an event's detail window (update, delete, create incident)
  VHIE06I: () => <ConsistLookupPage />,   // Train or car look up
  VHIE07I: () => <SymptomHistoryPage />,  // Symptom code history (the work sheet's Search)
};

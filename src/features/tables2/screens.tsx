/* The old screens this module replaces: old screen code -> its new page. The UI finds this file by itself
 * (features/<module>/screens.tsx). Each page draws the old screen's own layout (BoundScreen). */
import type { ReactNode } from "react";
import { MessageCarsPage, MessageDetailPage, MessageErrorsPage, MessagesPage, MessagesPrintPage } from "./MessagesPage";

export const CLEAN_SCREENS: Record<string, () => ReactNode> = {
  VHCCS04I: () => <MessagesPage />,             // MRS messages received
  VHCCS05I: () => <MessageDetailPage />,        // a message's detail and Update
  VHCCS06I: () => <MessageCarsPage />,          // its cars
  VHCCS07I: () => <MessageErrorsPage />,        // its errors
  VHCCS18I: () => <MessagesPrintPage />,        // its hard copy
};

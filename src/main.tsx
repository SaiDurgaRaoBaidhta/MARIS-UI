import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles/index.css";
import App from "./app/App";
import { installSelPop } from "./shared/ui/selPop";

installSelPop();   // drop-downs open the reference's own list

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);

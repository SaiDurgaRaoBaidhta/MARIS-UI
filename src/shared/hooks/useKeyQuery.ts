import { useApp } from "@/shared/lib/app-state";

/** the query part of the screen key the page was opened with ("VHCI02I?car=4124" -> car=4124) */
export function useKeyQuery(): URLSearchParams {
  const app = useApp();
  const top = app.stack[app.stack.length - 1];
  const key = top && top.kind === "screen" ? top.key : "";
  return new URLSearchParams(key.includes("?") ? key.slice(key.indexOf("?") + 1) : "");
}

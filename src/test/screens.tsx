/* Renders an old screen's clean page as the app does (its layout from public/screens, see test/fetch.ts) and follows the
 * pages it opens (a child screen opens over it; Return / Back goes back), for tests of pages built on BoundScreen.
 *   const ui = renderScreen("VHCCS04I");  field(ui, "Text2")  -> the input named Text2 (the EGL widget name) */
import { render, screen, waitFor } from "@testing-library/react";
import { useEffect, useRef } from "react";
import { expect } from "vitest";
import { CLEAN_PAGES } from "@/features/screens/cleanPages";
import { eglCode } from "@/features/screens/ScreenPage";
import { AppProvider, useApp } from "@/shared/lib/app-state";

function Pages({ code }: { code: string }) {
  const app = useApp();
  const opened = useRef(false);
  useEffect(() => { if (opened.current) return; opened.current = true; app.go({ kind: "screen", key: "egl:" + code, label: code }); });
  const top = app.stack[app.stack.length - 1];
  if (top.kind !== "screen") return <p>{top.kind}</p>;
  const page = CLEAN_PAGES[eglCode(top.key).toUpperCase()];
  return <div data-page={eglCode(top.key).toUpperCase()} key={app.stack.length}>{page ? page() : `no page for ${top.key}`}</div>;
}

export function renderScreen(code: string) {
  return render(<AppProvider><Pages code={code} /></AppProvider>);
}

/** the page in front is this old screen, with its layout drawn */
export async function onScreen(code: string) {
  await waitFor(() => expect(document.querySelector(`[data-page="${code.toUpperCase()}"] .frame .canvas`)).not.toBeNull(), { timeout: 5000 });
}

/** a field, drop-down or text area by its EGL widget name */
export function field<T extends HTMLElement = HTMLInputElement>(name: string): T {
  const e = document.querySelector<T>(`.frame [name="${name}"]`);
  if (!e) throw new Error(`no widget ${name} on the screen`);
  return e;
}

/** a push button by its caption */
export const button = (caption: string) => screen.getByRole("button", { name: caption });

/** the rows a table (by its container's EGL name) shows: each row's cell texts */
export function rowsOf(name: string): string[][] {
  const t = document.querySelector(`.frame [data-w="${name}"] table, .frame [data-w="${name}"]`);
  return [...(t?.querySelectorAll("tbody tr") ?? [])].map(tr => [...tr.querySelectorAll("td")].map(td => td.textContent ?? "")).filter(r => r.some(Boolean));
}

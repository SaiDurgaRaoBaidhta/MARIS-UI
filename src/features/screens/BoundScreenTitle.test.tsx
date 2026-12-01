import { render, screen, waitFor } from "@testing-library/react";
import { useEffect, useRef } from "react";
import { describe, expect, it } from "vitest";
import { AppProvider, useApp } from "@/shared/lib/app-state";
import { fakeMiddleware } from "@/test/fetch";
import { BoundScreen } from "./BoundScreen";

function Open({ code, label }: { code: string; label: string }) {
  const app = useApp(), done = useRef(false);
  useEffect(() => { if (!done.current) { done.current = true; app.go({ kind: "screen", key: "egl:" + code, label }); } });
  const top = app.stack[app.stack.length - 1];
  return top.kind === "screen" ? <><BoundScreen code={code} widgets={{}} /><i data-testid="crumb">{app.titleOf(top)}</i></> : null;
}

describe("a bound screen while its layout loads, and when it has none", () => {
  it("heads the page with the name it was opened as, the code only as the badge, and the path never shows the code", async () => {
    fakeMiddleware({});
    render(<AppProvider><Open code="VHMT01I" label="Vhmt01I - Make Train" /></AppProvider>);
    await waitFor(() => expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/^Make Train$/));
    expect(document.querySelector(".wv-code")).toHaveTextContent(/^VHMT01I$/);
    await waitFor(() => expect(screen.getByTestId("crumb")).toHaveTextContent(/^Make Train$/));
  });
  it("a screen with no layout still has its name as the heading (not the code) and says why", async () => {
    fakeMiddleware({});
    render(<AppProvider><Open code="ZZZZ99I" label="Some Opened Name" /></AppProvider>);
    expect(await screen.findByRole("alert")).toHaveTextContent("ZZZZ99I: this screen has no layout");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/^Some Opened Name$/);
    expect(document.querySelector(".wv-code")).toHaveTextContent(/^ZZZZ99I$/);
  });
});

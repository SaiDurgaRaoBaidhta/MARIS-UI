import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AppProvider, pageTitle, useApp } from "@/shared/lib/app-state";
import { fakeMiddleware } from "@/test/fetch";
import { PageHead } from "./PageHead";

/** what the top bar's path shows for the page in front */
function Crumb() { const app = useApp(); return <i data-testid="crumb">{app.titleOf(app.stack[app.stack.length - 1])}</i>; }
/** the provider checks the session first, so the page is there a moment later */
async function show(head: React.ReactNode) { fakeMiddleware({}); render(<AppProvider>{head}<Crumb /></AppProvider>); await waitFor(() => expect(document.querySelector("#wv-head")).not.toBeNull()); }

describe("PageHead: the screen code is the badge, not also text", () => {
  it("a title that carries its code as text shows the name in the heading and the path, the code only as the badge", async () => {
    await show(<PageHead title="Vhmt01I - Make Train" code="VHMT01I" />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/^Make Train$/);
    expect(document.querySelector(".wv-code")).toHaveTextContent(/^VHMT01I$/);
    await waitFor(() => expect(screen.getByTestId("crumb")).toHaveTextContent(/^Make Train$/));
  });
  it("takes the badge from the title when the page gives no code, in capitals", async () => {
    await show(<PageHead title="vhDVS1 - Daily Vehicle Status" />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/^Daily Vehicle Status$/);
    expect(document.querySelector(".wv-code")).toHaveTextContent(/^VHDVS1$/);
  });
  it("a given code wins over the one in the title", async () => {
    await show(<PageHead title="Vhct01 - Clear Train" code="VHCT01I" />);
    expect(document.querySelector(".wv-code")).toHaveTextContent(/^VHCT01I$/);
  });
  it("a title with no code is shown as it is (and so are screens that were already clean)", async () => {
    await show(<PageHead title="Combine Train" code="VHCM01I" />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/^Combine Train$/);
    expect(document.querySelector(".wv-code")).toHaveTextContent(/^VHCM01I$/);
    await waitFor(() => expect(screen.getByTestId("crumb")).toHaveTextContent(/^Combine Train$/));
  });
});

describe("PageHead: edge cases", () => {
  it("a page's own code is shown in capitals, even when the registry spells it Vhccs18i", async () => {
    await show(<PageHead title="Daily Status" code="Vhccs18i" />);
    expect(document.querySelector(".wv-code")).toHaveTextContent(/^VHCCS18I$/);
  });
  it("a title that is only a code is never an empty heading, and the code is not shown twice", async () => {
    await show(<PageHead title="VHCCS05I" code="VHCCS05I" />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/^VHCCS05I$/);
    expect(document.querySelector(".wv-code")).toHaveTextContent(/^$/);
    await waitFor(() => expect(screen.getByTestId("crumb")).toHaveTextContent(/^VHCCS05I$/));
  });
  it("a code with nothing after the dash is not an empty heading", async () => {
    await show(<PageHead title="VHCCS05I - " />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/^VHCCS05I$/);
  });
  it("words with digits stay in the heading and the badge stays empty", async () => {
    await show(<PageHead title="Yard 2 Report - Sprint 4" />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/^Yard 2 Report - Sprint 4$/);
    expect(document.querySelector(".wv-code")).toHaveTextContent(/^$/);
  });
});

describe("the path's name for a page that has not said its own title", () => {
  it("never carries the code", () => {
    expect(pageTitle({ kind: "screen", key: "egl:VHMT01I", label: "Vhmt01I - Make Train" })).toBe("Make Train");
    expect(pageTitle({ kind: "screen", key: "egl:VHMT01I", label: "Make Trains" })).toBe("Make Trains");
    expect(pageTitle({ kind: "home" })).toBe("Home");
  });
});

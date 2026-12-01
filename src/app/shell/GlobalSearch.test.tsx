import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AppProvider } from "@/shared/lib/app-state";
import { fakeMiddleware } from "@/test/fetch";
import { GlobalSearch } from "./GlobalSearch";

describe("global search: the Screens group", () => {
  it("shows a screen's name whole (nothing in front of the first dash is cut off) and its code only as the small detail", async () => {
    fakeMiddleware({ "GET /api/v1/auth/me": () => ({ body: { user: "T", role: "ADMIN", name: "T", roles: ["ADMIN"] } }) });
    render(<AppProvider><GlobalSearch /></AppProvider>);
    const box = await screen.findByLabelText("Search everything");
    fireEvent.change(box, { target: { value: "MRS_Serial_No" } });
    await waitFor(() => expect(document.querySelector(".sd-res, [role=listbox]") ?? document.body).toHaveTextContent("MRS_Serial_No - Detail view Feb. 2005"));
    expect(document.body).toHaveTextContent("VHCF50I");   // the code is the detail line
    expect(document.body).not.toHaveTextContent(/VHCF50I - /);
  });
});

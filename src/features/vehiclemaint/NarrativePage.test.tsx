import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { AppProvider } from "@/shared/lib/app-state";
import { fakeMiddleware } from "@/test/fetch";
import { button, field, onScreen } from "@/test/screens";
import { NarrativePage } from "./NarrativePage";

const first = { incdNo: "29990010", reprDocNo: 0, currentRow: 1, maxRows: 2, userGrp: "BRIGHTCO", dateNarr: "11-01-2026", timeNarr: "10:15", narr: "FIRST", ciPart: "", canPrev: false, canNext: true };
const second = { ...first, currentRow: 2, narr: "MOVED", ciPart: "CI / ACTION", canPrev: true, canNext: false };
const params = new URLSearchParams({ incdNo: "29990010", currentRow: "1", maxRows: "2", narr: "FIRST", timeNarr: "10.15.00" });
const show = async () => { render(<AppProvider><div data-page="VHNAR01I"><NarrativePage params={params} /></div></AppProvider>); await onScreen("VHNAR01I"); };
const csrf = { "GET /api/v1/auth/csrf": () => ({ status: 204 }) };

describe("Narrative maintenance (old VHNAR01I), drawn as the old screen", () => {
  it("opens with the parent's narrative and steps to the next one", async () => {
    const mw = fakeMiddleware({
      "GET /api/v1/vehicle-maintenance/narratives/opening": () => ({ body: first }),
      "GET /api/v1/vehicle-maintenance/narratives/step": () => ({ body: second }),
    });
    await show();
    await waitFor(() => expect(field<HTMLTextAreaElement>("mleCurrentNarrative")).toHaveValue("FIRST"));
    expect(field("txtIncdNo")).toHaveValue("29990010");
    expect(mw.calls("/api/v1/vehicle-maintenance/narratives/opening")[0].query.get("incdNo")).toBe("29990010");
    expect(button("Prv")).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(button("Nxt"));
    await waitFor(() => expect(field<HTMLTextAreaElement>("mleCurrentNarrative")).toHaveValue("MOVED"));
    expect(field("txtCIMsg")).toHaveValue("CI / ACTION");
    expect(mw.calls("/api/v1/vehicle-maintenance/narratives/step")[0].query.get("direction")).toBe("next");
  });

  it("adds a narrative (VHXNR2A) and shows the new last one", async () => {
    const mw = fakeMiddleware({ ...csrf,
      "GET /api/v1/vehicle-maintenance/narratives/opening": () => ({ body: first }),
      "POST /api/v1/vehicle-maintenance/narratives": () => ({ body: { message: "Incd Narrative added successfully.", narrative: { ...first, currentRow: 3, maxRows: 3, narr: "NEW" } } }),
    });
    await show();
    await waitFor(() => expect(field("txtnarrno")).toHaveValue("1"));
    await userEvent.type(field<HTMLTextAreaElement>("mleNewNarrative"), "NEW");
    await userEvent.click(button("Add Narrative"));
    expect(await screen.findByText("Incd Narrative added successfully.")).toBeInTheDocument();
    expect(mw.calls("/api/v1/vehicle-maintenance/narratives")[0].body).toMatchObject({ incdNo: "29990010", maxRows: 2, narrative: "NEW" });
    expect(field("txtnarrno")).toHaveValue("3");
  });

  it("rewrites the narrative shown (VHXNR7A), keeping its CI part, and shows the middleware's refusal", async () => {
    const mw = fakeMiddleware({ ...csrf,
      "GET /api/v1/vehicle-maintenance/narratives/opening": () => ({ body: second }),
      "POST /api/v1/vehicle-maintenance/narratives/update": req => (req.body as { narrative: string }).narrative.trim()
        ? { body: { message: "Incd Narrative updated successfully." } } : { status: 400, body: { detail: "Invalid Narrative." } },
    });
    await show();
    const box = field<HTMLTextAreaElement>("mleCurrentNarrative");
    await waitFor(() => expect(box).toHaveValue("MOVED"));
    await userEvent.clear(box);
    await userEvent.click(button("Update Narrative"));
    expect(await screen.findByText("Invalid Narrative.")).toBeInTheDocument();
    await userEvent.type(box, "MOVED AGAIN");
    await userEvent.click(button("Update Narrative"));
    expect(await screen.findByText("Incd Narrative updated successfully.")).toBeInTheDocument();
    expect(mw.calls("/api/v1/vehicle-maintenance/narratives/update")[1].body).toMatchObject({ narrative: "MOVED AGAIN", ciPart: "CI / ACTION", currentRow: 2 });
  });
});

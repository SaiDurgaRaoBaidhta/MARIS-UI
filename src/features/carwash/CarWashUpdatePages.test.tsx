import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { CLEAN_PAGES } from "@/features/screens/cleanPages";
import { fakeMiddleware } from "@/test/fetch";
import { button, field, onScreen, renderScreen } from "@/test/screens";

const csrf = { "GET /api/v1/auth/csrf": () => ({ status: 204 }) };

describe("Consist Wash - Add (old VHCWA2I), drawn as the old screen", () => {
  const start = { washDate: "2026-11-14", yards: ["DY", "HY", "CY", "RY"], message: "Enter Data" };

  it("gets the consist's cars when the date is left and records the wash", async () => {
    const mw = fakeMiddleware({ ...csrf,
      "GET /api/v1/car-wash/consist-washes/start": () => ({ body: start }),
      "GET /api/v1/car-wash/consist-washes/consist": () => ({ body: { consist: "201", date: "2026-11-14", dashNo: 2, cars: ["1101", "1802", "1503"], found: true,
        alreadyWashed: false, message: "Enter Yard and Time Consist was Washed" } }),
      "GET /api/v1/car-wash/car-washes/time": () => ({ body: { time: "07:15:00", valid: true, message: "ok" } }),
      "POST /api/v1/car-wash/consist-washes": () => ({ body: { message: "Car Wash History Records Were Updated" } }),
    });
    renderScreen("VHCWA2I"); await onScreen("VHCWA2I");
    await waitFor(() => expect(field("Text6")).toHaveValue("11-14-2026"));
    expect(button("Update")).toHaveAttribute("aria-disabled", "true");
    await userEvent.type(field("txtFromdate"), "201");
    await userEvent.click(field("Text6")); await userEvent.tab();
    await waitFor(() => expect(field("Text2")).toHaveValue("1503"));          // CAR-NO3
    expect(field("Text7")).toHaveValue("1101");
    expect(field("txtTodate")).toHaveValue("2");
    expect(mw.calls("/api/v1/car-wash/consist-washes/consist")[0].query.get("date")).toBe("2026-11-14");
    await userEvent.type(field("Text4"), "hy");
    await userEvent.type(field("Text1"), "0715");
    await userEvent.click(button("Update"));
    expect(await screen.findAllByText("Car Wash History Records Were Updated")).not.toHaveLength(0);
    expect(mw.calls("/api/v1/car-wash/consist-washes").at(-1)?.body).toEqual({ consist: "201", date: "2026-11-14", time: "0715", yard: "HY" });
  });

  it("does not offer Update for a consist already washed", async () => {
    fakeMiddleware({ ...csrf,
      "GET /api/v1/car-wash/consist-washes/start": () => ({ body: start }),
      "GET /api/v1/car-wash/consist-washes/consist": () => ({ body: { consist: "201", date: "2026-11-14", dashNo: 2, cars: ["1101"], found: true,
        alreadyWashed: true, message: "This Consist Has Already Been Washed on the Date You Entered" } }),
    });
    renderScreen("VHCWA2I"); await onScreen("VHCWA2I");
    await userEvent.type(field("txtFromdate"), "201");
    await userEvent.click(field("Text6")); await userEvent.tab();
    expect(await screen.findByText("This Consist Has Already Been Washed on the Date You Entered")).toBeInTheDocument();   // a pop-up message, not a box on the screen
    await userEvent.type(field("Text4"), "HY"); await userEvent.type(field("Text1"), "0715");
    expect(button("Update")).toHaveAttribute("aria-disabled", "true");
  });
});

describe("Dummy Consist Wash - Add (old VHCWA3I), drawn as the old screen", () => {
  const start = { washDate: "2026-11-14", consist: "088", yards: ["DY", "HY", "CY", "RY"], message: "Please Enter Data" };

  it("checks the time when it is left, then records the cars", async () => {
    const mw = fakeMiddleware({ ...csrf,
      "GET /api/v1/car-wash/car-washes/start": () => ({ body: start }),
      "GET /api/v1/car-wash/car-washes/time": () => ({ body: { time: "07:15:00", valid: true, message: "Enter Car numbers and press Update button to update" } }),
      "POST /api/v1/car-wash/car-washes": () => ({ body: { message: "Car Wash History records were updated. Enter more data.", cars: ["1101"] } }),
    });
    renderScreen("VHCWA3I"); await onScreen("VHCWA3I");
    await waitFor(() => expect(field("Text6")).toHaveValue("11-14-2026"));
    expect(field("txtFromdate")).toHaveValue("088");
    expect(button("Update")).toHaveAttribute("aria-disabled", "true");
    await userEvent.type(field("Text4"), "CY");
    await userEvent.type(field("Text1"), "0715"); await userEvent.tab();
    await waitFor(() => expect(field("Text1")).toHaveValue("07:15:00"));
    await userEvent.type(field("Text7"), "1101");
    await userEvent.click(button("Update"));
    expect(await screen.findByText("Car Wash History records were updated. Enter more data.")).toBeInTheDocument();
    const body = mw.calls("/api/v1/car-wash/car-washes").at(-1)?.body as { cars: string[]; consist: string; date: string; yard: string };
    expect(body.cars).toHaveLength(10);
    expect(body).toMatchObject({ consist: "088", date: "2026-11-14", yard: "CY" });
    expect(body.cars[0]).toBe("1101");
  });

  it("keeps Update off while the time is wrong, and marks an invalid car with B", async () => {
    let valid = false;
    fakeMiddleware({ ...csrf,
      "GET /api/v1/car-wash/car-washes/start": () => ({ body: start }),
      "GET /api/v1/car-wash/car-washes/time": () => ({ body: valid ? { time: "07:15:00", valid: true, message: "ok" } : { time: "25:01:00", valid: false, message: "THE TIME(HOURS) YOU ENTERED IS OUT OF RANGE" } }),
      "POST /api/v1/car-wash/car-washes": () => ({ status: 400, body: { detail: "Car with B is invalid car number; Please re enter the correct car number", invalidBoxes: [3] } }),
    });
    renderScreen("VHCWA3I"); await onScreen("VHCWA3I");
    await userEvent.type(field("Text1"), "2501"); await userEvent.tab();
    expect(await screen.findByText("THE TIME(HOURS) YOU ENTERED IS OUT OF RANGE")).toBeInTheDocument();
    expect(button("Update")).toHaveAttribute("aria-disabled", "true");
    valid = true;
    await userEvent.clear(field("Text1")); await userEvent.type(field("Text1"), "0715"); await userEvent.tab();
    await waitFor(() => expect(button("Update")).not.toHaveAttribute("aria-disabled", "true"));
    await userEvent.type(field("Text2"), "9999");
    await userEvent.click(button("Update"));
    expect(await screen.findByText(/Car with B is invalid car number/)).toBeInTheDocument();
    await waitFor(() => expect(field("Text17")).toHaveValue("B"));            // BAD3
  });

  it("are the pages of the old screens", () => { for (const c of ["VHCWA2I", "VHCWA3I"]) expect(CLEAN_PAGES[c]).toBeDefined(); });
});

describe("Consist Wash - Add (VHCWA2I) has no message box", () => {
  type N = { t: string; c?: string; s?: Record<string, string>; a?: Record<string, string>; k?: N[] };
  const layouts = import.meta.glob<{ body: N[] }>("../../../public/screens/egl_VHCWA2I.json", { eager: true, import: "default" });
  const client = Object.values(layouts)[0].body[0];
  const card = client.k!.find(n => /k-grp/.test(n.c ?? ""))!;
  const inCard = card.k!.find(n => n.c === "gc")!.k!;
  const px = (v?: string) => parseFloat(v ?? "0");
  const start = { washDate: "2026-11-14", yards: ["DY", "HY", "CY", "RY"], message: "Enter Data" };
  const consist = (extra: object) => ({ body: { consist: "201", date: "2026-11-14", dashNo: 2, cars: ["1101"], found: true, alreadyWashed: false, message: "", ...extra } });

  it("the layout no longer holds the old message line (Text5, the red line under the cars)", () => {
    expect(inCard.some(n => n.a?.["data-w"] === "Text5")).toBe(false);
  });
  it("the card ends just under the car boxes and holds every field; the buttons sit under the card", () => {
    const boxes = inCard.filter(n => n.t === "input" && /px$/.test(n.s?.height ?? ""));
    expect(boxes.length).toBeGreaterThan(10);
    const bottom = Math.max(...boxes.map(n => px(n.s!.top) + px(n.s!.height)));
    expect(bottom).toBeLessThanOrEqual(px(card.s!.height));
    expect(px(card.s!.height) - bottom).toBeLessThan(40);                       // no empty band under the cars
    const cardEnd = px(card.s!.top) + px(card.s!.height);
    const buttons = client.k!.filter(n => /\bbtn\b/.test(n.c ?? ""));
    expect(buttons).toHaveLength(3);
    for (const b of buttons) { expect(px(b.s!.top)).toBeGreaterThanOrEqual(cardEnd); expect(px(b.s!.top) - cardEnd).toBeLessThan(30); }
  });
  it("opening shows no 'Enter Data' pop-up (it was only a hint in the box), and the screen has no message field", async () => {
    fakeMiddleware({ ...csrf, "GET /api/v1/car-wash/consist-washes/start": () => ({ body: start }) });
    renderScreen("VHCWA2I"); await onScreen("VHCWA2I");
    await waitFor(() => expect(field("Text6")).toHaveValue("11-14-2026"));
    expect(document.querySelector('.frame [name="Text5"]')).toBeNull();
    expect(screen.queryByText("Enter Data")).toBeNull();
  });
  it("a message from finding the consist is a pop-up: an error when it is not found, plain when it is fine", async () => {
    let n = 0;
    fakeMiddleware({ ...csrf, "GET /api/v1/car-wash/consist-washes/start": () => ({ body: start }),
      "GET /api/v1/car-wash/consist-washes/consist": () => consist(n++ === 0 ? { found: false, cars: [], dashNo: 0, message: "Consist not found" } : { message: "Enter Wash Location and Time" }) });
    renderScreen("VHCWA2I"); await onScreen("VHCWA2I");
    await userEvent.type(field("txtFromdate"), "201");
    await userEvent.click(field("Text6")); await userEvent.tab();
    expect(await screen.findByText("Consist not found")).toBeInTheDocument();
    await userEvent.click(field("Text6")); await userEvent.tab();
    expect(await screen.findByText("Enter Wash Location and Time")).toBeInTheDocument();
  });
});

describe("Consist Wash - Add (VHCWA2I) and Dummy Consist Wash - Add (VHCWA3I): every old message reaches the user", () => {
  type N = { t: string; c?: string; s?: Record<string, string>; a?: Record<string, string>; k?: N[] };
  const frames = Object.values(import.meta.glob<Record<string, { cv: string }>>("../../../public/data/frames.json", { eager: true, import: "default" }))[0];
  const l3 = Object.values(import.meta.glob<{ ch: number; body: { s: Record<string, string>; k: N[] }[] }>("../../../public/screens/egl_VHCWA3I.json", { eager: true, import: "default" }))[0];
  const px = (v?: string) => parseFloat(v ?? "0");
  const start2 = { washDate: "2026-11-14", yards: ["DY", "HY", "CY", "RY"], message: "Enter Data" };
  const found = { body: { consist: "201", date: "2026-11-14", dashNo: 2, cars: ["1101"], found: true, alreadyWashed: false, message: "Enter Yard and Time Consist was Washed" } };
  const toastOf = (text: string) => screen.findByText(text).then(e => e.closest(".toast"));

  it("VHCWA3I: the layout holds no message line, the card ends under the buttons, the window ends under the card", () => {
    const all: N[] = []; const walk = (n: N) => { all.push(n); n.k?.forEach(m => typeof m === "object" && walk(m)); }; (l3.body as unknown as N[]).forEach(walk);
    expect(all.some(n => n.a?.["data-w"] === "Text5")).toBe(false);
    const client = l3.body[0]; const card = client.k[0];
    const buttons = all.filter(n => /\bbtn\b/.test(n.c ?? ""));
    expect(buttons).toHaveLength(3);
    const bottom = Math.max(...buttons.map(n => px(n.s?.top) + px(n.s?.height)));
    expect(px(card.s!.height) - bottom).toBeLessThan(40);
    expect(px(card.s!.height) - bottom).toBeGreaterThanOrEqual(0);
    expect(px(client.s.height) - (px(card.s!.top) + px(card.s!.height))).toBeLessThan(25);
    expect(frames["egl:VHCWA3I"].cv).toContain(`height: ${client.s.height}`);
    expect(l3.ch - px(client.s.height)).toBeLessThan(15);
  });
  it("VHCWA3I: opening shows no 'Please Enter Data' pop-up (only a hint in the old box)", async () => {
    fakeMiddleware({ ...csrf, "GET /api/v1/car-wash/car-washes/start": () => ({ body: { washDate: "2026-11-14", consist: "088", yards: ["CY"], message: "Please Enter Data" } }) });
    renderScreen("VHCWA3I"); await onScreen("VHCWA3I");
    await waitFor(() => expect(field("Text6")).toHaveValue("11-14-2026"));
    expect(screen.queryByText("Please Enter Data")).toBeNull();
  });
  it("VHCWA2I: a wrong time says why when it is left (as the old time check did) and keeps Update off", async () => {
    let valid = false;
    const mw = fakeMiddleware({ ...csrf, "GET /api/v1/car-wash/consist-washes/start": () => ({ body: start2 }),
      "GET /api/v1/car-wash/consist-washes/consist": () => found,
      "GET /api/v1/car-wash/car-washes/time": () => ({ body: valid ? { time: "07:15:00", valid: true, message: "ok" } : { time: "25:01:00", valid: false, message: "THE TIME(HOURS) YOU ENTERED IS OUT OF RANGE" } }) });
    renderScreen("VHCWA2I"); await onScreen("VHCWA2I");
    await userEvent.type(field("txtFromdate"), "201");
    await userEvent.click(field("Text6")); await userEvent.tab();
    await waitFor(() => expect(field("Text7")).toHaveValue("1101"));
    await userEvent.type(field("Text4"), "HY"); await userEvent.type(field("Text1"), "2501"); await userEvent.tab();
    expect(await toastOf("THE TIME(HOURS) YOU ENTERED IS OUT OF RANGE")).toHaveClass("t-warn");
    expect(button("Update")).toHaveAttribute("aria-disabled", "true");
    valid = true;
    await userEvent.clear(field("Text1")); await userEvent.type(field("Text1"), "0715"); await userEvent.tab();
    await waitFor(() => expect(button("Update")).not.toHaveAttribute("aria-disabled", "true"));
    expect(mw.calls("/api/v1/car-wash/consist-washes").filter(c => c.method === "POST")).toHaveLength(0);
  });
  it("VHCWA2I: Update pressed straight after typing a wrong time is refused with the time's own message, and nothing is sent", async () => {
    const mw = fakeMiddleware({ ...csrf, "GET /api/v1/car-wash/consist-washes/start": () => ({ body: start2 }),
      "GET /api/v1/car-wash/consist-washes/consist": () => found,
      "GET /api/v1/car-wash/car-washes/time": () => ({ body: { time: "25:01:00", valid: false, message: "THE TIME(HOURS) YOU ENTERED IS OUT OF RANGE" } }) });
    renderScreen("VHCWA2I"); await onScreen("VHCWA2I");
    await userEvent.type(field("txtFromdate"), "201");
    await userEvent.click(field("Text6")); await userEvent.tab();
    await waitFor(() => expect(field("Text7")).toHaveValue("1101"));
    await userEvent.type(field("Text4"), "HY"); await userEvent.type(field("Text1"), "2501");
    await userEvent.click(button("Update"));
    expect(await screen.findByText("THE TIME(HOURS) YOU ENTERED IS OUT OF RANGE")).toBeInTheDocument();
    expect(mw.calls("/api/v1/car-wash/consist-washes").filter(c => c.method === "POST")).toHaveLength(0);
  });
  it("VHCWA2I: the hint that comes with a found consist is a blue pop-up, the refusal an orange one", async () => {
    let n = 0;
    fakeMiddleware({ ...csrf, "GET /api/v1/car-wash/consist-washes/start": () => ({ body: start2 }),
      "GET /api/v1/car-wash/consist-washes/consist": () => (n++ === 0 ? found : { body: { ...found.body, alreadyWashed: true, message: "This Consist Has Already Been Washed on the Date You Entered" } }) });
    renderScreen("VHCWA2I"); await onScreen("VHCWA2I");
    await userEvent.type(field("txtFromdate"), "201");
    await userEvent.click(field("Text6")); await userEvent.tab();
    expect(await toastOf("Enter Yard and Time Consist was Washed")).toHaveClass("t-info");
    await userEvent.click(field("Text6")); await userEvent.tab();
    expect(await toastOf("This Consist Has Already Been Washed on the Date You Entered")).toHaveClass("t-warn");
  });
});

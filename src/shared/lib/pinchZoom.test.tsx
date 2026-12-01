import { act, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createPinchStepper, PINCH_IDLE_MS, PINCH_STEP, stepZoom, usePinchZoom, ZOOM_MAX, ZOOM_MIN } from "./pinchZoom";

describe("stepZoom (what the − and + buttons do)", () => {
  it("moves a whole 10 %: 100 -> 110 -> 120, 100 -> 90", () => {
    expect(stepZoom(1, 1)).toBe(1.1);
    expect(stepZoom(1.1, 1)).toBe(1.2);
    expect(stepZoom(1, -1)).toBe(0.9);
  });
  it("never leaves a value like 0.99 or 1.0999999 (no float drift over many steps)", () => {
    let z = 1; for (let i = 0; i < 7; i++) z = stepZoom(z, 1);
    expect(z).toBe(1.7);
    for (let i = 0; i < 12; i++) z = stepZoom(z, -1);
    expect(z).toBe(0.5);
  });
  it("snaps an in-between value to a whole 10 %", () => {
    expect(stepZoom(0.97, 1)).toBe(1.1);
    expect(stepZoom(0.97, -1)).toBe(0.9);
  });
  it("stays between 50 % and 300 %", () => {
    expect(stepZoom(ZOOM_MAX, 1)).toBe(ZOOM_MAX);
    expect(stepZoom(ZOOM_MIN, -1)).toBe(ZOOM_MIN);
  });
});

describe("createPinchStepper", () => {
  it("gives one step per pinch of 40 and none for less", () => {
    const s = createPinchStepper();
    expect(s(-PINCH_STEP + 1, 0, 0)).toBe(0);
    expect(s(-1, 0, 10)).toBe(1);                       // the sum reaches 40: zoom in once
    expect(s(PINCH_STEP, 0, 20)).toBe(-1);              // the other way: zoom out once
  });
  it("a big pinch gives several steps at once", () => {
    expect(createPinchStepper()(-100, 0, 0)).toBe(2);   // 100 / 40 = 2 whole steps, 20 left over
  });
  it("keeps the leftover for the next event of the same pinch", () => {
    const s = createPinchStepper();
    expect(s(-25, 0, 0)).toBe(0);
    expect(s(-25, 0, 50)).toBe(1);                      // 50: one step, 10 left
    expect(s(-35, 0, 100)).toBe(1);                     // 45: one more
  });
  it("starts over after a pause, so a half pinch earlier does not count", () => {
    const s = createPinchStepper();
    expect(s(-30, 0, 0)).toBe(0);
    expect(s(-30, 0, PINCH_IDLE_MS + 1)).toBe(0);       // the earlier 30 is forgotten
  });
  it("counts a line-mode wheel (a mouse) as 16 per line", () => {
    expect(createPinchStepper()(-3, 1, 0)).toBe(1);     // 48 >= 40
  });
});

function Page({ enabled = true, start = 1 }: { enabled?: boolean; start?: number }) {
  const [z, setZ] = useState(start);
  usePinchZoom(z, setZ, enabled);
  return <div><div data-testid="area" /><input data-testid="in" /><div className="mvx-view"><i data-testid="map" /></div><output data-testid="z">{z}</output></div>;
}
const zoom = () => Number(screen.getByTestId("z").textContent);

afterEach(() => vi.restoreAllMocks());

describe("usePinchZoom", () => {
  it("a pinch out zooms in by 10 % and cancels the browser's page zoom", () => {
    render(<Page />);
    expect(fireEvent.wheel(screen.getByTestId("area"), { ctrlKey: true, deltaY: -40 })).toBe(false);   // preventDefault was called
    expect(zoom()).toBe(1.1);
  });
  it("a pinch in zooms out by 10 %", () => {
    render(<Page />);
    fireEvent.wheel(screen.getByTestId("area"), { ctrlKey: true, deltaY: 40 });
    expect(zoom()).toBe(0.9);
  });
  it("small wheel events add up to a step and the zoom is never an in-between value", () => {
    vi.spyOn(performance, "now").mockReturnValue(1000);
    render(<Page />);
    const a = screen.getByTestId("area");
    for (let i = 0; i < 3; i++) { fireEvent.wheel(a, { ctrlKey: true, deltaY: 10 }); expect(zoom()).toBe(1); }   // 30: not yet
    fireEvent.wheel(a, { ctrlKey: true, deltaY: 10 });                                                          // 40: one step
    expect(zoom()).toBe(0.9);
  });
  it("Cmd + wheel (Mac) zooms the same way", () => {
    render(<Page />);
    fireEvent.wheel(screen.getByTestId("area"), { metaKey: true, deltaY: -40 });
    expect(zoom()).toBe(1.1);
  });
  it("a fast pinch of several steps lands on a whole 10 %", () => {
    render(<Page />);
    fireEvent.wheel(screen.getByTestId("area"), { ctrlKey: true, deltaY: -130 });   // 3 steps
    expect(zoom()).toBe(1.3);
  });
  it("a plain wheel still scrolls: not cancelled, zoom unchanged", () => {
    render(<Page />);
    expect(fireEvent.wheel(screen.getByTestId("area"), { deltaY: -100 })).toBe(true);
    expect(zoom()).toBe(1);
  });
  it("a map keeps its own pinch zoom: the page zoom is left alone there", () => {
    render(<Page />);
    expect(fireEvent.wheel(screen.getByTestId("map"), { ctrlKey: true, deltaY: -100 })).toBe(true);
    expect(zoom()).toBe(1);
  });
  it("Ctrl + plus and minus step the zoom, Ctrl + 0 puts it back to 100 %", () => {
    render(<Page />);
    fireEvent.keyDown(window, { key: "+", ctrlKey: true }); fireEvent.keyDown(window, { key: "=", metaKey: true });
    expect(zoom()).toBe(1.2);
    fireEvent.keyDown(window, { key: "-", ctrlKey: true });
    expect(zoom()).toBe(1.1);
    expect(fireEvent.keyDown(window, { key: "0", ctrlKey: true })).toBe(false);
    expect(zoom()).toBe(1);
  });
  it("plain keys and Ctrl + Alt combinations are left alone", () => {
    render(<Page />);
    expect(fireEvent.keyDown(window, { key: "+" })).toBe(true);
    expect(fireEvent.keyDown(window, { key: "+", ctrlKey: true, altKey: true })).toBe(true);
    expect(zoom()).toBe(1);
  });
  it("Safari's pinch (gesture scale) steps by 10 % of change", () => {
    render(<Page />);
    const g = (type: string, scale: number) => { const e = new Event(type, { cancelable: true }) as Event & { scale: number }; e.scale = scale; act(() => { window.dispatchEvent(e); }); return e; };
    g("gesturestart", 1);
    expect(g("gesturechange", 1.05).defaultPrevented).toBe(true); expect(zoom()).toBe(1);          // under 10 %
    g("gesturechange", 1.12); expect(zoom()).toBe(1.1);
    g("gesturechange", 0.9); expect(zoom()).toBeLessThan(1.1);
  });
  it("does nothing when there is no zoom control (disabled)", () => {
    render(<Page enabled={false} />);
    expect(fireEvent.wheel(screen.getByTestId("area"), { ctrlKey: true, deltaY: -40 })).toBe(true);
    expect(fireEvent.keyDown(window, { key: "+", ctrlKey: true })).toBe(true);
    expect(zoom()).toBe(1);
  });
  it("stops at 300 % and 50 %", () => {
    render(<Page start={2.9} />);
    const a = screen.getByTestId("area");
    for (let i = 0; i < 5; i++) fireEvent.wheel(a, { ctrlKey: true, deltaY: -40 });
    expect(zoom()).toBe(ZOOM_MAX);
  });
});

describe("two zoom controls mounted at once, and mounting again", () => {
  function Two({ child }: { child: boolean }) {
    return <div><div data-testid="a"><Page /></div>{child && <div data-testid="b"><Page /></div>}</div>;
  }
  const zs = () => screen.getAllByTestId("z").map(o => Number(o.textContent));
  it("only the page in front (mounted last) zooms: no double step, the page under it does not change", () => {
    const { rerender } = render(<Two child />);
    fireEvent.wheel(screen.getAllByTestId("area")[0], { ctrlKey: true, deltaY: -40 });
    fireEvent.keyDown(window, { key: "+", ctrlKey: true });
    expect(zs()).toEqual([1, 1.2]);
    rerender(<Two child={false} />);                                   // the child closes: the page under it answers again
    fireEvent.keyDown(window, { key: "+", ctrlKey: true });
    expect(zs()).toEqual([1.1]);
  });
  it("mounting again leaves no listener behind (one step, not two) and starts from the new value", () => {
    const first = render(<Page />); first.unmount();
    render(<Page start={0.5} />);
    fireEvent.keyDown(window, { key: "+", ctrlKey: true });
    expect(zoom()).toBe(0.6);
  });
  it("a value set from outside (a page resetting its zoom) is what the next step starts from", () => {
    const { rerender } = render(<Page start={1.5} />);
    fireEvent.keyDown(window, { key: "+", ctrlKey: true });            // 1.6
    rerender(<Page key="x" start={1} />);                              // the page remounted at 100 %
    fireEvent.keyDown(window, { key: "+", ctrlKey: true });
    expect(zoom()).toBe(1.1);
  });
});

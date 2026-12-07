import { act, renderHook, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { AppProvider, useApp } from "@/shared/lib/app-state";
import { useKeyQuery } from "./useKeyQuery";
import { useRun } from "./useRun";

const wrapper = ({ children }: { children: ReactNode }) => <AppProvider>{children}</AppProvider>;
/** the hook, once the app has asked for a kept session (it renders its pages only then) */
async function mount<T>(hook: () => T) {
  const r = renderHook(hook, { wrapper });
  await waitFor(() => expect(r.result.current).not.toBeNull());
  return r;
}

describe("useRun: busy while a step runs, an error as a toast", () => {
  it("is busy during the step and not after it", async () => {
    const { result } = await mount(() => useRun());
    expect(result.current.busy).toBe(false);
    let release!: () => void;
    let done!: Promise<void>;
    act(() => { done = result.current.run(() => new Promise<void>(r => { release = r; })); });
    expect(result.current.busy).toBe(true);
    await act(async () => { release(); await done; });
    expect(result.current.busy).toBe(false);
  });

  it("shows a failed step's message as a toast and is not busy after it", async () => {
    const { result } = await mount(() => useRun());
    await act(async () => { await result.current.run(async () => { throw new Error("No car found"); }); });
    expect(result.current.busy).toBe(false);
    expect(await screen.findByText("No car found")).toBeInTheDocument();
  });
});

describe("useKeyQuery: the query part of the screen key", () => {
  it("reads it from the page on top, empty when there is none", async () => {
    const { result } = await mount(() => ({ q: useKeyQuery(), app: useApp() }));
    expect(result.current.q.toString()).toBe("");
    act(() => result.current.app.open({ kind: "screen", key: "VHCI02I?car=4124&yard=HY", label: "Change Incident" }));
    expect(result.current.q.get("car")).toBe("4124");
    expect(result.current.q.get("yard")).toBe("HY");
  });
});

import "@testing-library/jest-dom/vitest";
import { cleanup, configure } from "@testing-library/react";
import { afterEach, vi } from "vitest";

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

// CI runners are slower than a laptop: give findBy*/waitFor time for the scripted middleware to answer
configure({ asyncUtilTimeout: 5000 });
// jsdom has no scrolling; opening a page scrolls to the top
window.scrollTo = () => {};

// Node 26 takes over `localStorage` (its own, needing --localstorage-file), so jsdom's is missing: an in-memory one for the tests
if (typeof window !== "undefined" && !window.localStorage) {
  const mem = new Map<string, string>();
  const storage = {
    get length() { return mem.size; }, clear: () => mem.clear(), getItem: (k: string) => mem.get(k) ?? null,
    key: (i: number) => [...mem.keys()][i] ?? null, removeItem: (k: string) => { mem.delete(k); }, setItem: (k: string, v: string) => { mem.set(k, String(v)); },
  } as Storage;
  Object.defineProperty(window, "localStorage", { value: storage, configurable: true });
  Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true });
}
afterEach(() => { try { window.localStorage.clear(); } catch { /* none */ } });

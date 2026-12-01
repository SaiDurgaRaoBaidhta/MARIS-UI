/* State a page keeps while a child window is open over it. */
/** what a screen keeps while a child window is open over it: the page takes it back only when it comes back from that
 * child (leave() before app.open), a fresh visit starts empty */
export function keeper<T>() {
  const k: { v: T | null; back: boolean } = { v: null, back: false };
  return {
    /** the kept value when coming back from a child, else null (call in a useState initializer) */
    take: (): T | null => k.back ? k.v : null,
    /** call once the page has mounted */
    settled: () => { k.back = false; },
    save: (v: T) => { k.v = v; },
    leave: () => { k.back = true; },
  };
}

/** the words of an error a page shows in its toast: an Error's message, anything else as text */
export const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));

/* The two file functions the style-sheet checks use (vitest runs on Node); the app itself does not use Node types. */
declare module "node:fs" {
  export function readFileSync(path: string, encoding: "utf8"): string;
}

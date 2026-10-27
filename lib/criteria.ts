import type { BuyCriteria } from "./types";

// Criteria travel in the results URL so a search can be refreshed or shared.
export function encodeCriteria(c: BuyCriteria): string {
  const json = JSON.stringify(c);
  const b64 = typeof window === "undefined" ? Buffer.from(json).toString("base64") : btoa(unescape(encodeURIComponent(json)));
  return encodeURIComponent(b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""));
}

export function decodeCriteria(q: string | null): BuyCriteria | null {
  if (!q) return null;
  try {
    let b64 = decodeURIComponent(q).replace(/-/g, "+").replace(/_/g, "/");
    while (b64.length % 4) b64 += "=";
    const json = typeof window === "undefined" ? Buffer.from(b64, "base64").toString() : decodeURIComponent(escape(atob(b64)));
    return JSON.parse(json) as BuyCriteria;
  } catch {
    return null;
  }
}

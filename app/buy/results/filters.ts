import type { Listing } from "@/lib/types";
import { hasFeature } from "@/lib/normalize";

export const NONE = "__none";

export const CATEGORICAL = [
  { key: "source", label: "Listed on" },
  { key: "make", label: "Make" },
  { key: "model", label: "Model" },
  { key: "trim", label: "Trim" },
  { key: "condition", label: "Condition" },
  { key: "bodyType", label: "Body style" },
  { key: "fuelType", label: "Powertrain" },
  { key: "drivetrain", label: "Drivetrain" },
  { key: "transmission", label: "Transmission" },
  { key: "exteriorColor", label: "Exterior color" },
  { key: "interiorColor", label: "Interior color" },
  { key: "sellerType", label: "Seller type" },
  { key: "sellerName", label: "Seller" },
  { key: "sellerState", label: "State" },
  { key: "priceRating", label: "Source's deal rating" },
] as const;
export type CatKey = (typeof CATEGORICAL)[number]["key"];

export const NUMERIC = [
  { key: "price", label: "Price ($)" },
  { key: "year", label: "Model year" },
  { key: "mileage", label: "Mileage" },
  { key: "distanceMi", label: "Distance (mi)" },
  { key: "daysOnMarket", label: "Days listed" },
  { key: "mpgHwy", label: "Highway MPG" },
  { key: "matchScore", label: "Match score" },
] as const;
export type NumKey = (typeof NUMERIC)[number]["key"];

export interface Filters {
  text: string;
  cat: Partial<Record<CatKey, string[]>>;
  num: Partial<Record<NumKey, { min?: number; max?: number }>>;
  features: string[];
  hasVin: boolean;
  multiSource: boolean;
  hasPrice: boolean;
}

export const emptyFilters: Filters = { text: "", cat: {}, num: {}, features: [], hasVin: false, multiSource: false, hasPrice: false };

export const CONDITION_LABEL: Record<string, string> = { new: "New", used: "Used", cpo: "Certified pre-owned" };
export const SELLER_LABEL: Record<string, string> = { dealer: "Dealer", online_retailer: "Online retailer", private: "Private seller" };

export function catValues(l: Listing, key: CatKey): string[] {
  if (key === "source") return Array.from(new Set(l.sources.map((s) => s.sourceId)));
  const v = l[key as keyof Listing];
  return [v === null || v === undefined || v === "" ? NONE : String(v)];
}

export function passes(l: Listing, f: Filters, skip?: CatKey | "features"): boolean {
  if (f.text) {
    const hay = [l.title, l.sellerName, l.vin, l.trim, l.exteriorColor, l.notes, l.sellerCity, ...l.features].join(" ").toLowerCase();
    if (!f.text.toLowerCase().split(/\s+/).every((t) => hay.includes(t))) return false;
  }
  if (f.hasVin && !l.vin) return false;
  if (f.multiSource && l.sources.length < 2) return false;
  if (f.hasPrice && l.price === null) return false;
  for (const [k, sel] of Object.entries(f.cat) as [CatKey, string[]][]) {
    if (k === skip || !sel?.length) continue;
    if (!catValues(l, k).some((v) => sel.includes(v))) return false;
  }
  for (const [k, r] of Object.entries(f.num) as [NumKey, { min?: number; max?: number }][]) {
    const v = l[k] as number | null;
    if (v === null || v === undefined || !r) continue; // missing values stay visible
    if (r.min !== undefined && v < r.min) return false;
    if (r.max !== undefined && v > r.max) return false;
  }
  if (skip !== "features") for (const feat of f.features) if (!hasFeature(l, feat)) return false;
  return true;
}

export type SortKey = "match" | "priceAsc" | "priceDesc" | "mileage" | "distance" | "yearDesc" | "fresh";
export const SORTS: { key: SortKey; label: string }[] = [
  { key: "match", label: "Best match" },
  { key: "priceAsc", label: "Price: low to high" },
  { key: "priceDesc", label: "Price: high to low" },
  { key: "mileage", label: "Lowest mileage" },
  { key: "distance", label: "Closest" },
  { key: "yearDesc", label: "Newest model year" },
  { key: "fresh", label: "Newest listings" },
];

const nullLast = (a: number | null, b: number | null, dir = 1) =>
  a === null && b === null ? 0 : a === null ? 1 : b === null ? -1 : (a - b) * dir;

export function sortListings(list: Listing[], key: SortKey): Listing[] {
  const s = [...list];
  const cmp: Record<SortKey, (a: Listing, b: Listing) => number> = {
    match: (a, b) => b.matchScore - a.matchScore || nullLast(a.price, b.price),
    priceAsc: (a, b) => nullLast(a.price, b.price),
    priceDesc: (a, b) => nullLast(a.price, b.price, -1),
    mileage: (a, b) => nullLast(a.mileage, b.mileage),
    distance: (a, b) => nullLast(a.distanceMi, b.distanceMi),
    yearDesc: (a, b) => nullLast(a.year, b.year, -1),
    fresh: (a, b) => nullLast(a.daysOnMarket, b.daysOnMarket),
  };
  return s.sort(cmp[key]);
}

export function toCsv(list: Listing[]): string {
  const cols: (keyof Listing)[] = ["title", "year", "make", "model", "trim", "condition", "price", "mileage", "vin", "exteriorColor", "drivetrain", "fuelType", "sellerName", "sellerCity", "sellerState", "distanceMi", "daysOnMarket", "priceRating", "matchScore"];
  const esc = (v: unknown) => {
    const s = v === null || v === undefined ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const head = [...cols, "features", "sources", "urls"].join(",");
  const rows = list.map((l) =>
    [...cols.map((c) => esc(l[c])), esc(l.features.join("; ")), esc(l.sources.map((s) => s.name).join("; ")), esc(l.sources.map((s) => s.url).join(" "))].join(","),
  );
  return [head, ...rows].join("\n");
}

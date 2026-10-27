// Pure helpers shared by server and client: raw agent output -> Listing,
// dedupe/merge, and match scoring.
import type { BuyCriteria, Condition, Listing, SellerType, SourceRef } from "./types";
import { resolveSource } from "./sources";

export interface RawListing {
  source_id?: string | null;
  url: string;
  title?: string | null;
  year?: number | string | null;
  make?: string | null;
  model?: string | null;
  trim?: string | null;
  condition?: string | null;
  price?: number | string | null;
  msrp?: number | string | null;
  mileage?: number | string | null;
  vin?: string | null;
  stock_number?: string | null;
  exterior_color?: string | null;
  interior_color?: string | null;
  drivetrain?: string | null;
  fuel_type?: string | null;
  transmission?: string | null;
  body_type?: string | null;
  engine?: string | null;
  mpg_city?: number | string | null;
  mpg_hwy?: number | string | null;
  features?: string[] | null;
  seller_name?: string | null;
  seller_type?: string | null;
  seller_city?: string | null;
  seller_state?: string | null;
  seller_zip?: string | null;
  distance_mi?: number | string | null;
  days_on_market?: number | string | null;
  price_rating?: string | null;
  image_url?: string | null;
  notes?: string | null;
}

const num = (v: unknown): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(String(v).replace(/[^0-9.\-]/g, ""));
  return Number.isFinite(n) ? n : null;
};
const str = (v: unknown): string | null => {
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t && !/^(n\/?a|null|unknown|none|-)$/i.test(t) ? t : null;
};

function normCondition(v: unknown): Condition | null {
  const s = String(v ?? "").toLowerCase();
  if (!s) return null;
  if (s.includes("cert") || s === "cpo") return "cpo";
  if (s.includes("new")) return "new";
  if (s.includes("used") || s.includes("pre-owned") || s.includes("preowned")) return "used";
  return null;
}
function normSeller(v: unknown): SellerType | null {
  const s = String(v ?? "").toLowerCase();
  if (s.includes("private") || s.includes("owner")) return "private";
  if (s.includes("online") || s.includes("retail")) return "online_retailer";
  if (s.includes("dealer")) return "dealer";
  return null;
}
function normDrivetrain(v: unknown): string | null {
  const s = String(v ?? "").toUpperCase();
  if (!s) return null;
  if (s.includes("AWD") || s.includes("ALL")) return "AWD";
  if (s.includes("4WD") || s.includes("4X4") || s.includes("FOUR")) return "4WD";
  if (s.includes("FWD") || s.includes("FRONT")) return "FWD";
  if (s.includes("RWD") || s.includes("REAR")) return "RWD";
  return str(v);
}
function normFuel(v: unknown): string | null {
  const s = String(v ?? "").toLowerCase();
  if (!s) return null;
  if (s.includes("plug")) return "Plug-in hybrid";
  if (s.includes("hybrid")) return "Hybrid";
  if (s.includes("electric") || s === "ev") return "Electric";
  if (s.includes("diesel")) return "Diesel";
  if (s.includes("gas") || s.includes("petrol") || s.includes("flex")) return "Gas";
  return str(v);
}
const titleCase = (s: string | null) => (s ? s.replace(/\b\w/g, (c) => c.toUpperCase()) : s);

export function cleanVin(v: unknown): string | null {
  const s = String(v ?? "").toUpperCase().replace(/[^A-HJ-NPR-Z0-9]/g, "");
  return s.length === 17 ? s : null;
}

export function toListing(raw: RawListing, foundBy: string): Listing | null {
  const url = str(raw.url);
  if (!url || !/^https?:\/\//i.test(url)) return null; // every listing must cite where it came from
  const src = resolveSource(url, raw.source_id);
  const price = num(raw.price);
  const year = num(raw.year);
  const make = titleCase(str(raw.make));
  const model = str(raw.model);
  const trim = str(raw.trim);
  const ref: SourceRef = { sourceId: src.id, name: src.name, domain: src.domain, url, price, foundBy };
  const l: Listing = {
    id: "",
    title: str(raw.title) ?? [year, make, model, trim].filter(Boolean).join(" "),
    year: year && year > 1950 && year < 2100 ? Math.round(year) : null,
    make,
    model,
    trim,
    condition: normCondition(raw.condition),
    price: price && price > 500 ? Math.round(price) : null,
    msrp: num(raw.msrp),
    mileage: num(raw.mileage),
    vin: cleanVin(raw.vin),
    stockNumber: str(raw.stock_number),
    exteriorColor: titleCase(str(raw.exterior_color)),
    interiorColor: titleCase(str(raw.interior_color)),
    drivetrain: normDrivetrain(raw.drivetrain),
    fuelType: normFuel(raw.fuel_type),
    transmission: titleCase(str(raw.transmission)),
    bodyType: titleCase(str(raw.body_type)),
    engine: str(raw.engine),
    mpgCity: num(raw.mpg_city),
    mpgHwy: num(raw.mpg_hwy),
    features: Array.isArray(raw.features) ? raw.features.map((f) => String(f).trim()).filter(Boolean) : [],
    sellerName: str(raw.seller_name),
    sellerType: normSeller(raw.seller_type),
    sellerCity: titleCase(str(raw.seller_city)),
    sellerState: str(raw.seller_state)?.toUpperCase().slice(0, 2) ?? null,
    sellerZip: str(raw.seller_zip)?.slice(0, 5) ?? null,
    daysOnMarket: num(raw.days_on_market),
    priceRating: str(raw.price_rating),
    imageUrl: str(raw.image_url),
    notes: str(raw.notes),
    distanceMi: num(raw.distance_mi),
    sources: [ref],
    matchScore: 0,
  };
  l.id = dedupeKey(l);
  return l;
}

const slug = (s: string | null | undefined) => (s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");

export function dedupeKey(l: Listing): string {
  if (l.vin) return "vin:" + l.vin;
  if (l.stockNumber && l.sellerName) return `stk:${slug(l.sellerName)}:${slug(l.stockNumber)}`;
  const miles = l.mileage !== null ? Math.round(l.mileage / 250) : "x";
  return `fz:${slug(l.sellerName)}:${l.year}:${slug(l.model)}:${l.price ?? "x"}:${miles}`;
}

/** Merge b into a (same vehicle seen twice). Keeps the lowest price and fills gaps. */
export function mergeListing(a: Listing, b: Listing): Listing {
  const out: Listing = { ...a };
  for (const k of Object.keys(b) as (keyof Listing)[]) {
    if ((out[k] === null || out[k] === undefined) && b[k] !== null && b[k] !== undefined) {
      (out as unknown as Record<string, unknown>)[k] = b[k];
    }
  }
  const prices = [a.price, b.price].filter((p): p is number => p !== null);
  out.price = prices.length ? Math.min(...prices) : null;
  out.features = Array.from(new Set([...a.features, ...b.features]));
  const seen = new Set(a.sources.map((s) => s.url));
  out.sources = [...a.sources, ...b.sources.filter((s) => !seen.has(s.url))];
  if (a.distanceMi !== null && b.distanceMi !== null) out.distanceMi = Math.min(a.distanceMi, b.distanceMi);
  return out;
}

export function mergeInto(map: Map<string, Listing>, incoming: Listing[]): void {
  for (const l of incoming) {
    const prev = map.get(l.id);
    map.set(l.id, prev ? mergeListing(prev, l) : l);
  }
}

const featureHit = (features: string[], want: string) => {
  const w = want.toLowerCase();
  const alias: Record<string, string[]> = {
    "adaptive cruise control": ["adaptive cruise", "acc", "smart cruise", "dynamic radar cruise", "intelligent cruise"],
    "lane keeping assist": ["lane keep", "lane keeping", "lkas", "lane centering", "lane tracing"],
    "apple carplay": ["carplay"],
    "android auto": ["android auto"],
    "blind spot monitoring": ["blind spot", "blis", "bsm"],
    "heated seats": ["heated seat", "heated front"],
    "sunroof / moonroof": ["sunroof", "moonroof", "panoramic"],
    "third-row seating": ["third row", "3rd row", "7 passenger", "8 passenger"],
    "leather seats": ["leather"],
    "backup camera": ["backup camera", "rearview camera", "rear camera"],
    "remote start": ["remote start"],
    "navigation": ["navigation", "nav"],
  };
  const needles = alias[w] ?? [w];
  return features.some((f) => needles.some((n) => f.toLowerCase().includes(n)));
};

export function hasFeature(l: Listing, want: string): boolean {
  return featureHit(l.features, want);
}

/** 0-100 score: how well a listing fits what the user asked for. */
export function scoreListing(l: Listing, c: BuyCriteria): number {
  let score = 50;
  if (c.priceMax && l.price) score += l.price <= c.priceMax ? 10 + 10 * (1 - l.price / c.priceMax) : -25;
  if (c.mileageMax && l.mileage !== null) score += l.mileage <= c.mileageMax ? 8 * (1 - l.mileage / c.mileageMax) : -20;
  if (c.radiusMi && l.distanceMi !== null) score += 8 * Math.max(0, 1 - l.distanceMi / c.radiusMi);
  if (c.yearMin && l.year) score += l.year >= c.yearMin ? 4 : -15;
  if (c.conditions.length && l.condition) score += c.conditions.includes(l.condition) ? 4 : -10;
  if (c.fuelTypes.length && l.fuelType) score += c.fuelTypes.includes(l.fuelType) ? 6 : -15;
  if (c.drivetrains.length && l.drivetrain) score += c.drivetrains.includes(l.drivetrain) ? 4 : -8;
  for (const f of c.mustHave) score += hasFeature(l, f) ? 4 : -4;
  for (const f of c.niceToHave) score += hasFeature(l, f) ? 2 : 0;
  if (l.vin) score += 2;
  if (l.sources.length > 1) score += 2;
  return Math.max(0, Math.min(100, Math.round(score)));
}

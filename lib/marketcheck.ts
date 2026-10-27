// Optional structured source: MarketCheck active-inventory API (true ZIP + radius search).
// Enabled only when MARKETCHECK_API_KEY is set. Docs: https://docs.marketcheck.com/docs/api/cars/inventory
import type { BuyCriteria } from "./types";
import type { RawListing } from "./normalize";

const CAR_TYPE: Record<string, string> = { new: "new", used: "used", cpo: "certified" };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapListing(x: any): RawListing | null {
  const url = x.vdp_url || x.source && `https://${x.source}`;
  if (!url) return null;
  const b = x.build ?? {};
  const d = x.dealer ?? {};
  return {
    source_id: "marketcheck",
    url,
    title: x.heading,
    year: b.year,
    make: b.make,
    model: b.model,
    trim: b.trim,
    condition: x.is_certified ? "cpo" : x.inventory_type,
    price: x.price,
    msrp: x.msrp,
    mileage: x.miles,
    vin: x.vin,
    stock_number: x.stock_no,
    exterior_color: x.exterior_color,
    interior_color: x.interior_color,
    drivetrain: b.drivetrain,
    fuel_type: b.fuel_type,
    transmission: b.transmission,
    body_type: b.body_type,
    engine: b.engine,
    mpg_city: b.city_mpg,
    mpg_hwy: b.highway_mpg,
    features: [],
    seller_name: d.name,
    seller_type: x.seller_type === "private" ? "private" : "dealer",
    seller_city: d.city,
    seller_state: d.state,
    seller_zip: d.zip,
    distance_mi: x.dist,
    days_on_market: x.dom,
    image_url: x.media?.photo_links?.[0] ?? null,
    notes: x.source ? `Listed on ${x.source} (via MarketCheck)` : null,
  };
}

export async function searchMarketCheck(c: BuyCriteria, signal: AbortSignal): Promise<RawListing[]> {
  const key = process.env.MARKETCHECK_API_KEY;
  if (!key) return [];
  const vehicles = c.vehicles.filter((v) => v.make).length ? c.vehicles.filter((v) => v.make) : [{ make: "", model: "", trims: "" }];
  const types = c.conditions.length ? c.conditions : ["new", "used", "cpo"];
  const out: RawListing[] = [];

  for (const v of vehicles) {
    for (const t of types) {
      const p = new URLSearchParams({ api_key: key, zip: c.zip, rows: "50", car_type: CAR_TYPE[t] ?? "used" });
      if (c.radiusMi) p.set("radius", String(c.radiusMi));
      if (v.make) p.set("make", v.make);
      if (v.model) p.set("model", v.model);
      if (c.yearMin || c.yearMax) p.set("year_range", `${c.yearMin ?? 1990}-${c.yearMax ?? new Date().getFullYear() + 1}`);
      if (c.priceMin || c.priceMax) p.set("price_range", `${c.priceMin ?? 0}-${c.priceMax ?? 999999}`);
      if (c.mileageMax) p.set("miles_range", `0-${c.mileageMax}`);
      const res = await fetch(`https://api.marketcheck.com/v2/search/car/active?${p}`, { signal, headers: { Accept: "application/json" } });
      if (!res.ok) throw new Error(`MarketCheck ${res.status}`);
      const data = await res.json();
      for (const x of data.listings ?? []) {
        const m = mapListing(x);
        if (m) out.push(m);
      }
    }
  }
  return out;
}

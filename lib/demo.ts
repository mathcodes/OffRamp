// Demo mode: sample listings generated from the criteria so the UI can be
// exercised without an API key. Clearly labeled as sample data in the UI.
// URLs point to each source's real search page, never to a made-up vehicle page.
import type { BuyCriteria } from "./types";
import type { RawListing } from "./normalize";

function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

const DEMO_SOURCES = [
  { id: "cargurus", url: "https://www.cargurus.com/" },
  { id: "carscom", url: "https://www.cars.com/" },
  { id: "autotrader", url: "https://www.autotrader.com/" },
  { id: "truecar", url: "https://www.truecar.com/" },
  { id: "carmax", url: "https://www.carmax.com/" },
  { id: "carvana", url: "https://www.carvana.com/" },
  { id: "edmunds", url: "https://www.edmunds.com/" },
];
const DEALERS = [
  ["Sample Motors North", "Durham", "NC", "27704"],
  ["Sample Auto Group", "Raleigh", "NC", "27609"],
  ["Demo Imports", "Cary", "NC", "27511"],
  ["Example Autoplex", "Greensboro", "NC", "27407"],
  ["Placeholder Cars", "Wilmington", "NC", "28403"],
  ["Test Drive Auto", "Charlotte", "NC", "28217"],
  ["Mock Motor Co.", "Fayetteville", "NC", "28303"],
];
const COLORS = ["Platinum White", "Crystal Black", "Sonic Gray", "Meteoroid Gray", "Urban Gray", "Nordic Forest", "Radiant Red"];
const FEATURES = ["Adaptive Cruise Control", "Lane Keeping Assist", "Apple CarPlay", "Android Auto", "Blind Spot Monitoring", "Heated Seats", "Moonroof", "Backup Camera", "Remote Start"];

export function demoListings(c: BuyCriteria): RawListing[] {
  const r = rng(c.zip.split("").reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7));
  const vehicles = c.vehicles.filter((v) => v.make).length ? c.vehicles.filter((v) => v.make) : [{ make: "Honda", model: "HR-V", trims: "" }];
  const yMin = c.yearMin ?? 2021;
  const yMax = c.yearMax ?? 2026;
  const pMax = c.priceMax ?? 35000;
  const mMax = c.mileageMax ?? 60000;
  const conds = c.conditions.length ? c.conditions : ["used", "cpo"];
  const out: RawListing[] = [];
  for (let i = 0; i < 42; i++) {
    const v = vehicles[i % vehicles.length];
    const year = yMin + Math.floor(r() * (yMax - yMin + 1));
    const cond = conds[Math.floor(r() * conds.length)];
    const miles = cond === "new" ? Math.floor(r() * 30) : Math.floor(r() * mMax * 1.05);
    const price = Math.round((pMax * (0.7 + r() * 0.35)) / 50) * 50;
    const d = DEALERS[Math.floor(r() * DEALERS.length)];
    const s = DEMO_SOURCES[Math.floor(r() * DEMO_SOURCES.length)];
    const feats = FEATURES.filter(() => r() > 0.45);
    const vin = `SMPL${String(i).padStart(3, "0")}${Math.floor(r() * 1e10).toString().padStart(10, "0")}`.slice(0, 17);
    const trim = v.trims?.split(",")[0]?.trim() || ["LX", "Sport", "EX-L", "Touring"][Math.floor(r() * 4)];
    out.push({
      source_id: s.id,
      url: s.url,
      title: `${year} ${v.make} ${v.model || ""} ${trim}`.replace(/\s+/g, " ").trim(),
      year,
      make: v.make,
      model: v.model || "Model",
      trim,
      condition: cond,
      price,
      mileage: miles,
      vin,
      exterior_color: COLORS[Math.floor(r() * COLORS.length)],
      interior_color: r() > 0.5 ? "Black" : "Gray",
      drivetrain: c.drivetrains[0] ?? (r() > 0.5 ? "AWD" : "FWD"),
      fuel_type: c.fuelTypes[0] ?? (/hybrid/i.test(v.model) ? "Hybrid" : "Gas"),
      transmission: "Automatic (CVT)",
      body_type: c.bodyTypes[0] ?? "SUV",
      mpg_city: 25 + Math.floor(r() * 8),
      mpg_hwy: 30 + Math.floor(r() * 6),
      features: feats,
      seller_name: d[0],
      seller_type: s.id === "carmax" || s.id === "carvana" ? "online_retailer" : "dealer",
      seller_city: d[1],
      seller_state: d[2],
      seller_zip: d[3],
      days_on_market: Math.floor(r() * 75),
      price_rating: ["Great Deal", "Good Deal", "Fair Deal", "High Price", null][Math.floor(r() * 5)],
      notes: "Sample listing (demo mode)",
    });
  }
  // Make a few appear on two sources so merging is visible.
  for (let i = 0; i < 6; i++) {
    const dup = { ...out[i * 5], source_id: "cargurus", url: "https://www.cargurus.com/", price: (Number(out[i * 5].price) || 0) + 300 };
    out.push(dup);
  }
  return out;
}

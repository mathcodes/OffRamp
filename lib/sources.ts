// Registry of known listing sources. The logo is the site's own favicon,
// so each result shows where it came from.

export interface SourceInfo {
  id: string;
  name: string;
  domain: string;
  kind: "marketplace" | "retailer" | "oem" | "dealer" | "private" | "api";
  color: string; // monogram fallback color
}

export const SOURCES: SourceInfo[] = [
  { id: "cargurus", name: "CarGurus", domain: "cargurus.com", kind: "marketplace", color: "#00A0DD" },
  { id: "carscom", name: "Cars.com", domain: "cars.com", kind: "marketplace", color: "#5B2D90" },
  { id: "autotrader", name: "Autotrader", domain: "autotrader.com", kind: "marketplace", color: "#F37021" },
  { id: "truecar", name: "TrueCar", domain: "truecar.com", kind: "marketplace", color: "#1C66D6" },
  { id: "edmunds", name: "Edmunds", domain: "edmunds.com", kind: "marketplace", color: "#0067B1" },
  { id: "kbb", name: "Kelley Blue Book", domain: "kbb.com", kind: "marketplace", color: "#1A3C8F" },
  { id: "carfax", name: "CARFAX", domain: "carfax.com", kind: "marketplace", color: "#1A1A1A" },
  { id: "autotempest", name: "AutoTempest", domain: "autotempest.com", kind: "marketplace", color: "#2E7D32" },
  { id: "carmax", name: "CarMax", domain: "carmax.com", kind: "retailer", color: "#053361" },
  { id: "carvana", name: "Carvana", domain: "carvana.com", kind: "retailer", color: "#00AEEF" },
  { id: "autonation", name: "AutoNation", domain: "autonation.com", kind: "retailer", color: "#003A70" },
  { id: "echopark", name: "EchoPark", domain: "echopark.com", kind: "retailer", color: "#E4002B" },
  { id: "enterprise", name: "Enterprise Car Sales", domain: "enterprisecarsales.com", kind: "retailer", color: "#169A5A" },
  { id: "hertz", name: "Hertz Car Sales", domain: "hertzcarsales.com", kind: "retailer", color: "#FFD100" },
  { id: "craigslist", name: "Craigslist", domain: "craigslist.org", kind: "private", color: "#5A3E99" },
  { id: "ebaymotors", name: "eBay Motors", domain: "ebay.com", kind: "private", color: "#E53238" },
  { id: "facebook", name: "Facebook Marketplace", domain: "facebook.com", kind: "private", color: "#1877F2" },
  { id: "marketcheck", name: "MarketCheck", domain: "marketcheck.com", kind: "api", color: "#2B6CB0" },
];

const OEM: Record<string, string> = {
  acura: "acura.com", audi: "audiusa.com", bmw: "bmwusa.com", buick: "buick.com", cadillac: "cadillac.com",
  chevrolet: "chevrolet.com", chevy: "chevrolet.com", chrysler: "chrysler.com", dodge: "dodge.com", ford: "ford.com",
  genesis: "genesis.com", gmc: "gmc.com", honda: "automobiles.honda.com", hyundai: "hyundaiusa.com",
  infiniti: "infinitiusa.com", jeep: "jeep.com", kia: "kia.com", lexus: "lexus.com", lincoln: "lincoln.com",
  mazda: "mazdausa.com", mercedes: "mbusa.com", "mercedes-benz": "mbusa.com", mini: "miniusa.com",
  mitsubishi: "mitsubishicars.com", nissan: "nissanusa.com", porsche: "porsche.com", ram: "ramtrucks.com",
  rivian: "rivian.com", subaru: "subaru.com", tesla: "tesla.com", toyota: "toyota.com", volkswagen: "vw.com",
  vw: "vw.com", volvo: "volvocars.com",
};

export function oemDomain(make: string): string | null {
  return OEM[make.trim().toLowerCase()] ?? null;
}

export function logoUrl(domain: string): string {
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`;
}

function hostOf(url: string): string | null {
  try {
    return new URL(url).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return null;
  }
}

/** Resolve a listing URL (and the agent's claimed source) to a registry entry or a generic web source. */
export function resolveSource(url: string, claimedId?: string | null): { id: string; name: string; domain: string } {
  const host = hostOf(url);
  if (host) {
    const hit = SOURCES.find((s) => host === s.domain || host.endsWith("." + s.domain));
    if (hit) return { id: hit.id, name: hit.name, domain: hit.domain };
  }
  if (claimedId) {
    const hit = SOURCES.find((s) => s.id === claimedId);
    if (hit && !host) return { id: hit.id, name: hit.name, domain: hit.domain };
  }
  const domain = host ?? "unknown";
  const name = domain
    .split(".")
    .slice(-2, -1)[0]
    ?.replace(/[-_]/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase()) ?? domain;
  return { id: `web:${domain}`, name, domain };
}

export function sourceColor(id: string): string {
  return SOURCES.find((s) => s.id === id)?.color ?? "#4A5560";
}

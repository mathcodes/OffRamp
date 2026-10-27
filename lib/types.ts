// Shared types for the buy-side search.

export type Condition = "new" | "used" | "cpo";
export type SellerType = "dealer" | "online_retailer" | "private";

export interface VehicleWant {
  make: string;
  model: string; // empty = any model of this make
  trims: string; // free text, comma separated, optional
}

export interface BuyCriteria {
  conditions: Condition[];
  vehicles: VehicleWant[];
  yearMin?: number;
  yearMax?: number;
  priceMin?: number;
  priceMax?: number;
  mileageMax?: number;
  bodyTypes: string[];
  fuelTypes: string[];
  drivetrains: string[];
  transmission: "any" | "automatic" | "manual";
  exteriorColors: string[];
  mustHave: string[];
  niceToHave: string[];
  sellerTypes: SellerType[];
  zip: string;
  radiusMi: number; // 0 = nationwide
  depth: "quick" | "thorough";
  notes: string;
}

/** One place a vehicle was found. A merged listing can have several. */
export interface SourceRef {
  sourceId: string; // registry id, or "web:<host>" for an unregistered site
  name: string;
  domain: string;
  url: string;
  price: number | null;
  foundBy: string; // agent label
}

export interface Listing {
  id: string;
  title: string;
  year: number | null;
  make: string | null;
  model: string | null;
  trim: string | null;
  condition: Condition | null;
  price: number | null;
  msrp: number | null;
  mileage: number | null;
  vin: string | null;
  stockNumber: string | null;
  exteriorColor: string | null;
  interiorColor: string | null;
  drivetrain: string | null;
  fuelType: string | null;
  transmission: string | null;
  bodyType: string | null;
  engine: string | null;
  mpgCity: number | null;
  mpgHwy: number | null;
  features: string[];
  sellerName: string | null;
  sellerType: SellerType | null;
  sellerCity: string | null;
  sellerState: string | null;
  sellerZip: string | null;
  daysOnMarket: number | null;
  priceRating: string | null; // as the source labels it ("Great deal", etc.)
  imageUrl: string | null;
  notes: string | null;
  distanceMi: number | null;
  sources: SourceRef[];
  matchScore: number; // 0-100, computed against the criteria
}

export type SearchEvent =
  | { type: "start"; agents: { id: string; label: string; sources: string[] }[]; demo: boolean; origin: { zip: string; city: string; state: string } | null }
  | { type: "agent"; id: string; status: "running" | "searching" | "done" | "error"; message?: string; count?: number }
  | { type: "listings"; agentId: string; listings: Listing[] }
  | { type: "error"; message: string }
  | { type: "done"; total: number };

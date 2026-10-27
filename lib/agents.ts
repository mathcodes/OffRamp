// Search agents: each one is a Claude tool-use loop with web search + web fetch,
// assigned a group of listing sources. Agents report vehicles through the
// `submit_listings` tool so results stream back as they are found.
import Anthropic from "@anthropic-ai/sdk";
import type { BuyCriteria } from "./types";
import { oemDomain, SOURCES } from "./sources";
import type { RawListing } from "./normalize";

export interface AgentPlan {
  id: string;
  label: string;
  sources: string[]; // domains the agent focuses on
  brief: string;
}

export function planAgents(c: BuyCriteria): AgentPlan[] {
  const wantsNew = c.conditions.length === 0 || c.conditions.includes("new");
  const wantsCpo = c.conditions.length === 0 || c.conditions.includes("cpo");
  const wantsPrivate = c.sellerTypes.includes("private");
  const wantsOnline = c.sellerTypes.length === 0 || c.sellerTypes.includes("online_retailer");
  const makes = Array.from(new Set(c.vehicles.map((v) => v.make).filter(Boolean)));
  const oem = makes.map(oemDomain).filter((d): d is string => !!d);

  const plans: AgentPlan[] = [
    {
      id: "marketplaces-a",
      label: "CarGurus + Cars.com",
      sources: ["cargurus.com", "cars.com"],
      brief: "Search CarGurus and Cars.com. Use their search result pages for the area and individual listing pages for details.",
    },
    {
      id: "marketplaces-b",
      label: "Autotrader, TrueCar, Edmunds, KBB",
      sources: ["autotrader.com", "truecar.com", "edmunds.com", "kbb.com", "carfax.com"],
      brief: "Search Autotrader, TrueCar, Edmunds inventory, KBB and CARFAX listings.",
    },
    {
      id: "franchise-dealers",
      label: wantsNew || wantsCpo ? "Franchise dealers + OEM CPO" : "Local dealers",
      sources: oem,
      brief:
        `Find the franchise and independent dealers near the ZIP code for ${makes.join(", ") || "the requested vehicles"} and search their own inventory pages` +
        (oem.length ? `, plus the manufacturer inventory / certified pre-owned locators (${oem.join(", ")}).` : ".") +
        " Dealer sites often show vehicles before the marketplaces do.",
    },
  ];
  if (wantsOnline)
    plans.push({
      id: "online-retailers",
      label: "CarMax, Carvana, AutoNation, EchoPark",
      sources: ["carmax.com", "carvana.com", "autonation.com", "echopark.com", "enterprisecarsales.com", "hertzcarsales.com"],
      brief: "Search national used-car retailers: CarMax, Carvana, AutoNation, EchoPark, Enterprise Car Sales and Hertz Car Sales. Note delivery/transfer options in notes.",
    });
  if (wantsPrivate)
    plans.push({
      id: "private-party",
      label: "Private sellers + aggregators",
      sources: ["craigslist.org", "autotempest.com", "ebay.com"],
      brief: "Search private-party listings on Craigslist (the regional site for the area), eBay Motors and AutoTempest.",
    });

  return c.depth === "quick" ? plans.slice(0, 3) : plans;
}

export function describeCriteria(c: BuyCriteria, origin: { city: string; state: string } | null): string {
  const lines: string[] = [];
  const vehicles = c.vehicles
    .filter((v) => v.make || v.model)
    .map((v) => [v.make, v.model || "(any model)", v.trims ? `trims: ${v.trims}` : ""].filter(Boolean).join(" "));
  lines.push(`Vehicles: ${vehicles.length ? vehicles.join("; ") : "any make/model matching the rest"}`);
  lines.push(`Condition: ${c.conditions.length ? c.conditions.map((x) => (x === "cpo" ? "certified pre-owned" : x)).join(", ") : "any"}`);
  if (c.yearMin || c.yearMax) lines.push(`Model years: ${c.yearMin ?? "any"} to ${c.yearMax ?? "any"}`);
  if (c.priceMin || c.priceMax) lines.push(`Price: $${c.priceMin ?? 0} to ${c.priceMax ? "$" + c.priceMax : "no max"}`);
  if (c.mileageMax) lines.push(`Max mileage: ${c.mileageMax.toLocaleString()} miles`);
  if (c.bodyTypes.length) lines.push(`Body types: ${c.bodyTypes.join(", ")}`);
  if (c.fuelTypes.length) lines.push(`Powertrain: ${c.fuelTypes.join(", ")}`);
  if (c.drivetrains.length) lines.push(`Drivetrain: ${c.drivetrains.join(", ")}`);
  if (c.transmission !== "any") lines.push(`Transmission: ${c.transmission}`);
  if (c.exteriorColors.length) lines.push(`Preferred colors: ${c.exteriorColors.join(", ")}`);
  if (c.mustHave.length) lines.push(`Must-have features: ${c.mustHave.join(", ")}`);
  if (c.niceToHave.length) lines.push(`Nice-to-have features: ${c.niceToHave.join(", ")}`);
  lines.push(
    `Location: within ${c.radiusMi ? c.radiusMi + " miles" : "any distance (nationwide)"} of ZIP ${c.zip}` +
      (origin ? ` (${origin.city}, ${origin.state})` : ""),
  );
  if (c.notes.trim()) lines.push(`Buyer's notes: ${c.notes.trim()}`);
  return lines.join("\n");
}

const SYSTEM = `You are a vehicle-listing research agent inside a car-shopping app. Today is ${new Date().toISOString().slice(0, 10)}.
Your job: find as many real, currently-listed vehicles as you can that fit the buyer's criteria, from the sources you are assigned, and report each one with the submit_listings tool.

Rules:
- Report only vehicles you actually saw in a search result or fetched page. Never invent or estimate a listing, a VIN, a price or a URL.
- Every listing needs the most specific URL you have (the vehicle detail page if you saw it, otherwise the search-results page it appeared on).
- Leave a field null when the source did not show it. Do not guess. Put caveats in notes (e.g. "feature assumed from trim standard equipment").
- If a model or configuration does not exist in the US market (e.g. a hybrid version sold only overseas), say so in a short notes field on the nearest matches and include close alternatives the buyer would likely accept.
- Include vehicles slightly outside a numeric limit only if they are very close, and say why in notes.
- Call submit_listings in batches of up to 15 as you go; do not wait until the end.
- When a site blocks you, move on to another page or search query instead of retrying the same URL.
- When you have covered your sources, finish with one short sentence summarizing coverage.`;

const SUBMIT_TOOL = {
  name: "submit_listings",
  description: "Report vehicles you found. Call repeatedly in batches as you find them.",
  input_schema: {
    type: "object",
    properties: {
      listings: {
        type: "array",
        items: {
          type: "object",
          properties: {
            source_id: { type: "string", description: `One of: ${SOURCES.map((s) => s.id).join(", ")}, or "dealer" for a dealer website` },
            url: { type: "string" },
            title: { type: "string" },
            year: { type: ["integer", "null"] },
            make: { type: ["string", "null"] },
            model: { type: ["string", "null"] },
            trim: { type: ["string", "null"] },
            condition: { type: ["string", "null"], enum: ["new", "used", "cpo", null] },
            price: { type: ["number", "null"] },
            msrp: { type: ["number", "null"] },
            mileage: { type: ["integer", "null"] },
            vin: { type: ["string", "null"] },
            stock_number: { type: ["string", "null"] },
            exterior_color: { type: ["string", "null"] },
            interior_color: { type: ["string", "null"] },
            drivetrain: { type: ["string", "null"] },
            fuel_type: { type: ["string", "null"] },
            transmission: { type: ["string", "null"] },
            body_type: { type: ["string", "null"] },
            engine: { type: ["string", "null"] },
            mpg_city: { type: ["number", "null"] },
            mpg_hwy: { type: ["number", "null"] },
            features: { type: "array", items: { type: "string" } },
            seller_name: { type: ["string", "null"] },
            seller_type: { type: ["string", "null"], enum: ["dealer", "online_retailer", "private", null] },
            seller_city: { type: ["string", "null"] },
            seller_state: { type: ["string", "null"] },
            seller_zip: { type: ["string", "null"] },
            distance_mi: { type: ["number", "null"], description: "Only if the source states it" },
            days_on_market: { type: ["integer", "null"] },
            price_rating: { type: ["string", "null"], description: "The source's own deal label, e.g. 'Great Deal'" },
            image_url: { type: ["string", "null"] },
            notes: { type: ["string", "null"] },
          },
          required: ["url", "title"],
        },
      },
    },
    required: ["listings"],
  },
};

export interface AgentCallbacks {
  onStatus: (status: "running" | "searching" | "done" | "error", message?: string) => void;
  onListings: (raw: RawListing[]) => void;
  signal: AbortSignal;
}

export async function runAgent(
  plan: AgentPlan,
  criteria: BuyCriteria,
  origin: { city: string; state: string } | null,
  cb: AgentCallbacks,
): Promise<void> {
  const client = new Anthropic();
  const model = process.env.OFFRAMP_MODEL || "claude-sonnet-5-5";
  const basic = process.env.OFFRAMP_BASIC_TOOLS === "1";
  const thorough = criteria.depth === "thorough";
  const location = origin
    ? { type: "approximate", city: origin.city, region: origin.state, country: "US", timezone: "America/New_York" }
    : { type: "approximate", country: "US" };

  const tools = [
    {
      type: basic ? "web_search_20250305" : "web_search_20260209",
      name: "web_search",
      max_uses: thorough ? 20 : 8,
      user_location: location,
    },
    {
      type: basic ? "web_fetch_20250910" : "web_fetch_20260209",
      name: "web_fetch",
      max_uses: thorough ? 20 : 8,
      max_content_tokens: 30000,
    },
    SUBMIT_TOOL,
  ];

  const prompt = `Buyer's criteria:\n${describeCriteria(criteria, origin)}\n\nYour assignment: ${plan.brief}\n${
    plan.sources.length ? `Focus domains: ${plan.sources.join(", ")}\n` : ""
  }Find every matching vehicle you can and report them with submit_listings.`;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const messages: any[] = [{ role: "user", content: prompt }];
  const maxTurns = thorough ? 24 : 12;

  for (let turn = 0; turn < maxTurns; turn++) {
    if (cb.signal.aborted) return;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const resp: any = await client.messages.create(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      { model, max_tokens: 16000, system: SYSTEM, tools: tools as any, messages } as any,
      { signal: cb.signal },
    );
    messages.push({ role: "assistant", content: resp.content });

    const toolResults: unknown[] = [];
    for (const block of resp.content) {
      if (block.type === "server_tool_use") {
        const q = block.input?.query ?? block.input?.url;
        if (q) cb.onStatus("searching", `${block.name === "web_fetch" ? "Reading" : "Searching"}: ${String(q).slice(0, 90)}`);
      } else if (block.type === "tool_use" && block.name === "submit_listings") {
        const list = Array.isArray(block.input?.listings) ? block.input.listings : [];
        cb.onListings(list);
        toolResults.push({ type: "tool_result", tool_use_id: block.id, content: `Received ${list.length} listings. Keep going.` });
      } else if (block.type === "tool_use") {
        toolResults.push({ type: "tool_result", tool_use_id: block.id, content: "Unknown tool.", is_error: true });
      }
    }

    if (resp.stop_reason === "pause_turn") continue; // resend unchanged to resume server-side tools
    if (resp.stop_reason === "tool_use" && toolResults.length) {
      messages.push({ role: "user", content: toolResults });
      continue;
    }
    const summary = resp.content.filter((b: { type: string }) => b.type === "text").map((b: { text: string }) => b.text).join(" ").trim();
    cb.onStatus("done", summary.slice(0, 240) || undefined);
    return;
  }
  cb.onStatus("done", "Reached the search budget for this source group.");
}

# Offramp

Car buying and selling. This build covers the **buy** side; **sell / trade-in** is a placeholder page.

## How the buy search works

1. **Intake form** (`/buy`): makes/models/trims, condition (new / used / CPO), year, price and mileage ranges, body style, powertrain, drivetrain, transmission, colors, must-have and nice-to-have features, seller types, **ZIP + radius**, notes, and search depth.
2. **Agent fan-out** (`POST /api/search`): the server plans 3–5 Claude agents. Each one gets a group of sources and runs its own tool-use loop with `web_search` + `web_fetch`:
   - CarGurus + Cars.com
   - Autotrader, TrueCar, Edmunds, KBB, CARFAX
   - Franchise dealers near the ZIP + the manufacturer's CPO locator
   - CarMax, Carvana, AutoNation, EchoPark, Enterprise, Hertz (if online retailers are selected)
   - Craigslist, eBay Motors, AutoTempest (if private sellers are selected)
   - Optional: MarketCheck inventory API (`MARKETCHECK_API_KEY`) for structured listings with a true radius search
   Agents report vehicles through a `submit_listings` tool in batches, so results stream to the browser as NDJSON while the search runs.
3. **Normalize, geocode, dedupe**: every listing must carry a URL. Seller ZIP (or city/state) is geocoded offline with the `zipcodes` package, distance is computed from the user's ZIP, and listings outside the radius are dropped (online retailers that ship are kept). Duplicates merge by VIN, then dealer + stock number, then a fuzzy dealer/year/model/price/mileage key. A merged car keeps every source link and the lowest price.
4. **Results** (`/buy/results?q=…`): cards or table, each with the logo and link of every site it was found on. Filters cover every field: price, year, mileage, distance, days listed, MPG, match score, features, source, make, model, trim, condition, body, powertrain, drivetrain, transmission, colors, seller, seller type, state and the source's deal rating, plus text search. Sorts, CSV/JSON export, and results saved in the browser so a refresh doesn't re-run (and re-bill) the search.

## Run it

```bash
npm install
cp .env.example .env.local   # add ANTHROPIC_API_KEY for live search
npm run dev
```

Without `ANTHROPIC_API_KEY` (or with `?demo=1` on the API) the app runs in **demo mode** with clearly labeled sample listings.

| Variable | Purpose |
|---|---|
| `ANTHROPIC_API_KEY` | Required for live agent search |
| `OFFRAMP_MODEL` | Agent model, default `claude-sonnet-5-5` |
| `OFFRAMP_BASIC_TOOLS` | `1` = basic `web_search_20250305` / `web_fetch_20250910` instead of dynamic-filtering versions |
| `MARKETCHECK_API_KEY` | Optional structured inventory source |

## Cost and limits

- Web search is billed at $10 per 1,000 searches plus tokens. A thorough search caps each agent at 20 searches + 20 fetches; quick caps at 8 + 8 across 3 agents.
- Many listing sites block automated fetching; agents fall back to search-result snippets, so some listings arrive without a VIN or full feature list. The UI keeps those visible and marks unconfirmed features with "?".
- Route `maxDuration` is 800s. On Vercel that needs Fluid compute / a plan that allows long functions.

## Layout

```
app/page.tsx                 Home: Buy / Sell signs
app/buy/page.tsx             Intake form
app/buy/results/             Results, filters, export
app/sell/page.tsx            Sell / trade placeholder
app/api/search/route.ts      Streaming orchestrator
lib/agents.ts                Agent plans, prompt, tool loop
lib/normalize.ts             Raw -> Listing, dedupe/merge, scoring
lib/sources.ts               Source registry + logos
lib/geo.ts                   ZIP geocoding + distance
lib/marketcheck.ts           Optional MarketCheck adapter
lib/demo.ts                  Demo-mode sample data
```

## Next up

- Sell / trade-in: instant offers (CarMax, Carvana, KBB ICO), trade-in against a found listing.
- Persist searches server-side and re-run on a schedule with price-drop alerts.
- Verify features per VIN with a decoder instead of trusting listing text.

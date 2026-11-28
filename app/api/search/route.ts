import type { BuyCriteria, Listing, SearchEvent } from "@/lib/types";
import { planAgents, runAgent } from "@/lib/agents";
import { lookupCity, lookupZip, milesBetween, type Point } from "@/lib/geo";
import { mergeInto, scoreListing, toListing, type RawListing } from "@/lib/normalize";
import { searchMarketCheck } from "@/lib/marketcheck";
import { demoListings } from "@/lib/demo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Vercel Hobby caps functions at 300 s. Raise this only on a paid plan.
export const maxDuration = 300;

function prepare(raw: RawListing[], agentLabel: string, c: BuyCriteria, origin: Point | null): Listing[] {
  const out: Listing[] = [];
  for (const r of raw) {
    const l = toListing(r, agentLabel);
    if (!l) continue;
    if (origin) {
      const p = lookupZip(l.sellerZip) ?? lookupCity(l.sellerCity, l.sellerState);
      if (p) {
        l.distanceMi = milesBetween(origin, p);
        if (!l.sellerCity) l.sellerCity = p.city;
        if (!l.sellerState) l.sellerState = p.state;
      }
    }
    // Online retailers that ship are allowed through even when far away.
    const ships = l.sellerType === "online_retailer";
    if (c.radiusMi && l.distanceMi !== null && l.distanceMi > c.radiusMi * 1.1 && !ships) continue;
    l.matchScore = scoreListing(l, c);
    out.push(l);
  }
  // Collapse duplicates inside the batch too.
  const m = new Map<string, Listing>();
  mergeInto(m, out);
  return [...m.values()];
}

export async function POST(req: Request) {
  let criteria: BuyCriteria;
  try {
    criteria = (await req.json()) as BuyCriteria;
  } catch {
    return new Response("Body must be JSON criteria.", { status: 400 });
  }
  if (!/^\d{5}$/.test(criteria.zip ?? "")) return new Response("A 5-digit ZIP code is required.", { status: 400 });

  const origin = lookupZip(criteria.zip);
  const url = new URL(req.url);
  const demo = url.searchParams.get("demo") === "1" || !process.env.ANTHROPIC_API_KEY;
  const plans = planAgents(criteria);
  const useMarketCheck = !demo && !!process.env.MARKETCHECK_API_KEY;

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      let closed = false;
      const send = (e: SearchEvent) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(JSON.stringify(e) + "\n"));
        } catch {
          closed = true;
        }
      };
      const seen = new Set<string>();
      const emit = (agentId: string, label: string, raw: RawListing[]) => {
        const listings = prepare(raw, label, criteria, origin);
        listings.forEach((l) => seen.add(l.id));
        if (listings.length) send({ type: "listings", agentId, listings });
        return listings.length;
      };

      const agents = demo
        ? [{ id: "demo", label: "Sample data", sources: [] as string[] }]
        : [
            ...plans.map((p) => ({ id: p.id, label: p.label, sources: p.sources })),
            ...(useMarketCheck ? [{ id: "marketcheck", label: "MarketCheck inventory API", sources: ["marketcheck.com"] }] : []),
          ];
      send({ type: "start", agents, demo, origin: origin ? { zip: origin.zip, city: origin.city, state: origin.state } : null });

      if (demo) {
        send({ type: "agent", id: "demo", status: "running" });
        const raw = demoListings(criteria);
        for (let i = 0; i < raw.length; i += 8) {
          await new Promise((r) => setTimeout(r, 250));
          emit("demo", "Sample data", raw.slice(i, i + 8));
        }
        send({ type: "agent", id: "demo", status: "done", message: "Demo mode: sample listings, not real inventory." });
        send({ type: "done", total: seen.size });
        controller.close();
        return;
      }

      const tasks = plans.map(async (plan) => {
        let count = 0;
        send({ type: "agent", id: plan.id, status: "running" });
        try {
          await runAgent(plan, criteria, origin, {
            signal: req.signal,
            onStatus: (status, message) => send({ type: "agent", id: plan.id, status, message, count }),
            onListings: (raw) => {
              count += emit(plan.id, plan.label, raw);
              send({ type: "agent", id: plan.id, status: "searching", message: `Reported ${count} vehicles`, count });
            },
          });
        } catch (err) {
          if (req.signal.aborted) return;
          send({ type: "agent", id: plan.id, status: "error", message: err instanceof Error ? err.message : String(err), count });
        }
      });

      if (useMarketCheck)
        tasks.push(
          (async () => {
            send({ type: "agent", id: "marketcheck", status: "running" });
            try {
              const raw = await searchMarketCheck(criteria, req.signal);
              const n = emit("marketcheck", "MarketCheck", raw);
              send({ type: "agent", id: "marketcheck", status: "done", count: n, message: `${n} dealer listings` });
            } catch (err) {
              send({ type: "agent", id: "marketcheck", status: "error", message: err instanceof Error ? err.message : String(err) });
            }
          })(),
        );

      await Promise.all(tasks);
      send({ type: "done", total: seen.size });
      if (!closed) controller.close();
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store", "X-Accel-Buffering": "no" },
  });
}

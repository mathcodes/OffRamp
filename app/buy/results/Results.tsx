"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { BuyCriteria, Listing, SearchEvent, SourceRef } from "@/lib/types";
import { decodeCriteria } from "@/lib/criteria";
import { hasFeature, mergeInto, scoreListing } from "@/lib/normalize";
import { logoUrl, sourceColor } from "@/lib/sources";
import {
  CATEGORICAL, CONDITION_LABEL, NONE, NUMERIC, SELLER_LABEL, SORTS, catValues, emptyFilters, passes, sortListings, toCsv,
  type CatKey, type Filters, type NumKey, type SortKey,
} from "./filters";

type AgentState = { id: string; label: string; sources: string[]; status: string; message?: string; count?: number };
type Cached = { listings: Listing[]; agents: AgentState[]; demo: boolean; origin: { city: string; state: string; zip: string } | null; at: number };

const money = (n: number | null) => (n === null ? "Price not listed" : "$" + n.toLocaleString());
const miles = (n: number | null) => (n === null ? null : n.toLocaleString() + " mi");

function SourceLogo({ s }: { s: Pick<SourceRef, "sourceId" | "name" | "domain"> }) {
  const [broken, setBroken] = useState(false);
  if (broken || s.domain === "unknown")
    return <span className="mono" style={{ background: sourceColor(s.sourceId) }} aria-hidden="true">{s.name.slice(0, 1)}</span>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={logoUrl(s.domain)} alt="" width={18} height={18} onError={() => setBroken(true)} loading="lazy" />;
}

function Origins({ l }: { l: Listing }) {
  return (
    <div className="origins" aria-label="Where this car is listed">
      {l.sources.map((s) => (
        <a key={s.url} className="origin" href={s.url} target="_blank" rel="noopener noreferrer" title={`Open on ${s.name}`}>
          <SourceLogo s={s} />
          {s.name}
          {s.price !== null && l.sources.length > 1 && <span className="op">${s.price.toLocaleString()}</span>}
        </a>
      ))}
    </div>
  );
}

function Card({ l, criteria }: { l: Listing; criteria: BuyCriteria }) {
  const want = [...criteria.mustHave, ...criteria.niceToHave];
  const otherFeats = l.features.filter((f) => !want.some((w) => hasFeature({ ...l, features: [f] }, w))).slice(0, 4);
  return (
    <article className="card">
      <div className="card-img">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {l.imageUrl ? <img src={l.imageUrl} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <span>No photo from source</span>}
        <span className="score" title="How closely this fits your criteria">{l.matchScore} match</span>
      </div>
      <div className="card-body">
        <h3 className="card-title">{l.title}</h3>
        <div className="price-row">
          <span className="price">{money(l.price)}</span>
          {l.priceRating && <span className="rating">{l.priceRating}</span>}
        </div>
        <ul className="specs">
          {l.mileage !== null && <li><strong>{miles(l.mileage)}</strong></li>}
          {l.condition && <li>{CONDITION_LABEL[l.condition]}</li>}
          {l.drivetrain && <li>{l.drivetrain}</li>}
          {l.fuelType && <li>{l.fuelType}</li>}
          {l.exteriorColor && <li>{l.exteriorColor}</li>}
          {l.daysOnMarket !== null && <li>{l.daysOnMarket} days listed</li>}
        </ul>
        <div className="seller">
          <strong>{l.sellerName ?? (l.sellerType ? SELLER_LABEL[l.sellerType] : "Seller not listed")}</strong>
          {(l.sellerCity || l.sellerState) && <> · {[l.sellerCity, l.sellerState].filter(Boolean).join(", ")}</>}
          {l.distanceMi !== null && <> · {l.distanceMi} mi away</>}
        </div>
        {(want.length > 0 || otherFeats.length > 0) && (
          <div className="features">
            {want.map((w) => <span key={w} className={"feat" + (hasFeature(l, w) ? " hit" : "")}>{hasFeature(l, w) ? "✓ " : "? "}{w}</span>)}
            {otherFeats.map((f) => <span key={f} className="feat">{f}</span>)}
          </div>
        )}
        {l.notes && <div className="note">{l.notes}</div>}
        {l.vin && <div className="vin">VIN {l.vin}</div>}
        <Origins l={l} />
      </div>
    </article>
  );
}

const TABLE_COLS: { key: keyof Listing; label: string; num?: boolean; sort?: SortKey }[] = [
  { key: "title", label: "Vehicle" },
  { key: "price", label: "Price", num: true, sort: "priceAsc" },
  { key: "mileage", label: "Miles", num: true, sort: "mileage" },
  { key: "distanceMi", label: "Distance", num: true, sort: "distance" },
  { key: "condition", label: "Condition" },
  { key: "drivetrain", label: "Drive" },
  { key: "exteriorColor", label: "Color" },
  { key: "sellerName", label: "Seller" },
  { key: "daysOnMarket", label: "Days", num: true, sort: "fresh" },
  { key: "matchScore", label: "Match", num: true, sort: "match" },
];

function Table({ list, sort, setSort }: { list: Listing[]; sort: SortKey; setSort: (s: SortKey) => void }) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            {TABLE_COLS.map((c) => (
              <th key={c.key} className={c.num ? "num" : ""} aria-sort={c.sort && c.sort === sort ? "ascending" : undefined}
                onClick={() => c.sort && setSort(c.sort)}>{c.label}</th>
            ))}
            <th>Listed on</th>
          </tr>
        </thead>
        <tbody>
          {list.map((l) => (
            <tr key={l.id}>
              <td>{l.title}</td>
              <td className="num">{l.price === null ? "—" : "$" + l.price.toLocaleString()}</td>
              <td className="num">{l.mileage === null ? "—" : l.mileage.toLocaleString()}</td>
              <td className="num">{l.distanceMi === null ? "—" : l.distanceMi}</td>
              <td>{l.condition ? CONDITION_LABEL[l.condition] : "—"}</td>
              <td>{l.drivetrain ?? "—"}</td>
              <td>{l.exteriorColor ?? "—"}</td>
              <td>{l.sellerName ?? "—"}</td>
              <td className="num">{l.daysOnMarket ?? "—"}</td>
              <td className="num">{l.matchScore}</td>
              <td><div style={{ display: "flex", gap: 6 }}>{l.sources.map((s) => (
                <a key={s.url} className="origin" href={s.url} target="_blank" rel="noopener noreferrer" title={s.name}><SourceLogo s={s} />{s.name}</a>
              ))}</div></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function label(key: CatKey, v: string, sourceNames: Map<string, string>) {
  if (v === NONE) return "Not listed";
  if (key === "source") return sourceNames.get(v) ?? v;
  if (key === "condition") return CONDITION_LABEL[v] ?? v;
  if (key === "sellerType") return SELLER_LABEL[v] ?? v;
  return v;
}

function Rail({ all, filters, setFilters, criteria, collapsed, setCollapsed }: {
  all: Listing[]; filters: Filters; setFilters: (f: Filters) => void; criteria: BuyCriteria; collapsed: boolean; setCollapsed: (b: boolean) => void;
}) {
  const sourceNames = useMemo(() => {
    const m = new Map<string, string>();
    all.forEach((l) => l.sources.forEach((s) => m.set(s.sourceId, s.name)));
    return m;
  }, [all]);
  const sourceDomains = useMemo(() => {
    const m = new Map<string, SourceRef>();
    all.forEach((l) => l.sources.forEach((s) => m.set(s.sourceId, s)));
    return m;
  }, [all]);

  const facets = useMemo(
    () =>
      CATEGORICAL.map(({ key, label: title }) => {
        const counts = new Map<string, number>();
        all.filter((l) => passes(l, filters, key)).forEach((l) => catValues(l, key).forEach((v) => counts.set(v, (counts.get(v) ?? 0) + 1)));
        (filters.cat[key] ?? []).forEach((v) => counts.has(v) || counts.set(v, 0));
        const opts = [...counts.entries()].sort((a, b) => (a[0] === NONE ? 1 : b[0] === NONE ? -1 : b[1] - a[1]));
        return { key, title, opts };
      }).filter((f) => f.opts.length > 1 || (filters.cat[f.key]?.length ?? 0) > 0),
    [all, filters],
  );

  const featureOpts = useMemo(() => {
    const base = Array.from(new Set([...criteria.mustHave, ...criteria.niceToHave]));
    const counts = new Map<string, number>();
    all.forEach((l) => l.features.forEach((f) => counts.set(f, (counts.get(f) ?? 0) + 1)));
    const common = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 14).map(([f]) => f);
    const seen = new Set<string>();
    return [...base, ...common].filter((f) => !seen.has(f.toLowerCase()) && !!seen.add(f.toLowerCase()));
  }, [all, criteria]);

  const bounds = useMemo(() => {
    const b: Partial<Record<NumKey, [number, number]>> = {};
    for (const { key } of NUMERIC) {
      const vals = all.map((l) => l[key] as number | null).filter((v): v is number => v !== null);
      if (vals.length) b[key] = [Math.min(...vals), Math.max(...vals)];
    }
    return b;
  }, [all]);

  const toggleCat = (key: CatKey, v: string, on: boolean) => {
    const cur = filters.cat[key] ?? [];
    setFilters({ ...filters, cat: { ...filters.cat, [key]: on ? [...cur, v] : cur.filter((x) => x !== v) } });
  };
  const setNum = (key: NumKey, side: "min" | "max", raw: string) => {
    const v = raw.trim() === "" ? undefined : Number(raw.replace(/[^0-9.]/g, ""));
    setFilters({ ...filters, num: { ...filters.num, [key]: { ...filters.num[key], [side]: Number.isFinite(v as number) ? v : undefined } } });
  };

  return (
    <aside className={"rail" + (collapsed ? " collapsed" : "")} aria-label="Filters">
      <div className="rail-head">
        <h2>Filters</h2>
        <div>
          <button className="btn btn-ghost" onClick={() => setFilters(emptyFilters)}>Reset</button>
          <button className="btn btn-ghost" onClick={() => setCollapsed(!collapsed)} aria-expanded={!collapsed}>{collapsed ? "Show" : "Hide"}</button>
        </div>
      </div>
      <div className="rail-body">
        <input type="search" placeholder="Search trim, dealer, VIN…" value={filters.text} onChange={(e) => setFilters({ ...filters, text: e.target.value })} aria-label="Search within results" />
        <div className="facet-body" style={{ paddingBottom: 10 }}>
          <label className="facet-opt"><input type="checkbox" checked={filters.hasPrice} onChange={(e) => setFilters({ ...filters, hasPrice: e.target.checked })} />Has a listed price</label>
          <label className="facet-opt"><input type="checkbox" checked={filters.hasVin} onChange={(e) => setFilters({ ...filters, hasVin: e.target.checked })} />Has a VIN</label>
          <label className="facet-opt"><input type="checkbox" checked={filters.multiSource} onChange={(e) => setFilters({ ...filters, multiSource: e.target.checked })} />Listed on 2+ sites</label>
        </div>

        {NUMERIC.filter(({ key }) => bounds[key]).map(({ key, label: title }) => (
          <details className="facet" key={key} open={key === "price" || key === "mileage" || key === "distanceMi"}>
            <summary>{title}</summary>
            <div className="facet-body">
              <div className="range-pair">
                <input type="text" inputMode="numeric" aria-label={`${title} minimum`} placeholder={`Min ${bounds[key]![0].toLocaleString()}`} value={filters.num[key]?.min ?? ""} onChange={(e) => setNum(key, "min", e.target.value)} />
                <input type="text" inputMode="numeric" aria-label={`${title} maximum`} placeholder={`Max ${bounds[key]![1].toLocaleString()}`} value={filters.num[key]?.max ?? ""} onChange={(e) => setNum(key, "max", e.target.value)} />
              </div>
            </div>
          </details>
        ))}

        {featureOpts.length > 0 && (
          <details className="facet" open>
            <summary>Features (must have all)</summary>
            <div className="facet-body">
              {featureOpts.map((f) => (
                <label className="facet-opt" key={f}>
                  <input type="checkbox" checked={filters.features.includes(f)} onChange={(e) => setFilters({ ...filters, features: e.target.checked ? [...filters.features, f] : filters.features.filter((x) => x !== f) })} />
                  {f}<span className="count">{all.filter((l) => passes(l, filters, "features") && hasFeature(l, f)).length}</span>
                </label>
              ))}
            </div>
          </details>
        )}

        {facets.map(({ key, title, opts }) => (
          <details className="facet" key={key} open={key === "source"}>
            <summary>{title}</summary>
            <div className="facet-body">
              {opts.slice(0, 30).map(([v, n]) => (
                <label className="facet-opt" key={v}>
                  <input type="checkbox" checked={filters.cat[key]?.includes(v) ?? false} onChange={(e) => toggleCat(key, v, e.target.checked)} />
                  {key === "source" && sourceDomains.get(v) && <SourceLogo s={sourceDomains.get(v)!} />}
                  {label(key, v, sourceNames)}<span className="count">{n}</span>
                </label>
              ))}
            </div>
          </details>
        ))}
        <p className="hint" style={{ marginTop: 12 }}>Range filters keep listings that don&apos;t show that value, so nothing disappears just because a site left it out.</p>
      </div>
    </aside>
  );
}

function download(name: string, body: string, type: string) {
  const url = URL.createObjectURL(new Blob([body], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function Results() {
  const q = useSearchParams().get("q");
  const criteria = useMemo(() => decodeCriteria(q), [q]);
  const cacheKey = "offramp:results:" + (q ?? "");

  const [map, setMap] = useState<Map<string, Listing>>(new Map());
  const [agents, setAgents] = useState<AgentState[]>([]);
  const [demo, setDemo] = useState(false);
  const [origin, setOrigin] = useState<Cached["origin"]>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cachedAt, setCachedAt] = useState<number | null>(null);
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [sort, setSort] = useState<SortKey>("match");
  const [view, setView] = useState<"cards" | "table">("cards");
  const [collapsed, setCollapsed] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  useEffect(() => { if (window.innerWidth < 900) setCollapsed(true); }, []);

  const run = useCallback(async (forceDemo = false) => {
    if (!criteria) return;
    abortRef.current?.abort();
    const ac = new AbortController();
    abortRef.current = ac;
    setMap(new Map());
    setAgents([]);
    setError(null);
    setCachedAt(null);
    setRunning(true);
    const local = new Map<string, Listing>();
    let localAgents: AgentState[] = [];
    let isDemo = false;
    let org: Cached["origin"] = null;
    try {
      const res = await fetch(`/api/search${forceDemo ? "?demo=1" : ""}`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(criteria), signal: ac.signal,
      });
      if (!res.ok || !res.body) throw new Error((await res.text()) || `Search failed (${res.status})`);
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const lines = buf.split("\n");
        buf = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const e = JSON.parse(line) as SearchEvent;
          if (e.type === "start") {
            isDemo = e.demo;
            org = e.origin;
            localAgents = e.agents.map((a) => ({ ...a, status: "queued" }));
            setDemo(e.demo);
            setOrigin(e.origin);
            setAgents(localAgents);
          } else if (e.type === "agent") {
            localAgents = localAgents.map((a) => (a.id === e.id ? { ...a, status: e.status, message: e.message ?? a.message, count: e.count ?? a.count } : a));
            setAgents(localAgents);
          } else if (e.type === "listings") {
            mergeInto(local, e.listings);
            // Re-score merged listings (more sources / filled fields change the score).
            for (const l of e.listings) { const m = local.get(l.id)!; m.matchScore = scoreListing(m, criteria); }
            setMap(new Map(local));
          } else if (e.type === "error") {
            setError(e.message);
          }
        }
      }
      try {
        const payload: Cached = { listings: [...local.values()], agents: localAgents, demo: isDemo, origin: org, at: Date.now() };
        localStorage.setItem(cacheKey, JSON.stringify(payload));
      } catch {}
    } catch (err) {
      if (!ac.signal.aborted) setError(err instanceof Error ? err.message : String(err));
    } finally {
      if (abortRef.current === ac) setRunning(false);
    }
  }, [criteria, cacheKey]);

  useEffect(() => {
    if (!criteria) return;
    try {
      const raw = localStorage.getItem(cacheKey);
      if (raw) {
        const c = JSON.parse(raw) as Cached;
        const m = new Map<string, Listing>();
        c.listings.forEach((l) => m.set(l.id, l));
        setMap(m); setAgents(c.agents); setDemo(c.demo); setOrigin(c.origin); setCachedAt(c.at);
        return;
      }
    } catch {}
    run();
    return () => abortRef.current?.abort();
  }, [criteria, cacheKey, run]);

  const all = useMemo(() => [...map.values()], [map]);
  const shown = useMemo(() => sortListings(all.filter((l) => passes(l, filters)), sort), [all, filters, sort]);

  if (!criteria)
    return (
      <main className="page empty">
        <h2>No search to show</h2>
        <p>Start from the buy form to tell us what you want.</p>
        <Link href="/buy" className="btn btn-primary">Go to the buy form</Link>
      </main>
    );

  const vehicles = criteria.vehicles.map((v) => [v.make, v.model].filter(Boolean).join(" ")).filter(Boolean).join(", ") || "Any vehicle";
  const where = `${criteria.radiusMi ? `${criteria.radiusMi} mi of` : "nationwide from"} ${criteria.zip}${origin ? ` (${origin.city}, ${origin.state})` : ""}`;

  return (
    <div className="results-shell">
      <Rail all={all} filters={filters} setFilters={setFilters} criteria={criteria} collapsed={collapsed} setCollapsed={setCollapsed} />
      <main className="main">
        <div className="toolbar" style={{ marginBottom: 8 }}>
          <div className="count">{vehicles} <small>within {where}</small></div>
          <Link href="/buy" className="btn">Edit search</Link>
          <button className="btn" onClick={() => run()} disabled={running}>{running ? "Searching…" : "Run search again"}</button>
        </div>

        {demo && (
          <div className="banner demo" role="status">
            <strong>Demo mode.</strong> These are sample listings, not real inventory. Add an <code>ANTHROPIC_API_KEY</code> on the server to run live agent searches.
          </div>
        )}
        {cachedAt && !running && (
          <div className="banner info">Showing saved results from {new Date(cachedAt).toLocaleString()}. Listings change daily, so run the search again before you call a dealer.</div>
        )}
        {error && <div className="banner demo" role="alert"><strong>Search problem:</strong> {error}</div>}

        {agents.length > 0 && (
          <div className="agents" aria-live="polite">
            {agents.map((a) => (
              <div className="agent" key={a.id} title={a.message ?? ""}>
                <span className={"dot " + a.status} aria-hidden="true" />
                <b>{a.label}</b>
                {typeof a.count === "number" && <span>{a.count}</span>}
                {a.message && <span className="msg">{a.message}</span>}
              </div>
            ))}
          </div>
        )}

        <div className="toolbar">
          <div className="count">{shown.length} <small>of {all.length} vehicles{running ? ", still searching" : ""}</small></div>
          <label className="hint">Sort{" "}
            <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>{SORTS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}</select>
          </label>
          <div className="seg" role="group" aria-label="View">
            <button aria-pressed={view === "cards"} onClick={() => setView("cards")}>Cards</button>
            <button aria-pressed={view === "table"} onClick={() => setView("table")}>Table</button>
          </div>
          <button className="btn" disabled={!shown.length} onClick={() => download("offramp-results.csv", toCsv(shown), "text/csv")}>Export CSV</button>
          <button className="btn" disabled={!shown.length} onClick={() => download("offramp-results.json", JSON.stringify(shown, null, 2), "application/json")}>Export JSON</button>
        </div>

        {shown.length === 0 ? (
          <div className="empty">
            {running ? (
              <><h2>Agents are searching</h2><p>Results appear here as each one reports in. A thorough search takes several minutes.</p></>
            ) : all.length ? (
              <><h2>No vehicles match these filters</h2><p><button className="btn" onClick={() => setFilters(emptyFilters)}>Reset filters</button></p></>
            ) : (
              <><h2>Nothing found yet</h2><p>Try a wider radius, fewer must-haves, or a nearby model year.</p></>
            )}
          </div>
        ) : view === "cards" ? (
          <div className="cards">{shown.map((l) => <Card key={l.id} l={l} criteria={criteria} />)}</div>
        ) : (
          <Table list={shown} sort={sort} setSort={setSort} />
        )}
      </main>
    </div>
  );
}

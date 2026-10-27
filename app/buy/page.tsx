"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { BuyCriteria, Condition, SellerType, VehicleWant } from "@/lib/types";
import { encodeCriteria } from "@/lib/criteria";

const MAKES = ["Acura", "Audi", "BMW", "Buick", "Cadillac", "Chevrolet", "Chrysler", "Dodge", "Ford", "Genesis", "GMC", "Honda", "Hyundai", "Infiniti", "Jeep", "Kia", "Lexus", "Lincoln", "Mazda", "Mercedes-Benz", "Mini", "Mitsubishi", "Nissan", "Porsche", "Ram", "Rivian", "Subaru", "Tesla", "Toyota", "Volkswagen", "Volvo"];
const BODY = ["SUV", "Sedan", "Hatchback", "Truck", "Minivan", "Coupe", "Wagon", "Convertible"];
const FUEL = ["Gas", "Hybrid", "Plug-in hybrid", "Electric", "Diesel"];
const DRIVE = ["FWD", "AWD", "4WD", "RWD"];
const COLORS = ["White", "Black", "Gray", "Silver", "Blue", "Red", "Green", "Brown/Beige"];
const FEATURES = ["Adaptive cruise control", "Lane keeping assist", "Blind spot monitoring", "Apple CarPlay", "Android Auto", "Heated seats", "Sunroof / moonroof", "Leather seats", "Third-row seating", "Backup camera", "Remote start", "Navigation"];
const RADII = [10, 25, 50, 75, 100, 150, 200, 300, 500, 0];

const empty: BuyCriteria = {
  conditions: ["used", "cpo"],
  vehicles: [{ make: "", model: "", trims: "" }],
  bodyTypes: [], fuelTypes: [], drivetrains: [], transmission: "any",
  exteriorColors: [], mustHave: [], niceToHave: [],
  sellerTypes: ["dealer", "online_retailer"],
  zip: "", radiusMi: 100, depth: "thorough", notes: "",
};

const example: BuyCriteria = {
  ...empty,
  conditions: ["cpo"],
  vehicles: [{ make: "Honda", model: "HR-V", trims: "" }, { make: "Honda", model: "CR-V Hybrid", trims: "" }],
  yearMin: 2023, priceMax: 34000, mileageMax: 50000,
  mustHave: ["Adaptive cruise control", "Lane keeping assist"],
  zip: "27713", radiusMi: 150,
};

function Chips<T extends string>({ options, value, onChange, name, labels }: { options: readonly T[]; value: T[]; onChange: (v: T[]) => void; name: string; labels?: Record<string, string> }) {
  return (
    <div className="chips" role="group" aria-label={name}>
      {options.map((o) => (
        <label key={o} className="chip">
          <input type="checkbox" checked={value.includes(o)} onChange={(e) => onChange(e.target.checked ? [...value, o] : value.filter((x) => x !== o))} />
          <span>{labels?.[o] ?? o}</span>
        </label>
      ))}
    </div>
  );
}

const numOrUndef = (s: string) => (s.trim() === "" ? undefined : Number(s.replace(/[^0-9]/g, "")) || undefined);
const DRAFT_KEY = "offramp:buy-draft";

export default function BuyPage() {
  const router = useRouter();
  const [c, setC] = useState<BuyCriteria>(empty);
  const [custom, setCustom] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      const d = localStorage.getItem(DRAFT_KEY);
      if (d) setC({ ...empty, ...JSON.parse(d) });
    } catch {}
  }, []);
  useEffect(() => {
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify(c)); } catch {}
  }, [c]);

  const set = <K extends keyof BuyCriteria>(k: K, v: BuyCriteria[K]) => setC((p) => ({ ...p, [k]: v }));
  const setVehicle = (i: number, patch: Partial<VehicleWant>) =>
    set("vehicles", c.vehicles.map((v, j) => (j === i ? { ...v, ...patch } : v)));

  const condLabels: Record<Condition, string> = { new: "New", used: "Used", cpo: "Certified pre-owned" };
  const sellerLabels: Record<SellerType, string> = { dealer: "Dealers", online_retailer: "Online retailers (CarMax, Carvana)", private: "Private sellers" };

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!/^\d{5}$/.test(c.zip)) return setError("Enter a 5-digit ZIP code so we know where to search from.");
    if (c.priceMin && c.priceMax && c.priceMin > c.priceMax) return setError("Minimum price is higher than maximum price.");
    setError(null);
    const clean = { ...c, vehicles: c.vehicles.filter((v) => v.make.trim() || v.model.trim()) };
    router.push(`/buy/results?q=${encodeCriteria(clean)}`);
  }

  const allFeatures = Array.from(new Set([...FEATURES, ...c.mustHave, ...c.niceToHave]));

  return (
    <main className="page">
      <h1>What are you looking for?</h1>
      <p className="lede">Be as specific as you like. Anything you leave blank counts as &ldquo;any.&rdquo;</p>
      <form onSubmit={submit} noValidate>
        <fieldset>
          <legend><span className="exit-tab">1</span>Vehicle</legend>
          <datalist id="makes">{MAKES.map((m) => <option key={m} value={m} />)}</datalist>
          {c.vehicles.map((v, i) => (
            <div className="vehicle-row" key={i}>
              <label className="field">Make<input type="text" list="makes" value={v.make} onChange={(e) => setVehicle(i, { make: e.target.value })} placeholder="Honda" /></label>
              <label className="field">Model<input type="text" value={v.model} onChange={(e) => setVehicle(i, { model: e.target.value })} placeholder="HR-V" /></label>
              <label className="field">Trims <small>optional</small><input type="text" value={v.trims} onChange={(e) => setVehicle(i, { trims: e.target.value })} placeholder="EX-L, Sport" /></label>
              <button type="button" className="btn btn-ghost" aria-label={`Remove vehicle ${i + 1}`} disabled={c.vehicles.length === 1}
                onClick={() => set("vehicles", c.vehicles.filter((_, j) => j !== i))}>Remove</button>
            </div>
          ))}
          <button type="button" className="btn" onClick={() => set("vehicles", [...c.vehicles, { make: "", model: "", trims: "" }])}>Add another model</button>
          <div style={{ marginTop: 18 }}>
            <div className="field" style={{ fontWeight: 600, fontSize: 14, marginBottom: 6 }}>Condition</div>
            <Chips name="Condition" options={["new", "used", "cpo"] as const} value={c.conditions} onChange={(v) => set("conditions", v)} labels={condLabels} />
            {c.conditions.length === 0 && <div className="hint" style={{ marginTop: 6 }}>None selected: any condition</div>}
          </div>
        </fieldset>

        <fieldset>
          <legend><span className="exit-tab">2</span>Budget, years and mileage</legend>
          <div className="grid2">
            <label className="field">Min price<input type="text" inputMode="numeric" value={c.priceMin ?? ""} onChange={(e) => set("priceMin", numOrUndef(e.target.value))} placeholder="$0" /></label>
            <label className="field">Max price<input type="text" inputMode="numeric" value={c.priceMax ?? ""} onChange={(e) => set("priceMax", numOrUndef(e.target.value))} placeholder="$35,000" /></label>
            <label className="field">Oldest model year<input type="text" inputMode="numeric" value={c.yearMin ?? ""} onChange={(e) => set("yearMin", numOrUndef(e.target.value))} placeholder="2021" /></label>
            <label className="field">Newest model year<input type="text" inputMode="numeric" value={c.yearMax ?? ""} onChange={(e) => set("yearMax", numOrUndef(e.target.value))} placeholder="2027" /></label>
            <label className="field">Max mileage<input type="text" inputMode="numeric" value={c.mileageMax ?? ""} onChange={(e) => set("mileageMax", numOrUndef(e.target.value))} placeholder="50,000" /></label>
          </div>
        </fieldset>

        <fieldset>
          <legend><span className="exit-tab">3</span>Type and powertrain</legend>
          <div style={{ display: "grid", gap: 16 }}>
            <div><div className="hint" style={{ marginBottom: 6 }}>Body style</div><Chips name="Body style" options={BODY} value={c.bodyTypes} onChange={(v) => set("bodyTypes", v)} /></div>
            <div><div className="hint" style={{ marginBottom: 6 }}>Powertrain</div><Chips name="Powertrain" options={FUEL} value={c.fuelTypes} onChange={(v) => set("fuelTypes", v)} /></div>
            <div><div className="hint" style={{ marginBottom: 6 }}>Drivetrain</div><Chips name="Drivetrain" options={DRIVE} value={c.drivetrains} onChange={(v) => set("drivetrains", v)} /></div>
            <div className="grid2">
              <label className="field">Transmission
                <select value={c.transmission} onChange={(e) => set("transmission", e.target.value as BuyCriteria["transmission"])}>
                  <option value="any">Any</option><option value="automatic">Automatic</option><option value="manual">Manual</option>
                </select>
              </label>
            </div>
            <div><div className="hint" style={{ marginBottom: 6 }}>Exterior color</div><Chips name="Exterior color" options={COLORS} value={c.exteriorColors} onChange={(v) => set("exteriorColors", v)} /></div>
          </div>
        </fieldset>

        <fieldset>
          <legend><span className="exit-tab">4</span>Features</legend>
          <div style={{ display: "grid", gap: 16 }}>
            <div><div className="hint" style={{ marginBottom: 6 }}>Must have</div><Chips name="Must-have features" options={allFeatures} value={c.mustHave} onChange={(v) => set("mustHave", v)} /></div>
            <div><div className="hint" style={{ marginBottom: 6 }}>Nice to have</div><Chips name="Nice-to-have features" options={allFeatures.filter((f) => !c.mustHave.includes(f))} value={c.niceToHave} onChange={(v) => set("niceToHave", v)} /></div>
            <div className="grid2" style={{ alignItems: "end" }}>
              <label className="field">Add a feature<input type="text" value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="Ventilated seats" /></label>
              <div><button type="button" className="btn" disabled={!custom.trim()} onClick={() => { set("mustHave", [...c.mustHave, custom.trim()]); setCustom(""); }}>Add as must-have</button></div>
            </div>
          </div>
        </fieldset>

        <fieldset>
          <legend><span className="exit-tab">5</span>Where to search</legend>
          <div className="radius-row">
            <label className="field">ZIP code<input type="text" inputMode="numeric" maxLength={5} value={c.zip} onChange={(e) => set("zip", e.target.value.replace(/\D/g, ""))} placeholder="27713" aria-invalid={!!error && !/^\d{5}$/.test(c.zip)} /></label>
            <label className="field">
              <span>Radius <span className="radius-readout">{c.radiusMi ? `${c.radiusMi} mi` : "Nationwide"}</span></span>
              <input type="range" min={0} max={RADII.length - 1} step={1} value={RADII.indexOf(c.radiusMi) === -1 ? 4 : RADII.indexOf(c.radiusMi)}
                onChange={(e) => set("radiusMi", RADII[Number(e.target.value)])} aria-valuetext={c.radiusMi ? `${c.radiusMi} miles` : "Nationwide"} />
            </label>
          </div>
          <div style={{ marginTop: 16 }}>
            <div className="hint" style={{ marginBottom: 6 }}>Who to buy from</div>
            <div className="chips" role="group" aria-label="Seller types">
              {(["dealer", "online_retailer", "private"] as SellerType[]).map((s) => (
                <label key={s} className="chip">
                  <input type="checkbox" checked={c.sellerTypes.includes(s)} onChange={(e) => set("sellerTypes", e.target.checked ? [...c.sellerTypes, s] : c.sellerTypes.filter((x) => x !== s))} />
                  <span>{sellerLabels[s]}</span>
                </label>
              ))}
            </div>
          </div>
        </fieldset>

        <fieldset>
          <legend><span className="exit-tab">6</span>Anything else</legend>
          <label className="field">Notes for the search agents <small>e.g. &ldquo;one owner, no accidents, prefer dealers with no add-on fees&rdquo;</small>
            <textarea value={c.notes} onChange={(e) => set("notes", e.target.value)} />
          </label>
          <div style={{ marginTop: 14 }}>
            <div className="hint" style={{ marginBottom: 6 }}>Search depth</div>
            <div className="chips" role="radiogroup" aria-label="Search depth">
              {(["quick", "thorough"] as const).map((d) => (
                <label key={d} className="chip">
                  <input type="radio" name="depth" checked={c.depth === d} onChange={() => set("depth", d)} />
                  <span>{d === "quick" ? "Quick (3 agents, about 2 min)" : "Thorough (all agents, 5–10 min)"}</span>
                </label>
              ))}
            </div>
          </div>
        </fieldset>

        <div className="submit-bar">
          {error && <span className="error-text" role="alert">{error}</span>}
          <button type="button" className="btn btn-ghost" onClick={() => setC(example)}>Fill with an example</button>
          <button type="button" className="btn btn-ghost" onClick={() => setC(empty)}>Clear</button>
          <button type="submit" className="btn btn-primary">Search all sources</button>
        </div>
      </form>
    </main>
  );
}

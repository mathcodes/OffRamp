import Link from "next/link";

function Arrow({ dir }: { dir: "up" | "right" }) {
  return (
    <svg className="sign-arrow" viewBox="0 0 54 54" aria-hidden="true">
      {dir === "up" ? (
        <path d="M27 48V8M12 22 27 7l15 15" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      ) : (
        <path d="M8 40V28a10 10 0 0 1 10-10h26M33 7l11 11-11 11" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      )}
    </svg>
  );
}

export default function Home() {
  return (
    <main className="home">
      <h1>Describe the car once. We check every lot for it.</h1>
      <p className="lede">
        Search agents comb CarGurus, Cars.com, Autotrader, CarMax, Carvana, manufacturer CPO programs and local dealer
        sites within your radius, then hand you one list with a link back to every listing.
      </p>
      <div className="gantry">
        <Link href="/buy" className="sign">
          <div className="sign-face">
            <Arrow dir="up" />
            <div className="sign-title">Buy a car</div>
            <div className="sign-sub">New, used or certified pre-owned. Set your ZIP, radius and must-haves.</div>
          </div>
        </Link>
        <Link href="/sell" className="sign">
          <div className="sign-face">
            <Arrow dir="right" />
            <div className="sign-title">Sell or trade in</div>
            <div className="sign-sub">Compare instant offers and trade-in values.</div>
            <div className="sign-plaque">Coming soon</div>
          </div>
        </Link>
      </div>
      <section className="how" aria-label="How it works">
        <div>
          <h3>Say exactly what you want</h3>
          <p>Make, model, trims, years, budget, mileage, powertrain, features you won&apos;t live without.</p>
        </div>
        <div>
          <h3>Agents search in parallel</h3>
          <p>Each one covers a group of sites, reads the listings and reports matches as it finds them.</p>
        </div>
        <div>
          <h3>Filter one merged list</h3>
          <p>Duplicates across sites are merged by VIN, so you see each car once with every place it&apos;s listed.</p>
        </div>
      </section>
    </main>
  );
}

import Link from "next/link";

export default function Sell() {
  return (
    <main className="page">
      <h1>Sell or trade in</h1>
      <p className="lede">This side isn&apos;t built yet. Here&apos;s what it will do.</p>
      <div className="sell-list">
        <div className="sell-item">
          <h3>Instant offers side by side</h3>
          <p>Enter your VIN or plate once and compare offers from CarMax, Carvana, KBB Instant Cash Offer and local dealers.</p>
        </div>
        <div className="sell-item">
          <h3>Trade-in against a car you found</h3>
          <p>Pick a listing from your buy search and see what your trade-in is worth at that dealer.</p>
        </div>
        <div className="sell-item">
          <h3>Private-sale price check</h3>
          <p>See what similar cars are listed for near you, so you can price a private sale.</p>
        </div>
      </div>
      <p style={{ marginTop: 28 }}>
        <Link href="/buy" className="btn btn-primary">Start a buy search</Link>
      </p>
    </main>
  );
}

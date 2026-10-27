import { Suspense } from "react";
import Results from "./Results";

export default function ResultsPage() {
  return (
    <Suspense fallback={<main className="page"><p>Loading search…</p></main>}>
      <Results />
    </Suspense>
  );
}

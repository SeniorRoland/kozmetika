import { ProgressBar } from "@/components/NavigationProgress";

export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Betöltés">
      <ProgressBar loading />
      <div className="skeleton h-9 w-64" />
      <div className="skeleton mt-4 h-4 w-full max-w-xl" />
      <div className="card mt-8 space-y-4 !p-6">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="skeleton h-8 w-full" />
        ))}
      </div>
    </div>
  );
}

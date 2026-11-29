import { ProgressBar } from "@/components/NavigationProgress";

export default function Loading() {
  return (
    <div className="container-page py-16" aria-busy="true" aria-label="Betöltés">
      <ProgressBar loading />
      <div className="skeleton h-3 w-24" />
      <div className="skeleton mt-4 h-10 w-2/3 max-w-md" />
      <div className="skeleton mt-6 h-4 w-full max-w-2xl" />
      <div className="skeleton mt-2 h-4 w-5/6 max-w-xl" />
      <div className="mt-12 grid gap-6 md:grid-cols-2">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="card space-y-3 !p-6">
            <div className="skeleton h-6 w-1/2" />
            <div className="skeleton h-4 w-full" />
            <div className="skeleton h-4 w-4/5" />
          </div>
        ))}
      </div>
    </div>
  );
}

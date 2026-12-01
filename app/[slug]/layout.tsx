import { Suspense, type ReactNode } from "react";

/**
 * Suspense boundary for every shared page. They read `?season=` with
 * useSearchParams (lib/useSeasonParam.ts), which Next requires to sit
 * inside one. The fallback matches SharedFrame's own loading state, so
 * there's no visible change.
 */
export default function SharedLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-white/40 text-sm">
          Loading…
        </div>
      }
    >
      {children}
    </Suspense>
  );
}

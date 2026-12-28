import { HealthBadge } from "#/src/features/health/components/health-badge.tsx";
import type { ReactElement } from "react";

export function App(): ReactElement {
  return (
    <main className="mx-auto grid max-w-prose gap-4 p-8">
      <h1 className="text-2xl font-semibold">Application</h1>
      <p role="status">
        System status: <HealthBadge />
      </p>
    </main>
  );
}

import { useGetHealth } from "#/src/api/generated/client.ts";
import { GetHealthResponse } from "#/src/api/generated/schemas/schemas.ts";
import type { ReactElement } from "react";

export function HealthBadge(): ReactElement {
  const { data: response, isPending } = useGetHealth();

  if (isPending) {
    return <span className="badge badge-neutral">checking</span>;
  }

  const health = GetHealthResponse.safeParse(response?.data);

  if (!health.success) {
    return <span className="badge badge-error">unreachable</span>;
  }

  const { status } = health.data;

  return (
    <span
      className={
        status === "healthy" ? "badge badge-success" : "badge badge-error"
      }
    >
      {status}
    </span>
  );
}

import type { ActivityStatus } from "@/lib/activities";

export function StatusIcon({
  status,
  className = "size-4",
  inverted = false,
}: {
  status: ActivityStatus;
  className?: string;
  inverted?: boolean;
}) {
  return (
    <svg viewBox="0 0 16 16" className={className} aria-hidden="true">
      {status === "a_fazer" && (
        <circle cx="8" cy="8" r="6" fill="none" stroke="var(--color-soil)" strokeWidth="1.5" />
      )}
      {status === "em_andamento" && (
        <>
          <circle cx="8" cy="8" r="6" fill="none" stroke="var(--color-soil)" strokeWidth="1.5" />
          <path d="M8 2a6 6 0 0 1 0 12z" fill="var(--color-cerulean)" stroke="var(--color-soil)" strokeWidth="1.5" />
        </>
      )}
      {status === "pausado" && (
        <>
          <rect x="4" y="3" width="2.5" height="10" rx="1" fill="var(--color-soil)" />
          <rect x="9.5" y="3" width="2.5" height="10" rx="1" fill="var(--color-soil)" />
        </>
      )}
      {status === "feito" && (
        <>
          <circle
            cx="8"
            cy="8"
            r="7"
            fill={inverted ? "var(--color-on-sceptre)" : "var(--color-sceptre)"}
          />
          <path
            d="M5 8.2l2 2 4-4.4"
            fill="none"
            stroke={inverted ? "var(--color-sceptre)" : "var(--color-on-sceptre)"}
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="status-check-path"
          />
        </>
      )}
    </svg>
  );
}

import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

type Props = {
  prevHref: string;
  nextHref: string;
  todayHref: string;
  prevLabel: string;
  nextLabel: string;
  showToday: boolean;
};

const iconLink =
  "pressable inline-flex size-9 items-center justify-center rounded-lg border border-soil/25 bg-surface/85 text-ink/80 transition-colors duration-150 hover-fine:border-soil/50 hover-fine:bg-surface hover-fine:text-ink";

export function PeriodNav({ prevHref, nextHref, todayHref, prevLabel, nextLabel, showToday }: Props) {
  return (
    <div className="flex items-center gap-1.5">
      {showToday && (
        <Link
          href={todayHref}
          className="pressable mr-1 inline-flex h-9 items-center rounded-lg border border-soil/25 bg-surface/85 px-3 text-[13px] font-medium text-ink transition-colors duration-150 hover-fine:border-soil/50 hover-fine:bg-cerulean/50"
        >
          Hoje
        </Link>
      )}
      <Link href={prevHref} aria-label={prevLabel} className={iconLink}>
        <ChevronLeft className="size-4" aria-hidden="true" />
      </Link>
      <Link href={nextHref} aria-label={nextLabel} className={iconLink}>
        <ChevronRight className="size-4" aria-hidden="true" />
      </Link>
    </div>
  );
}

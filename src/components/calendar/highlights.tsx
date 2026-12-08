import type { Activity } from "@/lib/activities";
import { taskColorHex } from "@/lib/colors";
import { formatShortHighlightDay, type DateKey } from "@/lib/dates";

type Props = {
  items: Activity[];
  limit?: number;
  onSelect: (day: DateKey) => void;
};

export function Highlights({ items, limit = Infinity, onSelect }: Props) {
  const shown = items.slice(0, limit);
  const hidden = items.length - shown.length;
  if (items.length === 0) return null;
  return (
    <ol className="space-y-1.5">
      {shown.map((item) => (
        <li key={item.id}>
          <button
            type="button"
            onClick={() => onSelect(item.date)}
            className="group flex w-full cursor-pointer items-baseline gap-2.5 text-left"
          >
            <span className="min-w-5 shrink-0 text-right text-xs font-semibold tabular-nums text-sceptre">
              {formatShortHighlightDay(item.date, item.endDate)}
            </span>
            <span
              className="size-1.5 shrink-0 self-center rounded-full"
              style={{ backgroundColor: taskColorHex(item.color) ?? "var(--color-sceptre)" }}
              aria-hidden="true"
            />
            <span className="min-w-0 truncate text-[13px] text-ink underline decoration-transparent underline-offset-4 transition-colors duration-150 group-hover-fine:decoration-soil/40">
              {item.title}
            </span>
          </button>
        </li>
      ))}
      {hidden > 0 && (
        <li className="pl-7 text-xs text-soil">
          + {hidden} {hidden === 1 ? "destaque" : "destaques"}
        </li>
      )}
    </ol>
  );
}

import { Cake, GraduationCap, NotebookPen, StickyNote, type LucideProps } from "lucide-react";
import type { MemoPreset } from "@/lib/memos";

const ICONS: Record<MemoPreset, typeof StickyNote> = {
  aniversario: Cake,
  prova: GraduationCap,
  trabalho: NotebookPen,
};

export function MemoIcon({ preset, ...props }: { preset: MemoPreset | null } & LucideProps) {
  const Icon = preset ? ICONS[preset] : StickyNote;
  return <Icon aria-hidden="true" {...props} />;
}

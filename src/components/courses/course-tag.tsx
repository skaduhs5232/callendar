"use client";

import { GraduationCap } from "lucide-react";
import { taskColorHex } from "@/lib/colors";
import { useCourse } from "@/lib/courses";

/** Etiqueta da cadeira em cards e itens (some se a cadeira foi apagada). */
export function CourseTag({ uid, courseId }: { uid: string; courseId: string | null | undefined }) {
  const course = useCourse(uid || undefined, courseId);
  if (!course) return null;
  const color = taskColorHex(course.color) ?? "var(--color-sceptre)";
  return (
    <span
      title={`Cadeira: ${course.name}`}
      className="inline-flex max-w-full items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium text-ink"
      style={{
        borderColor: `color-mix(in srgb, ${color} 40%, transparent)`,
        backgroundColor: `color-mix(in srgb, ${color} 12%, var(--color-surface))`,
      }}
    >
      <GraduationCap className="size-3 shrink-0" style={{ color }} aria-hidden="true" />
      <span className="truncate">{course.name}</span>
    </span>
  );
}

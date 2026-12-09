"use client";

import Link from "next/link";
import { GraduationCap, MapPin } from "lucide-react";
import { taskColorHex } from "@/lib/colors";
import { classesOn, slotRoom, useCourses } from "@/lib/courses";
import type { DateKey } from "@/lib/dates";

type Props = {
  uid: string;
  day: DateKey;
  /** "panel": faixa compacta no painel do dia; "card": bloco da tela Hoje. */
  variant?: "panel" | "card";
  onNavigate?: () => void;
};

/** Aulas do dia, a partir da grade das cadeiras em andamento. */
export function DayClasses({ uid, day, variant = "panel", onNavigate }: Props) {
  const { courses, loading } = useCourses(uid);
  const classes = classesOn(courses, day);

  if (variant === "panel") {
    if (classes.length === 0) return null;
    return (
      <section aria-label="Aulas do dia" className="mb-4">
        <ul className="flex flex-wrap gap-1.5">
          {classes.map(({ course, slot }) => {
            const color = taskColorHex(course.color) ?? "var(--color-sceptre)";
            const room = slotRoom(course, slot);
            return (
              <li
                key={`${course.id}-${slot.weekday}-${slot.start}`}
                className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-soil/15 px-2.5 py-1.5 text-[12px]"
                style={{
                  borderLeft: `3px solid ${color}`,
                  backgroundColor: `color-mix(in srgb, ${color} 8%, var(--color-surface))`,
                }}
              >
                <GraduationCap className="size-3.5 shrink-0" style={{ color }} aria-hidden="true" />
                <span className="shrink-0 font-semibold tabular-nums text-ink/85">
                  {slot.start}–{slot.end}
                </span>
                <span className="truncate font-medium text-ink">{course.name}</span>
                {room && <span className="shrink-0 text-soil">· {room}</span>}
              </li>
            );
          })}
        </ul>
      </section>
    );
  }

  return (
    <section
      aria-labelledby="day-classes-title"
      className="rounded-2xl border border-soil/15 bg-surface/80 p-4 shadow-2xs sm:p-5"
    >
      <div className="mb-3 flex items-center justify-between">
        <h2
          id="day-classes-title"
          className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-sceptre"
        >
          <GraduationCap className="size-3.5 text-accent" aria-hidden="true" />
          Aulas de hoje
        </h2>
        <Link
          href="/cadeiras"
          onClick={onNavigate}
          className="text-[11px] font-semibold text-sceptre underline-offset-2 hover-fine:underline"
        >
          {courses.length ? "Ver grade" : "Cadastrar cadeiras"}
        </Link>
      </div>
      {loading ? (
        <span className="skeleton block h-10 rounded-lg" />
      ) : classes.length === 0 ? (
        <p className="text-xs text-soil/80">
          {courses.length ? "Sem aulas hoje." : "Cadastre suas cadeiras para ver as aulas do dia aqui."}
        </p>
      ) : (
        <ol className="space-y-1.5">
          {classes.map(({ course, slot }) => {
            const color = taskColorHex(course.color) ?? "var(--color-sceptre)";
            const room = slotRoom(course, slot);
            return (
              <li
                key={`${course.id}-${slot.weekday}-${slot.start}`}
                className="flex items-center gap-3 rounded-lg border border-soil/15 px-2.5 py-2"
                style={{
                  borderLeft: `3px solid ${color}`,
                  backgroundColor: `color-mix(in srgb, ${color} 8%, var(--color-surface))`,
                }}
              >
                <span className="w-[4.5rem] shrink-0 text-[11.5px] leading-tight font-semibold tabular-nums text-ink/85">
                  {slot.start}
                  <span className="block font-normal text-soil">{slot.end}</span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium text-ink">{course.name}</span>
                  {(room || course.professor) && (
                    <span className="flex items-center gap-1 truncate text-[11px] text-soil">
                      {room && (
                        <>
                          <MapPin className="size-3 shrink-0" aria-hidden="true" />
                          {room}
                        </>
                      )}
                      {room && course.professor && " · "}
                      {course.professor}
                    </span>
                  )}
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

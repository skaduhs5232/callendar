"use client";

import Link from "next/link";
import { ChevronDown, GraduationCap } from "lucide-react";
import { taskColorHex } from "@/lib/colors";
import { selectableCourses, useCourses, type Course } from "@/lib/courses";
import { useToday } from "@/lib/use-today";

type Props = {
  uid: string;
  id: string;
  value: string | null;
  onChange: (courseId: string | null, course: Course | null) => void;
  label?: string;
  /** Chamado ao seguir o link "Cadastrar cadeiras" (ex.: para fechar um diálogo). */
  onNavigate?: () => void;
};

/** Seletor de cadeira para atividades e lembretes. */
export function CourseSelect({
  uid,
  id,
  value,
  onChange,
  label = "Cadeira",
  onNavigate,
}: Props) {
  const { courses, loading } = useCourses(uid);
  const today = useToday();
  const options = selectableCourses(courses, today);
  const current = value ? courses.find((c) => c.id === value) : null;
  if (current && !options.includes(current)) options.push(current);
  const color = taskColorHex(current?.color) ?? null;

  if (loading) return null;

  if (courses.length === 0) {
    return (
      <p className="flex items-center gap-1.5 text-[11px] text-soil">
        <GraduationCap className="size-3.5 shrink-0 text-sceptre" aria-hidden="true" />
        <span>
          Ligue a uma cadeira da faculdade:{" "}
          <Link
            href="/cadeiras"
            onClick={onNavigate}
            className="font-semibold text-sceptre underline underline-offset-2"
          >
            cadastrar cadeiras
          </Link>
        </span>
      </p>
    );
  }

  return (
    <div className="space-y-1.5">
      <label
        htmlFor={id}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-soil"
      >
        <GraduationCap className="size-3.5 text-sceptre" aria-hidden="true" />
        {label} <span className="font-normal text-soil/80">(opcional)</span>
      </label>
      <div className="relative">
        {color && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 size-2.5 -translate-y-1/2 rounded-full"
            style={{ backgroundColor: color }}
          />
        )}
        <select
          id={id}
          value={current ? current.id : ""}
          onChange={(e) => {
            const next = courses.find((c) => c.id === e.target.value) ?? null;
            onChange(next?.id ?? null, next);
          }}
          className={`h-10 w-full min-w-0 cursor-pointer appearance-none rounded-lg border border-soil/30 bg-surface pr-9 text-base text-ink transition-colors duration-150 focus:border-sceptre focus:outline-none focus-visible:ring-2 focus-visible:ring-sceptre/25 sm:h-9 sm:text-sm ${
            color ? "pl-8" : "pl-3"
          }`}
        >
          <option value="">Nenhuma</option>
          {options.map((course) => (
            <option key={course.id} value={course.id}>
              {course.name}
            </option>
          ))}
        </select>
        <ChevronDown
          className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-soil"
          aria-hidden="true"
        />
      </div>
    </div>
  );
}

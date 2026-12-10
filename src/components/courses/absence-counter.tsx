"use client";

import { Minus, Plus } from "lucide-react";
import { toast } from "sonner";
import { activityErrorMessage } from "@/lib/activities";
import { absenceSummary, setCourseAbsences, type AbsenceSummary, type Course } from "@/lib/courses";
import { Button } from "@/components/ui/button";

const LEVEL_TEXT: Record<AbsenceSummary["level"], string> = {
  ok: "text-soil",
  warn: "text-accent",
  danger: "text-danger",
  over: "text-danger",
};

function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

function balanceText(s: AbsenceSummary): string {
  if (s.remaining < 0) return "Limite de 25% ultrapassado — reprovação por falta";
  if (s.remaining === 0) return "No limite: qualquer nova falta reprova";
  if (s.remainingMeetings === 0) {
    return `${s.remaining === 1 ? "Resta" : "Restam"} ${plural(s.remaining, "falta", "faltas")}, menos que uma aula inteira`;
  }
  if (s.remainingMeetings === 1) return `Só pode faltar mais 1 aula (${plural(s.remaining, "falta", "faltas")})`;
  return `Restam ${plural(s.remaining, "falta", "faltas")} (${plural(s.remainingMeetings, "aula", "aulas")})`;
}

/**
 * Contador de faltas no padrão UNIFOR: cada toque no "+" soma as h/a de um
 * encontro (normalmente 2) e o saldo vem de 25% da carga horária.
 */
export function AbsenceCounter({
  uid,
  course,
  color,
  onEdit,
}: {
  uid: string;
  course: Course;
  color: string;
  onEdit: (course: Course) => void;
}) {
  const summary = absenceSummary(course);

  if (!summary) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-lg border border-dashed border-soil/25 px-3 py-2">
        <p className="text-[11.5px] text-soil">Informe os créditos para contar as faltas.</p>
        <Button variant="ghost" size="sm" onClick={() => onEdit(course)}>
          Informar
        </Button>
      </div>
    );
  }

  const step = summary.perMeeting;

  async function change(delta: number) {
    const before = course.absences;
    const next = Math.max(0, before + delta);
    if (next === before) return;
    try {
      // O onSnapshot do Firestore devolve a escrita local na hora: o card
      // atualiza sem esperar o servidor.
      await setCourseAbsences(uid, course.id, next);
      if (delta > 0) {
        toast(`Falta registrada em “${course.name}” (+${next - before} h/a).`, {
          id: `absence-${course.id}`,
          action: { label: "Desfazer", onClick: () => setCourseAbsences(uid, course.id, before) },
        });
      }
    } catch (err) {
      toast.error(activityErrorMessage(err, "Não foi possível atualizar as faltas."));
    }
  }

  const ratio = summary.max > 0 ? Math.min(1, summary.used / summary.max) : 1;
  const barColor =
    summary.level === "danger" || summary.level === "over"
      ? "var(--color-danger)"
      : summary.level === "warn"
        ? "var(--color-accent)"
        : color;

  return (
    <div className="space-y-1.5 rounded-lg border border-soil/15 bg-paper/50 px-3 py-2">
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-sceptre">Faltas</p>
          <p className="text-[13px] font-medium tabular-nums text-ink">
            {summary.used}
            <span className="text-soil"> / {summary.max} h/a</span>
          </p>
        </div>
        <Button
          variant="secondary"
          size="icon"
          onClick={() => change(-step)}
          disabled={summary.used === 0}
          aria-label={`Remover falta de ${course.name} (−${step} h/a)`}
        >
          <Minus className="size-4" aria-hidden="true" />
        </Button>
        <Button
          variant="secondary"
          size="icon"
          onClick={() => change(step)}
          aria-label={`Registrar falta em ${course.name} (+${step} h/a)`}
        >
          <Plus className="size-4" aria-hidden="true" />
        </Button>
      </div>
      <div
        role="meter"
        aria-label={`Faltas em ${course.name}`}
        aria-valuemin={0}
        aria-valuemax={summary.max}
        aria-valuenow={Math.min(summary.used, summary.max)}
        aria-valuetext={`${summary.used} de ${summary.max} faltas`}
        className="h-1.5 overflow-hidden rounded-full bg-soil/15"
      >
        <div
          className="h-full rounded-full transition-[width,background-color] duration-300"
          style={{ width: `${ratio * 100}%`, backgroundColor: barColor }}
        />
      </div>
      <p
        aria-live="polite"
        className={`text-[11px] font-medium tabular-nums ${LEVEL_TEXT[summary.level]}`}
      >
        {balanceText(summary)}
      </p>
    </div>
  );
}

"use client";

import { useMemo, useState } from "react";
import {
  CalendarClock,
  ChevronDown,
  GraduationCap,
  MapPin,
  NotebookPen,
  Pencil,
  Plus,
  StickyNote,
  Trash2,
  User as UserIcon,
} from "lucide-react";
import { toast } from "sonner";
import type { User } from "firebase/auth";
import { activityErrorMessage, activityEnd } from "@/lib/activities";
import { useAuth } from "@/lib/auth-context";
import { taskColorHex } from "@/lib/colors";
import {
  courseStatus,
  deleteCourse,
  restoreCourse,
  slotRoom,
  useCourseActivities,
  useCourses,
  type Course,
} from "@/lib/courses";
import {
  diffDays,
  formatDateRange,
  formatRelativeDay,
  fromKey,
  WEEKDAY_SHORT,
  type DateKey,
} from "@/lib/dates";
import { openMemoDialog } from "@/lib/memo-dialog-store";
import { memoOccurrence, useMemos, type Memo } from "@/lib/memos";
import { useSettings } from "@/lib/settings";
import { openTemplateDialog } from "@/lib/template-dialog-store";
import { useSelectedDay } from "@/lib/use-selected-day";
import { useToday } from "@/lib/use-today";
import { Button } from "@/components/ui/button";
import { HamsterLoader } from "@/components/ui/hamster-loader";
import { DayPanel } from "@/components/day/day-panel";
import { MemoIcon } from "@/components/memos/memo-icon";
import { InvalidPeriod } from "@/components/calendar/invalid-period";
import { AbsenceCounter } from "./absence-counter";
import { CourseDialog } from "./course-dialog";

export function CoursesScreen() {
  const { user } = useAuth();
  if (!user) return <InvalidPeriod />;
  return <CoursesView user={user} />;
}

function CoursesView({ user }: { user: User }) {
  const today = useToday();
  const { settings } = useSettings(user.uid);
  const [day, setDay] = useSelectedDay();
  const { courses, loading } = useCourses(user.uid);
  const { memos } = useMemos(user.uid);
  const [dialog, setDialog] = useState<{ open: boolean; course: Course | null; seq: number }>({
    open: false,
    course: null,
    seq: 0,
  });

  const { active, upcoming } = useMemo(() => {
    const byName = [...courses].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
    return {
      active: byName.filter((c) => courseStatus(c, today) === "active"),
      upcoming: byName
        .filter((c) => courseStatus(c, today) === "upcoming")
        .sort((a, b) => a.startDate.localeCompare(b.startDate)),
    };
  }, [courses, today]);

  const openNew = () => setDialog((d) => ({ open: true, course: null, seq: d.seq + 1 }));
  const openEdit = (course: Course) => setDialog((d) => ({ open: true, course, seq: d.seq + 1 }));

  async function remove(course: Course) {
    try {
      await deleteCourse(user.uid, course);
      toast(`Cadeira “${course.name}” excluída.`, {
        action: { label: "Desfazer", onClick: () => restoreCourse(user.uid, course) },
      });
    } catch (err) {
      toast.error(activityErrorMessage(err, "Não foi possível excluir a cadeira."));
    }
  }

  const gridCourses = active.length > 0 ? active : upcoming;
  const summary = [
    active.length ? `${active.length} em andamento` : null,
    upcoming.length ? `${upcoming.length} ${upcoming.length === 1 ? "próxima" : "próximas"}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="mx-auto max-w-7xl px-3 pt-4 pb-16 min-[400px]:px-4 sm:px-8 sm:pt-6 2xl:max-w-[96rem]">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4 border-b border-soil/15 pb-5">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-sceptre">
            <GraduationCap className="size-3.5 text-accent" aria-hidden="true" />
            Faculdade
          </p>
          <h1 className="mt-1 font-serif text-[32px] leading-tight text-ink sm:text-[40px]">Cadeiras</h1>
          <p className="mt-1 text-xs text-soil">
            {summary || "Cadastre as cadeiras do semestre com os horários das aulas."}
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={openNew}>
          <Plus className="size-4" aria-hidden="true" />
          Nova cadeira
        </Button>
      </header>

      {loading ? (
        <div className="flex justify-center py-16" aria-busy="true">
          <HamsterLoader size="sm" label="Carregando cadeiras…" />
        </div>
      ) : courses.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-soil/25 bg-surface/45 px-5 py-12 text-center">
          <GraduationCap className="mx-auto size-8 text-sceptre/70" aria-hidden="true" />
          <p className="mt-3 font-serif text-xl italic text-ink">Nenhuma cadeira ainda.</p>
          <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-soil">
            Cadastre cada cadeira com os dias e horários das aulas e o período do semestre. As aulas
            aparecem na tela Hoje e no painel do dia, e você pode ligar provas, trabalhos e lembretes a
            elas. Quando o período acaba, a cadeira sai sozinha da grade.
          </p>
          <Button variant="primary" size="sm" className="mt-5" onClick={openNew}>
            <Plus className="size-4" aria-hidden="true" />
            Cadastrar a primeira
          </Button>
        </div>
      ) : (
        <div className="space-y-8">
          {gridCourses.some((c) => c.slots.length > 0) && (
            <WeekGrid
              courses={gridCourses}
              today={today}
              title={
                active.length > 0
                  ? "Grade da semana"
                  : `Grade a partir de ${formatRelativeDay(upcoming[0]!.startDate, today)}`
              }
              onEdit={openEdit}
            />
          )}

          {active.length > 0 && (
            <CourseSection
              title="Em andamento"
              courses={active}
              uid={user.uid}
              memos={memos}
              today={today}
              onEdit={openEdit}
              onRemove={remove}
              onOpenDay={setDay}
            />
          )}
          {upcoming.length > 0 && (
            <CourseSection
              title="Próximas"
              courses={upcoming}
              uid={user.uid}
              memos={memos}
              today={today}
              onEdit={openEdit}
              onRemove={remove}
              onOpenDay={setDay}
            />
          )}
        </div>
      )}

      <CourseDialog
        open={dialog.open}
        uid={user.uid}
        course={dialog.course}
        seq={dialog.seq}
        onClose={() => setDialog((d) => ({ ...d, open: false }))}
      />
      <DayPanel user={user} settings={settings} day={day} onChangeDay={setDay} />
    </div>
  );
}

const GRID_DAYS = [1, 2, 3, 4, 5, 6];

function WeekGrid({
  courses,
  today,
  title,
  onEdit,
}: {
  courses: Course[];
  today: DateKey;
  title: string;
  onEdit: (course: Course) => void;
}) {
  const todayWeekday = fromKey(today).getDay();
  const hasSunday = courses.some((c) => c.slots.some((s) => s.weekday === 0));
  const days = hasSunday ? [...GRID_DAYS, 0] : GRID_DAYS;

  return (
    <section aria-labelledby="week-grid-title">
      <h2
        id="week-grid-title"
        className="mb-3 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-sceptre"
      >
        <CalendarClock className="size-3.5 text-accent" aria-hidden="true" />
        {title}
      </h2>
      <div className="overflow-fade-x -mx-3 overflow-x-auto px-3 pb-1 sm:mx-0 sm:px-0">
        <div
          className="grid min-w-[44rem] gap-2"
          style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}
        >
          {days.map((weekday) => {
            const classes = courses
              .flatMap((course) =>
                course.slots.filter((s) => s.weekday === weekday).map((slot) => ({ course, slot })),
              )
              .sort((a, b) => a.slot.start.localeCompare(b.slot.start));
            const isToday = weekday === todayWeekday;
            return (
              <div
                key={weekday}
                className={`min-h-28 rounded-xl border p-1.5 ${
                  isToday ? "border-sceptre/40 bg-cerulean/30" : "border-soil/15 bg-surface/55"
                }`}
              >
                <p
                  className={`mb-1.5 px-1 text-[11px] font-semibold uppercase tracking-[0.14em] ${
                    isToday ? "text-sceptre" : "text-soil"
                  }`}
                >
                  {WEEKDAY_SHORT[weekday]}
                  {isToday && <span className="ml-1 normal-case tracking-normal">· hoje</span>}
                </p>
                <ul className="space-y-1.5">
                  {classes.map(({ course, slot }) => {
                    const color = taskColorHex(course.color) ?? "var(--color-sceptre)";
                    const room = slotRoom(course, slot);
                    return (
                      <li key={`${course.id}-${slot.start}`}>
                        <button
                          type="button"
                          onClick={() => onEdit(course)}
                          title={`Editar ${course.name}`}
                          className="pressable block w-full cursor-pointer rounded-lg px-2 py-1.5 text-left transition-[filter] duration-150 hover-fine:brightness-95"
                          style={{
                            borderLeft: `3px solid ${color}`,
                            backgroundColor: `color-mix(in srgb, ${color} 14%, var(--color-surface))`,
                          }}
                        >
                          <span className="block text-[10.5px] font-semibold tabular-nums text-ink/80">
                            {slot.start}–{slot.end}
                          </span>
                          <span className="line-clamp-2 text-[12.5px] leading-snug font-medium text-ink">
                            {course.name}
                          </span>
                          {room && <span className="block truncate text-[10.5px] text-soil">{room}</span>}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function CourseSection({
  title,
  courses,
  ...rest
}: {
  title: string;
  courses: Course[];
  uid: string;
  memos: Memo[];
  today: DateKey;
  onEdit: (course: Course) => void;
  onRemove: (course: Course) => void;
  onOpenDay: (day: DateKey) => void;
}) {
  return (
    <section aria-label={title}>
      <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.2em] text-sceptre">{title}</h2>
      <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {courses.map((course) => (
          <CourseCard key={course.id} course={course} {...rest} />
        ))}
      </ul>
    </section>
  );
}

/** Agrupa horários iguais: "Seg, Qua · 19:00–20:40". */
function slotSummary(course: Course): string[] {
  const groups = new Map<string, number[]>();
  for (const slot of course.slots) {
    const key = `${slot.start}–${slot.end}`;
    groups.set(key, [...(groups.get(key) ?? []), slot.weekday]);
  }
  return [...groups].map(
    ([time, days]) => `${days.map((d) => WEEKDAY_SHORT[d]).join(", ")} · ${time}`,
  );
}

function CourseCard({
  course,
  uid,
  memos,
  today,
  onEdit,
  onRemove,
  onOpenDay,
}: {
  course: Course;
  uid: string;
  memos: Memo[];
  today: DateKey;
  onEdit: (course: Course) => void;
  onRemove: (course: Course) => void;
  onOpenDay: (day: DateKey) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const color = taskColorHex(course.color) ?? "var(--color-sceptre)";
  const status = courseStatus(course, today);
  const { activities } = useCourseActivities(uid, course.id);

  const pending = useMemo(() => {
    const acts = activities
      .filter((a) => a.status !== "feito" && activityEnd(a) >= today)
      .map((a) => ({ kind: "activity" as const, date: a.date, id: a.id, title: a.title, activity: a }));
    const linkedMemos = memos
      .filter((m) => m.courseId === course.id)
      .map((m) => ({
        kind: "memo" as const,
        date: memoOccurrence(m, today) ?? "",
        id: m.id,
        title: m.text,
        memo: m,
      }))
      .filter((m) => !m.date || m.date >= today);
    return [...acts, ...linkedMemos].sort((a, b) => (a.date || "9999").localeCompare(b.date || "9999"));
  }, [activities, memos, course.id, today]);

  const daysLeft = diffDays(today, course.endDate);
  const periodNote =
    status === "upcoming"
      ? `começa ${formatRelativeDay(course.startDate, today).toLowerCase()}`
      : daysLeft === 0
        ? "último dia hoje"
        : daysLeft <= 30
          ? `sai da grade em ${daysLeft} ${daysLeft === 1 ? "dia" : "dias"}`
          : null;

  return (
    <li
      className="flex flex-col overflow-hidden rounded-2xl border border-soil/15 bg-surface/85 shadow-2xs"
      style={{ borderTop: `4px solid ${color}` }}
    >
      <div className="flex items-start gap-2 px-4 pt-3.5">
        <div className="min-w-0 flex-1">
          <h3 className="font-serif text-lg leading-snug text-ink">{course.name}</h3>
          {(course.professor || course.room) && (
            <p className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11.5px] text-soil">
              {course.professor && (
                <span className="inline-flex items-center gap-1">
                  <UserIcon className="size-3" aria-hidden="true" />
                  {course.professor}
                </span>
              )}
              {course.room && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="size-3" aria-hidden="true" />
                  {course.room}
                </span>
              )}
            </p>
          )}
        </div>
        <div className="-mr-1.5 flex shrink-0">
          <Button variant="ghost" size="icon" onClick={() => onEdit(course)} aria-label={`Editar ${course.name}`}>
            <Pencil className="size-4" aria-hidden="true" />
          </Button>
          <Button
            variant="danger"
            size="icon"
            onClick={() => onRemove(course)}
            aria-label={`Excluir ${course.name}`}
          >
            <Trash2 className="size-4" aria-hidden="true" />
          </Button>
        </div>
      </div>

      <div className="space-y-2 px-4 pt-2.5 pb-3">
        {course.slots.length > 0 ? (
          <ul className="flex flex-wrap gap-1.5">
            {slotSummary(course).map((line) => (
              <li
                key={line}
                className="rounded-full border border-soil/20 bg-paper/60 px-2 py-0.5 text-[11px] font-medium tabular-nums text-ink/85"
              >
                {line}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[11px] text-soil/80">Sem horários de aula.</p>
        )}
        <p className="text-[11px] tabular-nums text-soil">
          {formatDateRange(course.startDate, course.endDate)}
          {periodNote && (
            <span className={daysLeft <= 7 && status === "active" ? "font-semibold text-accent" : ""}>
              {" "}
              · {periodNote}
            </span>
          )}
        </p>
        <AbsenceCounter uid={uid} course={course} color={color} onEdit={onEdit} />
      </div>

      <div className="flex flex-wrap gap-1.5 border-t border-soil/10 px-4 py-2.5">
        <Button
          variant="secondary"
          size="sm"
          onClick={() => openTemplateDialog({ templateId: "prova", courseId: course.id })}
        >
          <GraduationCap className="size-3.5" aria-hidden="true" />
          Planejar prova
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => openTemplateDialog({ templateId: "trabalho", courseId: course.id })}
        >
          <NotebookPen className="size-3.5" aria-hidden="true" />
          Trabalho
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => openMemoDialog({ courseId: course.id })}
        >
          <StickyNote className="size-3.5" aria-hidden="true" />
          Lembrete
        </Button>
      </div>

      <div className="mt-auto border-t border-soil/10">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          disabled={pending.length === 0}
          className="pressable flex w-full cursor-pointer items-center justify-between px-4 py-2.5 text-left text-[12px] font-medium text-ink/85 transition-colors duration-150 hover-fine:bg-soil/5 disabled:cursor-default disabled:text-soil/70"
        >
          {pending.length === 0
            ? "Nada pendente"
            : `${pending.length} ${pending.length === 1 ? "pendência" : "pendências"}${
                pending[0]?.date ? ` · próxima ${formatRelativeDay(pending[0].date, today).toLowerCase()}` : ""
              }`}
          {pending.length > 0 && (
            <ChevronDown
              className={`size-4 text-soil transition-transform duration-200 ${expanded ? "rotate-180" : ""}`}
              aria-hidden="true"
            />
          )}
        </button>
        {expanded && pending.length > 0 && (
          <ul className="space-y-1 px-4 pb-3">
            {pending.map((item) => (
              <li key={`${item.kind}-${item.id}`}>
                <button
                  type="button"
                  onClick={() =>
                    item.kind === "memo" ? openMemoDialog({ memo: item.memo }) : onOpenDay(item.date)
                  }
                  className="flex w-full min-w-0 cursor-pointer items-center gap-2 rounded-md px-1.5 py-1 text-left hover-fine:bg-soil/8"
                >
                  {item.kind === "memo" ? (
                    <MemoIcon preset={item.memo.preset} className="size-3.5 shrink-0" style={{ color }} />
                  ) : (
                    <span className="mx-1 size-1.5 shrink-0 rounded-full" style={{ backgroundColor: color }} aria-hidden="true" />
                  )}
                  <span className="min-w-0 flex-1 truncate text-[12.5px] text-ink">{item.title}</span>
                  {item.date && (
                    <span className="shrink-0 text-[11px] font-medium tabular-nums text-soil">
                      {formatRelativeDay(item.date, today)}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </li>
  );
}

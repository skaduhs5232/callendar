"use client";

import { useRef, useState, type FormEvent } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { CalendarRange, CalendarX2, Clock, GraduationCap, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { activityErrorMessage } from "@/lib/activities";
import type { TaskColor } from "@/lib/colors";
import {
  COURSE_CREDITS_MAX,
  COURSE_NAME_MAX,
  createCourse,
  maxAbsences,
  semesterPresets,
  setCourseAbsences,
  suggestedCredits,
  updateCourse,
  workloadHours,
  WEEKDAY_LONG,
  type Course,
  type CourseSlot,
} from "@/lib/courses";
import { formatBrDate, isValidTime, todayKey } from "@/lib/dates";
import { Button } from "@/components/ui/button";
import { ColorPicker } from "@/components/ui/color-picker";

type Props = {
  open: boolean;
  uid: string;
  course: Course | null;
  seq: number;
  onClose: () => void;
};

type SlotDraft = CourseSlot & { key: number };

/** Segunda a sábado primeiro: domingo raramente tem aula. */
const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

let slotKey = 0;
function draft(slot: Partial<CourseSlot> = {}): SlotDraft {
  return { weekday: 1, start: "19:00", end: "20:40", room: "", ...slot, key: ++slotKey };
}

const fieldClass =
  "h-10 w-full min-w-0 rounded-lg border border-soil/30 bg-surface px-3 text-base text-ink placeholder:text-soil/60 transition-colors duration-150 focus:border-sceptre focus:outline-none focus-visible:ring-2 focus-visible:ring-sceptre/25 sm:h-9 sm:text-sm";

export function CourseDialog({ open, uid, course, seq, onClose }: Props) {
  const [name, setName] = useState("");
  const [professor, setProfessor] = useState("");
  const [room, setRoom] = useState("");
  const [color, setColor] = useState<TaskColor | null>(null);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [slots, setSlots] = useState<SlotDraft[]>([]);
  // Enquanto o aluno não mexe, os créditos acompanham os horários (1 h/a semanal = 1 crédito).
  const [creditsText, setCreditsText] = useState("");
  const [creditsTouched, setCreditsTouched] = useState(false);
  const [absencesText, setAbsencesText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [prevKey, setPrevKey] = useState<number | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const presets = semesterPresets(todayKey());

  const key = open ? seq : null;
  if (key !== prevKey) {
    setPrevKey(key);
    if (open) {
      const semester = presets[0]!;
      setName(course?.name ?? "");
      setProfessor(course?.professor ?? "");
      setRoom(course?.room ?? "");
      setColor(course?.color ?? null);
      setStartDate(course?.startDate ?? semester.start);
      setEndDate(course?.endDate ?? semester.end);
      setSlots(course ? course.slots.map((s) => draft(s)) : [draft()]);
      setCreditsText(course?.credits ? String(course.credits) : "");
      setCreditsTouched(Boolean(course?.credits));
      setAbsencesText(String(course?.absences ?? 0));
      setError(null);
    }
  }

  function patchSlot(key: number, patch: Partial<CourseSlot>) {
    setSlots((list) => list.map((s) => (s.key === key ? { ...s, ...patch } : s)));
    setError(null);
  }

  function addSlot() {
    const last = slots.at(-1);
    // Sugere o próximo dia útil com o mesmo horário (aulas costumam ser em pares).
    const nextWeekday = last ? (last.weekday >= 5 || last.weekday === 0 ? 1 : last.weekday + 2) : 1;
    setSlots((list) => [
      ...list,
      draft(last ? { weekday: Math.min(nextWeekday, 6), start: last.start, end: last.end } : {}),
    ]);
  }

  const validSlots = slots.filter((s) => isValidTime(s.start) && isValidTime(s.end) && s.end > s.start);
  const suggested = suggestedCredits(validSlots);
  const creditsValue = creditsTouched ? creditsText : suggested ? String(suggested) : "";
  const creditsNumber = creditsValue.trim() === "" ? null : Number(creditsValue);
  const creditsValid =
    creditsNumber === null ||
    (Number.isInteger(creditsNumber) && creditsNumber >= 1 && creditsNumber <= COURSE_CREDITS_MAX);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const clean = name.trim();
    if (!clean) {
      setError("Dê um nome à cadeira.");
      nameRef.current?.focus();
      return;
    }
    if (!startDate || !endDate) {
      setError("Escolha o período em que a cadeira fica ativa.");
      return;
    }
    if (endDate < startDate) {
      setError("O último dia precisa ser depois do primeiro.");
      return;
    }
    for (const slot of slots) {
      if (!isValidTime(slot.start) || !isValidTime(slot.end) || slot.end <= slot.start) {
        setError(`Confira o horário de ${WEEKDAY_LONG[slot.weekday]}: o fim precisa ser depois do início.`);
        return;
      }
    }
    if (!creditsValid) {
      setError(`Os créditos precisam ser um número inteiro de 1 a ${COURSE_CREDITS_MAX}.`);
      return;
    }
    const absencesNumber = Number(absencesText);
    if (course && (!Number.isInteger(absencesNumber) || absencesNumber < 0)) {
      setError("As faltas precisam ser um número inteiro (0 ou mais).");
      return;
    }

    setSaving(true);
    try {
      const input = {
        name: clean,
        professor,
        room,
        color,
        startDate,
        endDate,
        credits: creditsNumber,
        slots: slots.map(({ weekday, start, end, room: slotRoom }) => ({
          weekday,
          start,
          end,
          room: slotRoom,
        })),
      };
      if (course) {
        await updateCourse(uid, course, input);
        if (absencesNumber !== course.absences) await setCourseAbsences(uid, course.id, absencesNumber);
      } else {
        await createCourse(uid, input);
      }
      toast.success(course ? "Cadeira atualizada." : "Cadeira cadastrada.");
      onClose();
    } catch (err) {
      toast.error(activityErrorMessage(err, "Não foi possível salvar a cadeira."));
    } finally {
      setSaving(false);
    }
  }

  const chipClass =
    "pressable cursor-pointer rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors duration-150";

  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Backdrop className="base-dialog-backdrop fixed inset-0 z-[75] bg-ink/45 backdrop-blur-[2px]" />
        <Dialog.Viewport className="fixed inset-0 z-[80] flex items-end justify-center overflow-y-auto overscroll-contain sm:items-center sm:p-4">
          <Dialog.Popup
            initialFocus={nameRef}
            className="base-dialog-popup quick-add-popup flex max-h-[94dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-b-0 border-soil/25 bg-surface-elevated pb-[env(safe-area-inset-bottom)] shadow-2xl outline-none sm:my-auto sm:max-h-[calc(100dvh-2rem)] sm:rounded-2xl sm:border-b sm:pb-0"
          >
            <div className="flex shrink-0 items-start justify-between gap-3 border-b border-soil/15 px-5 pt-5 pb-4 sm:px-6">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex size-9 items-center justify-center rounded-xl bg-cerulean text-sceptre">
                  <GraduationCap className="size-4" aria-hidden="true" />
                </span>
                <div>
                  <Dialog.Title className="font-serif text-xl leading-tight text-ink">
                    {course ? "Editar cadeira" : "Nova cadeira"}
                  </Dialog.Title>
                  <Dialog.Description className="text-xs text-soil">
                    Horários das aulas e o período em que ela vale
                  </Dialog.Description>
                </div>
              </div>
              <Dialog.Close
                aria-label="Fechar"
                className="pressable inline-flex size-9 cursor-pointer items-center justify-center rounded-lg text-ink/80 transition-colors duration-150 hover-fine:bg-soil/10 hover-fine:text-ink"
              >
                <X className="size-4" aria-hidden="true" />
              </Dialog.Close>
            </div>

            <form onSubmit={onSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
              <div className="custom-scrollbar flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-4 sm:px-6">
                <div className="space-y-1.5">
                  <label htmlFor="course-name" className="block text-xs font-medium text-soil">
                    Nome da cadeira
                  </label>
                  <input
                    ref={nameRef}
                    id="course-name"
                    value={name}
                    maxLength={COURSE_NAME_MAX}
                    onChange={(e) => {
                      setName(e.target.value);
                      setError(null);
                    }}
                    placeholder="Ex.: Cálculo I, Banco de Dados…"
                    autoComplete="off"
                    className={`${fieldClass} h-11 text-[15px] sm:h-11`}
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label htmlFor="course-professor" className="block text-xs font-medium text-soil">
                      Professor(a) <span className="font-normal text-soil/80">(opcional)</span>
                    </label>
                    <input
                      id="course-professor"
                      value={professor}
                      onChange={(e) => setProfessor(e.target.value)}
                      autoComplete="off"
                      className={fieldClass}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="course-room" className="block text-xs font-medium text-soil">
                      Sala <span className="font-normal text-soil/80">(opcional)</span>
                    </label>
                    <input
                      id="course-room"
                      value={room}
                      onChange={(e) => setRoom(e.target.value)}
                      placeholder="Ex.: Bloco B, 204"
                      autoComplete="off"
                      className={fieldClass}
                    />
                  </div>
                </div>

                <ColorPicker value={color} onChange={setColor} label="Cor da cadeira" />

                <fieldset className="space-y-2.5 rounded-xl border border-soil/20 bg-surface/65 p-3">
                  <legend className="sr-only">Período</legend>
                  <p className="inline-flex items-center gap-1.5 text-xs font-medium text-ink" aria-hidden="true">
                    <CalendarRange className="size-3.5 text-sceptre" />
                    Ativa de… até…
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <label htmlFor="course-start" className="block text-[11px] font-medium text-soil">
                        Primeiro dia
                      </label>
                      <input
                        id="course-start"
                        type="date"
                        value={startDate}
                        onChange={(e) => {
                          setStartDate(e.target.value);
                          setError(null);
                        }}
                        className={fieldClass}
                      />
                    </div>
                    <div className="space-y-1">
                      <label htmlFor="course-end" className="block text-[11px] font-medium text-soil">
                        Último dia
                      </label>
                      <input
                        id="course-end"
                        type="date"
                        value={endDate}
                        min={startDate || undefined}
                        onChange={(e) => {
                          setEndDate(e.target.value);
                          setError(null);
                        }}
                        className={fieldClass}
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-soil">Semestre:</span>
                    {presets.map((p) => {
                      const active = p.start === startDate && p.end === endDate;
                      return (
                        <button
                          key={p.label}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            setStartDate(p.start);
                            setEndDate(p.end);
                            setError(null);
                          }}
                          className={`${chipClass} ${
                            active
                              ? "border-sceptre bg-sceptre text-on-sceptre"
                              : "border-soil/25 bg-surface text-ink/85 hover-fine:border-sceptre/50 hover-fine:text-sceptre"
                          }`}
                        >
                          {p.label}
                        </button>
                      );
                    })}
                  </div>
                  {endDate && (
                    <p className="text-[11px] text-soil">
                      Depois de {formatBrDate(endDate)} ela sai da grade e é apagada sozinha. As
                      atividades e lembretes ligados a ela continuam no calendário.
                    </p>
                  )}
                </fieldset>

                <fieldset className="space-y-2.5">
                  <legend className="mb-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-ink">
                    <Clock className="size-3.5 text-sceptre" aria-hidden="true" />
                    Horários das aulas
                  </legend>
                  {slots.length === 0 && (
                    <p className="text-[11px] text-soil">
                      Sem horários: a cadeira serve só para organizar atividades e lembretes.
                    </p>
                  )}
                  <ul className="space-y-2">
                    {slots.map((slot, index) => (
                      <li
                        key={slot.key}
                        className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 rounded-lg border border-soil/20 bg-surface/65 p-2 sm:grid-cols-[minmax(0,1.1fr)_minmax(0,0.8fr)_minmax(0,0.8fr)_minmax(0,1fr)_auto]"
                      >
                        <select
                          aria-label={`Dia da aula ${index + 1}`}
                          value={slot.weekday}
                          onChange={(e) => patchSlot(slot.key, { weekday: Number(e.target.value) })}
                          className={`${fieldClass} cursor-pointer`}
                        >
                          {WEEKDAY_ORDER.map((d) => (
                            <option key={d} value={d}>
                              {WEEKDAY_LONG[d]}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => setSlots((list) => list.filter((s) => s.key !== slot.key))}
                          aria-label={`Remover horário de ${WEEKDAY_LONG[slot.weekday]}`}
                          className="pressable inline-flex size-10 cursor-pointer items-center justify-center rounded-lg text-soil transition-colors duration-150 hover-fine:bg-danger/10 hover-fine:text-danger sm:order-last sm:size-9"
                        >
                          <Trash2 className="size-4" aria-hidden="true" />
                        </button>
                        <div className="col-span-2 grid grid-cols-3 gap-2 sm:col-span-3 sm:grid-cols-[minmax(0,0.8fr)_minmax(0,0.8fr)_minmax(0,1fr)]">
                          <input
                            type="time"
                            aria-label="Início"
                            value={slot.start}
                            onChange={(e) => patchSlot(slot.key, { start: e.target.value })}
                            className={fieldClass}
                          />
                          <input
                            type="time"
                            aria-label="Fim"
                            value={slot.end}
                            onChange={(e) => patchSlot(slot.key, { end: e.target.value })}
                            className={fieldClass}
                          />
                          <input
                            aria-label="Sala deste horário"
                            value={slot.room}
                            onChange={(e) => patchSlot(slot.key, { room: e.target.value })}
                            placeholder={room || "Sala"}
                            autoComplete="off"
                            className={fieldClass}
                          />
                        </div>
                      </li>
                    ))}
                  </ul>
                  <Button variant="secondary" size="sm" onClick={addSlot}>
                    <Plus className="size-4" aria-hidden="true" />
                    Adicionar horário
                  </Button>
                </fieldset>

                <fieldset className="space-y-2.5 rounded-xl border border-soil/20 bg-surface/65 p-3">
                  <legend className="sr-only">Créditos e faltas</legend>
                  <p className="inline-flex items-center gap-1.5 text-xs font-medium text-ink" aria-hidden="true">
                    <CalendarX2 className="size-3.5 text-sceptre" />
                    Créditos e faltas
                  </p>
                  <div className={`grid gap-2 ${course ? "grid-cols-2" : "grid-cols-1 sm:grid-cols-2"}`}>
                    <div className="space-y-1">
                      <label htmlFor="course-credits" className="block text-[11px] font-medium text-soil">
                        Créditos
                      </label>
                      <input
                        id="course-credits"
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={COURSE_CREDITS_MAX}
                        step={1}
                        value={creditsValue}
                        onChange={(e) => {
                          setCreditsText(e.target.value);
                          setCreditsTouched(true);
                          setError(null);
                        }}
                        placeholder="Ex.: 4"
                        aria-describedby="course-credits-hint"
                        className={fieldClass}
                      />
                    </div>
                    {course && (
                      <div className="space-y-1">
                        <label htmlFor="course-absences" className="block text-[11px] font-medium text-soil">
                          Faltas registradas (h/a)
                        </label>
                        <input
                          id="course-absences"
                          type="number"
                          inputMode="numeric"
                          min={0}
                          step={1}
                          value={absencesText}
                          onChange={(e) => {
                            setAbsencesText(e.target.value);
                            setError(null);
                          }}
                          className={fieldClass}
                        />
                      </div>
                    )}
                  </div>
                  <p id="course-credits-hint" className="text-[11px] text-soil">
                    Some teóricos + práticos: no portal, &ldquo;2.2&rdquo; = 4 créditos. Cada crédito
                    vale 18 h/a e a UNIFOR exige 75% de presença.
                    {!creditsTouched && suggested ? " Sugerido pelos horários da semana." : ""}
                  </p>
                  {creditsValid && creditsNumber && (
                    <p className="text-[11.5px] font-medium tabular-nums text-ink/85">
                      {workloadHours(creditsNumber)} h/a no semestre · até {maxAbsences(creditsNumber)} faltas
                      (25%)
                    </p>
                  )}
                </fieldset>

                {error && (
                  <p role="alert" className="text-xs font-medium text-danger">
                    {error}
                  </p>
                )}
              </div>

              <div className="flex shrink-0 items-center justify-end gap-2 border-t border-soil/15 bg-surface-elevated px-5 py-4 sm:px-6">
                <Button variant="secondary" onClick={onClose}>
                  Cancelar
                </Button>
                <Button type="submit" variant="primary" disabled={saving}>
                  {saving ? "Salvando…" : course ? "Salvar" : "Cadastrar"}
                </Button>
              </div>
            </form>
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

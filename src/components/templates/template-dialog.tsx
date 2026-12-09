"use client";

import { useRef, useState, type FormEvent } from "react";
import { Dialog } from "@base-ui/react/dialog";
import {
  ArrowLeft,
  BookOpen,
  CalendarDays,
  Clock,
  GraduationCap,
  LayoutTemplate,
  NotebookPen,
  Sparkles,
  Star,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  activityErrorMessage,
  createActivitiesBatch,
  deleteActivitiesByIds,
} from "@/lib/activities";
import type { TaskColor } from "@/lib/colors";
import { useCourses } from "@/lib/courses";
import { formatTimeRange, formatWeekdayShort, todayKey, type DateKey } from "@/lib/dates";
import {
  ACTIVITY_TEMPLATES,
  defaultAnchor,
  formatOffset,
  TEMPLATE_IDS,
  templateItemDate,
  templateItemTitle,
  type TemplateId,
  type TemplateItem,
} from "@/lib/templates";
import { dispatchSelectDay } from "@/lib/use-selected-day";
import { Button } from "@/components/ui/button";
import { ColorPicker } from "@/components/ui/color-picker";
import { CourseSelect } from "@/components/courses/course-select";

type Props = {
  open: boolean;
  uid: string;
  templateId: TemplateId | null;
  initialDate: DateKey | null;
  initialCourseId: string | null;
  seq: number;
  onClose: () => void;
};

type ItemDraft = TemplateItem & { key: number; checked: boolean };

const TEMPLATE_ICONS: Record<TemplateId, typeof BookOpen> = {
  prova: GraduationCap,
  trabalho: NotebookPen,
  semana: BookOpen,
  semestre: Sparkles,
};

function drafts(id: TemplateId, anchor: DateKey, today: DateKey): ItemDraft[] {
  return ACTIVITY_TEMPLATES[id].items.map((item, key) => ({
    ...item,
    key,
    checked: templateItemDate(anchor, item.offset) >= today,
  }));
}

export function TemplateDialog({
  open,
  uid,
  templateId,
  initialDate,
  initialCourseId,
  seq,
  onClose,
}: Props) {
  const { courses } = useCourses(uid);
  const [selected, setSelected] = useState<TemplateId | null>(null);
  const [anchor, setAnchor] = useState<DateKey>("");
  const [courseId, setCourseId] = useState<string | null>(null);
  const [color, setColor] = useState<TaskColor | null>(null);
  const [items, setItems] = useState<ItemDraft[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [prevKey, setPrevKey] = useState<number | null>(null);
  const firstFieldRef = useRef<HTMLInputElement>(null);
  const today = todayKey();
  const course = courseId ? (courses.find((c) => c.id === courseId) ?? null) : null;

  function choose(id: TemplateId, date: DateKey | null) {
    // Prova e entrega no próprio dia de hoje raramente é o que se quer: sem um dia
    // futuro escolhido, sugere daqui a duas semanas.
    const countsBack = id === "prova" || id === "trabalho";
    const nextAnchor =
      date && (!countsBack || date > today) ? date : defaultAnchor(id, today);
    setSelected(id);
    setAnchor(nextAnchor);
    setItems(drafts(id, nextAnchor, today));
    setError(null);
  }

  const key = open ? seq : null;
  if (key !== prevKey) {
    setPrevKey(key);
    if (open) {
      const initialCourse = courses.find((c) => c.id === initialCourseId) ?? null;
      setCourseId(initialCourseId);
      setColor(initialCourse?.color ?? null);
      setError(null);
      if (templateId) choose(templateId, initialDate);
      else {
        setSelected(null);
        setAnchor(initialDate ?? today);
        setItems([]);
      }
    }
  }

  function changeAnchor(next: DateKey) {
    setAnchor(next);
    setError(null);
    if (next) {
      setItems((list) =>
        list.map((item) => ({ ...item, checked: templateItemDate(next, item.offset) >= today })),
      );
    }
  }

  function patchItem(key: number, patch: Partial<ItemDraft>) {
    setItems((list) => list.map((item) => (item.key === key ? { ...item, ...patch } : item)));
    setError(null);
  }

  const chosen = items.filter((item) => item.checked && item.title.trim());

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!selected) return;
    if (!anchor) {
      setError("Escolha a data.");
      return;
    }
    if (chosen.length === 0) {
      setError("Marque pelo menos uma atividade.");
      return;
    }
    setSaving(true);
    try {
      const ids = await createActivitiesBatch(
        uid,
        chosen.map((item) => ({
          title: templateItemTitle(item.title.trim(), course?.name),
          date: templateItemDate(anchor, item.offset),
          startTime: item.startTime ?? null,
          endTime: item.endTime ?? null,
          isFeatured: Boolean(item.featured),
          color,
          courseId,
        })),
      );
      toast.success(
        `${ids.length} ${ids.length === 1 ? "atividade criada" : "atividades criadas"}.`,
        {
          action: {
            label: "Desfazer",
            onClick: () =>
              deleteActivitiesByIds(uid, ids).catch((err) =>
                toast.error(activityErrorMessage(err, "Não foi possível desfazer.")),
              ),
          },
          cancel: { label: "Abrir dia", onClick: () => dispatchSelectDay(anchor) },
        },
      );
      onClose();
    } catch (err) {
      toast.error(activityErrorMessage(err, "Não foi possível criar as atividades."));
    } finally {
      setSaving(false);
    }
  }

  const template = selected ? ACTIVITY_TEMPLATES[selected] : null;

  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Backdrop className="base-dialog-backdrop fixed inset-0 z-[75] bg-ink/45 backdrop-blur-[2px]" />
        <Dialog.Viewport className="fixed inset-0 z-[80] flex items-end justify-center overflow-y-auto overscroll-contain sm:items-center sm:p-4">
          <Dialog.Popup
            initialFocus={selected ? firstFieldRef : undefined}
            className="base-dialog-popup quick-add-popup flex max-h-[94dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-b-0 border-soil/25 bg-surface-elevated pb-[env(safe-area-inset-bottom)] shadow-2xl outline-none sm:my-auto sm:max-h-[calc(100dvh-2rem)] sm:rounded-2xl sm:border-b sm:pb-0"
          >
            <div className="flex shrink-0 items-start justify-between gap-3 border-b border-soil/15 px-5 pt-5 pb-4 sm:px-6">
              <div className="flex min-w-0 items-center gap-2.5">
                {template ? (
                  <button
                    type="button"
                    onClick={() => setSelected(null)}
                    aria-label="Voltar aos modelos"
                    className="pressable inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-cerulean text-sceptre"
                  >
                    <ArrowLeft className="size-4" aria-hidden="true" />
                  </button>
                ) : (
                  <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-cerulean text-sceptre">
                    <LayoutTemplate className="size-4" aria-hidden="true" />
                  </span>
                )}
                <div className="min-w-0">
                  <Dialog.Title className="truncate font-serif text-xl leading-tight text-ink">
                    {template ? template.name : "Usar um modelo"}
                  </Dialog.Title>
                  <Dialog.Description className="text-xs text-soil">
                    {template ? template.description : "Crie várias atividades de uma vez"}
                  </Dialog.Description>
                </div>
              </div>
              <Dialog.Close
                aria-label="Fechar"
                className="pressable inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-ink/80 transition-colors duration-150 hover-fine:bg-soil/10 hover-fine:text-ink"
              >
                <X className="size-4" aria-hidden="true" />
              </Dialog.Close>
            </div>

            {!template ? (
              <ul className="custom-scrollbar flex-1 space-y-2 overflow-y-auto overscroll-contain px-5 py-4 sm:px-6">
                {TEMPLATE_IDS.map((id) => {
                  const t = ACTIVITY_TEMPLATES[id];
                  const Icon = TEMPLATE_ICONS[id];
                  return (
                    <li key={id}>
                      <button
                        type="button"
                        onClick={() => choose(id, initialDate)}
                        className="pressable flex w-full cursor-pointer items-start gap-3 rounded-xl border border-soil/20 bg-surface p-3.5 text-left transition-colors duration-150 hover-fine:border-sceptre/45 hover-fine:bg-cerulean/25"
                      >
                        <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-cerulean/70 text-sceptre">
                          <Icon className="size-4" aria-hidden="true" />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-[14px] font-semibold text-ink">{t.name}</span>
                          <span className="block text-xs text-soil">{t.description}</span>
                          <span className="mt-1 block text-[11px] text-soil/80">
                            {t.items.length} atividades
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <form onSubmit={onSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
                <div className="custom-scrollbar flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-4 sm:px-6">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <label
                        htmlFor="template-anchor"
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-soil"
                      >
                        <CalendarDays className="size-3.5 text-sceptre" aria-hidden="true" />
                        {template.anchorLabel}
                      </label>
                      <input
                        ref={firstFieldRef}
                        id="template-anchor"
                        type="date"
                        value={anchor}
                        onChange={(e) => changeAnchor(e.target.value)}
                        className="h-10 w-full min-w-0 rounded-lg border border-soil/30 bg-surface px-2.5 text-base text-ink focus:border-sceptre focus:outline-none sm:h-9 sm:text-sm"
                      />
                    </div>
                    <CourseSelect
                      uid={uid}
                      id="template-course"
                      value={courseId}
                      onNavigate={onClose}
                      onChange={(id, next) => {
                        setCourseId(id);
                        if (next?.color && (!color || color === course?.color)) setColor(next.color);
                      }}
                    />
                  </div>

                  <ColorPicker value={color} onChange={setColor} label="Cor das atividades" />

                  <fieldset>
                    <legend className="mb-1.5 block text-xs font-medium text-soil">
                      Atividades ({chosen.length} de {items.length})
                    </legend>
                    <ol className="space-y-1.5">
                      {items.map((item) => {
                        const date = anchor ? templateItemDate(anchor, item.offset) : null;
                        const past = Boolean(date && date < today);
                        const time = formatTimeRange(item.startTime, item.endTime);
                        return (
                          <li
                            key={item.key}
                            className={`flex items-start gap-2.5 rounded-lg border px-2.5 py-2 transition-opacity ${
                              item.checked ? "border-soil/25 bg-surface" : "border-soil/15 bg-surface/40 opacity-60"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={item.checked}
                              onChange={(e) => patchItem(item.key, { checked: e.target.checked })}
                              aria-label={`Incluir “${item.title}”`}
                              className="mt-2 size-4 shrink-0 cursor-pointer accent-[var(--color-sceptre)]"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1">
                                <input
                                  value={item.title}
                                  onChange={(e) => patchItem(item.key, { title: e.target.value })}
                                  aria-label="Título"
                                  className="h-8 min-w-0 flex-1 rounded-md border border-transparent bg-transparent px-1.5 text-[14px] text-ink transition-colors duration-150 hover-fine:border-soil/25 focus:border-sceptre focus:bg-surface focus:outline-none"
                                />
                                {item.featured && (
                                  <Star className="size-3.5 shrink-0 text-sceptre" fill="currentColor" aria-label="Destaque" />
                                )}
                              </div>
                              <p className="flex flex-wrap items-center gap-x-2 px-1.5 text-[11px] text-soil tabular-nums">
                                {course && <span className="truncate text-soil/80">– {course.name}</span>}
                                {date && <span className="font-medium text-ink/80">{formatWeekdayShort(date)}</span>}
                                <span>{formatOffset(item.offset, template.anchorLabel.toLowerCase())}</span>
                                {time && (
                                  <span className="inline-flex items-center gap-0.5">
                                    <Clock className="size-3" aria-hidden="true" />
                                    {time}
                                  </span>
                                )}
                                {past && <span className="font-semibold text-accent">já passou</span>}
                              </p>
                            </div>
                          </li>
                        );
                      })}
                    </ol>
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
                  <Button type="submit" variant="primary" disabled={saving || chosen.length === 0}>
                    {saving
                      ? "Criando…"
                      : `Criar ${chosen.length} ${chosen.length === 1 ? "atividade" : "atividades"}`}
                  </Button>
                </div>
              </form>
            )}
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

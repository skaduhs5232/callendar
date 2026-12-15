"use client";

import { useCallback, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Copy,
  GraduationCap,
  Network,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { User } from "firebase/auth";
import { activityErrorMessage } from "@/lib/activities";
import { useAuth } from "@/lib/auth-context";
import { taskColorHex } from "@/lib/colors";
import { useCourses } from "@/lib/courses";
import {
  countTreeStats,
  EXAMPLE_MINDMAP_JSON,
  MINDMAP_LAYOUT_LABEL,
  parseMindMapJson,
  type MindMap,
  type ParsedMindMapPayload,
} from "@/lib/mindmap-schema";
import {
  createMindMap,
  deleteMindMap,
  duplicateMindMap,
  restoreMindMap,
  useMindMaps,
} from "@/lib/mindmaps";
import { formatPostItTimestamp } from "@/lib/postits";
import { InvalidPeriod } from "@/components/calendar/invalid-period";
import { CourseTag } from "@/components/courses/course-tag";
import { Button } from "@/components/ui/button";
import { HamsterLoader } from "@/components/ui/hamster-loader";
import { MindMapAiModal } from "./mindmap-ai-modal";
import { MindMapStudio } from "./mindmap-studio";

export function MindMapsScreen() {
  const { user } = useAuth();
  if (!user) return <InvalidPeriod />;
  return <MindMapsView user={user} />;
}

function MindMapsView({ user }: { user: User }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const activeMapId = searchParams.get("mapa");

  const { mindmaps, loading, error } = useMindMaps(user.uid);
  const { courses } = useCourses(user.uid);

  const [query, setQuery] = useState("");
  const [courseFilter, setCourseFilter] = useState<string>("all");
  const [creating, setCreating] = useState(false);
  const [aiModalOpen, setAiModalOpen] = useState(false);

  const openMap = useCallback(
    (id: string | null) => {
      if (id) router.push(`/mapas-mentais?mapa=${encodeURIComponent(id)}`);
      else router.push("/mapas-mentais");
    },
    [router],
  );

  const activeMap = useMemo(
    () => (activeMapId ? mindmaps.find((m) => m.id === activeMapId) ?? null : null),
    [mindmaps, activeMapId],
  );

  const activeCourses = useMemo(() => {
    const usedIds = new Set(mindmaps.map((m) => m.courseId).filter(Boolean));
    return courses
      .filter((c) => usedIds.has(c.id))
      .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  }, [mindmaps, courses]);

  const effectiveCourseFilter =
    courseFilter === "all" || activeCourses.some((c) => c.id === courseFilter)
      ? courseFilter
      : "all";

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return mindmaps.filter((m) => {
      if (effectiveCourseFilter !== "all" && m.courseId !== effectiveCourseFilter) return false;
      if (q) {
        const inTitle = m.title.toLowerCase().includes(q);
        const inDesc = m.description.toLowerCase().includes(q);
        const inRoot = m.root.label.toLowerCase().includes(q);
        if (!inTitle && !inDesc && !inRoot) return false;
      }
      return true;
    });
  }, [mindmaps, effectiveCourseFilter, query]);

  async function handleCreateBlank() {
    if (creating) return;
    setCreating(true);
    try {
      const id = await createMindMap(user.uid, {
        title: "Novo mapa mental",
        courseId: effectiveCourseFilter !== "all" ? effectiveCourseFilter : null,
      });
      openMap(id);
    } catch (err) {
      toast.error(activityErrorMessage(err, "Não foi possível criar o mapa mental."));
    } finally {
      setCreating(false);
    }
  }

  async function handleCreateExample() {
    if (creating) return;
    const parsed = parseMindMapJson(EXAMPLE_MINDMAP_JSON);
    if (!parsed.ok) return;
    setCreating(true);
    try {
      const id = await createMindMap(user.uid, {
        ...parsed.data,
        courseId: effectiveCourseFilter !== "all" ? effectiveCourseFilter : null,
      });
      toast.success("Mapa modelo criado!");
      openMap(id);
    } catch (err) {
      toast.error(activityErrorMessage(err, "Não foi possível criar o mapa modelo."));
    } finally {
      setCreating(false);
    }
  }

  async function handleAiImport(payload: ParsedMindMapPayload) {
    try {
      const id = await createMindMap(user.uid, {
        ...payload,
        courseId: effectiveCourseFilter !== "all" ? effectiveCourseFilter : null,
      });
      toast.success(`Mapa “${payload.title}” gerado com IA!`);
      openMap(id);
    } catch (err) {
      toast.error(activityErrorMessage(err, "Não foi possível salvar o mapa importado."));
    }
  }

  async function handleDuplicate(map: MindMap) {
    try {
      const id = await duplicateMindMap(user.uid, map);
      toast.success("Mapa duplicado!", {
        action: { label: "Abrir", onClick: () => openMap(id) },
      });
    } catch (err) {
      toast.error(activityErrorMessage(err, "Não foi possível duplicar o mapa."));
    }
  }

  async function handleDelete(map: MindMap) {
    try {
      await deleteMindMap(user.uid, map.id);
      toast(`Mapa “${map.title}” excluído.`, {
        action: {
          label: "Desfazer",
          onClick: () =>
            restoreMindMap(user.uid, map).catch((err) =>
              toast.error(activityErrorMessage(err, "Não foi possível restaurar o mapa.")),
            ),
        },
      });
    } catch (err) {
      toast.error(activityErrorMessage(err, "Não foi possível excluir o mapa."));
    }
  }

  // Modo Estúdio quando há ?mapa=<id>
  if (activeMapId) {
    if (loading) {
      return (
        <div className="flex min-h-[60vh] items-center justify-center">
          <HamsterLoader label="Abrindo mapa mental…" />
        </div>
      );
    }
    if (!activeMap) {
      return (
        <div className="mx-auto max-w-lg px-4 py-16 text-center">
          <h1 className="font-serif text-2xl text-ink">Mapa mental não encontrado</h1>
          <p className="mt-2 text-sm text-soil">
            Ele pode ter sido excluído ou o link não corresponde à sua conta.
          </p>
          <Button variant="primary" size="sm" onClick={() => openMap(null)} className="mt-5">
            Voltar para meus mapas
          </Button>
        </div>
      );
    }
    return (
      <MindMapStudio
        key={activeMap.id}
        uid={user.uid}
        map={activeMap}
        onBack={() => openMap(null)}
        onOpenMap={(id) => openMap(id)}
      />
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-3 pt-4 pb-16 min-[400px]:px-4 sm:px-8 sm:pt-6 2xl:max-w-[96rem]">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4 border-b border-soil/15 pb-5">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-sceptre">
            <Network className="size-3.5 text-accent" aria-hidden="true" />
            Síntese visual
          </p>
          <h1 className="mt-1 font-serif text-[32px] leading-tight text-ink sm:text-[40px]">
            Mapas mentais
          </h1>
          <p className="mt-1 text-xs text-soil">
            {loading
              ? "Carregando seus mapas mentais…"
              : mindmaps.length === 0
                ? "Construa mapas interativos estilo NotebookLM manualmente ou copie um prompt pronto para qualquer IA."
                : `${mindmaps.length} ${mindmaps.length === 1 ? "mapa mental" : "mapas mentais"} · ordenados pela última edição`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => setAiModalOpen(true)} className="h-9">
            <Sparkles className="size-4 text-accent" aria-hidden="true" />
            Criar com IA
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={handleCreateBlank}
            disabled={creating}
            className="h-9"
          >
            <Plus className="size-4" aria-hidden="true" />
            Novo mapa
          </Button>
        </div>
      </header>

      {error && (
        <p
          role="alert"
          className="mb-6 rounded-xl border border-sceptre/30 bg-surface p-3 text-sm text-sceptre"
        >
          Não foi possível carregar seus mapas mentais. Verifique sua conexão e se a regra de{" "}
          <code>mindmaps</code> foi publicada no Firestore.
        </p>
      )}

      {!loading && mindmaps.length > 0 && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full max-w-xs">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-soil/70"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar mapas mentais…"
              aria-label="Buscar mapas mentais"
              className="h-9 w-full rounded-lg border border-soil/20 bg-surface/85 pr-8 pl-9 text-sm text-ink placeholder:text-soil/60 focus:border-sceptre/60 focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Limpar busca"
                className="pressable absolute top-1/2 right-2 inline-flex size-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-soil hover-fine:bg-soil/10 hover-fine:text-ink"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          {activeCourses.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrar por cadeira">
              <button
                type="button"
                onClick={() => setCourseFilter("all")}
                className={`pressable cursor-pointer rounded-full border px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
                  effectiveCourseFilter === "all"
                    ? "border-sceptre bg-sceptre text-on-sceptre"
                    : "border-soil/20 bg-surface/80 text-soil hover-fine:border-soil/40 hover-fine:text-ink"
                }`}
              >
                Todas as cadeiras
              </button>
              {activeCourses.map((course) => {
                const active = effectiveCourseFilter === course.id;
                const color = taskColorHex(course.color) ?? "var(--color-sceptre)";
                return (
                  <button
                    key={course.id}
                    type="button"
                    onClick={() => setCourseFilter(active ? "all" : course.id)}
                    aria-pressed={active}
                    className={`pressable inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
                      active
                        ? "border-sceptre bg-cerulean/70 text-ink"
                        : "border-soil/20 bg-surface/80 text-soil hover-fine:border-soil/40 hover-fine:text-ink"
                    }`}
                  >
                    <GraduationCap className="size-3 shrink-0" style={{ color }} aria-hidden="true" />
                    <span className="max-w-[140px] truncate">{course.name}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {loading ? (
        <div className="flex min-h-[34vh] items-center justify-center">
          <HamsterLoader label="Carregando mapas mentais…" />
        </div>
      ) : mindmaps.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-soil/25 bg-surface/65 px-6 py-16 text-center">
          <span className="mb-3 inline-flex size-12 items-center justify-center rounded-2xl bg-cerulean/60 text-sceptre">
            <Network className="size-6" aria-hidden="true" />
          </span>
          <h2 className="font-serif text-xl text-ink">Nenhum mapa mental ainda</h2>
          <p className="mt-1.5 max-w-md text-sm text-soil">
            Organize matérias, resumos e projetos em árvores expansíveis estilo NotebookLM. Crie do
            zero ou copie o prompt pronto para gerar o mapa em qualquer IA.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Button variant="primary" size="md" onClick={() => setAiModalOpen(true)}>
              <Sparkles className="size-4" aria-hidden="true" />
              Criar com IA (Prompt)
            </Button>
            <Button variant="secondary" size="md" onClick={handleCreateBlank} disabled={creating}>
              <Plus className="size-4" aria-hidden="true" />
              Criar manualmente
            </Button>
            <Button variant="ghost" size="md" onClick={handleCreateExample} disabled={creating}>
              Abrir mapa de exemplo
            </Button>
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-soil/15 bg-surface/70 px-6 py-12 text-center">
          <p className="text-sm font-medium text-ink">Nenhum mapa encontrado com esse filtro.</p>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setQuery("");
              setCourseFilter("all");
            }}
            className="mt-3"
          >
            Limpar filtros
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((map) => (
            <MindMapCard
              key={map.id}
              uid={user.uid}
              map={map}
              onOpen={() => openMap(map.id)}
              onDuplicate={() => void handleDuplicate(map)}
              onDelete={() => void handleDelete(map)}
            />
          ))}
        </div>
      )}

      <MindMapAiModal
        open={aiModalOpen}
        onClose={() => setAiModalOpen(false)}
        onImport={handleAiImport}
      />
    </div>
  );
}

function MindMapCard({
  uid,
  map,
  onOpen,
  onDuplicate,
  onDelete,
}: {
  uid: string;
  map: MindMap;
  onOpen: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  const stats = useMemo(() => countTreeStats(map.root, map.palette), [map.root, map.palette]);
  const updated = formatPostItTimestamp(map.updatedAt || map.createdAt);

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-soil/18 bg-surface/92 shadow-2xs transition-[border-color,box-shadow] duration-150 hover-fine:border-sceptre/45 hover-fine:shadow-sm">
      {/* Faixa de prévia visual dos ramos */}
      <button
        type="button"
        onClick={onOpen}
        className="mindmap-grid-bg relative flex h-28 w-full cursor-pointer flex-col items-start justify-between border-b border-soil/12 p-4 text-left"
      >
        <div className="flex w-full items-center justify-between gap-2">
          <span className="inline-flex max-w-[75%] items-center gap-1.5 truncate rounded-full bg-sceptre px-2.5 py-1 text-[11px] font-semibold text-on-sceptre shadow-2xs">
            <Network className="size-3 shrink-0" aria-hidden="true" />
            <span className="truncate">{map.root.label}</span>
          </span>
          <span className="rounded-full border border-soil/15 bg-surface/90 px-2 py-0.5 text-[10px] font-medium text-soil">
            {MINDMAP_LAYOUT_LABEL[map.layout].split(" ")[0]}
          </span>
        </div>

        {/* Mini-ramos coloridos */}
        <div className="flex w-full flex-wrap items-center gap-1.5">
          {map.root.children.slice(0, 4).map((branch, idx) => {
            const color = stats.branchColors[idx % stats.branchColors.length] ?? "#0F766E";
            return (
              <span
                key={branch.id}
                className="inline-flex max-w-[46%] items-center gap-1 truncate rounded-full border bg-surface/92 px-2 py-0.5 text-[10.5px] font-medium text-ink"
                style={{ borderColor: `color-mix(in srgb, ${color} 50%, transparent)` }}
              >
                <span
                  className="size-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: color }}
                  aria-hidden="true"
                />
                <span className="truncate">{branch.label}</span>
              </span>
            );
          })}
          {map.root.children.length > 4 && (
            <span className="text-[10.5px] font-semibold text-soil">
              +{map.root.children.length - 4}
            </span>
          )}
        </div>
      </button>

      <div className="flex flex-1 flex-col p-4">
        <button
          type="button"
          onClick={onOpen}
          className="cursor-pointer text-left focus:outline-none"
        >
          <h2 className="truncate font-serif text-lg leading-snug text-ink transition-colors duration-150 group-hover-fine:text-sceptre">
            {map.title}
          </h2>
          {map.description && (
            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-soil">
              {map.description}
            </p>
          )}
        </button>

        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-4">
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-soil tabular-nums">
            <span className="rounded-full border border-soil/15 bg-paper px-2 py-0.5 font-medium">
              {stats.totalNodes} nós
            </span>
            <CourseTag uid={uid} courseId={map.courseId} />
            {updated && <span className="opacity-80">{updated}</span>}
          </div>

          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={onDuplicate}
              aria-label={`Duplicar “${map.title}”`}
              title="Duplicar mapa"
              className="pressable inline-flex size-7 cursor-pointer items-center justify-center rounded-lg text-soil transition-colors duration-150 hover-fine:bg-soil/10 hover-fine:text-ink"
            >
              <Copy className="size-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onDelete}
              aria-label={`Excluir “${map.title}”`}
              title="Excluir mapa"
              className="pressable inline-flex size-7 cursor-pointer items-center justify-center rounded-lg text-soil transition-colors duration-150 hover-fine:bg-danger/10 hover-fine:text-danger"
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

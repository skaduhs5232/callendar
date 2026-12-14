"use client";

import { useCallback, useMemo, useState } from "react";
import { Plus, Search, StickyNote, X } from "lucide-react";
import { toast } from "sonner";
import type { User } from "firebase/auth";
import { activityErrorMessage } from "@/lib/activities";
import { useAuth } from "@/lib/auth-context";
import { postItColorHex, postItColorLabel } from "@/lib/colors";
import { postItPlainText } from "@/lib/postit-format";
import {
  createPostIt,
  DEFAULT_POSTIT_COLOR,
  usePostItLayout,
  usePostIts,
  type PostItColor,
} from "@/lib/postits";
import { usePostItColorPresets } from "@/lib/settings";
import { InvalidPeriod } from "@/components/calendar/invalid-period";
import { Button } from "@/components/ui/button";
import { HamsterLoader } from "@/components/ui/hamster-loader";
import { PostItColorPicker } from "./postit-color-picker";
import { PostItNote } from "./postit-note";

export function PostItsScreen() {
  const { user } = useAuth();
  if (!user) return <InvalidPeriod />;
  return <PostItsView user={user} />;
}

function PostItsView({ user }: { user: User }) {
  const { postits, loading, error } = usePostIts(user.uid);
  const { presets } = usePostItColorPresets(user.uid);
  const layout = usePostItLayout(user.uid);
  const [selectedColor, setSelectedColor] = useState<PostItColor>(DEFAULT_POSTIT_COLOR);
  const [filterColor, setFilterColor] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const [focusId, setFocusId] = useState<string | null>(null);

  const filterColors = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    const used = new Set(postits.map((p) => postItColorHex(p.color)));
    // Primeiro os padrões salvos de post-it que estão em uso, depois cores livres em uso.
    for (const hex of presets) {
      const normalized = postItColorHex(hex);
      if (used.has(normalized) && !seen.has(normalized)) {
        seen.add(normalized);
        list.push(normalized);
      }
    }
    for (const hex of used) {
      if (!seen.has(hex)) {
        seen.add(hex);
        list.push(hex);
      }
    }
    return list;
  }, [postits, presets]);

  const effectiveFilterColor =
    filterColor === "all" || filterColors.includes(filterColor) ? filterColor : "all";

  const handleCreate = useCallback(async () => {
    if (creating) return;
    setCreating(true);
    try {
      const targetColor = effectiveFilterColor !== "all" ? effectiveFilterColor : selectedColor;
      const id = await createPostIt(user.uid, { content: "", color: targetColor });
      // Novo post-it sem posição salva no navegador: aparecerá no local indicado ao abrir o mês.
      layout.bringToFront(id);
      setQuery("");
      setFocusId(id);
    } catch (err) {
      toast.error(activityErrorMessage(err, "Não foi possível criar o post-it."));
    } finally {
      setCreating(false);
    }
  }, [creating, effectiveFilterColor, selectedColor, user.uid, layout]);

  const clearFocusId = useCallback(() => setFocusId(null), []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return postits.filter((p) => {
      if (effectiveFilterColor !== "all" && postItColorHex(p.color) !== effectiveFilterColor) {
        return false;
      }
      if (q && !postItPlainText(p.content).toLowerCase().includes(q)) return false;
      return true;
    });
  }, [postits, effectiveFilterColor, query]);

  const hasFilters = effectiveFilterColor !== "all" || query.trim().length > 0;

  return (
    <div className="mx-auto max-w-7xl px-3 pt-4 pb-16 min-[400px]:px-4 sm:px-8 sm:pt-6 2xl:max-w-[96rem]">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4 border-b border-soil/15 pb-5">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-sceptre">
            <StickyNote className="size-3.5 text-accent" aria-hidden="true" />
            Bloco de notas
          </p>
          <h1 className="mt-1 font-serif text-[32px] leading-tight text-ink sm:text-[40px]">
            Post-its
          </h1>
          <p className="mt-1 text-xs text-soil">
            {loading
              ? "Carregando seus post-its…"
              : postits.length === 0
                ? "Crie post-its rápidos — eles sincronizam na nuvem e ficam livres no calendário mensal."
                : `${postits.length} ${postits.length === 1 ? "post-it" : "post-its"} · ordenados do mais recente ao mais antigo`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <PostItColorPicker
            uid={user.uid}
            value={selectedColor}
            onChange={setSelectedColor}
            variant="dock"
            side="bottom"
            align="end"
            ariaLabel="Escolher cor do novo post-it"
            title="Cor do novo post-it"
          />

          <Button variant="primary" size="sm" onClick={handleCreate} disabled={creating} className="h-9">
            <Plus className="size-4" aria-hidden="true" />
            Novo post-it
          </Button>
        </div>
      </header>

      {error && (
        <p
          role="alert"
          className="mb-6 rounded-xl border border-sceptre/30 bg-surface p-3 text-sm text-sceptre"
        >
          Não foi possível carregar seus post-its. Verifique sua conexão e as regras do Firestore.
        </p>
      )}

      {!loading && postits.length > 0 && (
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
              placeholder="Buscar nos post-its…"
              aria-label="Buscar nos post-its"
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

          {filterColors.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrar por cor">
              <button
                type="button"
                onClick={() => setFilterColor("all")}
                className={`pressable cursor-pointer rounded-full border px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
                  effectiveFilterColor === "all"
                    ? "border-sceptre bg-sceptre text-on-sceptre"
                    : "border-soil/20 bg-surface/80 text-soil hover-fine:border-soil/40 hover-fine:text-ink"
                }`}
              >
                Todas
              </button>
              {filterColors.map((hex) => {
                const active = effectiveFilterColor === hex;
                const label = postItColorLabel(hex);
                return (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setFilterColor(active ? "all" : hex)}
                    aria-pressed={active}
                    className={`pressable inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
                      active
                        ? "border-sceptre bg-cerulean/70 text-ink"
                        : "border-soil/20 bg-surface/80 text-soil hover-fine:border-soil/40 hover-fine:text-ink"
                    }`}
                  >
                    <span
                      className="size-2.5 rounded-full border border-black/20"
                      style={{ backgroundColor: hex }}
                      aria-hidden="true"
                    />
                    {label}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {loading ? (
        <div className="flex min-h-[32vh] items-center justify-center">
          <HamsterLoader label="Carregando post-its…" />
        </div>
      ) : postits.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-soil/25 bg-surface/65 px-6 py-16 text-center">
          <span className="mb-3 inline-flex size-12 items-center justify-center rounded-2xl bg-cerulean/60 text-sceptre">
            <StickyNote className="size-6" aria-hidden="true" />
          </span>
          <h2 className="font-serif text-xl text-ink">Nenhum post-it ainda</h2>
          <p className="mt-1.5 max-w-sm text-sm text-soil">
            Anote lembretes rápidos, ideias ou recados. Tudo fica salvo na sua conta e você pode
            posicionar cada post-it livremente na visão mensal.
          </p>
          <Button variant="primary" size="md" onClick={handleCreate} disabled={creating} className="mt-5">
            <Plus className="size-4" aria-hidden="true" />
            Criar primeiro post-it
          </Button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-soil/15 bg-surface/70 px-6 py-12 text-center">
          <p className="text-sm font-medium text-ink">Nenhum post-it encontrado com esse filtro.</p>
          {hasFilters && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setFilterColor("all");
                setQuery("");
              }}
              className="mt-3"
            >
              Limpar filtros
            </Button>
          )}
        </div>
      ) : (
        <div
          aria-label="Todos os post-its do mais recente ao mais antigo"
          className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4"
        >
          {filtered.map((postIt) => (
            <PostItNote
              key={postIt.id}
              mode="grid"
              uid={user.uid}
              postIt={postIt}
              autoFocus={focusId === postIt.id}
              onAutoFocused={clearFocusId}
              isPositionedOnCalendar={postIt.id in layout.positions}
              onResetPosition={layout.resetPosition}
              onDeleted={layout.removePosition}
            />
          ))}
        </div>
      )}
    </div>
  );
}

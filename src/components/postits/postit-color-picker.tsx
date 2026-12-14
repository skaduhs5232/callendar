"use client";

import { useEffect, useRef, useState } from "react";
import { Popover } from "@base-ui/react/popover";
import { HexColorInput, HexColorPicker } from "react-colorful";
import { BookmarkCheck, BookmarkPlus, Check, Pencil, Pipette } from "lucide-react";
import { toast } from "sonner";
import {
  isHexColor,
  isLightHex,
  MAX_COLOR_PRESETS,
  normalizeHex,
  postItColorHex,
  postItColorLabel,
} from "@/lib/colors";
import { usePostItColorPresets } from "@/lib/settings";
import { ColorPresetsManager } from "@/components/ui/color-picker";

type Props = {
  uid: string;
  value: string;
  /** Chamado imediatamente ao escolher um padrão ou após debounce/fechamento ao arrastar no seletor livre. */
  onChange: (nextHex: string) => void;
  /** Prévia imediata em tempo real durante o arraste no seletor 2D (opcional). */
  onPreview?: (nextHex: string | null) => void;
  variant?: "note" | "dock";
  side?: "top" | "bottom" | "left" | "right";
  align?: "start" | "center" | "end";
  ariaLabel?: string;
  title?: string;
};

/**
 * Seletor de cor exclusivo dos Post-its:
 * - Usa a categoria própria `settings.postItColorPresets` (sem conflitar com agendamentos/lembretes).
 * - Permite escolher qualquer cor personalizada (seletor 2D + HEX), salvar como padrão e editar padrões.
 */
export function PostItColorPicker({
  uid,
  value,
  onChange,
  onPreview,
  variant = "dock",
  side = "top",
  align = "end",
  ariaLabel,
  title,
}: Props) {
  const { presets, isCustom, savePresets, resetPresets, canSave } = usePostItColorPresets(uid);
  const resolved = postItColorHex(value);

  const [open, setOpen] = useState(false);
  const [editingPresets, setEditingPresets] = useState(false);
  const [showCustom, setShowCustom] = useState(false);
  const [draftHex, setDraftHex] = useState(resolved);
  const [savingPreset, setSavingPreset] = useState(false);

  const pendingHexRef = useRef<string | null>(null);
  const debounceRef = useRef<number | undefined>(undefined);

  const flushPending = () => {
    window.clearTimeout(debounceRef.current);
    if (pendingHexRef.current) {
      const target = pendingHexRef.current;
      pendingHexRef.current = null;
      onChange(target);
    }
    onPreview?.(null);
  };

  useEffect(() => {
    return () => {
      window.clearTimeout(debounceRef.current);
    };
  }, []);

  function handleOpenChange(next: boolean) {
    if (next) {
      const current = postItColorHex(value);
      setDraftHex(current);
      const isPreset = presets.some((hex) => normalizeHex(hex) === current);
      setShowCustom(!isPreset);
      setEditingPresets(false);
    } else {
      flushPending();
      setEditingPresets(false);
    }
    setOpen(next);
  }

  function selectPreset(hex: string) {
    const normalized = normalizeHex(hex);
    window.clearTimeout(debounceRef.current);
    pendingHexRef.current = null;
    setDraftHex(normalized);
    onPreview?.(null);
    onChange(normalized);
    setOpen(false);
  }

  function handleCustomPick(raw: string) {
    const normalized = normalizeHex(raw);
    setDraftHex(normalized);
    if (!isHexColor(normalized)) return;
    onPreview?.(normalized);
    pendingHexRef.current = normalized;
    window.clearTimeout(debounceRef.current);
    debounceRef.current = window.setTimeout(() => {
      if (pendingHexRef.current) {
        const target = pendingHexRef.current;
        pendingHexRef.current = null;
        onChange(target);
      }
    }, 180);
  }

  const currentHex = isHexColor(draftHex) ? normalizeHex(draftHex) : resolved;
  const isPresetMatch = presets.some((hex) => normalizeHex(hex) === currentHex);
  const hasCustomHex = !isPresetMatch;
  const labelText = postItColorLabel(resolved);

  async function saveCurrentAsPreset() {
    if (!canSave || isPresetMatch || !isHexColor(currentHex)) return;
    if (presets.length >= MAX_COLOR_PRESETS) {
      toast.info(
        `Limite de ${MAX_COLOR_PRESETS} cores de post-it atingido. Edite uma existente para substituir.`,
      );
      return;
    }
    setSavingPreset(true);
    try {
      await savePresets([...presets, currentHex]);
      window.clearTimeout(debounceRef.current);
      pendingHexRef.current = null;
      onPreview?.(null);
      onChange(currentHex);
      toast.success("Cor salva nos padrões de post-it!");
    } catch {
      toast.error("Não foi possível salvar a cor nos padrões de post-it.");
    } finally {
      setSavingPreset(false);
    }
  }

  return (
    <Popover.Root open={open} onOpenChange={handleOpenChange}>
      <Popover.Trigger
        aria-label={ariaLabel ?? `Cor do post-it: ${labelText}`}
        title={title ?? `Cor do post-it: ${labelText}`}
        className={
          variant === "note"
            ? "pressable inline-flex size-7 cursor-pointer items-center justify-center rounded-md transition-colors duration-150 hover-fine:bg-black/10"
            : "pressable inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-soil/20 bg-paper/80 transition-colors duration-150 hover-fine:border-soil/45 data-[popup-open]:border-sceptre/60 data-[popup-open]:ring-2 data-[popup-open]:ring-sceptre/20"
        }
      >
        <span
          className={
            variant === "note"
              ? "size-3.5 rounded-full border border-black/25 shadow-2xs"
              : "size-4.5 rounded-full border border-black/25 shadow-2xs"
          }
          style={{ backgroundColor: resolved }}
          aria-hidden="true"
        />
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Positioner side={side} sideOffset={8} align={align} collisionPadding={8} className="z-[95]">
          <Popover.Popup
            aria-label="Escolher cor do post-it"
            className="base-popover colorful-picker w-72 max-w-[calc(100vw-1rem)] rounded-xl border border-soil/25 bg-surface-elevated p-3 shadow-xl ring-1 ring-ink/10 outline-none"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-medium text-soil">Cor do post-it</span>
                  {!editingPresets && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-soil/20 bg-surface px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase text-ink">
                      <span
                        className="size-2 rounded-full ring-1 ring-ink/15"
                        style={{ backgroundColor: currentHex }}
                        aria-hidden="true"
                      />
                      {currentHex}
                    </span>
                  )}
                </div>

                {canSave && (
                  <button
                    type="button"
                    onClick={() => setEditingPresets((v) => !v)}
                    aria-pressed={editingPresets}
                    className={`pressable inline-flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium transition-colors duration-150 ${
                      editingPresets
                        ? "bg-sceptre text-on-sceptre"
                        : "text-soil hover-fine:bg-soil/10 hover-fine:text-ink"
                    }`}
                  >
                    {editingPresets ? (
                      <>
                        <Check className="size-3" aria-hidden="true" />
                        Concluir
                      </>
                    ) : (
                      <>
                        <Pencil className="size-3" aria-hidden="true" />
                        Editar padrões
                      </>
                    )}
                  </button>
                )}
              </div>

              {editingPresets ? (
                <ColorPresetsManager
                  presets={presets}
                  isCustom={isCustom}
                  onSave={savePresets}
                  onReset={resetPresets}
                  compact
                />
              ) : (
                <>
                  <div
                    role="radiogroup"
                    aria-label="Cores padrão de post-its"
                    className="flex flex-wrap items-center gap-2"
                  >
                    {presets.map((hex) => {
                      const normalized = normalizeHex(hex);
                      const active = normalized === currentHex;
                      const light = isLightHex(normalized);
                      const presetLabel = postItColorLabel(normalized);
                      return (
                        <button
                          key={normalized}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          aria-label={presetLabel}
                          title={presetLabel}
                          onClick={() => selectPreset(normalized)}
                          style={{ backgroundColor: normalized }}
                          className={`pressable inline-flex size-7 cursor-pointer items-center justify-center rounded-full shadow-xs transition-transform duration-150 ${
                            light ? "text-ink ring-1 ring-inset ring-ink/20" : "text-white"
                          } ${
                            active
                              ? "ring-2 ring-ink ring-offset-2 ring-offset-surface-elevated"
                              : "hover-fine:scale-110"
                          }`}
                        >
                          {active && (
                            <Check
                              className={`size-3.5 ${light ? "" : "drop-shadow"}`}
                              strokeWidth={2.5}
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      onClick={() => setShowCustom((v) => !v)}
                      aria-expanded={showCustom}
                      aria-label="Escolher qualquer cor personalizada"
                      title="Qualquer cor personalizada"
                      className={`pressable inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-full border border-soil/30 bg-surface px-2.5 text-xs font-medium text-ink shadow-2xs transition-colors duration-150 hover-fine:border-soil/55 ${
                        showCustom || hasCustomHex
                          ? "ring-2 ring-sceptre ring-offset-2 ring-offset-surface-elevated"
                          : ""
                      }`}
                    >
                      <span
                        className="size-3.5 shrink-0 rounded-full ring-1 ring-ink/15"
                        style={
                          hasCustomHex
                            ? { backgroundColor: currentHex }
                            : {
                                backgroundImage:
                                  "conic-gradient(from 0deg, #ef4444, #f59e0b, #10b981, #06b6d4, #6366f1, #ec4899, #ef4444)",
                              }
                        }
                        aria-hidden="true"
                      />
                      <Pipette className="size-3 text-soil" aria-hidden="true" />
                      <span>Livre</span>
                    </button>
                  </div>

                  {showCustom && (
                    <div className="space-y-2.5 border-t border-soil/15 pt-3">
                      <HexColorPicker color={currentHex} onChange={handleCustomPick} />

                      <div className="flex items-center gap-2">
                        <span
                          className="size-8 shrink-0 rounded-lg border border-soil/25"
                          style={{ backgroundColor: currentHex }}
                          aria-hidden="true"
                        />
                        <HexColorInput
                          prefixed
                          color={draftHex}
                          onChange={handleCustomPick}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              flushPending();
                              setOpen(false);
                            }
                          }}
                          aria-label="Código hexadecimal da cor do post-it"
                          className="h-8 min-w-0 flex-1 rounded-lg border border-soil/30 bg-surface px-2.5 font-mono text-xs uppercase text-ink focus:border-sceptre focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            flushPending();
                            setOpen(false);
                          }}
                          className="pressable h-8 cursor-pointer rounded-lg bg-sceptre px-3 text-xs font-semibold text-on-sceptre"
                        >
                          OK
                        </button>
                      </div>

                      {canSave && (
                        <div className="border-t border-soil/15 pt-2.5">
                          {isPresetMatch ? (
                            <p className="flex items-center gap-1.5 text-[11px] font-medium text-soil">
                              <BookmarkCheck className="size-3.5 text-sceptre" aria-hidden="true" />
                              Já salva nos padrões de post-it
                            </p>
                          ) : presets.length < MAX_COLOR_PRESETS ? (
                            <button
                              type="button"
                              disabled={savingPreset}
                              onClick={saveCurrentAsPreset}
                              className="pressable flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-soil/25 bg-surface px-2.5 text-xs font-medium text-ink transition-colors duration-150 hover-fine:border-sceptre/50 hover-fine:text-sceptre disabled:opacity-50"
                            >
                              <BookmarkPlus className="size-3.5 text-sceptre" aria-hidden="true" />
                              {savingPreset ? "Salvando…" : "Salvar como padrão de post-it"}
                            </button>
                          ) : (
                            <p className="text-[11px] leading-snug text-soil">
                              Limite de {MAX_COLOR_PRESETS} cores atingido. Use “Editar padrões”
                              para substituir uma cor.
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

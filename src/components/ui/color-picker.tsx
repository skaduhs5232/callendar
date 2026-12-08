"use client";

import { useState } from "react";
import { Popover } from "@base-ui/react/popover";
import { HexColorInput, HexColorPicker } from "react-colorful";
import {
  Ban,
  BookmarkCheck,
  BookmarkPlus,
  Check,
  Pencil,
  Pipette,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth-context";
import {
  colorPresetLabel,
  isHexColor,
  isLightHex,
  MAX_COLOR_PRESETS,
  MIN_COLOR_PRESETS,
  normalizeHex,
  taskColorHex,
} from "@/lib/colors";
import { useColorPresets } from "@/lib/settings";

type Props = {
  value: string | null | undefined;
  onChange: (next: string | null) => void;
  label?: string;
};

export function ColorPicker({ value, onChange, label = "Cor do evento" }: Props) {
  const { user } = useAuth();
  const { presets, isCustom, savePresets, resetPresets, canSave } = useColorPresets(user?.uid);
  const resolved = taskColorHex(value);
  const [open, setOpen] = useState(false);
  const [editingPresets, setEditingPresets] = useState(false);
  const [savingPreset, setSavingPreset] = useState(false);

  const isPresetMatch = resolved
    ? presets.some((hex) => normalizeHex(hex) === normalizeHex(resolved))
    : false;
  const hasCustomHex = Boolean(resolved && !isPresetMatch);
  const pickerHex = resolved && isHexColor(resolved) ? resolved : "#0F766E";
  const pickerAlreadyPreset = presets.some(
    (hex) => normalizeHex(hex) === normalizeHex(pickerHex),
  );

  async function saveCurrentAsPreset() {
    if (!canSave || pickerAlreadyPreset) return;
    if (presets.length >= MAX_COLOR_PRESETS) {
      toast.info(`Limite de ${MAX_COLOR_PRESETS} predefinições atingido. Edite uma existente para substituir.`);
      return;
    }
    setSavingPreset(true);
    try {
      await savePresets([...presets, normalizeHex(pickerHex)]);
      onChange(normalizeHex(pickerHex));
      toast.success("Cor salva nas suas predefinições!");
    } catch {
      toast.error("Não foi possível salvar a cor padrão.");
    } finally {
      setSavingPreset(false);
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium text-soil">{label}</span>
        <div className="flex items-center gap-1.5">
          {resolved && !editingPresets && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-soil/20 bg-surface px-2 py-0.5 text-[11px] font-medium tabular-nums text-ink">
              <span
                className="size-2.5 rounded-full ring-1 ring-ink/15"
                style={{ backgroundColor: resolved }}
                aria-hidden="true"
              />
              {resolved}
            </span>
          )}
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
        <div role="radiogroup" aria-label={label} className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            role="radio"
            aria-checked={!resolved}
            aria-label="Sem cor"
            title="Sem cor"
            onClick={() => onChange(null)}
            className={`pressable inline-flex size-7 cursor-pointer items-center justify-center rounded-full border border-soil/30 bg-surface text-ink/75 transition-transform duration-150 ${
              !resolved
                ? "ring-2 ring-sceptre ring-offset-2 ring-offset-surface"
                : "hover-fine:scale-105"
            }`}
          >
            <Ban className="size-3.5" aria-hidden="true" />
          </button>

          {presets.map((hex) => {
            const normalized = normalizeHex(hex);
            const active = resolved !== null && normalized === normalizeHex(resolved);
            const light = isLightHex(normalized);
            const presetLabel = colorPresetLabel(normalized);
            return (
              <button
                key={normalized}
                type="button"
                role="radio"
                aria-checked={active}
                aria-label={presetLabel}
                title={presetLabel}
                onClick={() => onChange(normalized)}
                style={{ backgroundColor: normalized }}
                className={`pressable inline-flex size-7 cursor-pointer items-center justify-center rounded-full shadow-xs transition-transform duration-150 ${
                  light ? "text-ink ring-1 ring-inset ring-ink/20" : "text-white"
                } ${
                  active
                    ? "ring-2 ring-ink ring-offset-2 ring-offset-surface"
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

          <Popover.Root open={open} onOpenChange={setOpen}>
            <Popover.Trigger
              aria-label="Escolher qualquer cor personalizada"
              title="Qualquer cor personalizada"
              className={`pressable inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-full border border-soil/30 bg-surface px-2.5 text-xs font-medium text-ink shadow-2xs transition-colors duration-150 hover-fine:border-soil/55 ${
                hasCustomHex || open ? "ring-2 ring-sceptre ring-offset-2 ring-offset-surface" : ""
              }`}
            >
              <span
                className="size-3.5 shrink-0 rounded-full ring-1 ring-ink/15"
                style={
                  hasCustomHex && resolved
                    ? { backgroundColor: resolved }
                    : {
                        backgroundImage:
                          "conic-gradient(from 0deg, #ef4444, #f59e0b, #10b981, #06b6d4, #6366f1, #ec4899, #ef4444)",
                      }
                }
                aria-hidden="true"
              />
              <Pipette className="size-3 text-soil" aria-hidden="true" />
              <span>Livre</span>
            </Popover.Trigger>

            <Popover.Portal>
              <Popover.Positioner sideOffset={8} align="start" collisionPadding={8} className="z-[95]">
                <Popover.Popup className="base-popover colorful-picker w-64 max-w-[calc(100vw-1rem)] rounded-xl border border-soil/25 bg-surface-elevated p-3 shadow-xl ring-1 ring-ink/10 outline-none">
                  <div className="space-y-3">
                    <HexColorPicker
                      color={pickerHex}
                      onChange={(next) => onChange(normalizeHex(next))}
                    />

                    <div className="flex items-center gap-2">
                      <span
                        className="size-8 shrink-0 rounded-lg border border-soil/25"
                        style={{ backgroundColor: pickerHex }}
                        aria-hidden="true"
                      />
                      <HexColorInput
                        prefixed
                        color={pickerHex}
                        onChange={(next) => onChange(normalizeHex(next))}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            setOpen(false);
                          }
                        }}
                        aria-label="Código hexadecimal da cor"
                        className="h-8 min-w-0 flex-1 rounded-lg border border-soil/30 bg-surface px-2.5 font-mono text-xs uppercase text-ink focus:border-sceptre focus:outline-none"
                      />
                      <Popover.Close className="pressable h-8 cursor-pointer rounded-lg bg-sceptre px-3 text-xs font-semibold text-on-sceptre">
                        OK
                      </Popover.Close>
                    </div>

                    {canSave && (
                      <div className="border-t border-soil/15 pt-2.5">
                        {pickerAlreadyPreset ? (
                          <p className="flex items-center gap-1.5 text-[11px] font-medium text-soil">
                            <BookmarkCheck className="size-3.5 text-sceptre" aria-hidden="true" />
                            Já salva nas suas predefinições
                          </p>
                        ) : presets.length < MAX_COLOR_PRESETS ? (
                          <button
                            type="button"
                            disabled={savingPreset}
                            onClick={saveCurrentAsPreset}
                            className="pressable flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-soil/25 bg-surface px-2.5 text-xs font-medium text-ink transition-colors duration-150 hover-fine:border-sceptre/50 hover-fine:text-sceptre disabled:opacity-50"
                          >
                            <BookmarkPlus className="size-3.5 text-sceptre" aria-hidden="true" />
                            {savingPreset ? "Salvando…" : "Salvar como padrão"}
                          </button>
                        ) : (
                          <p className="text-[11px] leading-snug text-soil">
                            Limite de {MAX_COLOR_PRESETS} cores atingido. Use “Editar padrões” para substituir uma cor.
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        </div>
      )}
    </div>
  );
}

type ManagerProps = {
  presets: string[];
  isCustom: boolean;
  onSave: (next: string[]) => Promise<void>;
  onReset: () => Promise<void>;
  compact?: boolean;
};

export function ColorPresetsManager({
  presets,
  isCustom,
  onSave,
  onReset,
  compact = false,
}: ManagerProps) {
  const [busy, setBusy] = useState(false);

  async function replaceAt(index: number, nextHex: string) {
    const normalized = normalizeHex(nextHex);
    if (!isHexColor(normalized)) return;
    const duplicate = presets.some(
      (hex, i) => i !== index && normalizeHex(hex) === normalized,
    );
    if (duplicate) {
      toast.info("Essa cor já existe nas suas predefinições.");
      return;
    }
    setBusy(true);
    try {
      const next = presets.map((hex, i) => (i === index ? normalized : hex));
      await onSave(next);
      toast.success("Predefinição atualizada.");
    } catch {
      toast.error("Não foi possível atualizar a cor.");
    } finally {
      setBusy(false);
    }
  }

  async function removeAt(index: number) {
    if (presets.length <= MIN_COLOR_PRESETS) {
      toast.info("Mantenha pelo menos 1 cor predefinida.");
      return;
    }
    setBusy(true);
    try {
      const next = presets.filter((_, i) => i !== index);
      await onSave(next);
      toast("Cor removida das predefinições.");
    } catch {
      toast.error("Não foi possível remover a cor.");
    } finally {
      setBusy(false);
    }
  }

  async function addPreset(nextHex: string) {
    const normalized = normalizeHex(nextHex);
    if (!isHexColor(normalized)) return;
    if (presets.some((hex) => normalizeHex(hex) === normalized)) {
      toast.info("Essa cor já está nas suas predefinições.");
      return;
    }
    if (presets.length >= MAX_COLOR_PRESETS) {
      toast.info(`Limite máximo de ${MAX_COLOR_PRESETS} cores predefinidas.`);
      return;
    }
    setBusy(true);
    try {
      await onSave([...presets, normalized]);
      toast.success("Nova cor adicionada às predefinições!");
    } catch {
      toast.error("Não foi possível adicionar a cor.");
    } finally {
      setBusy(false);
    }
  }

  async function handleReset() {
    setBusy(true);
    try {
      await onReset();
      toast.success("Cores padrão restauradas.");
    } catch {
      toast.error("Não foi possível restaurar as cores padrão.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className={
        compact
          ? "space-y-2.5 rounded-xl border border-sceptre/25 bg-surface/80 p-3"
          : "space-y-4"
      }
    >
      <p className="text-xs leading-relaxed text-soil">
        Clique em qualquer cor para alterar ou remover. Você pode salvar até{" "}
        <strong className="font-medium text-ink">{MAX_COLOR_PRESETS} cores</strong> como padrão.
      </p>

      <div className="flex flex-wrap items-center gap-2.5">
        {presets.map((hex, index) => (
          <PresetSwatchSlot
            key={`${hex}-${index}`}
            hex={hex}
            canRemove={presets.length > MIN_COLOR_PRESETS}
            disabled={busy}
            large={!compact}
            onReplace={(next) => replaceAt(index, next)}
            onRemove={() => removeAt(index)}
          />
        ))}

        {presets.length < MAX_COLOR_PRESETS && (
          <AddPresetSlot disabled={busy} large={!compact} onAdd={addPreset} />
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11px] text-soil tabular-nums">
        <span>
          {presets.length} de {MAX_COLOR_PRESETS} cores salvas
        </span>
        {isCustom && (
          <button
            type="button"
            disabled={busy}
            onClick={handleReset}
            className="pressable inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-soil transition-colors duration-150 hover-fine:bg-soil/10 hover-fine:text-ink disabled:opacity-50"
          >
            <RotateCcw className="size-3" aria-hidden="true" />
            Restaurar padrão original
          </button>
        )}
      </div>
    </div>
  );
}

function PresetSwatchSlot({
  hex,
  canRemove,
  disabled,
  large,
  onReplace,
  onRemove,
}: {
  hex: string;
  canRemove: boolean;
  disabled: boolean;
  large: boolean;
  onReplace: (next: string) => Promise<void>;
  onRemove: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(hex);
  const normalized = normalizeHex(hex);
  const light = isLightHex(normalized);

  function handleOpenChange(next: boolean) {
    if (next) setDraft(normalized);
    setOpen(next);
  }

  async function confirm() {
    await onReplace(draft);
    setOpen(false);
  }

  return (
    <Popover.Root open={open} onOpenChange={handleOpenChange}>
      <Popover.Trigger
        disabled={disabled}
        aria-label={`Editar cor padrão ${colorPresetLabel(normalized)}`}
        title={`Editar ${colorPresetLabel(normalized)}`}
        style={{ backgroundColor: normalized }}
        className={`pressable group relative inline-flex cursor-pointer items-center justify-center rounded-full shadow-xs transition-transform duration-150 hover-fine:scale-105 disabled:opacity-50 ${
          large ? "size-10" : "size-8"
        } ${light ? "text-ink ring-1 ring-inset ring-ink/20" : "text-white"} ${
          open ? "ring-2 ring-sceptre ring-offset-2 ring-offset-surface" : ""
        }`}
      >
        <Pencil
          className={`${large ? "size-3.5" : "size-3"} opacity-85 transition-opacity group-hover-fine:opacity-100 ${
            light ? "" : "drop-shadow"
          }`}
          aria-hidden="true"
        />
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Positioner sideOffset={8} align="start" collisionPadding={8} className="z-[95]">
          <Popover.Popup className="base-popover colorful-picker w-64 max-w-[calc(100vw-1rem)] rounded-xl border border-soil/25 bg-surface-elevated p-3 shadow-xl ring-1 ring-ink/10 outline-none">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-soil">Alterar cor padrão</span>
                {canRemove && (
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={async () => {
                      await onRemove();
                      setOpen(false);
                    }}
                    className="pressable inline-flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-danger transition-colors duration-150 hover-fine:bg-danger/10"
                  >
                    <Trash2 className="size-3" aria-hidden="true" />
                    Remover
                  </button>
                )}
              </div>

              <HexColorPicker color={draft} onChange={(next) => setDraft(normalizeHex(next))} />

              <div className="flex items-center gap-2">
                <span
                  className="size-8 shrink-0 rounded-lg border border-soil/25"
                  style={{ backgroundColor: draft }}
                  aria-hidden="true"
                />
                <HexColorInput
                  prefixed
                  color={draft}
                  onChange={(next) => setDraft(normalizeHex(next))}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void confirm();
                    }
                  }}
                  aria-label="Código hexadecimal da cor padrão"
                  className="h-8 min-w-0 flex-1 rounded-lg border border-soil/30 bg-surface px-2.5 font-mono text-xs uppercase text-ink focus:border-sceptre focus:outline-none"
                />
                <button
                  type="button"
                  disabled={disabled || !isHexColor(draft)}
                  onClick={confirm}
                  className="pressable h-8 cursor-pointer rounded-lg bg-sceptre px-3 text-xs font-semibold text-on-sceptre disabled:opacity-50"
                >
                  Salvar
                </button>
              </div>
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

function AddPresetSlot({
  disabled,
  large,
  onAdd,
}: {
  disabled: boolean;
  large: boolean;
  onAdd: (next: string) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("#0F766E");

  async function confirm() {
    await onAdd(draft);
    setOpen(false);
  }

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        disabled={disabled}
        aria-label="Adicionar nova cor padrão"
        title="Adicionar nova cor padrão"
        className={`pressable inline-flex cursor-pointer items-center justify-center rounded-full border border-dashed border-soil/45 bg-surface text-soil transition-colors duration-150 hover-fine:border-sceptre hover-fine:text-sceptre disabled:opacity-50 ${
          large ? "size-10" : "size-8"
        }`}
      >
        <Plus className={large ? "size-4" : "size-3.5"} aria-hidden="true" />
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Positioner sideOffset={8} align="start" collisionPadding={8} className="z-[95]">
          <Popover.Popup className="base-popover colorful-picker w-64 max-w-[calc(100vw-1rem)] rounded-xl border border-soil/25 bg-surface-elevated p-3 shadow-xl ring-1 ring-ink/10 outline-none">
            <div className="space-y-3">
              <span className="block text-xs font-medium text-soil">Nova cor padrão</span>
              <HexColorPicker color={draft} onChange={(next) => setDraft(normalizeHex(next))} />
              <div className="flex items-center gap-2">
                <span
                  className="size-8 shrink-0 rounded-lg border border-soil/25"
                  style={{ backgroundColor: draft }}
                  aria-hidden="true"
                />
                <HexColorInput
                  prefixed
                  color={draft}
                  onChange={(next) => setDraft(normalizeHex(next))}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void confirm();
                    }
                  }}
                  aria-label="Código hexadecimal da nova cor padrão"
                  className="h-8 min-w-0 flex-1 rounded-lg border border-soil/30 bg-surface px-2.5 font-mono text-xs uppercase text-ink focus:border-sceptre focus:outline-none"
                />
                <button
                  type="button"
                  disabled={disabled || !isHexColor(draft)}
                  onClick={confirm}
                  className="pressable h-8 cursor-pointer rounded-lg bg-sceptre px-3 text-xs font-semibold text-on-sceptre disabled:opacity-50"
                >
                  Adicionar
                </button>
              </div>
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

"use client";

import { useMemo, useState } from "react";
import { Dialog } from "@base-ui/react/dialog";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  FileJson,
  Sparkles,
  Wand2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  buildMindMapAiPrompt,
  type PromptDepth,
} from "@/lib/mindmap-prompt";
import {
  EXAMPLE_MINDMAP_JSON,
  MINDMAP_EDGE_LABEL,
  MINDMAP_EDGE_STYLES,
  MINDMAP_LAYOUT_LABEL,
  MINDMAP_LAYOUTS,
  MINDMAP_PALETTE_IDS,
  MINDMAP_PALETTES,
  parseMindMapJson,
  type MindMapEdgeStyle,
  type MindMapLayout,
  type MindMapPaletteId,
  type ParsedMindMapPayload,
} from "@/lib/mindmap-schema";
import { Button } from "@/components/ui/button";

export type AiImportMode = "new" | "replace" | "append_branch";

type Props = {
  open: boolean;
  onClose: () => void;
  /** Quando aberto de dentro de um mapa existente, permite substituir ou anexar ao nó selecionado. */
  hasActiveMap?: boolean;
  selectedNodeLabel?: string;
  initialTab?: "prompt" | "import";
  onImport: (payload: ParsedMindMapPayload, mode: AiImportMode) => Promise<void> | void;
};

const DEPTH_OPTIONS: { value: PromptDepth; label: string; hint: string }[] = [
  { value: "compacto", label: "Compacto", hint: "2–3 níveis" },
  { value: "equilibrado", label: "Equilibrado", hint: "3–4 níveis" },
  { value: "profundo", label: "Profundo", hint: "4–5 níveis" },
];

export function MindMapAiModal({
  open,
  onClose,
  hasActiveMap = false,
  selectedNodeLabel,
  initialTab = "prompt",
  onImport,
}: Props) {
  const [tab, setTab] = useState<"prompt" | "import">(initialTab);
  const [topic, setTopic] = useState("");
  const [depth, setDepth] = useState<PromptDepth>("equilibrado");
  const [layout, setLayout] = useState<MindMapLayout>("right");
  const [edgeStyle, setEdgeStyle] = useState<MindMapEdgeStyle>("curved");
  const [palette, setPalette] = useState<MindMapPaletteId>("auto");
  const [includeNotes, setIncludeNotes] = useState(true);
  const [copied, setCopied] = useState(false);

  const [rawJson, setRawJson] = useState("");
  const [importMode, setImportMode] = useState<AiImportMode>(hasActiveMap ? "replace" : "new");
  const [importing, setImporting] = useState(false);

  const promptText = useMemo(
    () =>
      buildMindMapAiPrompt({
        topic,
        depth,
        layout,
        edgeStyle,
        palette,
        includeNotes,
      }),
    [topic, depth, layout, edgeStyle, palette, includeNotes],
  );

  const parsed = useMemo(() => {
    if (!rawJson.trim()) return null;
    return parseMindMapJson(rawJson);
  }, [rawJson]);

  async function handleCopyPrompt() {
    try {
      await navigator.clipboard.writeText(promptText);
      setCopied(true);
      toast.success("Prompt copiado! Cole no ChatGPT, Claude, Gemini ou qualquer IA.");
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      toast.error("Não foi possível copiar automaticamente. Selecione o texto abaixo e copie.");
    }
  }

  async function handlePasteClipboard() {
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        toast.info("Sua área de transferência está vazia.");
        return;
      }
      setRawJson(text);
    } catch {
      toast.error("Permissão negada para ler a área de transferência. Use Ctrl+V no campo.");
    }
  }

  async function handleConfirmImport() {
    if (!parsed || !parsed.ok || importing) return;
    setImporting(true);
    try {
      await onImport(parsed.data, hasActiveMap ? importMode : "new");
      setRawJson("");
      onClose();
    } finally {
      setImporting(false);
    }
  }

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="base-dialog-backdrop fixed inset-0 z-[75] bg-ink/45 backdrop-blur-[2px]" />
        <Dialog.Viewport className="fixed inset-0 z-[80] flex items-end justify-center overflow-y-auto overscroll-contain sm:items-center sm:p-4">
          <Dialog.Popup className="base-dialog-popup flex max-h-[94dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-b-0 border-soil/25 bg-surface-elevated pb-[env(safe-area-inset-bottom)] shadow-2xl outline-none sm:my-auto sm:max-h-[calc(100dvh-2rem)] sm:rounded-2xl sm:border-b sm:pb-0">
            {/* Cabeçalho */}
            <div className="flex shrink-0 items-start justify-between gap-3 border-b border-soil/15 px-5 pt-5 pb-4 sm:px-6">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-cerulean text-sceptre">
                  <Sparkles className="size-4.5" aria-hidden="true" />
                </span>
                <div>
                  <Dialog.Title className="font-serif text-xl leading-tight text-ink">
                    Criar mapa mental com IA
                  </Dialog.Title>
                  <Dialog.Description className="text-xs text-soil">
                    Copie o prompt pronto para qualquer IA e cole o JSON gerado para montar o mapa estilizado
                  </Dialog.Description>
                </div>
              </div>
              <Dialog.Close
                aria-label="Fechar modal"
                className="pressable inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-ink/80 transition-colors duration-150 hover-fine:bg-soil/10 hover-fine:text-ink"
              >
                <X className="size-4" aria-hidden="true" />
              </Dialog.Close>
            </div>

            {/* Navegação de Passos */}
            <div className="shrink-0 border-b border-soil/12 bg-paper/45 px-5 py-2.5 sm:px-6">
              <div
                role="tablist"
                aria-label="Etapas da criação por IA"
                className="grid grid-cols-2 gap-1 rounded-xl border border-soil/20 bg-surface p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === "prompt"}
                  onClick={() => setTab("prompt")}
                  className={`pressable inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors duration-150 ${
                    tab === "prompt"
                      ? "bg-sceptre text-on-sceptre shadow-2xs"
                      : "text-soil hover-fine:text-ink"
                  }`}
                >
                  <Wand2 className="size-3.5" aria-hidden="true" />
                  1. Copiar Prompt
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === "import"}
                  onClick={() => setTab("import")}
                  className={`pressable inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors duration-150 ${
                    tab === "import"
                      ? "bg-sceptre text-on-sceptre shadow-2xs"
                      : "text-soil hover-fine:text-ink"
                  }`}
                >
                  <FileJson className="size-3.5" aria-hidden="true" />
                  2. Colar JSON da IA
                </button>
              </div>
            </div>

            {/* Corpo */}
            <div className="custom-scrollbar flex-1 space-y-4 overflow-y-auto px-5 py-4 sm:px-6">
              {tab === "prompt" ? (
                <>
                  <div className="space-y-1.5">
                    <label htmlFor="ai-prompt-topic" className="block text-xs font-medium text-soil">
                      Tema ou conteúdo base (opcional)
                    </label>
                    <textarea
                      id="ai-prompt-topic"
                      rows={2}
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      placeholder="Ex.: Sistema Imunológico, Revolução Industrial, ou deixe vazio para colar direto na sua IA…"
                      className="w-full resize-y rounded-xl border border-soil/25 bg-surface px-3 py-2 text-sm text-ink placeholder:text-soil/60 focus:border-sceptre focus:outline-none focus-visible:ring-2 focus-visible:ring-sceptre/20"
                    />
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <span className="block text-xs font-medium text-soil">Profundidade</span>
                      <div className="grid grid-cols-3 gap-1" role="radiogroup" aria-label="Profundidade">
                        {DEPTH_OPTIONS.map((opt) => {
                          const active = depth === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              role="radio"
                              aria-checked={active}
                              title={opt.hint}
                              onClick={() => setDepth(opt.value)}
                              className={`pressable flex cursor-pointer flex-col items-center rounded-lg border px-1.5 py-1.5 text-center transition-colors duration-150 ${
                                active
                                  ? "border-sceptre bg-cerulean/75 text-ink"
                                  : "border-soil/20 bg-surface text-soil hover-fine:border-soil/40 hover-fine:text-ink"
                              }`}
                            >
                              <span className="text-[11.5px] font-semibold">{opt.label}</span>
                              <span className="text-[10px] opacity-75">{opt.hint}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <span className="block text-xs font-medium text-soil">Layout e conexões</span>
                      <div className="flex gap-1.5">
                        <select
                          aria-label="Layout do mapa"
                          value={layout}
                          onChange={(e) => setLayout(e.target.value as MindMapLayout)}
                          className="h-10 min-w-0 flex-1 cursor-pointer rounded-lg border border-soil/25 bg-surface px-2.5 text-xs font-medium text-ink focus:border-sceptre focus:outline-none"
                        >
                          {MINDMAP_LAYOUTS.map((l) => (
                            <option key={l} value={l}>
                              {MINDMAP_LAYOUT_LABEL[l]}
                            </option>
                          ))}
                        </select>
                        <select
                          aria-label="Estilo das linhas"
                          value={edgeStyle}
                          onChange={(e) => setEdgeStyle(e.target.value as MindMapEdgeStyle)}
                          className="h-10 w-32 shrink-0 cursor-pointer rounded-lg border border-soil/25 bg-surface px-2.5 text-xs font-medium text-ink focus:border-sceptre focus:outline-none"
                        >
                          {MINDMAP_EDGE_STYLES.map((es) => (
                            <option key={es} value={es}>
                              {MINDMAP_EDGE_LABEL[es]}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Paleta de cores sugerida à IA */}
                  <div className="space-y-1.5">
                    <span className="block text-xs font-medium text-soil">
                      Paleta de cores sugerida no prompt
                    </span>
                    <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                      {MINDMAP_PALETTE_IDS.map((pid) => {
                        const p = MINDMAP_PALETTES[pid];
                        const active = palette === pid;
                        return (
                          <button
                            key={pid}
                            type="button"
                            onClick={() => setPalette(pid)}
                            className={`pressable flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-left transition-colors duration-150 ${
                              active
                                ? "border-sceptre bg-cerulean/60 text-ink ring-1 ring-sceptre/25"
                                : "border-soil/20 bg-surface text-soil hover-fine:border-soil/40 hover-fine:text-ink"
                            }`}
                          >
                            <span className="truncate text-xs font-medium">{p.label}</span>
                            <span className="flex shrink-0 items-center -space-x-1" aria-hidden="true">
                              {[p.rootColor, ...p.branchColors.slice(0, 3)].map((hex) => (
                                <span
                                  key={hex}
                                  className="size-3 rounded-full ring-1 ring-surface"
                                  style={{ backgroundColor: hex }}
                                />
                              ))}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-ink">
                    <input
                      type="checkbox"
                      checked={includeNotes}
                      onChange={(e) => setIncludeNotes(e.target.checked)}
                      className="size-4 cursor-pointer accent-sceptre"
                    />
                    Pedir explicações detalhadas em cada nó (campo <code>notes</code>)
                  </label>

                  {/* Pré-visualização do prompt */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-soil">
                        Prompt estruturado (contrato JSON v1 + regras de estilo)
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyPrompt}
                        className="pressable inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold text-sceptre hover-fine:bg-cerulean/55"
                      >
                        {copied ? (
                          <>
                            <Check className="size-3.5" aria-hidden="true" />
                            Copiado!
                          </>
                        ) : (
                          <>
                            <Copy className="size-3.5" aria-hidden="true" />
                            Copiar
                          </>
                        )}
                      </button>
                    </div>
                    <pre className="custom-scrollbar max-h-52 overflow-auto rounded-xl border border-soil/20 bg-paper/75 p-3 font-mono text-[11px] leading-relaxed whitespace-pre-wrap text-ink/90 select-all">
                      {promptText}
                    </pre>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label htmlFor="ai-json-input" className="text-xs font-medium text-soil">
                      Cole abaixo a resposta JSON da sua IA
                    </label>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handlePasteClipboard}
                        className="pressable inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-soil/25 bg-surface px-2.5 text-[11.5px] font-medium text-ink transition-colors duration-150 hover-fine:border-sceptre/50 hover-fine:text-sceptre"
                      >
                        <ClipboardPaste className="size-3.5" aria-hidden="true" />
                        Colar
                      </button>
                      <button
                        type="button"
                        onClick={() => setRawJson(EXAMPLE_MINDMAP_JSON)}
                        className="pressable inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-sceptre/30 bg-cerulean/40 px-2.5 text-[11.5px] font-medium text-sceptre transition-colors duration-150 hover-fine:bg-cerulean/70"
                      >
                        <Sparkles className="size-3.5" aria-hidden="true" />
                        Carregar exemplo
                      </button>
                      {rawJson && (
                        <button
                          type="button"
                          onClick={() => setRawJson("")}
                          className="pressable inline-flex h-7 cursor-pointer items-center rounded-lg px-2 text-[11.5px] font-medium text-soil hover-fine:bg-soil/10 hover-fine:text-ink"
                        >
                          Limpar
                        </button>
                      )}
                    </div>
                  </div>

                  <textarea
                    id="ai-json-input"
                    rows={8}
                    value={rawJson}
                    onChange={(e) => setRawJson(e.target.value)}
                    spellCheck={false}
                    placeholder={'{\n  "schemaVersion": 1,\n  "title": "Meu Mapa Mental",\n  "root": { "label": "Tema Central", "children": [...] }\n}'}
                    className="custom-scrollbar w-full resize-y rounded-xl border border-soil/25 bg-paper/75 p-3 font-mono text-xs leading-relaxed text-ink placeholder:text-soil/50 focus:border-sceptre focus:outline-none focus-visible:ring-2 focus-visible:ring-sceptre/20"
                  />

                  {/* Resultado da validação em tempo real */}
                  {parsed && !parsed.ok && (
                    <div
                      role="alert"
                      className="flex items-start gap-2.5 rounded-xl border border-danger/35 bg-danger/10 p-3 text-xs text-danger"
                    >
                      <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                      <p className="leading-relaxed font-medium">{parsed.error}</p>
                    </div>
                  )}

                  {parsed && parsed.ok && (
                    <div className="space-y-2.5 rounded-xl border border-sceptre/30 bg-cerulean/30 p-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="flex items-center gap-1.5 text-xs font-semibold text-sceptre">
                            <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
                            JSON válido e pronto para importar!
                          </p>
                          <p className="mt-1 truncate font-serif text-lg text-ink">
                            {parsed.data.title}
                          </p>
                          {parsed.data.description && (
                            <p className="mt-0.5 text-xs text-soil">{parsed.data.description}</p>
                          )}
                        </div>
                        <div className="flex shrink-0 items-center -space-x-1 pt-1" aria-hidden="true">
                          {parsed.stats.branchColors.slice(0, 5).map((hex, idx) => (
                            <span
                              key={`${hex}-${idx}`}
                              className="size-3.5 rounded-full ring-2 ring-surface"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5 text-[11px] font-medium tabular-nums text-ink/90">
                        <span className="rounded-full border border-soil/20 bg-surface px-2 py-0.5">
                          {parsed.stats.totalNodes} nós
                        </span>
                        <span className="rounded-full border border-soil/20 bg-surface px-2 py-0.5">
                          {parsed.stats.branchCount}{" "}
                          {parsed.stats.branchCount === 1 ? "ramo principal" : "ramos principais"}
                        </span>
                        <span className="rounded-full border border-soil/20 bg-surface px-2 py-0.5">
                          Profundidade {parsed.stats.maxDepth + 1}
                        </span>
                        <span className="rounded-full border border-soil/20 bg-surface px-2 py-0.5">
                          {MINDMAP_LAYOUT_LABEL[parsed.data.layout]}
                        </span>
                      </div>

                      {parsed.warnings.length > 0 && (
                        <ul className="space-y-0.5 border-t border-soil/15 pt-2 text-[11px] text-soil">
                          {parsed.warnings.map((w) => (
                            <li key={w}>• {w}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}

                  {hasActiveMap && parsed?.ok && (
                    <div className="space-y-1.5">
                      <span className="block text-xs font-medium text-soil">Como importar</span>
                      <div className="grid gap-1.5 sm:grid-cols-3">
                        <button
                          type="button"
                          onClick={() => setImportMode("replace")}
                          className={`pressable cursor-pointer rounded-xl border p-2.5 text-left text-xs transition-colors duration-150 ${
                            importMode === "replace"
                              ? "border-sceptre bg-cerulean/60 font-semibold text-ink"
                              : "border-soil/20 bg-surface text-soil hover-fine:border-soil/40"
                          }`}
                        >
                          Substituir mapa atual
                        </button>
                        <button
                          type="button"
                          onClick={() => setImportMode("append_branch")}
                          className={`pressable cursor-pointer rounded-xl border p-2.5 text-left text-xs transition-colors duration-150 ${
                            importMode === "append_branch"
                              ? "border-sceptre bg-cerulean/60 font-semibold text-ink"
                              : "border-soil/20 bg-surface text-soil hover-fine:border-soil/40"
                          }`}
                        >
                          Anexar em “{selectedNodeLabel?.slice(0, 18) || "nó atual"}”
                        </button>
                        <button
                          type="button"
                          onClick={() => setImportMode("new")}
                          className={`pressable cursor-pointer rounded-xl border p-2.5 text-left text-xs transition-colors duration-150 ${
                            importMode === "new"
                              ? "border-sceptre bg-cerulean/60 font-semibold text-ink"
                              : "border-soil/20 bg-surface text-soil hover-fine:border-soil/40"
                          }`}
                        >
                          Criar novo mapa
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Rodapé */}
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-soil/15 bg-surface-elevated px-5 py-4 sm:px-6">
              {tab === "prompt" ? (
                <>
                  <Button variant="secondary" size="sm" onClick={() => setTab("import")}>
                    Já tenho o JSON
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </Button>
                  <div className="flex items-center gap-2">
                    <Button variant="ghost" size="sm" onClick={onClose}>
                      Fechar
                    </Button>
                    <Button variant="primary" size="sm" onClick={handleCopyPrompt}>
                      {copied ? (
                        <>
                          <Check className="size-4" aria-hidden="true" />
                          Prompt copiado!
                        </>
                      ) : (
                        <>
                          <Copy className="size-4" aria-hidden="true" />
                          Copiar prompt para IA
                        </>
                      )}
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  <Button variant="ghost" size="sm" onClick={() => setTab("prompt")}>
                    ← Voltar ao prompt
                  </Button>
                  <div className="flex items-center gap-2">
                    <Button variant="secondary" size="sm" onClick={onClose}>
                      Cancelar
                    </Button>
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={!parsed?.ok || importing}
                      onClick={() => void handleConfirmImport()}
                    >
                      <Sparkles className="size-4" aria-hidden="true" />
                      {importing ? "Importando…" : "Gerar mapa mental"}
                    </Button>
                  </div>
                </>
              )}
            </div>
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

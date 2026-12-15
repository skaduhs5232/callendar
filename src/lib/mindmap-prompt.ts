import {
  MINDMAP_ICON_IDS,
  MINDMAP_PALETTES,
  MINDMAP_SCHEMA_VERSION,
  type MindMapEdgeStyle,
  type MindMapLayout,
  type MindMapPaletteId,
} from "./mindmap-schema";

export type PromptDepth = "compacto" | "equilibrado" | "profundo";

export type MindMapPromptOptions = {
  topic?: string;
  depth?: PromptDepth;
  layout?: MindMapLayout;
  edgeStyle?: MindMapEdgeStyle;
  palette?: MindMapPaletteId;
  includeNotes?: boolean;
};

const DEPTH_INSTRUCTIONS: Record<PromptDepth, string> = {
  compacto:
    "Profundidade de 2 a 3 níveis (cerca de 12 a 22 nós no total). Ideal para revisão rápida e visão geral enxuta.",
  equilibrado:
    "Profundidade de 3 a 4 níveis (cerca de 25 a 45 nós no total), com 4 a 6 ramos principais bem distribuídos.",
  profundo:
    "Profundidade de 4 a 5 níveis (cerca de 45 a 80 nós no total), detalhando subconceitos, relações e exemplos. Use `\"collapsed\": true` nos sub-ramos a partir do nível 3 para manter a visualização inicial limpa.",
};

/**
 * Gera um prompt completo e autossuficiente para ser copiado e colado em qualquer IA
 * (ChatGPT, Claude, Gemini, DeepSeek, etc.), produzindo um JSON estrito no contrato v1.
 */
export function buildMindMapAiPrompt(options: MindMapPromptOptions = {}): string {
  const topic = options.topic?.trim();
  const depth = options.depth ?? "equilibrado";
  const layout = options.layout ?? "right";
  const edgeStyle = options.edgeStyle ?? "curved";
  const paletteId = options.palette ?? "auto";
  const includeNotes = options.includeNotes ?? true;
  const palette = MINDMAP_PALETTES[paletteId] ?? MINDMAP_PALETTES.auto;

  const paletteLine = `Raiz: ${palette.rootColor} | Ramos sugeridos: ${palette.branchColors.join(", ")}`;
  const iconsList = MINDMAP_ICON_IDS.join(", ");

  const topicBlock = topic
    ? `TEMA / CONTEÚDO BASE:\n"""\n${topic}\n"""`
    : `TEMA / CONTEÚDO BASE:\n[COLE AQUI O TEMA, RESUMO, AULA, ARTIGO OU LISTA DE TÓPICOS]`;

  return [
    `Atue como um especialista em síntese visual e arquitetura de conhecimento (estilo mapas mentais do Google NotebookLM).`,
    `Sua tarefa é transformar o conteúdo abaixo em um mapa mental rico, claro, didático e visualmente estilizado, retornando EXCLUSIVAMENTE um único objeto JSON válido compatível com o contrato fixo da minha plataforma.`,
    ``,
    topicBlock,
    ``,
    `=== 1. REGRAS OBRIGATÓRIAS DE FORMATO ===`,
    `- Responda APENAS com um único JSON válido (UTF-8, aspas duplas, sem comentários e sem vírgula sobrando).`,
    `- Não escreva saudações, introduções ou explicações fora do JSON.`,
    `- Use exatamente "schemaVersion": ${MINDMAP_SCHEMA_VERSION}.`,
    `- Use "layout": "${layout}", "edgeStyle": "${edgeStyle}" e "palette": "${paletteId}".`,
    `- Nunca ultrapasse 250 nós nem profundidade 8.`,
    ``,
    `=== 2. REGRAS DE ESTRUTURA (ESTILO NOTEBOOKLM) ===`,
    `- ${DEPTH_INSTRUCTIONS[depth]}`,
    `- Estruture como árvore recursiva a partir de "root" (1 conceito central -> ramos principais temáticos -> subtópicos -> detalhes/exemplos).`,
    `- "label": obrigatório, curto e escaneável (2 a 6 palavras, máx. 120 caracteres). Evite frases longas no título do nó.`,
    includeNotes
      ? `- "notes": inclua explicações concisas (1 a 3 frases), fórmulas, comparações ou exemplos práticos nos nós mais relevantes. Esse texto aparece no painel de detalhes quando o usuário clica no nó.`
      : `- "notes": opcional; use apenas quando uma observação curta for indispensável.`,
    `- Evite redundâncias e mantenha cada ramo semanticamente coeso.`,
    ``,
    `=== 3. REGRAS DE ESTILO, CORES E ÍCONES ===`,
    `- "color": use cores hexadecimais #RRGGBB harmônicas e de bom contraste. Defina uma cor distinta para a raiz e para cada ramo principal (nível 1). Nos filhos (nível 2+), omita "color" para herdar automaticamente a cor do ramo pai, OU defina uma cor explícita apenas para destacar uma exceção.`,
    `  Paleta recomendada (${palette.label}): ${paletteLine}`,
    `- "variant": define o peso visual do nó:`,
    `  • "filled" -> use na raiz e em no máximo 1–2 conceitos super prioritários;`,
    `  • "soft" -> use nos ramos principais (nível 1) para agrupamento visual suave;`,
    `  • "outline" -> use nos subtópicos e folhas (nível 2+) para leitura limpa e leve.`,
    `- "shape": escolha entre "pill" (padrão NotebookLM), "rounded" (ramos principais), "card" (blocos estruturados) ou "underline" (folhas minimalistas).`,
    `- "icon": opcional, use APENAS nomes exatos desta lista (nunca use emojis): ${iconsList}.`,
    `- "badge": etiqueta curtíssima opcional (máx. 24 chars, ex.: "Chave", "Cai na prova", "Fórmula", "Atenção", "Exemplo"). Use com moderação (em 15% a 25% dos nós).`,
    `- "collapsed": booleano opcional (true/false). Use true apenas em sub-ramos mais profundos se o mapa for grande.`,
    ``,
    `=== 4. CONTRATO JSON DE REFERÊNCIA ===`,
    `{`,
    `  "schemaVersion": ${MINDMAP_SCHEMA_VERSION},`,
    `  "title": "Título do Mapa Mental",`,
    `  "description": "Resumo curto em 1 frase sobre o objetivo do mapa",`,
    `  "layout": "${layout}",`,
    `  "edgeStyle": "${edgeStyle}",`,
    `  "palette": "${paletteId}",`,
    `  "root": {`,
    `    "id": "root",`,
    `    "label": "Conceito Central",`,
    `    "notes": "Visão geral curta do tema central.",`,
    `    "color": "${palette.rootColor}",`,
    `    "variant": "filled",`,
    `    "shape": "pill",`,
    `    "icon": "brain",`,
    `    "children": [`,
    `      {`,
    `        "id": "ramo-1",`,
    `        "label": "Ramo Principal 1",`,
    `        "color": "${palette.branchColors[0]}",`,
    `        "variant": "soft",`,
    `        "shape": "rounded",`,
    `        "icon": "lightbulb",`,
    `        "badge": "Chave",`,
    `        "notes": "Explicação detalhada deste ramo para consulta ao clicar.",`,
    `        "children": [`,
    `          {`,
    `            "id": "sub-1",`,
    `            "label": "Subtópico Objetivo",`,
    `            "variant": "outline",`,
    `            "shape": "pill",`,
    `            "notes": "Detalhe ou exemplo prático."`,
    `          }`,
    `        ]`,
    `      }`,
    `    ]`,
    `  }`,
    `}`,
  ].join("\n");
}

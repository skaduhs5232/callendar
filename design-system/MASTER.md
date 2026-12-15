# Calendário Inteligente — Design System (Master)

Fonte global de verdade. Páginas podem ter overrides em `design-system/pages/<pagina>.md`.

## Direção
Editorial com personalidade, acolhedora e expressiva. Sete temas selecionáveis (`aurora`, `editorial`, `sakura`, `oceano`, `floresta`, `lavanda`, `noite`) com fundo texturizado sutil, superfícies elevadas, micro-interações táteis e celebração com confete ao concluir tarefas.

## Arquitetura de Tokens de Tema (`[data-theme="..."]`)
| Token | Uso |
| --- | --- |
| `--color-paper` | Fundo base e atmosfera da página |
| `--color-surface` | Cartões, blocos de mês, painel do dia |
| `--color-surface-elevated` | Modais, dropdowns, popovers e toasts |
| `--color-sceptre` | Ação principal, dia atual/destaque, progresso, status "feito" |
| `--color-on-sceptre` | Texto sobre `--color-sceptre` |
| `--color-accent` | Detalhes decorativos, badges e gradientes de acento |
| `--color-cerulean` | Seleção ativa, pílulas de foco, status "em andamento" |
| `--color-soil` | Bordas sutis (15–30%), texto secundário, rótulos |
| `--color-ink` | Texto principal e títulos |

Contraste mínimo garantido >= 4.5:1 para texto normal e >= 3:1 para elementos gráficos em todos os 7 temas (incluindo o tema escuro `noite`).

## Tipografia
- Títulos: **Playfair Display** (400–600, itálico para nomes de meses e datas)
- UI: **Inter** (400–600)
- Números tabulares (`tabular-nums`) em grades de dias e contadores

## Cores de Tarefa / Evento
- As cores de evento aparecem **apenas ao editar** a atividade (`ActivityEditor`) por meio de um seletor completo (`ColorPicker`) com paleta sugerida, opção "Sem cor", campo hex `#RRGGBB` e seletor livre 2D/espectro para qualquer cor.
- Na visualização fechada do item, a cor escolhida aparece apenas como faixa lateral e marcador discreto.

## Status de Atividade
| Status | Indicador | Rótulo |
| --- | --- | --- |
| `a_fazer` | círculo vazado `soil` | A fazer |
| `em_andamento` | círculo meio preenchido `cerulean` | Em andamento |
| `pausado` | duas barras `soil` | Pausado |
| `feito` | círculo `sceptre` com check animado + confete | Feito |

## Prioridades & Categorias (Atividades e Post-its)
| Prioridade | Ícone (Lucide) | Superfície Card | Superfície Post-it |
| --- | --- | --- | --- |
| `urgente` | `Flame` | `border-danger/35 bg-danger/12 text-danger` | `#B91C1C` com texto `#FFFFFF` (contraste 6.47:1) |
| `importante` | `Flag` | `border-accent/40 bg-accent/14 text-ink` + ícone `accent` | `#B45309` com texto `#FFFFFF` (contraste 5.02:1) |
| `normal` | `Minus` | Oculto nos cards/post-its (exibido apenas em seletores/filtros) | Oculto |
| `baixa` | `ArrowDown` | `border-soil/25 bg-soil/10 text-soil` | `var(--postit-ink)` em 12% de tinta |

- **Categorias opcionais:** 1 categoria por atividade ou post-it (sugestões iniciais `Pessoal`, `Estudos`, `Trabalho`, `Ideia` + personalizadas salvas em `users/{uid}.settings.customCategories`), exibida com ícone `Tag` + rótulo.
- **Ordenação do Kanban e do Dia:** padrão automático (`Prioridade` → horário `startTime` mais cedo → `order` manual → `createdAt`), com alternador discreto `Prioridade / Manual` persistido em `localStorage`.

## Mapas Mentais (`/mapas-mentais`)
- **Canvas estilo NotebookLM:** árvore hierárquica com curvas Bézier (ou ortogonais), fundo pontilhado `.mindmap-grid-bg`, zoom ancorado ao cursor, pan 1:1 e pílulas de recolher/expandir com contagem de nós ocultos (`+N`).
- **Estilos de nó:** `variant` (`filled`, `soft`, `outline`) + `shape` (`pill`, `rounded`, `card`, `underline`) + 6 paletas harmônicas (`auto`, `editorial`, `ocean`, `forest`, `sunset`, `berry`) + catálogo fechado de 24 ícones Lucide e contraste automático por luminância (`relativeLuminance`).
- **Contrato JSON v1 (IA agnóstica):** árvore recursiva (`schemaVersion: 1`, `root`, `children[]`) acompanhada de gerador de prompt copiável (`mindmap-prompt.ts`) e validador/normalizador tolerante (`parseMindMapJson`).

## Motion & Micro-interações
- `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)` para entradas e feedback
- `--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1)` para transições em tela
- `--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1)` para o painel do dia
- Popovers/dropdowns via Portal com `transform-origin` ancorado ao gatilho (`scale(0.95)` -> `1`, 180ms entrada / 130ms saída)
- Press: `scale(0.97)` em 160ms
- Hover: sob `@media (hover: hover) and (pointer: fine)`
- Confete em `<canvas>` ao concluir tarefas (com burst especial ao completar 100% do dia), respeitando `prefers-reduced-motion`

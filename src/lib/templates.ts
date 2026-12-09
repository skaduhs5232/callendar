import { addDays } from "date-fns";
import { fromKey, toKey, type DateKey } from "./dates";

/**
 * Modelos de atividade: um conjunto de tarefas posicionadas em relação a uma
 * data de referência (o dia da prova, a entrega, o início da semana…).
 */
export type TemplateItem = {
  title: string;
  /** Dias em relação à data de referência (negativo = antes). */
  offset: number;
  startTime?: string;
  endTime?: string;
  featured?: boolean;
};

export const TEMPLATE_IDS = ["prova", "trabalho", "semana", "semestre"] as const;
export type TemplateId = (typeof TEMPLATE_IDS)[number];

export type ActivityTemplate = {
  id: TemplateId;
  name: string;
  description: string;
  /** Rótulo da data de referência no formulário. */
  anchorLabel: string;
  items: TemplateItem[];
};

export const ACTIVITY_TEMPLATES: Record<TemplateId, ActivityTemplate> = {
  prova: {
    id: "prova",
    name: "Preparação para prova",
    description: "Revisões espaçadas na semana anterior e a prova em destaque.",
    anchorLabel: "Dia da prova",
    items: [
      { title: "Revisar o conteúdo", offset: -7 },
      { title: "Resolver lista de exercícios", offset: -5 },
      { title: "Fazer resumo ou mapa mental", offset: -3 },
      { title: "Revisão final", offset: -1 },
      { title: "Prova", offset: 0, featured: true },
    ],
  },
  trabalho: {
    id: "trabalho",
    name: "Trabalho ou projeto",
    description: "Do enunciado à entrega, em etapas ao longo de duas semanas.",
    anchorLabel: "Dia da entrega",
    items: [
      { title: "Ler o enunciado e dividir as tarefas", offset: -14 },
      { title: "Pesquisar referências", offset: -10 },
      { title: "Desenvolver a primeira versão", offset: -7 },
      { title: "Revisar e ajustar", offset: -3 },
      { title: "Preparar entrega ou apresentação", offset: -1 },
      { title: "Entrega do trabalho", offset: 0, featured: true },
    ],
  },
  semana: {
    id: "semana",
    name: "Rotina de estudos da semana",
    description: "Um bloco de estudo por dia, de segunda a sexta.",
    anchorLabel: "Começa em",
    items: [0, 1, 2, 3, 4].map((offset) => ({
      title: "Bloco de estudos",
      offset,
      startTime: "19:00",
      endTime: "20:30",
    })),
  },
  semestre: {
    id: "semestre",
    name: "Início de semestre",
    description: "Organize a cadeira logo na primeira semana de aula.",
    anchorLabel: "Primeiro dia de aula",
    items: [
      { title: "Ler o plano de ensino e os critérios de avaliação", offset: 0 },
      { title: "Organizar materiais e pastas", offset: 0 },
      { title: "Anotar as datas de provas e trabalhos", offset: 2 },
      { title: "Montar a rotina de estudos", offset: 6 },
    ],
  },
};

export function templateItemDate(anchor: DateKey, offset: number): DateKey {
  return toKey(addDays(fromKey(anchor), offset));
}

/** "Prova – Cálculo I" quando há cadeira. */
export function templateItemTitle(title: string, courseName?: string | null): string {
  return courseName ? `${title} – ${courseName}` : title;
}

export function formatOffset(offset: number, anchorLabel: string): string {
  if (offset === 0) return anchorLabel;
  const n = Math.abs(offset);
  const unit = n === 1 ? "dia" : "dias";
  return offset < 0 ? `${n} ${unit} antes` : `${n} ${unit} depois`;
}

/** Sugestão de data de referência: provas e entregas daqui a 2 semanas; semana na próxima segunda. */
export function defaultAnchor(id: TemplateId, today: DateKey): DateKey {
  const base = fromKey(today);
  if (id === "semana") {
    const toMonday = (8 - base.getDay()) % 7 || 7;
    return toKey(addDays(base, toMonday));
  }
  if (id === "semestre") return today;
  return toKey(addDays(base, 14));
}

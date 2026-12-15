"use client";

import type { ComponentType } from "react";
import {
  AlertTriangle,
  BookOpen,
  Brain,
  Calculator,
  Calendar,
  CheckCircle2,
  Clock,
  Code2,
  Compass,
  Cpu,
  FileText,
  Flag,
  Flame,
  FlaskConical,
  Globe,
  GraduationCap,
  Heart,
  Layers,
  Lightbulb,
  Shield,
  Sparkles,
  Star,
  Target,
  Zap,
} from "lucide-react";
import type { MindMapIconId } from "@/lib/mindmap-schema";

type IconComponent = ComponentType<{ className?: string; "aria-hidden"?: boolean }>;

export const MINDMAP_ICON_META: Record<
  MindMapIconId,
  { label: string; Icon: IconComponent }
> = {
  brain: { label: "Cérebro", Icon: Brain },
  book: { label: "Livro", Icon: BookOpen },
  lightbulb: { label: "Ideia", Icon: Lightbulb },
  target: { label: "Objetivo", Icon: Target },
  star: { label: "Destaque", Icon: Star },
  sparkles: { label: "Insight", Icon: Sparkles },
  flame: { label: "Urgente", Icon: Flame },
  flag: { label: "Marco", Icon: Flag },
  check: { label: "Concluído", Icon: CheckCircle2 },
  alert: { label: "Atenção", Icon: AlertTriangle },
  code: { label: "Código", Icon: Code2 },
  cpu: { label: "Sistema", Icon: Cpu },
  flask: { label: "Ciência", Icon: FlaskConical },
  calculator: { label: "Cálculo", Icon: Calculator },
  globe: { label: "Mundo", Icon: Globe },
  clock: { label: "Tempo", Icon: Clock },
  calendar: { label: "Agenda", Icon: Calendar },
  layers: { label: "Camadas", Icon: Layers },
  compass: { label: "Direção", Icon: Compass },
  file: { label: "Documento", Icon: FileText },
  graduation: { label: "Acadêmico", Icon: GraduationCap },
  heart: { label: "Saúde", Icon: Heart },
  shield: { label: "Segurança", Icon: Shield },
  zap: { label: "Energia", Icon: Zap },
};

export function MindMapNodeIcon({
  icon,
  className = "size-3.5",
}: {
  icon: MindMapIconId | null | undefined;
  className?: string;
}) {
  if (!icon) return null;
  const entry = MINDMAP_ICON_META[icon];
  if (!entry) return null;
  const Icon = entry.Icon;
  return <Icon className={className} aria-hidden={true} />;
}

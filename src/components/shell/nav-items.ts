"use client";

import { useParams, usePathname } from "next/navigation";
import { startTransition, useEffect, useState, type ComponentType } from "react";
import {
  CalendarDays,
  CalendarRange,
  GraduationCap,
  Network,
  PawPrint,
  PlayCircle,
  Settings,
  StickyNote,
  Sun,
} from "lucide-react";
import { useInProgressActivities, useOverdueActivities } from "@/lib/activities";
import { useAuth } from "@/lib/auth-context";
import { parseMonth, parseYear } from "@/lib/dates";
import { usePetIndicator } from "@/lib/pet-store";
import { useToday } from "@/lib/use-today";

export type NavBadge = {
  count?: number;
  dot?: boolean;
  tone: "accent" | "sceptre" | "danger";
  label: string;
};

export type NavItem = {
  id: string;
  href: string;
  label: string;
  shortLabel: string;
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  active: boolean;
  badge?: NavBadge;
};

export type NavSection = {
  id: string;
  title: string;
  items: NavItem[];
};

export type NavModel = {
  sections: NavSection[];
  settingsItem: NavItem;
  bottomItems: NavItem[];
  hasDrawerAlert: boolean;
  isPet: boolean;
  activeTitle: string;
};

export function useNavModel(): NavModel {
  const { user } = useAuth();
  const pathname = usePathname();
  const params = useParams<{ year?: string; month?: string }>();
  const today = useToday();

  const [fallbackPeriod, setFallbackPeriod] = useState<{ year: number; month: number }>({
    year: 2026,
    month: 1,
  });

  useEffect(() => {
    const now = new Date();
    startTransition(() => {
      setFallbackPeriod({ year: now.getFullYear(), month: now.getMonth() + 1 });
    });
  }, []);

  const { overdue } = useOverdueActivities(user?.uid, today);
  const { activities: inProgress } = useInProgressActivities(user?.uid);
  const { urgent: petUrgent, isAway: petAway, name: pandaName } = usePetIndicator(user?.uid);

  const year = parseYear(params.year) ?? fallbackPeriod.year;
  const month =
    parseMonth(params.month) ?? (year === fallbackPeriod.year ? fallbackPeriod.month : 1);

  const isToday = pathname.startsWith("/hoje");
  const isInProgress = pathname.startsWith("/em-andamento");
  const isMonth = pathname.startsWith("/month");
  const isYear = pathname.startsWith("/year");
  const isPostIts = pathname.startsWith("/postits");
  const isMindMaps = pathname.startsWith("/mapas-mentais");
  const isCourses = pathname.startsWith("/cadeiras");
  const isPet = pathname.startsWith("/pet");
  const isSettings = pathname.startsWith("/settings");

  const todayItem: NavItem = {
    id: "hoje",
    href: "/hoje",
    label: "Hoje",
    shortLabel: "Hoje",
    icon: Sun,
    active: isToday,
    badge:
      overdue.length > 0
        ? {
            count: overdue.length,
            tone: "accent",
            label: `${overdue.length} ${overdue.length === 1 ? "atividade atrasada" : "atividades atrasadas"}`,
          }
        : undefined,
  };

  const inProgressItem: NavItem = {
    id: "em-andamento",
    href: "/em-andamento",
    label: "Em andamento",
    shortLabel: "Andamento",
    icon: PlayCircle,
    active: isInProgress,
    badge:
      inProgress.length > 0
        ? {
            count: inProgress.length,
            tone: "sceptre",
            label: `${inProgress.length} ${inProgress.length === 1 ? "atividade em andamento" : "atividades em andamento"}`,
          }
        : undefined,
  };

  const monthItem: NavItem = {
    id: "mes",
    href: `/month/${year}/${month}`,
    label: "Mês",
    shortLabel: "Mês",
    icon: CalendarDays,
    active: isMonth,
  };

  const yearItem: NavItem = {
    id: "ano",
    href: `/year/${year}`,
    label: "Ano",
    shortLabel: "Ano",
    icon: CalendarRange,
    active: isYear,
  };

  const postItsItem: NavItem = {
    id: "postits",
    href: "/postits",
    label: "Post-its",
    shortLabel: "Post-its",
    icon: StickyNote,
    active: isPostIts,
  };

  const mindMapsItem: NavItem = {
    id: "mapas-mentais",
    href: "/mapas-mentais",
    label: "Mapas mentais",
    shortLabel: "Mapas",
    icon: Network,
    active: isMindMaps,
  };

  const coursesItem: NavItem = {
    id: "cadeiras",
    href: "/cadeiras",
    label: "Cadeiras",
    shortLabel: "Cadeiras",
    icon: GraduationCap,
    active: isCourses,
  };

  const petItem: NavItem = {
    id: "pet",
    href: "/pet",
    label: "Meu Panda",
    shortLabel: "Panda",
    icon: PawPrint,
    active: isPet,
    badge:
      !isPet && petUrgent
        ? {
            dot: true,
            tone: petAway ? "danger" : "accent",
            label: petAway ? `${pandaName} precisa de resgate!` : `${pandaName} precisa de cuidados`,
          }
        : undefined,
  };

  const settingsItem: NavItem = {
    id: "settings",
    href: "/settings",
    label: "Ajustes",
    shortLabel: "Ajustes",
    icon: Settings,
    active: isSettings,
  };

  const sections: NavSection[] = [
    {
      id: "planejamento",
      title: "Planejamento",
      items: [todayItem, inProgressItem, monthItem, yearItem],
    },
    {
      id: "organizacao",
      title: "Organização",
      items: [postItsItem, mindMapsItem, coursesItem],
    },
    {
      id: "companheiro",
      title: "Companheiro",
      items: [petItem],
    },
  ];

  const allItems = [...sections.flatMap((s) => s.items), settingsItem];
  const activeTitle = allItems.find((item) => item.active)?.label ?? "Calendário";

  return {
    sections,
    settingsItem,
    bottomItems: [todayItem, inProgressItem, monthItem, postItsItem],
    hasDrawerAlert: !isPet && petUrgent,
    isPet,
    activeTitle,
  };
}

export function formatBadgeCount(count: number): string {
  return count > 99 ? "99+" : String(count);
}

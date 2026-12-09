"use client";

import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { startTransition, Suspense, useEffect, useState, type ReactNode } from "react";
import { CalendarDays, PawPrint, Plus, Settings } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth-context";
import { useActivitiesInRange, useOverdueActivities } from "@/lib/activities";
import { useToday } from "@/lib/use-today";
import { nextDayKey, parseMonth, parseYear, todayKey, type DateKey } from "@/lib/dates";
import { usePetIndicator } from "@/lib/pet-store";
import { listenForeground, scheduleLocalReminders } from "@/lib/push";
import { closeTemplateDialog, useTemplateDialog } from "@/lib/template-dialog-store";
import { QuickAddModal } from "@/components/day/quick-add-modal";
import { CourseCleanup } from "@/components/courses/course-cleanup";
import { MemoBar } from "@/components/memos/memo-bar";
import { TemplateDialog } from "@/components/templates/template-dialog";
import { AccountMenu } from "./account-menu";
import { ThemeSelector } from "./theme-selector";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="app-ambient-bg flex min-h-dvh flex-col">
      <div
        className="h-1 bg-gradient-to-r from-sceptre via-accent to-sceptre"
        aria-hidden="true"
      />
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-md focus:bg-ink focus:px-4 focus:py-2 focus:text-sm focus:text-paper"
      >
        Pular para o conteúdo
      </a>
      <header className="sticky top-0 z-30 border-b border-soil/15 bg-paper/85 backdrop-blur-md pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-2 pr-[max(0.75rem,env(safe-area-inset-right))] pl-[max(0.75rem,env(safe-area-inset-left))] min-[400px]:gap-2.5 sm:h-16 sm:gap-4 sm:pr-[max(2rem,env(safe-area-inset-right))] sm:pl-[max(2rem,env(safe-area-inset-left))] 2xl:max-w-[96rem]">
          <Link
            href="/"
            aria-label="Calendário — início"
            className="pressable group inline-flex shrink-0 items-center gap-2.5 rounded-lg pr-1"
          >
            <span className="inline-flex size-8 items-center justify-center rounded-lg bg-sceptre text-on-sceptre shadow-xs transition-transform duration-150 group-hover-fine:scale-105">
              <CalendarDays className="size-4" aria-hidden="true" />
            </span>
            <span className="hidden font-serif text-xl italic tracking-tight text-ink min-[480px]:inline">
              Calendário
            </span>
          </Link>

          <Suspense
            fallback={
              <div
                aria-hidden="true"
                className="h-8 w-24 rounded-lg border border-soil/15 bg-surface/50 sm:ml-4 sm:w-28"
              />
            }
          >
            <ViewSwitcher />
          </Suspense>

          <div className="ml-auto flex min-w-0 items-center gap-1 min-[400px]:gap-1.5 sm:gap-2">
            <Suspense
              fallback={
                <div
                  aria-hidden="true"
                  className="size-9 rounded-full border border-soil/15 bg-surface/50"
                />
              }
            >
              <HeaderActions />
            </Suspense>
          </div>
        </div>
      </header>
      <Suspense fallback={null}>
        <MemoBar />
      </Suspense>
      <main
        id="conteudo"
        className="flex-1 pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]"
      >
        {children}
      </main>
    </div>
  );
}

function HeaderActions() {
  const { user } = useAuth();
  const pathname = usePathname();
  const isPet = pathname.startsWith("/pet");
  const [lastCalendarPath, setLastCalendarPath] = useState("/");
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [initialDay, setInitialDay] = useState<DateKey>("2026-01-01");
  const { urgent, isAway, name: pandaName } = usePetIndicator(user?.uid);

  useEffect(() => {
    if (
      pathname.startsWith("/month") ||
      pathname.startsWith("/year") ||
      pathname.startsWith("/hoje") ||
      pathname.startsWith("/cadeiras")
    ) {
      startTransition(() => setLastCalendarPath(pathname));
    }
  }, [pathname]);

  function openQuickAdd() {
    const params = new URLSearchParams(window.location.search);
    const paramDay = params.get("dia");
    const target = paramDay && /^\d{4}-\d{2}-\d{2}$/.test(paramDay) ? paramDay : todayKey();
    setInitialDay(target);
    setQuickAddOpen(true);
  }

  const pawTitle = isPet
    ? "Voltar ao calendário"
    : isAway
      ? `${pandaName} precisa de resgate!`
      : urgent
        ? `${pandaName} precisa de cuidados`
        : "Cuidar do seu panda";

  return (
    <>
      {user && !isPet && (
        <button
          type="button"
          onClick={openQuickAdd}
          aria-label="Novo evento"
          className="pressable inline-flex h-9 min-w-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-sceptre px-2.5 text-xs font-medium text-on-sceptre shadow-xs transition-[filter,transform] duration-150 hover-fine:brightness-110"
        >
          <Plus className="size-4 shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline">Novo evento</span>
        </button>
      )}

      <Link
        href={isPet ? lastCalendarPath : "/pet"}
        aria-label={pawTitle}
        title={pawTitle}
        aria-current={isPet ? "page" : undefined}
        className={`pressable relative inline-flex size-9 shrink-0 items-center justify-center rounded-lg border transition-colors duration-150 ${
          isPet
            ? "border-sceptre bg-sceptre text-on-sceptre shadow-xs"
            : "border-soil/25 bg-surface/85 text-ink/80 hover-fine:border-soil/45 hover-fine:bg-surface hover-fine:text-ink"
        }`}
      >
        <PawPrint className="size-[18px]" aria-hidden="true" />
        {!isPet && urgent && (
          <span
            aria-hidden="true"
            className={`absolute -top-0.5 -right-0.5 size-2.5 rounded-full ring-2 ring-paper ${
              isAway ? "bg-danger" : "bg-accent"
            }`}
          />
        )}
      </Link>

      {/* No celular o tema fica dentro do menu da conta. */}
      <div className="hidden md:block">
        <ThemeSelector />
      </div>

      {user ? (
        <AccountMenu user={user} />
      ) : (
        <Link
          href="/settings"
          aria-label="Ajustes"
          title="Ajustes"
          className="pressable inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-soil/25 bg-surface/85 text-ink/80 transition-colors duration-150 hover-fine:border-soil/45 hover-fine:bg-surface hover-fine:text-ink"
        >
          <Settings className="size-[18px]" aria-hidden="true" />
        </Link>
      )}

      {user && (
        <>
          <ReminderRuntime uid={user.uid} />
          <CourseCleanup uid={user.uid} />
          <QuickAddModal
            open={quickAddOpen}
            user={user}
            initialDay={initialDay}
            onClose={() => setQuickAddOpen(false)}
          />
          <GlobalTemplateDialog uid={user.uid} />
        </>
      )}
    </>
  );
}

function ViewSwitcher() {
  const pathname = usePathname();
  const params = useParams<{ year?: string; month?: string }>();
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

  const year = parseYear(params.year) ?? fallbackPeriod.year;
  const month =
    parseMonth(params.month) ?? (year === fallbackPeriod.year ? fallbackPeriod.month : 1);

  const isYear = pathname.startsWith("/year");
  const isMonth = pathname.startsWith("/month");
  const isToday = pathname.startsWith("/hoje");

  const items = [
    { href: "/hoje", label: "Hoje", active: isToday, badge: <OverdueBadge /> },
    { href: `/month/${year}/${month}`, label: "Mês", active: isMonth, badge: null },
    { href: `/year/${year}`, label: "Ano", active: isYear, badge: null },
  ];

  return (
    <nav
      aria-label="Visualização"
      className="relative flex shrink-0 rounded-lg border border-soil/25 bg-surface/80 p-0.5 sm:ml-4"
    >
      {items.map((item) => (
        <Link
          key={item.label}
          href={item.href}
          aria-current={item.active ? "page" : undefined}
          className={`pressable relative z-10 rounded-md px-2 py-1.5 text-[13px] font-medium transition-colors duration-150 min-[400px]:px-3 ${
            item.active
              ? "bg-sceptre text-on-sceptre shadow-2xs"
              : "text-ink/80 hover-fine:text-ink"
          }`}
        >
          {item.label}
          {item.badge}
        </Link>
      ))}
    </nav>
  );
}

/** Pontinho com a quantidade de atividades atrasadas no botão "Hoje". */
function OverdueBadge() {
  const { user } = useAuth();
  if (!user) return null;
  return <OverdueBadgeInner uid={user.uid} />;
}

function OverdueBadgeInner({ uid }: { uid: string }) {
  const today = useToday();
  const { overdue } = useOverdueActivities(uid, today);
  if (overdue.length === 0) return null;
  const label = `${overdue.length} ${overdue.length === 1 ? "atividade atrasada" : "atividades atrasadas"}`;
  return (
    <span
      title={label}
      className="absolute -top-1.5 -right-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] leading-none font-semibold tabular-nums text-paper ring-2 ring-paper"
    >
      <span className="sr-only">, {label}</span>
      <span aria-hidden="true">{overdue.length > 9 ? "9+" : overdue.length}</span>
    </span>
  );
}

function GlobalTemplateDialog({ uid }: { uid: string }) {
  const state = useTemplateDialog();
  return (
    <TemplateDialog
      open={state.open}
      uid={uid}
      templateId={state.templateId}
      initialDate={state.date}
      initialCourseId={state.courseId}
      seq={state.seq}
      onClose={closeTemplateDialog}
    />
  );
}

function ReminderRuntime({ uid }: { uid: string }) {
  const [today, setToday] = useState<DateKey | null>(null);

  useEffect(() => {
    startTransition(() => setToday(todayKey()));
  }, []);

  const rangeStart = today ?? "2026-01-01";
  const rangeEnd = today ? nextDayKey(today) : "2026-01-01";
  const { activities } = useActivitiesInRange(today ? uid : undefined, rangeStart, rangeEnd);

  useEffect(() => {
    let unsubscribe: (() => void) | undefined;
    listenForeground(({ title, body }) => toast(title, { description: body }))
      .then((fn) => (unsubscribe = fn))
      .catch(() => undefined);
    return () => unsubscribe?.();
  }, []);

  useEffect(() => {
    if (!today) return;
    return scheduleLocalReminders(activities);
  }, [activities, today]);

  return null;
}

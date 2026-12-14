"use client";

import { startTransition, Suspense, useCallback, useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth-context";
import { useActivitiesInRange } from "@/lib/activities";
import { nextDayKey, todayKey, type DateKey } from "@/lib/dates";
import { listenForeground, scheduleLocalReminders } from "@/lib/push";
import { closeTemplateDialog, useTemplateDialog } from "@/lib/template-dialog-store";
import { QuickAddModal } from "@/components/day/quick-add-modal";
import { CourseCleanup } from "@/components/courses/course-cleanup";
import { MemoBar } from "@/components/memos/memo-bar";
import { TemplateDialog } from "@/components/templates/template-dialog";
import { AppSidebar } from "./app-sidebar";
import { MobileBottomNav, MobileHeader, MobileNavDrawer } from "./mobile-nav";
import { useNavModel } from "./nav-items";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="app-ambient-bg flex min-h-dvh flex-col">
      <div
        className="h-1 shrink-0 bg-gradient-to-r from-sceptre via-accent to-sceptre"
        aria-hidden="true"
      />
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-md focus:bg-ink focus:px-4 focus:py-2 focus:text-sm focus:text-paper"
      >
        Pular para o conteúdo
      </a>

      <Suspense
        fallback={
          <div className="flex flex-1">
            <div
              aria-hidden="true"
              className="hidden w-[236px] shrink-0 border-r border-soil/15 bg-paper/80 lg:block"
            />
            <div className="flex min-w-0 flex-1 flex-col">
              <div
                aria-hidden="true"
                className="h-14 border-b border-soil/15 bg-paper/80 lg:hidden"
              />
              <main id="conteudo" className="flex-1">
                {children}
              </main>
            </div>
          </div>
        }
      >
        <ShellLayout>{children}</ShellLayout>
      </Suspense>
    </div>
  );
}

function ShellLayout({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const nav = useNavModel();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [initialDay, setInitialDay] = useState<DateKey>("2026-01-01");

  const openQuickAdd = useCallback(() => {
    const params = new URLSearchParams(window.location.search);
    const paramDay = params.get("dia");
    const target = paramDay && /^\d{4}-\d{2}-\d{2}$/.test(paramDay) ? paramDay : todayKey();
    setInitialDay(target);
    setQuickAddOpen(true);
  }, []);

  return (
    <div className="flex min-w-0 flex-1">
      <AppSidebar user={user} nav={nav} onOpenQuickAdd={openQuickAdd} />

      <div className="flex min-w-0 flex-1 flex-col">
        <MobileHeader
          user={user}
          nav={nav}
          onOpenDrawer={() => setDrawerOpen(true)}
          onOpenQuickAdd={openQuickAdd}
        />

        <Suspense fallback={null}>
          <MemoBar />
        </Suspense>

        <main
          id="conteudo"
          className="flex-1 pr-[env(safe-area-inset-right)] pb-[calc(4.75rem+env(safe-area-inset-bottom))] pl-[env(safe-area-inset-left)] lg:pb-[env(safe-area-inset-bottom)]"
        >
          {children}
        </main>

        <MobileBottomNav nav={nav} onOpenDrawer={() => setDrawerOpen(true)} />
      </div>

      <MobileNavDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        nav={nav}
        onOpenQuickAdd={openQuickAdd}
        signedIn={Boolean(user)}
      />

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
    </div>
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

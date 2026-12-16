import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthGate } from "@/components/auth/auth-gate";
import { GeneralKanbanScreen } from "@/components/kanban/general-kanban-screen";
import { PageSkeleton } from "@/components/shell/shell-skeleton";

export const metadata: Metadata = { title: "Kanban geral" };

export default function KanbanPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AuthGate>
        <GeneralKanbanScreen />
      </AuthGate>
    </Suspense>
  );
}

import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthGate } from "@/components/auth/auth-gate";
import { MonthScreen } from "@/components/calendar/month-screen";
import { PageSkeleton } from "@/components/shell/shell-skeleton";

export const metadata: Metadata = { title: "Visão mensal" };

export default function MonthPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AuthGate>
        <MonthScreen />
      </AuthGate>
    </Suspense>
  );
}

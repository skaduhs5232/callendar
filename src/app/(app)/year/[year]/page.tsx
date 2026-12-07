import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthGate } from "@/components/auth/auth-gate";
import { YearScreen } from "@/components/calendar/year-screen";
import { PageSkeleton } from "@/components/shell/shell-skeleton";

export const metadata: Metadata = { title: "Visão anual" };

export default function YearPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AuthGate>
        <YearScreen />
      </AuthGate>
    </Suspense>
  );
}

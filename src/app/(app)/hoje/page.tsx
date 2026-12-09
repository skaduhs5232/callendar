import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthGate } from "@/components/auth/auth-gate";
import { PageSkeleton } from "@/components/shell/shell-skeleton";
import { TodayScreen } from "@/components/today/today-screen";

export const metadata: Metadata = { title: "Hoje" };

export default function TodayPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AuthGate>
        <TodayScreen />
      </AuthGate>
    </Suspense>
  );
}

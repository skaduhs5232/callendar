import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthGate } from "@/components/auth/auth-gate";
import { InProgressScreen } from "@/components/in-progress/in-progress-screen";
import { PageSkeleton } from "@/components/shell/shell-skeleton";

export const metadata: Metadata = { title: "Em andamento" };

export default function InProgressPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AuthGate>
        <InProgressScreen />
      </AuthGate>
    </Suspense>
  );
}

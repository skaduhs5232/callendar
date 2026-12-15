import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthGate } from "@/components/auth/auth-gate";
import { MindMapsScreen } from "@/components/mindmaps/mindmaps-screen";
import { PageSkeleton } from "@/components/shell/shell-skeleton";

export const metadata: Metadata = { title: "Mapas mentais" };

export default function MindMapsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AuthGate>
        <MindMapsScreen />
      </AuthGate>
    </Suspense>
  );
}

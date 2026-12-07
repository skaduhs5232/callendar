import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthGate } from "@/components/auth/auth-gate";
import { SettingsScreen } from "@/components/settings/settings-screen";
import { PageSkeleton } from "@/components/shell/shell-skeleton";

export const metadata: Metadata = { title: "Ajustes" };

export default function SettingsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AuthGate>
        <SettingsScreen />
      </AuthGate>
    </Suspense>
  );
}

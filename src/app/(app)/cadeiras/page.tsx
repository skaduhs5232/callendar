import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthGate } from "@/components/auth/auth-gate";
import { CoursesScreen } from "@/components/courses/courses-screen";
import { PageSkeleton } from "@/components/shell/shell-skeleton";

export const metadata: Metadata = { title: "Cadeiras" };

export default function CoursesPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AuthGate>
        <CoursesScreen />
      </AuthGate>
    </Suspense>
  );
}

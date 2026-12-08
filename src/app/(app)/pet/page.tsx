import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthGate } from "@/components/auth/auth-gate";
import { PetScreen } from "@/components/pet/pet-screen";
import { PageSkeleton } from "@/components/shell/shell-skeleton";

export const metadata: Metadata = { title: "Santuário do Panda" };

export default function PetPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AuthGate>
        <PetScreen />
      </AuthGate>
    </Suspense>
  );
}

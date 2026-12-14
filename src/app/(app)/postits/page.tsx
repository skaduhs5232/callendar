import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthGate } from "@/components/auth/auth-gate";
import { PostItsScreen } from "@/components/postits/postits-screen";
import { PageSkeleton } from "@/components/shell/shell-skeleton";

export const metadata: Metadata = { title: "Post-its" };

export default function PostItsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AuthGate>
        <PostItsScreen />
      </AuthGate>
    </Suspense>
  );
}

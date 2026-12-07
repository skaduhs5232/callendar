import { Suspense } from "react";
import { RootRedirect } from "@/components/auth/root-redirect";
import { HamsterLoader } from "@/components/ui/hamster-loader";

export default function Home() {
  return (
    <main className="app-ambient-bg flex min-h-dvh flex-col items-center justify-center gap-4">
      <HamsterLoader size="lg" label="Abrindo seu calendário…" />
      <Suspense>
        <RootRedirect />
      </Suspense>
    </main>
  );
}

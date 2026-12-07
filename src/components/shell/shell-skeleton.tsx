import { HamsterLoader } from "@/components/ui/hamster-loader";

export function PageSkeleton() {
  return (
    <div
      className="flex min-h-[60dvh] w-full items-center justify-center px-4 py-16"
      aria-busy="true"
      aria-label="Carregando conteúdo"
    >
      <HamsterLoader size="md" label="Carregando calendário…" />
    </div>
  );
}

export function ShellSkeleton() {
  return (
    <div className="flex min-h-dvh flex-col" aria-busy="true" aria-label="Carregando calendário">
      <div className="h-16 border-b border-soil/15" />
      <PageSkeleton />
    </div>
  );
}

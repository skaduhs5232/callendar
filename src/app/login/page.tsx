import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginScreen } from "@/components/auth/login-screen";

export const metadata: Metadata = { title: "Entrar" };

export default function LoginPage() {
  return (
    <main className="app-ambient-bg grid min-h-dvh lg:grid-cols-[1.15fr_1fr]">
      <section className="relative flex flex-col justify-between border-b border-soil/15 px-5 pt-[max(2rem,env(safe-area-inset-top))] pb-8 min-[400px]:px-6 sm:px-12 sm:py-12 lg:border-r lg:border-b-0">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-[11px] uppercase tracking-[0.22em] text-soil">
          <span>Calendário</span>
          <span>Planejamento de atividades</span>
        </div>

        <div className="my-10 max-w-xl sm:my-14 lg:my-0">
          <h1 className="font-serif text-[36px] leading-[1.02] min-[400px]:text-[44px] tracking-[-0.01em] text-balance text-ink sm:text-[64px]">
            O ano inteiro, <em className="text-sceptre">um dia</em> de cada vez.
          </h1>
          <p className="mt-6 max-w-md text-[15px] leading-relaxed text-soil text-pretty">
            Veja o ano pelos seus destaques e entre em cada dia para cuidar de tudo que ele guarda:
            tarefas, compromissos e o que está em andamento.
          </p>
        </div>

        <MiniMonth />
      </section>

      <section className="flex items-center justify-center px-5 pt-10 pb-[max(3rem,env(safe-area-inset-bottom))] min-[400px]:px-6 sm:px-12 sm:py-12">
        <Suspense fallback={<div className="h-[440px] w-full max-w-sm" aria-hidden="true" />}>
          <LoginScreen />
        </Suspense>
      </section>
    </main>
  );
}

function MiniMonth() {
  const featured = new Set([4, 11, 19, 27]);
  return (
    <div aria-hidden="true" className="hidden max-w-xs sm:block">
      <p className="mb-3 font-serif text-lg italic text-soil">Dezembro</p>
      <div className="grid grid-cols-7 gap-y-2 text-center text-xs tabular-nums text-soil/80">
        {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
          <span key={d} className="relative">
            <span className={featured.has(d) ? "font-semibold text-sceptre" : undefined}>{d}</span>
            {featured.has(d) && (
              <span className="absolute -bottom-1.5 left-1/2 size-1 -translate-x-1/2 rounded-full bg-sceptre" />
            )}
          </span>
        ))}
      </div>
    </div>
  );
}

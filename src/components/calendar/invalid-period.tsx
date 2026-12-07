import Link from "next/link";

export function InvalidPeriod() {
  return (
    <div className="mx-auto max-w-xl px-6 py-24 text-center">
      <p className="font-serif text-3xl italic text-ink">Essa data não existe por aqui.</p>
      <Link href="/" className="mt-6 inline-block text-sm text-soil underline underline-offset-4">
        Voltar para o ano atual
      </Link>
    </div>
  );
}

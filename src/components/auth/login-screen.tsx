"use client";

import { useRouter } from "next/navigation";
import { use, useEffect, useState, type FormEvent } from "react";
import { browser } from "react-dom";
import { toast } from "sonner";
import { authErrorMessage, useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";

type Mode = "entrar" | "criar";

export function LoginScreen() {
  use(browser("A sessão do Firebase só existe no navegador."));
  const { user, loading, configured, signInWithEmail, signUpWithEmail, signInWithGoogle, resetPassword } =
    useAuth();
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("entrar");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState<null | "email" | "google">(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && user) {
      const now = new Date();
      router.replace(`/month/${now.getFullYear()}/${now.getMonth() + 1}`);
    }
  }, [loading, user, router]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setPending("email");
    try {
      if (mode === "entrar") await signInWithEmail(email, password);
      else await signUpWithEmail(name, email, password);
    } catch (err) {
      setError(authErrorMessage(err));
      setPending(null);
    }
  }

  async function onGoogle() {
    setError(null);
    setPending("google");
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(authErrorMessage(err));
      setPending(null);
    }
  }

  async function onReset() {
    if (!email) {
      setError("Digite seu email acima para receber o link de redefinição.");
      return;
    }
    try {
      await resetPassword(email);
      toast.success("Enviamos um link de redefinição para o seu email.");
    } catch (err) {
      setError(authErrorMessage(err));
    }
  }

  const disabled = pending !== null || !configured;

  return (
    <div className="w-full max-w-sm">
      <div role="group" aria-label="Acesso" className="mb-8 flex gap-6 border-b border-soil/20">
        {(["entrar", "criar"] as const).map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={mode === m}
            onClick={() => {
              setMode(m);
              setError(null);
            }}
            className={`-mb-px cursor-pointer border-b-2 pb-3 text-sm font-medium transition-colors duration-150 ${
              mode === m ? "border-sceptre text-ink" : "border-transparent text-soil/80 hover-fine:text-ink"
            }`}
          >
            {m === "entrar" ? "Entrar" : "Criar conta"}
          </button>
        ))}
      </div>

      {!configured && (
        <p role="alert" className="mb-6 rounded-md border border-sceptre/30 px-4 py-3 text-sm text-sceptre">
          Firebase ainda não configurado: preencha <code>.env.local</code> com as chaves do projeto.
        </p>
      )}

      <Button variant="secondary" className="w-full" onClick={onGoogle} disabled={disabled}>
        <GoogleMark />
        {pending === "google" ? "Conectando…" : "Continuar com Google"}
      </Button>

      <div className="my-6 flex items-center gap-4 text-xs uppercase tracking-[0.18em] text-soil/80">
        <span className="h-px flex-1 bg-soil/20" />
        ou
        <span className="h-px flex-1 bg-soil/20" />
      </div>

      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        {mode === "criar" && (
          <Field label="Nome" id="name">
            <input
              id="name"
              name="name"
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={inputClass}
              placeholder="Como devemos te chamar…"
            />
          </Field>
        )}
        <Field label="Email" id="email">
          <input
            id="email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            spellCheck={false}
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputClass}
            placeholder="voce@exemplo.com"
          />
        </Field>
        <Field label="Senha" id="password">
          <input
            id="password"
            name="password"
            type="password"
            autoComplete={mode === "entrar" ? "current-password" : "new-password"}
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputClass}
          />
        </Field>

        <div aria-live="polite" className="min-h-5 text-sm text-sceptre">
          {error}
        </div>

        <Button type="submit" variant="primary" className="w-full" disabled={disabled}>
          {pending === "email" ? "Aguarde…" : mode === "entrar" ? "Entrar" : "Criar conta"}
        </Button>
      </form>

      {mode === "entrar" && (
        <button
          type="button"
          onClick={onReset}
          className="mt-5 cursor-pointer text-sm text-soil underline decoration-soil/30 underline-offset-4 transition-colors duration-150 hover-fine:text-ink"
        >
          Esqueci minha senha
        </button>
      )}
    </div>
  );
}

const inputClass =
  "h-11 w-full rounded-lg border border-soil/25 bg-surface px-3.5 text-[15px] text-ink placeholder:text-soil/50 transition-colors duration-150 focus:border-sceptre focus:outline-none focus-visible:ring-2 focus-visible:ring-sceptre/25";

function Field({ label, id, children }: { label: string; id: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-[13px] font-medium text-soil">
        {label}
      </label>
      {children}
    </div>
  );
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.1A6.6 6.6 0 0 1 5.5 12c0-.73.13-1.44.34-2.1V7.06H2.18A11 11 0 0 0 1 12c0 1.77.42 3.45 1.18 4.94l3.66-2.84z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.06l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z" />
    </svg>
  );
}

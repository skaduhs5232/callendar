"use client";

import { useEffect, useState, type ReactNode } from "react";
import { CalendarArrowDown, Check, Download, Moon, Send, Sun } from "lucide-react";
import { toast } from "sonner";
import type { User } from "firebase/auth";
import { authErrorMessage, useAuth } from "@/lib/auth-context";
import { monthRange, todayKey, yearRange } from "@/lib/dates";
import { clearCalendarToken, connectGoogleCalendar, getCalendarToken } from "@/lib/google-calendar";
import { disablePush, enablePush, pushSupport } from "@/lib/push";
import {
  updateSettings,
  useColorPresets,
  usePostItColorPresets,
  useSettings,
  type UserSettings,
} from "@/lib/settings";
import { useTheme } from "@/lib/theme-context";
import { THEMES, type ThemeId } from "@/lib/themes";
import { useCalendarActions } from "@/lib/use-calendar-actions";
import { Button } from "@/components/ui/button";
import { ColorPresetsManager } from "@/components/ui/color-picker";
import { HamsterLoader } from "@/components/ui/hamster-loader";
import { Switch } from "@/components/ui/switch";

export function SettingsScreen() {
  const { user } = useAuth();
  const { settings, loading } = useSettings(user?.uid);
  if (!user) return null;

  return (
    <div className="mx-auto max-w-3xl px-4 pt-8 pb-[max(6rem,env(safe-area-inset-bottom))] sm:px-8 sm:pt-14">
      <header className="mb-10 border-b border-soil/15 pb-8">
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-sceptre">
          Preferências
        </p>
        <h1 className="mt-2 font-serif text-[40px] leading-none text-balance text-ink min-[400px]:text-[48px] sm:text-[60px]">
          Ajustes
        </h1>
      </header>

      <ThemeSection user={user} />
      <ColorPresetsSection user={user} />
      <AccountSection user={user} />
      {loading ? (
        <div className="flex justify-center py-12" aria-busy="true">
          <HamsterLoader size="sm" label="Carregando preferências…" />
        </div>
      ) : (
        <>
          <CalendarSection user={user} settings={settings} />
          <PushSection user={user} settings={settings} />
        </>
      )}
      <InstallSection />
    </div>
  );
}

function Section({
  id,
  title,
  description,
  action,
  children,
}: {
  id: string;
  title: string;
  description: string;
  action?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="border-b border-soil/15 py-8">
      <div className="flex items-start justify-between gap-4 sm:gap-6">
        <div className="min-w-0 max-w-lg">
          <h2 id={id} className="font-serif text-2xl text-ink">
            {title}
          </h2>
          <p id={`${id}-desc`} className="mt-2 text-sm leading-relaxed text-soil text-pretty">
            {description}
          </p>
        </div>
        {action}
      </div>
      {children && <div className="mt-6">{children}</div>}
    </section>
  );
}

function ThemeSection({ user }: { user: User }) {
  const { theme, setTheme } = useTheme();

  function select(id: ThemeId) {
    setTheme(id);
    updateSettings(user.uid, { theme: id }).catch(() => undefined);
  }

  return (
    <Section
      id="temas"
      title="Aparência e temas"
      description="Escolha a paleta que melhor combina com o seu momento. Você também pode trocar rapidamente pelo seletor no topo."
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {THEMES.map((item) => {
          const active = item.id === theme;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => select(item.id)}
              aria-pressed={active}
              className={`pressable flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-left transition-colors duration-150 ${
                active
                  ? "border-sceptre bg-cerulean/55 ring-1 ring-sceptre/25"
                  : "border-soil/15 bg-surface/80 hover-fine:border-soil/35 hover-fine:bg-surface"
              }`}
            >
              <span
                className="flex h-10 w-12 shrink-0 items-center justify-center gap-1 rounded-lg border border-soil/20"
                style={{ backgroundColor: item.swatches[0] }}
                aria-hidden="true"
              >
                <span className="size-3 rounded-full" style={{ backgroundColor: item.swatches[1] }} />
                <span className="size-3 rounded-full" style={{ backgroundColor: item.swatches[2] }} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5 text-sm font-medium text-ink">
                  {item.name}
                  {item.scheme === "dark" ? (
                    <Moon className="size-3.5 text-soil" aria-hidden="true" />
                  ) : (
                    <Sun className="size-3.5 text-soil/70" aria-hidden="true" />
                  )}
                </span>
                <span className="block truncate text-xs text-soil">{item.tagline}</span>
              </span>
              {active && (
                <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-sceptre text-on-sceptre">
                  <Check className="size-3.5" aria-hidden="true" />
                </span>
              )}
            </button>
          );
        })}
      </div>
    </Section>
  );
}

function ColorPresetsSection({ user }: { user: User }) {
  const eventColors = useColorPresets(user.uid);
  const postItColors = usePostItColorPresets(user.uid);

  return (
    <Section
      id="cores-padrao"
      title="Cores predefinidas"
      description="Personalize paletas separadas para agendamentos/lembretes e para os seus post-its. Cada categoria é salva de forma independente na sua conta."
    >
      <div className="space-y-6">
        <div className="rounded-2xl border border-soil/15 bg-surface/75 p-4 sm:p-5">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-sceptre">
            Eventos, lembretes e cadeiras
          </h3>
          <ColorPresetsManager
            presets={eventColors.presets}
            isCustom={eventColors.isCustom}
            onSave={eventColors.savePresets}
            onReset={eventColors.resetPresets}
          />
        </div>

        <div className="rounded-2xl border border-soil/15 bg-surface/75 p-4 sm:p-5">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-sceptre">
            Post-its
          </h3>
          <ColorPresetsManager
            presets={postItColors.presets}
            isCustom={postItColors.isCustom}
            onSave={postItColors.savePresets}
            onReset={postItColors.resetPresets}
          />
        </div>
      </div>
    </Section>
  );
}

function AccountSection({ user }: { user: User }) {
  const providers = user.providerData.map((p) =>
    p.providerId === "google.com" ? "Google" : "Email e senha",
  );
  return (
    <Section
      id="conta"
      title="Conta"
      description={`Conectado como ${user.displayName ? `${user.displayName} · ` : ""}${user.email ?? ""}`}
    >
      <p className="text-xs uppercase tracking-[0.18em] text-soil">
        Acesso:{" "}
        <span className="normal-case tracking-normal text-ink">
          {[...new Set(providers)].join(" + ")}
        </span>
      </p>
    </Section>
  );
}

function CalendarSection({ user, settings }: { user: User; settings: UserSettings }) {
  const [busy, setBusy] = useState(false);
  const [hasToken, setHasToken] = useState(() => Boolean(getCalendarToken(user.uid)));
  const calendar = useCalendarActions(user, settings);
  const enabled = settings.googleCalendarEnabled;
  const today = todayKey();
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7)) - 1;

  async function connect() {
    setBusy(true);
    try {
      await connectGoogleCalendar(user);
      await updateSettings(user.uid, { googleCalendarEnabled: true });
      setHasToken(true);
      toast.success("Google Calendar conectado.");
    } catch (error) {
      const code = (error as { code?: string }).code;
      toast.error(
        code === "auth/credential-already-in-use"
          ? "Essa conta Google já está vinculada a outro usuário."
          : code
            ? authErrorMessage(error)
            : error instanceof Error
              ? error.message
              : "Não foi possível conectar.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function toggle(next: boolean) {
    if (next) return connect();
    setBusy(true);
    try {
      clearCalendarToken(user.uid);
      setHasToken(false);
      await updateSettings(user.uid, { googleCalendarEnabled: false });
      toast("Integração com o Google Calendar desligada.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Section
      id="gcal"
      title="Google Calendar"
      description="Opcional. Importe eventos do seu Google Calendar como atividades e envie atividades para lá. Nada é sincronizado sem você pedir."
      action={
        <Switch
          checked={enabled}
          onChange={toggle}
          disabled={busy}
          labelledBy="gcal"
          describedBy="gcal-desc"
        />
      }
    >
      {enabled && (
        <div className="space-y-4">
          {!hasToken && (
            <p className="text-sm text-soil">
              A autorização do Google vale por cerca de uma hora.{" "}
              <button
                type="button"
                onClick={connect}
                disabled={busy}
                className="cursor-pointer font-medium text-sceptre underline underline-offset-4"
              >
                Reconectar agora
              </button>
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                const r = monthRange(year, month);
                calendar.pull(r.start, r.end);
              }}
            >
              <CalendarArrowDown className="size-4" aria-hidden="true" />
              Importar este mês
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                const r = yearRange(year);
                calendar.pull(r.start, r.end);
              }}
            >
              <CalendarArrowDown className="size-4" aria-hidden="true" />
              Importar {year}
            </Button>
          </div>
          <p className="text-xs text-soil">
            Para enviar uma atividade, abra-a no painel do dia e use “Enviar ao Google”.
          </p>
        </div>
      )}
    </Section>
  );
}

function PushSection({ user, settings }: { user: User; settings: UserSettings }) {
  const [support, setSupport] = useState<"checking" | "ok" | "unsupported" | "no-vapid">("checking");
  const [busy, setBusy] = useState(false);
  const enabled = settings.pushEnabled && settings.fcmTokens.length > 0;

  useEffect(() => {
    pushSupport().then(setSupport).catch(() => setSupport("unsupported"));
  }, []);

  async function toggle(next: boolean) {
    setBusy(true);
    try {
      if (next) {
        await enablePush(user.uid);
        toast.success("Notificações ativadas neste dispositivo.");
      } else {
        await disablePush(user.uid, settings.fcmTokens);
        toast("Notificações desativadas.");
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível alterar as notificações.");
    } finally {
      setBusy(false);
    }
  }

  async function sendTest() {
    setBusy(true);
    try {
      const token = await user.getIdToken();
      const res = await fetch("/api/push/test", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (res.status === 503) {
        const reg = await navigator.serviceWorker.ready;
        await reg.showNotification("Tudo pronto", {
          body: "Notificações locais funcionando. O envio pelo servidor ainda não está configurado.",
          icon: "/icon-192.png",
          tag: "test",
        });
        toast("Teste local exibido. Push pelo servidor ainda não configurado.");
        return;
      }
      if (!res.ok) throw new Error(body.error ?? "Falha ao enviar o teste.");
      toast.success("Notificação de teste enviada.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Falha ao enviar o teste.");
    } finally {
      setBusy(false);
    }
  }

  const description =
    support === "unsupported"
      ? "Este navegador não oferece notificações push. No iPhone, instale o app na tela inicial primeiro."
      : support === "no-vapid"
        ? "Falta a chave VAPID do Firebase Cloud Messaging (NEXT_PUBLIC_FIREBASE_VAPID_KEY)."
        : "Receba lembretes das atividades que têm horário definido neste dispositivo.";

  return (
    <Section
      id="push"
      title="Notificações"
      description={description}
      action={
        <Switch
          checked={enabled}
          onChange={toggle}
          disabled={busy || support !== "ok"}
          labelledBy="push"
          describedBy="push-desc"
        />
      }
    >
      {enabled && (
        <Button variant="secondary" size="sm" onClick={sendTest} disabled={busy}>
          <Send className="size-4" aria-hidden="true" />
          Enviar notificação de teste
        </Button>
      )}
    </Section>
  );
}

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

function InstallSection() {
  const [deferred, setDeferred] = useState<InstallEvent | null>(null);
  const [installed, setInstalled] = useState(() =>
    typeof window !== "undefined" ? window.matchMedia("(display-mode: standalone)").matches : false,
  );
  const [isIOS] = useState(() =>
    typeof navigator !== "undefined" ? /iPad|iPhone|iPod/.test(navigator.userAgent) : false,
  );

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setDeferred(event as InstallEvent);
    };
    const onInstalled = () => setInstalled(true);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const description = installed
    ? "O app já está instalado neste dispositivo."
    : isIOS
      ? "No Safari, toque em Compartilhar e depois em “Adicionar à Tela de Início”."
      : "Instale o Calendário como um app para abrir direto da tela inicial e receber notificações.";

  return (
    <Section
      id="instalar"
      title="Instalar app"
      description={description}
      action={
        deferred && !installed ? (
          <Button
            variant="primary"
            size="sm"
            onClick={async () => {
              await deferred.prompt();
              setDeferred(null);
            }}
          >
            <Download className="size-4" aria-hidden="true" />
            Instalar
          </Button>
        ) : undefined
      }
    />
  );
}

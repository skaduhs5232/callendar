"use client";

import Link from "next/link";
import { useState } from "react";
import { Popover } from "@base-ui/react/popover";
import { Check, ChevronRight, GraduationCap, LogOut, Settings } from "lucide-react";
import type { User } from "firebase/auth";
import { useAuth } from "@/lib/auth-context";
import { updateSettings } from "@/lib/settings";
import { useTheme } from "@/lib/theme-context";
import { THEMES, type ThemeId } from "@/lib/themes";

function initials(user: User): string {
  const source = user.displayName?.trim() || user.email?.trim() || "?";
  const parts = source.split(/[\s@._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "?") + (parts[1]?.[0] ?? "")).toUpperCase();
}

/**
 * Menu da conta: reúne tema, ajustes e sair num só botão para aliviar o cabeçalho
 * no celular. Sair pede confirmação para evitar toques acidentais.
 */
export function AccountMenu({
  user,
  expanded = false,
  side = "bottom",
  align = "end",
}: {
  user: User;
  expanded?: boolean;
  side?: "top" | "bottom" | "right" | "left";
  align?: "start" | "center" | "end";
}) {
  const { signOut } = useAuth();
  const { theme, setTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const [confirmingExit, setConfirmingExit] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const name = user.displayName?.trim() || "Sua conta";

  function onOpenChange(next: boolean) {
    setOpen(next);
    if (!next) setConfirmingExit(false);
  }

  function selectTheme(next: ThemeId) {
    setTheme(next);
    updateSettings(user.uid, { theme: next }).catch(() => undefined);
  }

  async function exit() {
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      setSigningOut(false);
      setOpen(false);
    }
  }

  return (
    <Popover.Root open={open} onOpenChange={onOpenChange}>
      <Popover.Trigger
        aria-label="Menu da conta"
        title="Conta, tema e ajustes"
        className={
          expanded
            ? "pressable flex w-full cursor-pointer items-center gap-2.5 rounded-lg border border-soil/20 bg-surface/80 p-1.5 text-left transition-colors duration-150 hover-fine:border-soil/40 hover-fine:bg-surface data-[popup-open]:border-sceptre/60 data-[popup-open]:ring-2 data-[popup-open]:ring-sceptre/20"
            : "pressable inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-soil/25 bg-surface/85 p-0.5 transition-colors duration-150 hover-fine:border-soil/45 data-[popup-open]:border-sceptre/60 data-[popup-open]:ring-2 data-[popup-open]:ring-sceptre/20"
        }
      >
        <span className="inline-flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full">
          {user.photoURL ? (
            // eslint-disable-next-line @next/next/no-img-element -- avatar externo pequeno
            <img
              src={user.photoURL}
              alt=""
              referrerPolicy="no-referrer"
              className="size-full rounded-full object-cover"
            />
          ) : (
            <span
              aria-hidden="true"
              className="inline-flex size-full items-center justify-center rounded-full bg-sceptre text-[11px] font-semibold text-on-sceptre"
            >
              {initials(user)}
            </span>
          )}
        </span>
        {expanded && (
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[12.5px] font-semibold leading-tight text-ink">
              {name}
            </span>
            {user.email && (
              <span className="block truncate text-[11px] leading-tight text-soil">
                {user.email}
              </span>
            )}
          </span>
        )}
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Positioner side={side} sideOffset={8} align={align} collisionPadding={8} className="z-[90]">
          <Popover.Popup
            aria-label="Menu da conta"
            className="base-popover w-72 max-w-[calc(100vw-1rem)] overflow-hidden rounded-xl border border-soil/25 bg-surface-elevated shadow-xl ring-1 ring-ink/10 outline-none"
          >
            <div className="border-b border-soil/15 px-4 py-3">
              <p className="truncate text-[13px] font-semibold text-ink">{name}</p>
              {user.email && <p className="truncate text-[11px] text-soil">{user.email}</p>}
            </div>

            <fieldset className="border-b border-soil/15 px-4 py-3">
              <legend className="sr-only">Tema</legend>
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-soil" aria-hidden="true">
                Tema
              </p>
              <div className="grid grid-cols-7 gap-1.5">
                {THEMES.map((item) => {
                  const active = item.id === theme;
                  return (
                    <label
                      key={item.id}
                      title={item.name}
                      className={`pressable relative flex aspect-square cursor-pointer items-center justify-center rounded-lg border shadow-2xs transition-[box-shadow,border-color] duration-150 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-sceptre/40 ${
                        active ? "border-sceptre ring-2 ring-sceptre/30" : "border-soil/20 hover-fine:border-soil/50"
                      }`}
                      style={{ backgroundColor: item.swatches[0] }}
                    >
                      <input
                        type="radio"
                        name="account-theme"
                        value={item.id}
                        checked={active}
                        onChange={() => selectTheme(item.id)}
                        aria-label={item.name}
                        className="sr-only"
                      />
                      {active ? (
                        <span
                          className="inline-flex size-4 items-center justify-center rounded-full"
                          style={{ backgroundColor: item.swatches[1], color: item.swatches[0] }}
                          aria-hidden="true"
                        >
                          <Check className="size-2.5" strokeWidth={3} />
                        </span>
                      ) : (
                        <span className="flex -space-x-0.5" aria-hidden="true">
                          <span className="size-2 rounded-full" style={{ backgroundColor: item.swatches[1] }} />
                          <span className="size-2 rounded-full" style={{ backgroundColor: item.swatches[2] }} />
                        </span>
                      )}
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <div className="p-1.5">
              <Link
                href="/cadeiras"
                onClick={() => setOpen(false)}
                className="pressable flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium text-ink transition-colors duration-150 hover-fine:bg-soil/10"
              >
                <GraduationCap className="size-4 text-soil" aria-hidden="true" />
                Cadeiras da faculdade
                <ChevronRight className="ml-auto size-3.5 text-soil/70" aria-hidden="true" />
              </Link>
              <Link
                href="/settings"
                onClick={() => setOpen(false)}
                className="pressable flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium text-ink transition-colors duration-150 hover-fine:bg-soil/10"
              >
                <Settings className="size-4 text-soil" aria-hidden="true" />
                Ajustes
                <ChevronRight className="ml-auto size-3.5 text-soil/70" aria-hidden="true" />
              </Link>

              {confirmingExit ? (
                <div role="group" aria-label="Confirmar saída" className="mt-1 rounded-lg bg-danger/8 p-2.5">
                  <p className="mb-2 text-[12px] text-ink">Sair da conta neste dispositivo?</p>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setConfirmingExit(false)}
                      className="pressable flex-1 cursor-pointer rounded-md border border-soil/25 bg-surface px-2 py-1.5 text-[12px] font-medium text-ink transition-colors duration-150 hover-fine:border-soil/50"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      autoFocus
                      onClick={exit}
                      disabled={signingOut}
                      className="pressable flex-1 cursor-pointer rounded-md bg-danger px-2 py-1.5 text-[12px] font-semibold text-white transition-[filter] duration-150 hover-fine:brightness-110 disabled:opacity-60"
                    >
                      {signingOut ? "Saindo…" : "Sair"}
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmingExit(true)}
                  className="pressable flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium text-danger transition-colors duration-150 hover-fine:bg-danger/10"
                >
                  <LogOut className="size-4" aria-hidden="true" />
                  Sair
                </button>
              )}
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

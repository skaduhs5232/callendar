"use client";

import Link from "next/link";
import { Dialog } from "@base-ui/react/dialog";
import { CalendarDays, Menu, Plus, Settings, X } from "lucide-react";
import type { User } from "firebase/auth";
import { AccountMenu } from "./account-menu";
import { formatBadgeCount, type NavBadge, type NavModel } from "./nav-items";
import { ThemeSelector } from "./theme-selector";

/**
 * Cabeçalho compacto para mobile e tablet (< 1024px).
 */
export function MobileHeader({
  user,
  nav,
  onOpenDrawer,
  onOpenQuickAdd,
}: {
  user: User | null;
  nav: NavModel;
  onOpenDrawer: () => void;
  onOpenQuickAdd: () => void;
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-soil/15 bg-paper/90 backdrop-blur-md pt-[env(safe-area-inset-top)] lg:hidden">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-2 pr-[max(0.75rem,env(safe-area-inset-right))] pl-[max(0.5rem,env(safe-area-inset-left))] sm:px-6">
        <button
          type="button"
          onClick={onOpenDrawer}
          aria-label="Abrir menu de navegação"
          className="pressable relative inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-xl text-ink/85 transition-colors duration-150 hover-fine:bg-soil/10"
        >
          <Menu className="size-5" aria-hidden="true" />
          {nav.hasDrawerAlert && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-2 right-2 z-20 size-2 rounded-full bg-accent ring-2 ring-paper"
            />
          )}
        </button>

        <Link
          href="/"
          aria-label="Calendário — início"
          className="pressable inline-flex min-w-0 items-center gap-2 rounded-lg pr-1"
        >
          <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-sceptre text-on-sceptre shadow-xs">
            <CalendarDays className="size-4" aria-hidden="true" />
          </span>
          <span className="truncate font-serif text-lg italic tracking-tight text-ink">
            Calendário
          </span>
        </Link>

        <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
          {user && !nav.isPet && (
            <button
              type="button"
              onClick={onOpenQuickAdd}
              aria-label="Novo evento"
              className="pressable inline-flex h-9 min-w-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-sceptre px-2.5 text-xs font-medium text-on-sceptre shadow-xs transition-[filter,transform] duration-150 hover-fine:brightness-110"
            >
              <Plus className="size-4 shrink-0" aria-hidden="true" />
              <span className="hidden min-[440px]:inline">Novo evento</span>
            </button>
          )}

          {user ? (
            <AccountMenu user={user} />
          ) : (
            <Link
              href="/settings"
              aria-label="Ajustes"
              className="pressable inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-soil/25 bg-surface/85 text-ink/80"
            >
              <Settings className="size-[18px]" aria-hidden="true" />
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

/**
 * Barra inferior fixa no celular/tablet com as 4 visões mais frequentes + Menu.
 * Alvos >= 44x44px e badges posicionados sobre o ícone sem sobrepor abas vizinhas.
 */
export function MobileBottomNav({
  nav,
  onOpenDrawer,
}: {
  nav: NavModel;
  onOpenDrawer: () => void;
}) {
  return (
    <nav
      aria-label="Navegação rápida"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-soil/15 bg-paper/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <div className="mx-auto grid max-w-lg grid-cols-5 px-1 py-1">
        {nav.bottomItems.map((item) => {
          const Icon = item.icon;
          const badge = item.badge;
          return (
            <Link
              key={item.id}
              href={item.href}
              aria-current={item.active ? "page" : undefined}
              aria-label={badge ? `${item.label}, ${badge.label}` : item.label}
              className={`pressable flex min-h-[50px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 transition-colors duration-150 ${
                item.active ? "text-sceptre" : "text-soil hover-fine:text-ink"
              }`}
            >
              <span
                className={`relative inline-flex h-7 w-11 items-center justify-center rounded-full transition-colors duration-150 ${
                  item.active ? "bg-cerulean/80" : ""
                }`}
              >
                <Icon className="size-[19px]" aria-hidden={true} />
                {badge && <BottomNavBadge badge={badge} />}
              </span>
              <span
                className={`max-w-full truncate text-[10.5px] leading-tight ${
                  item.active ? "font-semibold text-sceptre" : "font-medium text-soil"
                }`}
              >
                {item.shortLabel}
              </span>
            </Link>
          );
        })}

        <button
          type="button"
          onClick={onOpenDrawer}
          aria-label="Mais opções do menu"
          className="pressable flex min-h-[50px] cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-soil transition-colors duration-150 hover-fine:text-ink"
        >
          <span className="relative inline-flex h-7 w-11 items-center justify-center rounded-full">
            <Menu className="size-[19px]" aria-hidden="true" />
            {nav.hasDrawerAlert && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-0.5 right-2 z-20 size-2 rounded-full bg-accent ring-2 ring-paper"
              />
            )}
          </span>
          <span className="text-[10.5px] leading-tight font-medium text-soil">Mais</span>
        </button>
      </div>
    </nav>
  );
}

function BottomNavBadge({ badge }: { badge: NavBadge }) {
  if (badge.dot) {
    return (
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-0.5 right-2 z-20 size-2 rounded-full ring-2 ring-paper ${
          badge.tone === "danger" ? "bg-danger" : "bg-accent"
        }`}
      />
    );
  }
  const toneClass =
    badge.tone === "accent"
      ? "bg-accent text-paper"
      : "bg-sceptre text-on-sceptre";

  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute -top-1 right-0.5 z-20 inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9.5px] leading-none font-bold tabular-nums ring-2 ring-paper ${toneClass}`}
    >
      {badge.count && badge.count > 9 ? "9+" : badge.count}
    </span>
  );
}

/**
 * Drawer lateral completo para mobile e tablet (< 1024px).
 */
export function MobileNavDrawer({
  open,
  onClose,
  nav,
  onOpenQuickAdd,
  signedIn,
}: {
  open: boolean;
  onClose: () => void;
  nav: NavModel;
  onOpenQuickAdd: () => void;
  signedIn: boolean;
}) {
  const SettingsIcon = nav.settingsItem.icon;

  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Backdrop className="base-dialog-backdrop fixed inset-0 z-50 bg-ink/40 backdrop-blur-[2px]" />
        <Dialog.Popup
          aria-label="Menu de navegação"
          className="mobile-nav-drawer fixed inset-y-0 left-0 z-50 flex w-[min(84vw,296px)] flex-col border-r border-soil/20 bg-paper shadow-2xl outline-none pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
        >
          <div className="flex h-14 shrink-0 items-center justify-between border-b border-soil/15 px-4">
            <Link
              href="/"
              onClick={onClose}
              className="inline-flex items-center gap-2.5"
            >
              <span className="inline-flex size-8 items-center justify-center rounded-lg bg-sceptre text-on-sceptre shadow-xs">
                <CalendarDays className="size-4" aria-hidden="true" />
              </span>
              <Dialog.Title className="font-serif text-xl italic tracking-tight text-ink">
                Calendário
              </Dialog.Title>
            </Link>

            <Dialog.Close
              aria-label="Fechar menu"
              className="pressable inline-flex size-10 cursor-pointer items-center justify-center rounded-xl text-soil transition-colors duration-150 hover-fine:bg-soil/10 hover-fine:text-ink"
            >
              <X className="size-5" aria-hidden="true" />
            </Dialog.Close>
          </div>

          {signedIn && (
            <div className="px-3.5 pt-3.5 pb-1">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenQuickAdd();
                }}
                className="pressable inline-flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-sceptre px-3 text-[13.5px] font-medium text-on-sceptre shadow-xs"
              >
                <Plus className="size-4" aria-hidden="true" />
                Novo evento
              </button>
            </div>
          )}

          <nav aria-label="Todas as seções" className="custom-scrollbar flex-1 space-y-4 overflow-y-auto px-3.5 py-3.5">
            {nav.sections.map((section) => (
              <div key={section.id}>
                <p className="mb-1.5 px-2.5 text-[10.5px] font-semibold uppercase tracking-[0.18em] text-soil/75">
                  {section.title}
                </p>
                <ul className="space-y-1">
                  {section.items.map((item) => {
                    const Icon = item.icon;
                    const badge = item.badge;
                    return (
                      <li key={item.id}>
                        <Link
                          href={item.href}
                          onClick={onClose}
                          aria-current={item.active ? "page" : undefined}
                          className={`pressable flex min-h-11 items-center gap-3 rounded-xl px-3 text-[14px] font-medium transition-colors duration-150 ${
                            item.active
                              ? "bg-sceptre text-on-sceptre shadow-2xs"
                              : "text-ink/90 hover-fine:bg-soil/10"
                          }`}
                        >
                          <Icon
                            className={`size-[18px] shrink-0 ${item.active ? "text-on-sceptre" : "text-soil"}`}
                            aria-hidden={true}
                          />
                          <span className="min-w-0 flex-1 truncate">{item.label}</span>
                          {badge &&
                            (badge.dot ? (
                              <span
                                className={`size-2.5 shrink-0 rounded-full ${
                                  badge.tone === "danger" ? "bg-danger" : "bg-accent"
                                }`}
                              />
                            ) : (
                              <span
                                className={`inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 text-[11px] leading-none font-semibold tabular-nums ${
                                  item.active
                                    ? "bg-on-sceptre/20 text-on-sceptre"
                                    : badge.tone === "accent"
                                      ? "bg-accent text-paper"
                                      : "border border-sceptre/25 bg-cerulean text-ink"
                                }`}
                              >
                                {formatBadgeCount(badge.count ?? 0)}
                              </span>
                            ))}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </nav>

          <div className="shrink-0 space-y-2 border-t border-soil/15 p-3.5">
            <Link
              href={nav.settingsItem.href}
              onClick={onClose}
              aria-current={nav.settingsItem.active ? "page" : undefined}
              className={`pressable flex min-h-11 items-center gap-3 rounded-xl px-3 text-[14px] font-medium transition-colors duration-150 ${
                nav.settingsItem.active
                  ? "bg-sceptre text-on-sceptre shadow-2xs"
                  : "text-ink/90 hover-fine:bg-soil/10"
              }`}
            >
              <SettingsIcon
                className={`size-[18px] shrink-0 ${nav.settingsItem.active ? "text-on-sceptre" : "text-soil"}`}
                aria-hidden={true}
              />
              <span>{nav.settingsItem.label}</span>
            </Link>

            <ThemeSelector side="top" align="start" className="w-full" />
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

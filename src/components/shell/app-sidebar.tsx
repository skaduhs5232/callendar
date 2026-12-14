"use client";

import Link from "next/link";
import { startTransition, useEffect, useState } from "react";
import { CalendarDays, PanelLeftClose, PanelLeftOpen, Plus } from "lucide-react";
import type { User } from "firebase/auth";
import { AccountMenu } from "./account-menu";
import { formatBadgeCount, type NavBadge, type NavItem, type NavModel } from "./nav-items";
import { ThemeSelector } from "./theme-selector";

const SIDEBAR_STORAGE_KEY = "calendario:sidebar-collapsed";

export function AppSidebar({
  user,
  nav,
  onOpenQuickAdd,
}: {
  user: User | null;
  nav: NavModel;
  onOpenQuickAdd: () => void;
}) {
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === "1";
      if (saved) startTransition(() => setCollapsed(true));
    } catch {
      // Ignora erro de armazenamento em modo privado.
    }
  }, []);

  function toggleCollapsed() {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? "1" : "0");
      } catch {
        // Ignora erro de armazenamento.
      }
      return next;
    });
  }

  return (
    <aside
      aria-label="Navegação principal"
      className={`sticky top-0 z-30 hidden h-dvh shrink-0 flex-col border-r border-soil/15 bg-paper/90 backdrop-blur-md transition-[width] duration-200 ease-[var(--ease-out)] lg:flex ${
        collapsed ? "w-[72px]" : "w-[236px]"
      }`}
    >
      {/* Topo: Marca + botão recolher */}
      <div
        className={`flex h-16 shrink-0 items-center border-b border-soil/12 ${
          collapsed ? "justify-center px-2" : "justify-between gap-2 px-3.5"
        }`}
      >
        {!collapsed && (
          <Link
            href="/"
            aria-label="Calendário — início"
            className="pressable group inline-flex min-w-0 items-center gap-2.5 rounded-lg pr-1"
          >
            <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-sceptre text-on-sceptre shadow-xs transition-transform duration-150 group-hover-fine:scale-105">
              <CalendarDays className="size-4" aria-hidden="true" />
            </span>
            <span className="truncate font-serif text-xl italic tracking-tight text-ink">
              Calendário
            </span>
          </Link>
        )}

        <button
          type="button"
          onClick={toggleCollapsed}
          aria-label={collapsed ? "Expandir menu lateral" : "Recolher menu lateral"}
          aria-expanded={!collapsed}
          title={collapsed ? "Expandir menu lateral" : "Recolher menu lateral"}
          className="pressable inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-soil transition-colors duration-150 hover-fine:bg-soil/10 hover-fine:text-ink"
        >
          {collapsed ? (
            <PanelLeftOpen className="size-[18px]" aria-hidden="true" />
          ) : (
            <PanelLeftClose className="size-[18px]" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* CTA principal: Novo evento */}
      {user && (
        <div className={collapsed ? "px-2.5 pt-3 pb-1" : "px-3 pt-3.5 pb-1.5"}>
          <button
            type="button"
            onClick={onOpenQuickAdd}
            aria-label="Novo evento"
            title={collapsed ? "Novo evento" : undefined}
            className={`pressable inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-sceptre font-medium text-on-sceptre shadow-xs transition-[filter,transform] duration-150 hover-fine:brightness-110 ${
              collapsed ? "mx-auto flex size-11" : "h-10 w-full px-3 text-[13.5px]"
            }`}
          >
            <Plus className="size-4 shrink-0" aria-hidden="true" />
            {!collapsed && <span>Novo evento</span>}
          </button>
        </div>
      )}

      {/* Grupos de navegação */}
      <nav
        aria-label="Seções do sistema"
        className={`custom-scrollbar flex-1 overflow-y-auto ${
          collapsed ? "space-y-3 px-2 py-3" : "space-y-4 px-3 py-3"
        }`}
      >
        {nav.sections.map((section, idx) => (
          <div key={section.id}>
            {!collapsed ? (
              <p className="mb-1.5 px-2.5 text-[10.5px] font-semibold uppercase tracking-[0.18em] text-soil/75">
                {section.title}
              </p>
            ) : (
              idx > 0 && <div className="mx-3 mb-2.5 h-px bg-soil/15" aria-hidden="true" />
            )}
            <ul className={collapsed ? "space-y-1.5" : "space-y-1"}>
              {section.items.map((item) => (
                <li key={item.id}>
                  <SidebarLink item={item} collapsed={collapsed} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      {/* Rodapé: Ajustes, Tema, Conta */}
      <div
        className={`shrink-0 border-t border-soil/15 ${
          collapsed ? "flex flex-col items-center gap-2 px-2 py-3" : "space-y-2 p-3"
        }`}
      >
        <SidebarLink item={nav.settingsItem} collapsed={collapsed} />

        <ThemeSelector
          compact={collapsed}
          side="right"
          align="end"
          className={collapsed ? "mx-auto" : "w-full"}
        />

        {user && (
          <AccountMenu
            user={user}
            expanded={!collapsed}
            side="right"
            align="end"
          />
        )}
      </div>
    </aside>
  );
}

function SidebarLink({ item, collapsed }: { item: NavItem; collapsed: boolean }) {
  const Icon = item.icon;
  const badge = item.badge;

  if (collapsed) {
    return (
      <Link
        href={item.href}
        aria-current={item.active ? "page" : undefined}
        aria-label={badge ? `${item.label}, ${badge.label}` : item.label}
        title={badge ? `${item.label} (${badge.label})` : item.label}
        className={`pressable relative mx-auto flex size-11 items-center justify-center rounded-xl transition-colors duration-150 ${
          item.active
            ? "bg-sceptre text-on-sceptre shadow-xs"
            : "text-ink/80 hover-fine:bg-soil/10 hover-fine:text-ink"
        }`}
      >
        <Icon className="size-[19px] shrink-0" aria-hidden={true} />
        {badge && <RailBadge badge={badge} active={item.active} />}
      </Link>
    );
  }

  return (
    <Link
      href={item.href}
      aria-current={item.active ? "page" : undefined}
      className={`pressable flex h-10 w-full items-center gap-2.5 rounded-xl px-2.5 text-[13.5px] font-medium transition-colors duration-150 ${
        item.active
          ? "bg-sceptre text-on-sceptre shadow-2xs"
          : "text-ink/85 hover-fine:bg-soil/10 hover-fine:text-ink"
      }`}
    >
      <Icon
        className={`size-[18px] shrink-0 ${item.active ? "text-on-sceptre" : "text-soil"}`}
        aria-hidden={true}
      />
      <span className="min-w-0 flex-1 truncate">{item.label}</span>
      {badge && <InlineBadge badge={badge} active={item.active} />}
    </Link>
  );
}

function InlineBadge({ badge, active }: { badge: NavBadge; active: boolean }) {
  if (badge.dot) {
    return (
      <span
        title={badge.label}
        className={`size-2.5 shrink-0 rounded-full ${
          badge.tone === "danger" ? "bg-danger" : "bg-accent"
        } ${active ? "ring-2 ring-on-sceptre/60" : ""}`}
      >
        <span className="sr-only">{badge.label}</span>
      </span>
    );
  }
  const colorClass = active
    ? "bg-on-sceptre/20 text-on-sceptre"
    : badge.tone === "accent"
      ? "bg-accent text-paper"
      : "bg-cerulean text-ink border border-sceptre/25";

  return (
    <span
      title={badge.label}
      className={`inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 text-[11px] leading-none font-semibold tabular-nums ${colorClass}`}
    >
      <span className="sr-only">{badge.label}</span>
      <span aria-hidden="true">{formatBadgeCount(badge.count ?? 0)}</span>
    </span>
  );
}

function RailBadge({ badge, active }: { badge: NavBadge; active: boolean }) {
  if (badge.dot) {
    return (
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-1.5 right-1.5 z-20 size-2.5 rounded-full ring-2 ${
          active ? "ring-sceptre" : "ring-paper"
        } ${badge.tone === "danger" ? "bg-danger" : "bg-accent"}`}
      />
    );
  }
  const colorClass =
    badge.tone === "accent"
      ? "bg-accent text-paper"
      : active
        ? "bg-on-sceptre text-sceptre"
        : "bg-sceptre text-on-sceptre";

  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute top-0.5 right-0.5 z-20 inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9.5px] leading-none font-bold tabular-nums ring-2 ${
        active ? "ring-sceptre" : "ring-paper"
      } ${colorClass}`}
    >
      {badge.count && badge.count > 9 ? "9+" : badge.count}
    </span>
  );
}

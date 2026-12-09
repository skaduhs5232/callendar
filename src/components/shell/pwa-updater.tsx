"use client";

import { useEffect } from "react";
import { toast } from "sonner";

const CHECK_EVERY_MS = 30 * 60 * 1000;

/** Há algo que o usuário perderia com um reload agora? */
function isBusy(): boolean {
  const el = document.activeElement as HTMLElement | null;
  const editing =
    !!el &&
    (el.tagName === "INPUT" ||
      el.tagName === "TEXTAREA" ||
      el.tagName === "SELECT" ||
      el.isContentEditable);
  const dialogOpen = !!document.querySelector('[role="dialog"], [role="alertdialog"]');
  const dragging = document.body.classList.contains("is-dragging");
  return editing || dialogOpen || dragging;
}

/**
 * Mantém o PWA atualizado sozinho:
 * - registra o service worker e pede atualização ao voltar para o app e a cada 30 min;
 * - quando um SW novo assume (novo deploy), recarrega a página assim que for seguro
 *   (app em segundo plano ou sem edição/diálogo abertos).
 */
export function PwaUpdater() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const sw = navigator.serviceWorker;

    let registration: ServiceWorkerRegistration | undefined;
    let hadController = Boolean(sw.controller);
    let pendingReload = false;
    let reloading = false;

    const reload = () => {
      if (reloading) return;
      reloading = true;
      window.location.reload();
    };

    const tryReload = () => {
      if (!pendingReload) return;
      if (document.visibilityState === "hidden" || !isBusy()) reload();
    };

    const checkForUpdate = () => {
      if (!navigator.onLine) return;
      registration?.update().catch(() => undefined);
    };

    const onControllerChange = () => {
      // Primeira instalação: o SW apenas assumiu a página, não há versão nova.
      if (!hadController) {
        hadController = true;
        return;
      }
      pendingReload = true;
      tryReload();
      if (!reloading) {
        toast("Nova versão do app disponível", {
          description: "Será aplicada assim que você terminar o que está fazendo.",
          duration: 10_000,
          action: { label: "Atualizar agora", onClick: reload },
        });
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === "hidden") tryReload();
      else checkForUpdate();
    };

    sw.addEventListener("controllerchange", onControllerChange);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("focus", checkForUpdate);
    window.addEventListener("online", checkForUpdate);
    // Depois de fechar um diálogo ou sair de um campo, aplica a atualização pendente.
    const onFocusOut = () => window.setTimeout(tryReload, 1500);
    document.addEventListener("focusout", onFocusOut);
    const interval = window.setInterval(() => {
      checkForUpdate();
      tryReload();
    }, CHECK_EVERY_MS);

    sw.register("/sw.js", { scope: "/", updateViaCache: "none" })
      .then((reg) => {
        registration = reg;
        checkForUpdate();
      })
      .catch(() => undefined);

    return () => {
      sw.removeEventListener("controllerchange", onControllerChange);
      document.removeEventListener("visibilitychange", onVisibility);
      document.removeEventListener("focusout", onFocusOut);
      window.removeEventListener("focus", checkForUpdate);
      window.removeEventListener("online", checkForUpdate);
      window.clearInterval(interval);
    };
  }, []);

  return null;
}

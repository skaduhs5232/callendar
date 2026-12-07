"use client";

import { useCallback } from "react";
import { toast } from "sonner";
import type { User } from "firebase/auth";
import type { Activity } from "./activities";
import type { DateKey } from "./dates";
import {
  CalendarAuthError,
  connectGoogleCalendar,
  pullEvents,
  pushActivity,
} from "./google-calendar";
import type { UserSettings } from "./settings";

export function useCalendarActions(user: User, settings: UserSettings) {
  const withAuth = useCallback(
    async (label: string, run: () => Promise<string>) => {
      const id = toast.loading(label);
      try {
        toast.success(await run(), { id });
      } catch (error) {
        if (error instanceof CalendarAuthError) {
          toast.error("Conexão com o Google Calendar expirou.", {
            id,
            action: {
              label: "Reconectar",
              onClick: () =>
                connectGoogleCalendar(user)
                  .then(() => toast.success("Google Calendar reconectado. Tente de novo."))
                  .catch(() => toast.error("Não foi possível reconectar.")),
            },
          });
        } else {
          toast.error(error instanceof Error ? error.message : "Falha ao sincronizar.", { id });
        }
      }
    },
    [user],
  );

  const pull = useCallback(
    (start: DateKey, end: DateKey) =>
      withAuth("Buscando eventos no Google Calendar…", async () => {
        const count = await pullEvents(user.uid, settings.googleCalendarId, start, end);
        return count === 0
          ? "Nenhum evento novo para importar."
          : `${count} ${count === 1 ? "evento importado" : "eventos importados"}.`;
      }),
    [withAuth, user.uid, settings.googleCalendarId],
  );

  const push = useCallback(
    (activity: Activity) =>
      withAuth("Enviando ao Google Calendar…", async () => {
        await pushActivity(user.uid, settings.googleCalendarId, activity);
        return activity.googleEventId ? "Evento atualizado no Google." : "Atividade enviada ao Google.";
      }),
    [withAuth, user.uid, settings.googleCalendarId],
  );

  return { enabled: settings.googleCalendarEnabled, pull, push };
}

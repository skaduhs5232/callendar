import { AdminNotConfiguredError, adminDb, sendToUser } from "@/lib/firebase-admin";

const BATCH_LIMIT = 200;
const DAY_MS = 24 * 60 * 60 * 1000;

function dayUrl(date: string) {
  const [y, m] = date.split("-");
  return `/month/${y}/${Number(m)}?dia=${date}`;
}

/** Próximo disparo de um lembrete recorrente, sempre no futuro. */
function nextRepeat(from: number, repeat: unknown, now: number): number | null {
  if (repeat === "yearly") {
    const origin = new Date(from);
    let years = 1;
    let next: Date;
    do {
      next = new Date(origin);
      next.setUTCFullYear(origin.getUTCFullYear() + years++);
    } while (next.getTime() <= now);
    return next.getTime();
  }
  if (repeat !== "daily" && repeat !== "weekly") return null;
  const step = (repeat === "daily" ? 1 : 7) * DAY_MS;
  // Passo em ms (UTC): em mudanças de horário de verão pode variar 1h; aceitável aqui.
  const skips = Math.floor((now - from) / step) + 1;
  return from + Math.max(1, skips) * step;
}

type ReminderDoc = {
  uid: string;
  title: string;
  remindAt: number;
  kind?: "memo";
  memoId?: string;
  date?: string | null;
  repeat?: string;
  /** Lembretes diários/semanais com dia param depois deste instante. */
  until?: number | null;
};

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Não autorizado." }, { status: 401 });
  }

  try {
    const db = adminDb();
    const now = Date.now();
    const due = await db
      .collection("reminders")
      .where("remindAt", "<=", now)
      .limit(BATCH_LIMIT)
      .get();

    let delivered = 0;
    for (const doc of due.docs) {
      const data = doc.data() as ReminderDoc;
      const isMemo = data.kind === "memo";
      delivered += await sendToUser(data.uid, {
        title: isMemo ? "Lembrete" : "Lembrete do dia",
        body: data.title,
        url: !data.date || (isMemo && data.repeat === "yearly") ? "/" : dayUrl(data.date),
        tag: isMemo ? `memo-${data.memoId ?? doc.id}` : `reminder-${doc.id}`,
      }).catch(() => 0);

      const next = isMemo ? nextRepeat(data.remindAt, data.repeat, now) : null;
      if (next && (!data.until || next <= data.until)) await doc.ref.update({ remindAt: next });
      else await doc.ref.delete();
    }

    return Response.json({ processed: due.size, delivered });
  } catch (error) {
    if (error instanceof AdminNotConfiguredError) {
      return Response.json({ error: error.message }, { status: 503 });
    }
    throw error;
  }
}

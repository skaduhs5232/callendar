import { AdminNotConfiguredError, adminDb, sendToUser } from "@/lib/firebase-admin";

const BATCH_LIMIT = 200;

function dayUrl(date: string) {
  const [y, m] = date.split("-");
  return `/month/${y}/${Number(m)}?dia=${date}`;
}

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Não autorizado." }, { status: 401 });
  }

  try {
    const db = adminDb();
    const due = await db
      .collection("reminders")
      .where("remindAt", "<=", Date.now())
      .limit(BATCH_LIMIT)
      .get();

    let delivered = 0;
    for (const doc of due.docs) {
      const { uid, title, date } = doc.data() as { uid: string; title: string; date: string };
      delivered += await sendToUser(uid, {
        title: "Lembrete do dia",
        body: title,
        url: dayUrl(date),
        tag: `reminder-${doc.id}`,
      }).catch(() => 0);
      await doc.ref.delete();
    }

    return Response.json({ processed: due.size, delivered });
  } catch (error) {
    if (error instanceof AdminNotConfiguredError) {
      return Response.json({ error: error.message }, { status: 503 });
    }
    throw error;
  }
}

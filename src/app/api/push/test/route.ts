import { AdminNotConfiguredError, adminAuth, sendToUser } from "@/lib/firebase-admin";

export async function POST(request: Request) {
  const idToken = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!idToken) return Response.json({ error: "Não autenticado." }, { status: 401 });

  try {
    const { uid } = await adminAuth().verifyIdToken(idToken);
    const sent = await sendToUser(uid, {
      title: "Tudo pronto",
      body: "As notificações do Calendário estão funcionando neste dispositivo.",
      url: "/",
      tag: "test",
    });
    if (sent === 0) {
      return Response.json({ error: "Nenhum dispositivo registrado para notificações." }, { status: 404 });
    }
    return Response.json({ sent });
  } catch (error) {
    if (error instanceof AdminNotConfiguredError) {
      return Response.json({ error: error.message }, { status: 503 });
    }
    return Response.json({ error: "Não foi possível enviar a notificação." }, { status: 500 });
  }
}

import "server-only";
import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";

export class AdminNotConfiguredError extends Error {
  constructor() {
    super(
      "Firebase Admin não configurado. Defina FIREBASE_ADMIN_CLIENT_EMAIL e FIREBASE_ADMIN_PRIVATE_KEY.",
    );
  }
}

function adminApp(): App {
  const existing = getApps()[0];
  if (existing) return existing;
  const projectId = process.env.FIREBASE_ADMIN_PROJECT_ID ?? process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY?.replace(/\\n/g, "\n");
  if (!projectId || !clientEmail || !privateKey) throw new AdminNotConfiguredError();
  return initializeApp({ credential: cert({ projectId, clientEmail, privateKey }) });
}

export const adminAuth = () => getAuth(adminApp());
export const adminDb = () => getFirestore(adminApp());
export const adminMessaging = () => getMessaging(adminApp());

const INVALID_TOKEN_CODES = new Set([
  "messaging/registration-token-not-registered",
  "messaging/invalid-registration-token",
  "messaging/invalid-argument",
]);

export async function sendToUser(
  uid: string,
  data: { title: string; body: string; url: string; tag?: string },
): Promise<number> {
  const db = adminDb();
  const userRef = db.collection("users").doc(uid);
  const snap = await userRef.get();
  const tokens: string[] = snap.get("settings.fcmTokens") ?? [];
  if (tokens.length === 0) return 0;

  const result = await adminMessaging().sendEachForMulticast({
    tokens,
    data: { ...data, tag: data.tag ?? "" },
    webpush: { headers: { Urgency: "high", TTL: "3600" } },
  });

  const stale = result.responses
    .map((r, i) => (!r.success && r.error && INVALID_TOKEN_CODES.has(r.error.code) ? tokens[i] : null))
    .filter((t): t is string => t !== null);
  if (stale.length) {
    const { FieldValue } = await import("firebase-admin/firestore");
    await userRef.set({ settings: { fcmTokens: FieldValue.arrayRemove(...stale) } }, { merge: true });
  }
  return result.successCount;
}

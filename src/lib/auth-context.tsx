"use client";

import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile,
  type User,
} from "firebase/auth";
import { createContext, use, useEffect, useMemo, useState, type ReactNode } from "react";
import { auth, isFirebaseConfigured } from "./firebase";
import { clearCalendarToken } from "./google-calendar";

type AuthState = {
  user: User | null;
  loading: boolean;
  configured: boolean;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (name: string, email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(isFirebaseConfigured);

  useEffect(() => {
    if (!isFirebaseConfigured) return;
    return onAuthStateChanged(auth(), (next) => {
      setUser(next);
      setLoading(false);
    });
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      user,
      loading,
      configured: isFirebaseConfigured,
      async signInWithEmail(email, password) {
        await signInWithEmailAndPassword(auth(), email, password);
      },
      async signUpWithEmail(name, email, password) {
        const cred = await createUserWithEmailAndPassword(auth(), email, password);
        if (name.trim()) await updateProfile(cred.user, { displayName: name.trim() });
      },
      async signInWithGoogle() {
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ prompt: "select_account" });
        await signInWithPopup(auth(), provider);
      },
      async resetPassword(email) {
        await sendPasswordResetEmail(auth(), email);
      },
      async signOut() {
        if (user) clearCalendarToken(user.uid);
        await firebaseSignOut(auth());
      },
    }),
    [user, loading],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth(): AuthState {
  const ctx = use(AuthContext);
  if (!ctx) throw new Error("useAuth precisa estar dentro de <AuthProvider>");
  return ctx;
}

const AUTH_ERRORS: Record<string, string> = {
  "auth/invalid-credential": "Email ou senha incorretos.",
  "auth/invalid-email": "Esse email não parece válido.",
  "auth/user-not-found": "Não encontramos uma conta com esse email.",
  "auth/wrong-password": "Email ou senha incorretos.",
  "auth/email-already-in-use": "Já existe uma conta com esse email. Tente entrar.",
  "auth/weak-password": "Use uma senha com pelo menos 6 caracteres.",
  "auth/too-many-requests": "Muitas tentativas. Aguarde alguns minutos e tente de novo.",
  "auth/popup-closed-by-user": "A janela do Google foi fechada antes de concluir.",
  "auth/popup-blocked": "O navegador bloqueou a janela do Google. Permita pop-ups e tente de novo.",
  "auth/network-request-failed": "Sem conexão. Verifique sua internet.",
  "auth/operation-not-allowed": "Esse método de login não está habilitado no Firebase.",
  "auth/unauthorized-domain": "Este domínio não está autorizado no Firebase Authentication. Adicione-o em Authentication → Settings → Authorized domains.",
  "auth/cancelled-popup-request": "Já existe uma janela de login aberta.",
  "auth/invalid-api-key": "A chave de API do Firebase é inválida neste ambiente.",
};

export function authErrorMessage(error: unknown): string {
  const code = (error as { code?: string })?.code;
  if (code && AUTH_ERRORS[code]) return AUTH_ERRORS[code];
  if (code?.startsWith("auth/requests-from-referer")) {
    return "A chave de API do Firebase está restrita e bloqueia este domínio (Google Cloud → Credenciais).";
  }
  // Mostra o código para facilitar o diagnóstico em produção.
  return code ? `Algo deu errado (${code}). Tente novamente.` : "Algo deu errado. Tente novamente.";
}

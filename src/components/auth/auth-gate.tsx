"use client";

import { useRouter } from "next/navigation";
import { use, useEffect, type ReactNode } from "react";
import { browser } from "react-dom";
import { useAuth } from "@/lib/auth-context";
import { useSettings } from "@/lib/settings";
import { useTheme } from "@/lib/theme-context";
import { PageSkeleton } from "@/components/shell/shell-skeleton";

export function AuthGate({ children }: { children: ReactNode }) {
  use(browser("A área do calendário depende da sessão do Firebase."));
  const { user, loading } = useAuth();
  const router = useRouter();
  const { settings } = useSettings(user?.uid);
  const { syncFromSettings } = useTheme();

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  useEffect(() => {
    if (settings.theme) syncFromSettings(settings.theme);
  }, [settings.theme, syncFromSettings]);

  if (loading || !user) return <PageSkeleton />;

  return <>{children}</>;
}

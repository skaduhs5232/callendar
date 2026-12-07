"use client";

import { useRouter } from "next/navigation";
import { use, useEffect } from "react";
import { browser } from "react-dom";
import { useAuth } from "@/lib/auth-context";

export function RootRedirect() {
  use(browser("O destino depende da sessão do Firebase."));
  const { user, loading, configured } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    const now = new Date();
    router.replace(
      user && configured ? `/month/${now.getFullYear()}/${now.getMonth() + 1}` : "/login",
    );
  }, [loading, user, configured, router]);

  return null;
}

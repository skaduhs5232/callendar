import type { Metadata, Viewport } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import { Toaster } from "sonner";
import { PwaUpdater } from "@/components/shell/pwa-updater";
import { AuthProvider } from "@/lib/auth-context";
import { ThemeProvider } from "@/lib/theme-context";
import { DEFAULT_THEME_ID, THEME_STORAGE_KEY } from "@/lib/themes";
import "./globals.css";

const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
  style: ["normal", "italic"],
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Calendário — planejamento editorial de atividades",
    template: "%s · Calendário",
  },
  description:
    "Um painel visual de planejamento: veja o ano inteiro pelos destaques e cada dia em detalhe.",
  applicationName: "Calendário",
  appleWebApp: { capable: true, title: "Calendário", statusBarStyle: "default" },
  icons: { icon: "/icon-192.png", apple: "/icon-192.png" },
};

export const viewport: Viewport = {
  themeColor: "#f0fdfa",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

const THEME_INIT_SCRIPT = `(function(){try{var k=${JSON.stringify(THEME_STORAGE_KEY)};var t=localStorage.getItem(k);var valid=["aurora","editorial","sakura","oceano","floresta","lavanda","noite"];var id=valid.indexOf(t)!==-1?t:${JSON.stringify(DEFAULT_THEME_ID)};document.documentElement.dataset.theme=id;document.documentElement.style.colorScheme=id==="noite"?"dark":"light";}catch(e){}})();`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pt-BR"
      data-theme={DEFAULT_THEME_ID}
      suppressHydrationWarning
      className={`${playfair.variable} ${inter.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body suppressHydrationWarning className="min-h-full flex flex-col">
        <ThemeProvider>
          <AuthProvider>{children}</AuthProvider>
          <PwaUpdater />
        </ThemeProvider>
        <Toaster
          position="bottom-center"
          offset={{ bottom: "max(24px, calc(env(safe-area-inset-bottom) + 12px))" }}
          mobileOffset={{ bottom: "max(76px, calc(env(safe-area-inset-bottom) + 68px))" }}
          toastOptions={{
            style: {
              background: "var(--color-surface-elevated)",
              color: "var(--color-ink)",
              border: "1px solid color-mix(in srgb, var(--color-soil) 24%, transparent)",
              borderRadius: "10px",
              boxShadow: "0 14px 34px -10px rgba(0,0,0,0.22)",
              fontFamily: "var(--font-inter)",
            },
            actionButtonStyle: {
              background: "var(--color-sceptre)",
              color: "var(--color-on-sceptre)",
              fontWeight: 600,
            },
          }}
        />
      </body>
    </html>
  );
}

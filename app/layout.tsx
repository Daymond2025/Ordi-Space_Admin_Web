import type { Metadata } from "next";
import localFont from "next/font/local";
import { AuthProvider } from "@/context/AuthContext";
import { EnregistrementServiceWorker } from "@/components/EnregistrementServiceWorker";
import { InviteInstallation } from "@/components/InviteInstallation";
import { NotificationsAdmin } from "@/components/notifications/NotificationsAdmin";
import "./globals.css";
import { SuiviNavigation } from "@/lib/navigation";

// Police par défaut de toutes les plateformes OrdiSpace (Admin/Fournisseur/
// Coordinateur/Livreur/Client) : Roboto, repli Arial puis sans-serif.
const roboto = localFont({
  variable: "--font-roboto",
  src: [
    { path: "./fonts/roboto-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/roboto-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "./fonts/roboto-latin-700-normal.woff2", weight: "700", style: "normal" },
    { path: "./fonts/roboto-latin-900-normal.woff2", weight: "900", style: "normal" },
  ],
  display: "swap",
  fallback: ["Arial", "sans-serif"],
});

const geistMono = localFont({
  variable: "--font-geist-mono",
  src: [
    { path: "./fonts/geist-mono-latin-wght-normal.woff2", weight: "100 900", style: "normal" },
  ],
  display: "swap",
  fallback: ["ui-monospace", "monospace"],
});

export const metadata: Metadata = {
  title: "Ordi'Space Admin - Atlax",
  description: "Espace d'administration Ordi'Space.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${roboto.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-background text-brand-ink">
        <SuiviNavigation />
        <EnregistrementServiceWorker />
        <InviteInstallation nom="Ordi'Space Admin" icone="/icons/icon-192.png" couleur="#1d63e0" />
        <AuthProvider>
          <NotificationsAdmin>{children}</NotificationsAdmin>
        </AuthProvider>
      </body>
    </html>
  );
}

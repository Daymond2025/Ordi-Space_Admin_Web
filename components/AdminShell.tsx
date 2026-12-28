"use client";

import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { peutAccederEspace, useAuth } from "@/context/AuthContext";
import { MenuIcon } from "./icons";
import { PrimarySidebar } from "./PrimarySidebar";
import { SecondarySidebar } from "./SecondarySidebar";
import { Topbar } from "./Topbar";

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { user } = useAuth();
  // Sur mobile, les deux barres latérales s'ouvrent dans un tiroir (bouton ☰).
  const [menuOuvert, setMenuOuvert] = useState(false);
  const [routeVue, setRouteVue] = useState(pathname);
  if (routeVue !== pathname) {
    setRouteVue(pathname);
    setMenuOuvert(false);
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden">
      <div className="hidden h-full shrink-0 md:flex print:hidden">
        <PrimarySidebar />
        <SecondarySidebar />
      </div>
      {menuOuvert ? (
        <div className="fixed inset-0 z-50 flex md:hidden print:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="flex h-full max-w-[92vw] overflow-x-auto bg-white shadow-xl">
            <PrimarySidebar toujoursEtendue />
            <SecondarySidebar />
          </div>
          <button type="button" className="flex-1 bg-black/40" aria-label="Fermer le menu" onClick={() => setMenuOuvert(false)} />
        </div>
      ) : null}
      <div className="flex min-w-0 flex-1 flex-col overflow-y-auto">
        <div className="flex items-center gap-2 px-4 pt-3 md:hidden print:hidden">
          <button
            type="button"
            onClick={() => setMenuOuvert(true)}
            aria-label="Ouvrir le menu"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-brand-line bg-white text-brand-ink"
          >
            <MenuIcon className="h-5 w-5" />
          </button>
        </div>
        <div className="print:hidden">
          <Topbar
            titre={pathname === "/" ? "Tableau de bord général" : undefined}
            rapportHref={pathname !== "/reports" && peutAccederEspace(user, "reports") ? "/reports" : undefined}
          />
        </div>
        <main className="flex-1 px-4 pb-10 md:px-8">{children}</main>
      </div>
    </div>
  );
}

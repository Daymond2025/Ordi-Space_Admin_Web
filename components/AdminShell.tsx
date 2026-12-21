"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { peutAccederEspace, useAuth } from "@/context/AuthContext";
import { PrimarySidebar } from "./PrimarySidebar";
import { SecondarySidebar } from "./SecondarySidebar";
import { Topbar } from "./Topbar";

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { user } = useAuth();

  return (
    <div className="flex h-screen w-screen overflow-hidden">
      <PrimarySidebar />
      <SecondarySidebar />
      <div className="flex flex-1 flex-col overflow-y-auto">
        <Topbar
          titre={pathname === "/" ? "Tableau de bord général" : undefined}
          rapportHref={pathname !== "/reports" && peutAccederEspace(user, "reports") ? "/reports" : undefined}
        />
        <main className="flex-1 px-8 pb-10">{children}</main>
      </div>
    </div>
  );
}

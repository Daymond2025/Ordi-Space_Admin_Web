"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useAuth } from "@/context/AuthContext";
import { useDroitsStock, type DroitsStock, type PageStock } from "@/lib/stock";

/** Affiche la page seulement si le rôle de stock y a droit (menu du cahier des écrans, §0). */
export function GardeStock({ page, children }: { page: PageStock; children: (droits: DroitsStock) => ReactNode }) {
  const { token } = useAuth();
  const droits = useDroitsStock(token);

  if (!droits) return <p className="py-16 text-center text-sm text-brand-muted">Chargement…</p>;
  if (!droits.pages.includes(page)) {
    const premiere = droits.pages[0];
    const liens: Record<string, string> = { produits: "/stock/produits", transferts: "/stock/transferts", sorties: "/stock/sorties", declarations: "/stock/declarations" };
    return (
      <div className="mx-auto mt-16 max-w-md rounded-2xl border border-brand-line bg-white p-8 text-center">
        <p className="text-base font-bold text-brand-ink">Page non accessible avec votre rôle</p>
        <p className="mt-2 text-sm text-brand-muted">Cette page est réservée à d’autres rôles du stock.</p>
        {premiere && liens[premiere] ? (
          <Link href={liens[premiere]} className="mt-4 inline-block text-sm font-semibold text-[color:var(--brand-blue-end)] underline">
            Aller à mes pages
          </Link>
        ) : null}
      </div>
    );
  }
  return <div className="flex flex-col gap-5 pt-2">{children(droits)}</div>;
}

"use client";

import Link from "next/link";
import { useState } from "react";
import { peutAccederEspace, useAuth } from "@/context/AuthContext";
import { GROUPES_NAV, NAV_ITEMS, type GroupeNav, type NavItem } from "@/lib/nav";
import { ChevronRightIcon, SettingsIcon } from "./icons";

const PARAMETRES: NavItem = {
  href: "/settings",
  label: "Paramètres",
  icon: SettingsIcon,
  description: "Administrateurs, accès, réglages",
  couleur: "from-gray-500 to-gray-700",
};

/**
 * « Accès rapide » du tableau de bord : tous les modules auxquels l'admin a accès
 * (lib/nav.ts — un nouveau module y apparaît tout seul), filtrables par groupe,
 * avec le nombre d'éléments qui l'attendent dans chacun.
 */
export function AccesRapide({ badges = {} }: { badges?: Record<string, number> }) {
  const { user } = useAuth();
  const [filtre, setFiltre] = useState<GroupeNav | "tous">("tous");

  const modules = [...NAV_ITEMS.filter((i) => i.href !== "/" && (!i.espace || peutAccederEspace(user, i.espace))), PARAMETRES];
  const groupes = GROUPES_NAV.filter((g) => modules.some((m) => m.groupe === g));
  const affiches = filtre === "tous" ? modules : modules.filter((m) => m.groupe === filtre);

  return (
    <section className="animate-dash-fade-in-up flex flex-col gap-3 rounded-2xl border border-brand-line bg-white p-4 shadow-sm sm:p-5" aria-labelledby="titre-acces-rapide">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="titre-acces-rapide" className="text-sm font-bold text-brand-ink">
            Accès rapide
          </h2>
          <p className="text-xs text-brand-muted">Tous les modules en un clic — la pastille indique ce qui attend une action.</p>
        </div>
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filtrer les modules">
          {(["tous", ...groupes] as const).map((g) => (
            <button
              key={g}
              type="button"
              role="tab"
              aria-selected={filtre === g}
              onClick={() => setFiltre(g)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                filtre === g ? "bg-gradient-brand-blue text-white shadow-sm" : "bg-[#F2F5FA] text-brand-muted hover:text-brand-ink"
              }`}
            >
              {g === "tous" ? "Tous" : g}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2.5 min-[420px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
        {affiches.map((m, i) => {
          const Icone = m.icon;
          const badge = badges[m.href] ?? 0;
          return (
            <Link
              key={m.href}
              href={m.href}
              className="animate-dash-fade-in-up group relative flex items-center gap-3 rounded-xl border border-brand-line bg-white p-3 transition-all duration-200 hover:-translate-y-0.5 hover:border-transparent hover:shadow-lg"
              style={{ animationDelay: `${Math.min(i, 12) * 25}ms` }}
            >
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-sm transition-transform duration-200 group-hover:scale-110 ${m.couleur}`}
              >
                <Icone className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-brand-ink">{m.label}</span>
                <span className="block truncate text-xs text-brand-muted">{m.description}</span>
              </span>
              {badge > 0 ? (
                <span className="shrink-0 rounded-full bg-red-500 px-2 py-0.5 text-[11px] font-bold text-white" aria-label={`${badge} en attente`}>
                  {badge > 99 ? "99+" : badge}
                </span>
              ) : (
                <ChevronRightIcon className="h-4 w-4 shrink-0 text-brand-muted opacity-0 transition-opacity duration-200 group-hover:opacity-100" />
              )}
            </Link>
          );
        })}
      </div>
    </section>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { peutAccederEspace, useAuth } from "@/context/AuthContext";
import { GROUPES_NAV, NAV_ITEMS, type NavItem } from "@/lib/nav";
import { ChevronDownIcon, ChevronLeftIcon, SearchIcon, SettingsIcon } from "./icons";

/**
 * Barre latérale principale — pensée pour accueillir beaucoup de modules :
 * - modules rangés par groupes repliables (Ventes, Réseau, Services, Gestion) ;
 * - recherche de module (raccourci Ctrl/⌘ + K) ;
 * - mode réduit aux icônes (bulle au survol), mémorisé sur cet appareil.
 * Ajouter un module = une ligne dans lib/nav.ts.
 */

const CLE_REDUITE = "admin.barre.reduite";
const CLE_GROUPES = "admin.barre.groupes-fermes";
const abonnes = new Set<() => void>();

function lire<T>(cle: string, defaut: T): T {
  try {
    const v = window.localStorage.getItem(cle);
    return v === null ? defaut : (JSON.parse(v) as T);
  } catch {
    return defaut;
  }
}

function ecrire(cle: string, valeur: unknown) {
  try {
    window.localStorage.setItem(cle, JSON.stringify(valeur));
  } catch {
    // Stockage indisponible (navigation privée) : le réglage vaut pour la session.
  }
  abonnes.forEach((f) => f());
}

/** Préférence mémorisée (localStorage), lue sans effet ni décalage d'hydratation. */
function usePreference<T>(cle: string, defaut: T): [T, (v: T) => void] {
  const brut = useSyncExternalStore(
    (f) => {
      abonnes.add(f);
      return () => abonnes.delete(f);
    },
    () => {
      try {
        return window.localStorage.getItem(cle);
      } catch {
        return null;
      }
    },
    () => null,
  );
  const valeur = brut === null ? defaut : lire<T>(cle, defaut);
  return [valeur, (v: T) => ecrire(cle, v)];
}

function sansAccents(texte: string) {
  return texte.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

type Bulle = { label: string; top: number } | null;

function LienModule({
  item,
  actif,
  reduite,
  onSurvol,
}: {
  item: NavItem;
  actif: boolean;
  reduite: boolean;
  onSurvol: (b: Bulle) => void;
}) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-label={item.label}
      aria-current={actif ? "page" : undefined}
      onMouseEnter={(e) => reduite && onSurvol({ label: item.label, top: e.currentTarget.getBoundingClientRect().top + 18 })}
      onMouseLeave={() => onSurvol(null)}
      onFocus={(e) => reduite && onSurvol({ label: item.label, top: e.currentTarget.getBoundingClientRect().top + 18 })}
      onBlur={() => onSurvol(null)}
      className={`group relative flex items-center gap-3 rounded-xl text-[13px] font-medium transition-all duration-200 ${
        reduite ? "h-10 w-10 justify-center" : "h-9 px-2"
      } ${actif ? "bg-blue-50 text-[color:var(--brand-blue-end)]" : "text-brand-muted hover:bg-brand-line/60 hover:text-brand-ink"}`}
    >
      {actif && !reduite ? <span className="absolute -left-3 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-[color:var(--brand-blue-end)]" /> : null}
      <span
        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-all duration-200 ${
          actif ? `bg-gradient-to-br ${item.couleur} text-white shadow-sm` : "group-hover:scale-105"
        }`}
      >
        <Icon className="h-[18px] w-[18px]" />
      </span>
      {reduite ? null : <span className="truncate">{item.label}</span>}
    </Link>
  );
}

export function PrimarySidebar({ toujoursEtendue = false }: { toujoursEtendue?: boolean }) {
  const pathname = usePathname();
  const { user } = useAuth();
  const [reduitePref, setReduite] = usePreference<boolean>(CLE_REDUITE, false);
  const [groupesFermes, setGroupesFermes] = usePreference<string[]>(CLE_GROUPES, []);
  const [recherche, setRecherche] = useState("");
  const [bulle, setBulle] = useState<Bulle>(null);
  const champ = useRef<HTMLInputElement>(null);
  const reduite = reduitePref && !toujoursEtendue;

  const estActif = (href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/"));
  const visibles = NAV_ITEMS.filter((item) => !item.espace || peutAccederEspace(user, item.espace));
  const q = sansAccents(recherche.trim());
  const trouves = q ? visibles.filter((i) => sansAccents(`${i.label} ${i.description}`).includes(q)) : null;
  const enTete = visibles.filter((i) => !i.groupe);

  // Ctrl/⌘ + K : ouvre la barre si besoin et place le curseur dans la recherche.
  useEffect(() => {
    function touche(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (reduitePref && !toujoursEtendue) ecrire(CLE_REDUITE, false);
        requestAnimationFrame(() => champ.current?.focus());
      }
    }
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  }, [reduitePref, toujoursEtendue]);

  function basculerGroupe(groupe: string) {
    setGroupesFermes(groupesFermes.includes(groupe) ? groupesFermes.filter((g) => g !== groupe) : [...groupesFermes, groupe]);
  }

  const lien = (item: NavItem) => (
    <li key={item.href}>
      <LienModule item={item} actif={estActif(item.href)} reduite={reduite} onSurvol={setBulle} />
    </li>
  );

  return (
    <aside
      className={`relative flex h-full shrink-0 flex-col border-r border-brand-line bg-white transition-[width] duration-300 ${
        reduite ? "w-[68px]" : "w-[228px]"
      }`}
    >
      <div className={`flex items-center pb-4 pt-6 ${reduite ? "justify-center px-2" : "justify-between px-5"}`}>
        {reduite ? (
          <span className="bg-gradient-brand-blue flex h-10 w-10 items-center justify-center rounded-xl text-sm font-extrabold text-white shadow-sm">
            OS
          </span>
        ) : (
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-muted">Admin</p>
            <p className="text-xl font-extrabold text-[color:var(--brand-blue-end)]">Ordi&apos;Space</p>
          </div>
        )}
      </div>

      {reduite ? (
        <button
          type="button"
          onClick={() => {
            setReduite(false);
            requestAnimationFrame(() => champ.current?.focus());
          }}
          aria-label="Rechercher un module"
          className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-xl text-brand-muted hover:bg-brand-line/60"
        >
          <SearchIcon className="h-[18px] w-[18px]" />
        </button>
      ) : (
        <div className="px-3 pb-2">
          <label className="flex h-9 items-center gap-2 rounded-xl border border-brand-line bg-[#F7F9FC] px-2.5 text-brand-muted focus-within:border-[color:var(--brand-blue-end)] focus-within:bg-white">
            <SearchIcon className="h-4 w-4 shrink-0" />
            <input
              ref={champ}
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              onKeyDown={(e) => e.key === "Escape" && setRecherche("")}
              placeholder="Rechercher un module"
              aria-label="Rechercher un module"
              className="min-w-0 flex-1 bg-transparent text-[13px] text-brand-ink outline-none placeholder:text-brand-muted"
            />
            {recherche ? null : <kbd className="rounded border border-brand-line bg-white px-1 text-[10px] font-semibold">Ctrl K</kbd>}
          </label>
        </div>
      )}

      <nav className="min-h-0 flex-1 overflow-y-auto px-3 pb-3 [scrollbar-width:thin]" aria-label="Modules">
        {trouves ? (
          trouves.length > 0 ? (
            <ul className="flex flex-col gap-0.5">{trouves.map(lien)}</ul>
          ) : (
            <p className="px-2 py-3 text-xs text-brand-muted">Aucun module ne correspond.</p>
          )
        ) : (
          <>
            <ul className={`flex flex-col gap-0.5 ${reduite ? "items-center" : ""}`}>{enTete.map(lien)}</ul>
            {GROUPES_NAV.map((groupe) => {
              const items = visibles.filter((i) => i.groupe === groupe);
              if (items.length === 0) return null;
              const contientActif = items.some((i) => estActif(i.href));
              // Un groupe fermé reste ouvert s'il contient la page affichée.
              const ouvert = reduite || contientActif || !groupesFermes.includes(groupe);
              return (
                <div key={groupe} className="mt-3">
                  {reduite ? (
                    <div className="mx-auto mb-2 h-px w-8 bg-brand-line" />
                  ) : (
                    <button
                      type="button"
                      onClick={() => basculerGroupe(groupe)}
                      aria-expanded={ouvert}
                      className="flex w-full items-center justify-between rounded-lg px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-brand-muted hover:text-brand-ink"
                    >
                      {groupe}
                      <span className="flex items-center gap-1.5">
                        {!ouvert ? <span className="rounded-full bg-brand-line px-1.5 text-[10px]">{items.length}</span> : null}
                        <ChevronDownIcon className={`h-3.5 w-3.5 transition-transform duration-200 ${ouvert ? "" : "-rotate-90"}`} />
                      </span>
                    </button>
                  )}
                  {ouvert ? <ul className={`mt-0.5 flex flex-col gap-0.5 ${reduite ? "items-center" : ""}`}>{items.map(lien)}</ul> : null}
                </div>
              );
            })}
          </>
        )}
      </nav>

      <div className={`flex border-t border-brand-line py-3 ${reduite ? "flex-col items-center gap-1 px-2" : "items-center gap-1 px-3"}`}>
        <Link
          href="/settings"
          aria-label="Paramètres"
          onMouseEnter={(e) => reduite && setBulle({ label: "Paramètres", top: e.currentTarget.getBoundingClientRect().top + 18 })}
          onMouseLeave={() => setBulle(null)}
          className={`flex items-center gap-3 rounded-xl text-[13px] font-medium transition-colors ${reduite ? "h-10 w-10 justify-center" : "h-9 flex-1 px-2"} ${
            estActif("/settings") ? "bg-blue-50 text-[color:var(--brand-blue-end)]" : "text-brand-muted hover:bg-brand-line/60 hover:text-brand-ink"
          }`}
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center">
            <SettingsIcon className="h-[18px] w-[18px]" />
          </span>
          {reduite ? null : "Paramètres"}
        </Link>
        {toujoursEtendue ? null : (
          <button
            type="button"
            onClick={() => {
              setBulle(null);
              setReduite(!reduite);
            }}
            aria-label={reduite ? "Agrandir la barre" : "Réduire la barre"}
            title={reduite ? "Agrandir la barre" : "Réduire la barre"}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-brand-muted hover:bg-brand-line/60 hover:text-brand-ink"
          >
            <ChevronLeftIcon className={`h-4 w-4 transition-transform duration-300 ${reduite ? "rotate-180" : ""}`} />
          </button>
        )}
      </div>

      {reduite && bulle ? (
        <span
          role="tooltip"
          className="pointer-events-none fixed left-[76px] z-50 -translate-y-1/2 whitespace-nowrap rounded-lg bg-brand-ink px-2.5 py-1.5 text-xs font-semibold text-white shadow-lg"
          style={{ top: bulle.top }}
        >
          {bulle.label}
        </span>
      ) : null}
    </aside>
  );
}

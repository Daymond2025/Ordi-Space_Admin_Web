"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import {
  formaterPrix,
  libelleStatut,
  LIBELLES_GROUPES_RECHERCHE,
  type GroupeRecherche,
  type ReponseRecherche,
} from "@/lib/types";
import { NotificationsBell } from "./NotificationsBell";
import { SearchIcon } from "./icons";

/**
 * Barre du haut, sur tous les écrans : recherche globale (suggestions en
 * direct, Entrée = page de résultats complète, raccourci Ctrl+K ou « / ») et
 * accès aux rapports.
 */
export function Topbar({ titre, rapportHref }: { titre?: string; rapportHref?: string }) {
  const router = useRouter();
  const { token } = useAuth();
  const [recherche, setRecherche] = useState("");
  const [resultats, setResultats] = useState<ReponseRecherche | null>(null);
  const [chargement, setChargement] = useState(false);
  const [ouvert, setOuvert] = useState(false);
  const champ = useRef<HTMLInputElement>(null);
  const zone = useRef<HTMLDivElement>(null);

  // Raccourcis : Ctrl+K (ou Cmd+K) et « / » placent le curseur dans la recherche.
  useEffect(() => {
    function touche(e: KeyboardEvent) {
      const cible = e.target as HTMLElement | null;
      const enSaisie = cible && (cible.tagName === "INPUT" || cible.tagName === "TEXTAREA" || cible.isContentEditable);
      if ((e.key === "k" && (e.ctrlKey || e.metaKey)) || (e.key === "/" && !enSaisie)) {
        e.preventDefault();
        champ.current?.focus();
      }
    }
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  }, []);

  // Fermer les suggestions au clic à l'extérieur.
  useEffect(() => {
    function clic(e: MouseEvent) {
      if (zone.current && !zone.current.contains(e.target as Node)) setOuvert(false);
    }
    document.addEventListener("mousedown", clic);
    return () => document.removeEventListener("mousedown", clic);
  }, []);

  // Suggestions en direct (après une courte pause de frappe).
  useEffect(() => {
    const terme = recherche.trim();
    if (!token || terme.length < 2) return;
    let annule = false;
    const minuterie = setTimeout(() => {
      setChargement(true);
      apiFetch<ReponseRecherche>(`/admin/recherche?q=${encodeURIComponent(terme)}`, { token })
        .then((data) => !annule && setResultats(data))
        .catch(() => !annule && setResultats(null))
        .finally(() => !annule && setChargement(false));
    }, 250);
    return () => {
      annule = true;
      clearTimeout(minuterie);
    };
  }, [recherche, token]);

  function soumettre(e: React.FormEvent) {
    e.preventDefault();
    const terme = recherche.trim();
    if (terme.length < 2) return;
    setOuvert(false);
    router.push(`/recherche?q=${encodeURIComponent(terme)}`);
  }

  function aller(lien: string) {
    setOuvert(false);
    setRecherche("");
    router.push(lien);
  }

  // Les résultats d'un terme trop court (ou effacé) ne sont plus affichés.
  const resultatsAffiches = recherche.trim().length >= 2 ? resultats : null;
  const groupes = resultatsAffiches ? (Object.entries(resultatsAffiches.groupes) as [GroupeRecherche, NonNullable<ReponseRecherche["groupes"][GroupeRecherche]>][]) : [];
  const afficherSuggestions = ouvert && recherche.trim().length >= 2;

  return (
    <header className="flex h-24 shrink-0 items-center gap-6 px-8">
      {titre ? <h1 className="text-3xl font-bold text-brand-ink">{titre}</h1> : <div className="flex-1" />}

      <div className="ml-auto flex items-center gap-3">
        <div ref={zone} className="relative">
          <form onSubmit={soumettre} role="search">
            <input
              ref={champ}
              type="text"
              value={recherche}
              onChange={(e) => {
                setRecherche(e.target.value);
                setOuvert(true);
              }}
              onFocus={() => setOuvert(true)}
              onKeyDown={(e) => e.key === "Escape" && setOuvert(false)}
              placeholder="Commande, client, produit…"
              aria-label="Recherche globale"
              className="h-11 w-80 rounded-full border border-brand-line bg-white pl-4 pr-20 text-sm text-brand-ink placeholder:text-brand-muted focus:border-[color:var(--brand-blue-end)] focus:outline-none"
            />
            {recherche ? null : (
              <kbd className="pointer-events-none absolute right-11 top-1/2 -translate-y-1/2 rounded border border-brand-line bg-brand-line/40 px-1.5 text-[10px] font-semibold text-brand-muted">
                Ctrl K
              </kbd>
            )}
            <button
              type="submit"
              aria-label="Rechercher"
              className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-brand-muted hover:text-brand-ink"
            >
              <SearchIcon className="h-4 w-4" />
            </button>
          </form>

          {afficherSuggestions ? (
            <div className="absolute right-0 top-12 z-50 max-h-[70vh] w-[440px] overflow-y-auto rounded-2xl border border-brand-line bg-white p-2 shadow-xl">
              {chargement && !resultatsAffiches ? <p className="px-3 py-4 text-sm text-brand-muted">Recherche…</p> : null}
              {resultatsAffiches && resultatsAffiches.total === 0 ? (
                <p className="px-3 py-4 text-sm text-brand-muted">Aucun résultat pour « {resultatsAffiches.terme} ».</p>
              ) : null}
              {groupes.map(([groupe, liste]) => (
                <div key={groupe} className="py-1">
                  <p className="px-3 pb-1 pt-2 text-[11px] font-bold uppercase tracking-wide text-brand-muted">{LIBELLES_GROUPES_RECHERCHE[groupe]}</p>
                  {liste.slice(0, 3).map((r) => (
                    <button
                      key={`${groupe}-${r.id}`}
                      type="button"
                      onClick={() => aller(r.lien)}
                      className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left hover:bg-blue-50"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold text-brand-ink">{r.titre}</span>
                        {r.sous_titre ? <span className="block truncate text-xs text-brand-muted">{r.sous_titre}</span> : null}
                      </span>
                      <span className="shrink-0 text-right text-xs text-brand-muted">
                        {r.montant !== null ? <span className="block font-semibold text-brand-ink">{formaterPrix(r.montant)} F</span> : null}
                        {r.statut ? libelleStatut(r.statut) : null}
                      </span>
                    </button>
                  ))}
                </div>
              ))}
              {resultatsAffiches && resultatsAffiches.total > 0 ? (
                <button
                  type="button"
                  onClick={() => aller(`/recherche?q=${encodeURIComponent(recherche.trim())}`)}
                  className="mt-1 w-full rounded-xl bg-brand-line/50 px-3 py-2 text-center text-xs font-semibold text-[color:var(--brand-blue-end)] hover:bg-blue-50"
                >
                  Voir les {resultatsAffiches.total} résultats
                </button>
              ) : null}
            </div>
          ) : null}
        </div>

        {rapportHref ? (
          <Link
            href={rapportHref}
            className="flex h-11 items-center rounded-full border border-brand-line bg-white px-5 text-sm font-medium text-brand-ink hover:border-[color:var(--brand-blue-end)]"
          >
            Rapports
          </Link>
        ) : null}

        <NotificationsBell />
      </div>
    </header>
  );
}

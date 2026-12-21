"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import {
  formaterPrix,
  libelleStatut,
  LIBELLES_GROUPES_RECHERCHE,
  type GroupeRecherche,
  type ReponseRecherche,
} from "@/lib/types";
import { SearchIcon } from "@/components/icons";

/** Résultats complets de la recherche globale (barre du haut → Entrée). */
function ResultatsRecherche({ terme }: { terme: string }) {
  const router = useRouter();
  const { token } = useAuth();
  const [saisie, setSaisie] = useState(terme);
  const [resultats, setResultats] = useState<ReponseRecherche | null>(null);
  const [erreur, setErreur] = useState(false);

  useEffect(() => {
    if (!token || terme.length < 2) return;
    let annule = false;
    apiFetch<ReponseRecherche>(`/admin/recherche?q=${encodeURIComponent(terme)}`, { token })
      .then((data) => !annule && setResultats(data))
      .catch(() => !annule && setErreur(true));
    return () => {
      annule = true;
    };
  }, [terme, token]);

  const groupes = resultats ? (Object.entries(resultats.groupes) as [GroupeRecherche, NonNullable<ReponseRecherche["groupes"][GroupeRecherche]>][]) : [];

  return (
    <div className="flex flex-col gap-6">
      <div className="rounded-3xl border border-brand-line bg-white p-6">
        <h1 className="text-2xl font-extrabold text-brand-ink">Recherche</h1>
        <p className="mt-1 text-sm text-brand-muted">
          Numéro de commande, nom ou téléphone d&apos;un client, produit, commercial, fournisseur, livreur…
        </p>
        <form
          className="relative mt-4 max-w-xl"
          onSubmit={(e) => {
            e.preventDefault();
            if (saisie.trim().length >= 2) router.push(`/recherche?q=${encodeURIComponent(saisie.trim())}`);
          }}
        >
          <SearchIcon className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-muted" />
          <input
            type="search"
            value={saisie}
            onChange={(e) => setSaisie(e.target.value)}
            placeholder="Au moins 2 caractères"
            aria-label="Terme recherché"
            className="h-12 w-full rounded-full border border-brand-line pl-11 pr-4 text-sm focus:border-[color:var(--brand-blue-end)] focus:outline-none"
          />
        </form>
      </div>

      {erreur ? <p className="text-sm text-rose-600">La recherche n&apos;a pas pu aboutir. Réessayez.</p> : null}
      {terme.length < 2 ? <p className="text-sm text-brand-muted">Saisissez au moins 2 caractères.</p> : null}
      {resultats && resultats.total === 0 ? (
        <div className="rounded-2xl border border-dashed border-brand-line bg-white p-10 text-center text-sm text-brand-muted">
          Aucun résultat pour « {resultats.terme} ». Vérifiez l&apos;orthographe ou essayez le numéro de téléphone.
        </div>
      ) : null}

      {resultats && resultats.total > 0 ? (
        <p className="text-sm text-brand-muted">
          {resultats.total} résultat{resultats.total > 1 ? "s" : ""} pour « {resultats.terme} » (6 au plus par rubrique)
        </p>
      ) : null}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {groupes.map(([groupe, liste]) => (
          <section key={groupe} className="rounded-2xl border border-brand-line bg-white p-4">
            <h2 className="mb-2 flex items-center justify-between px-2 text-sm font-bold text-brand-ink">
              {LIBELLES_GROUPES_RECHERCHE[groupe]}
              <span className="rounded-full bg-brand-line/60 px-2 py-0.5 text-[11px] font-semibold text-brand-muted">{liste.length}</span>
            </h2>
            <ul className="flex flex-col">
              {liste.map((r) => (
                <li key={r.id}>
                  <Link href={r.lien} className="flex items-center justify-between gap-3 rounded-xl px-2 py-2.5 hover:bg-blue-50">
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-brand-ink">{r.titre}</span>
                      {r.sous_titre ? <span className="block truncate text-xs text-brand-muted">{r.sous_titre}</span> : null}
                    </span>
                    <span className="shrink-0 text-right text-xs text-brand-muted">
                      {r.montant !== null ? <span className="block font-semibold text-brand-ink">{formaterPrix(r.montant)} F</span> : null}
                      {libelleStatut(r.statut)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}

/** Un nouveau terme remonte le composant (clé) : saisie, résultats et erreur repartent de zéro. */
function RechercheSelonAdresse() {
  const terme = (useSearchParams().get("q") ?? "").trim();
  return <ResultatsRecherche key={terme} terme={terme} />;
}

export default function RecherchePage() {
  return (
    <Suspense fallback={null}>
      <RechercheSelonAdresse />
    </Suspense>
  );
}

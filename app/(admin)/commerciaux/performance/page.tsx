"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import { formaterPrix } from "@/lib/types";
import {
  depuis,
  LIBELLE_CATEGORIE_PERF,
  montantCompact,
  nomCommercial,
  PERIODES_PERFORMANCE,
  pourcentage,
  type CategorieCommercialPerf,
  type LignePerformance,
  type PerformanceCommerciaux,
  type PeriodePerformance,
} from "@/lib/performanceCommerciaux";
import { AnneauScore, Avatar, BadgeStatut, BarreObjectif, couleurScore, Evolution, GraphiqueColonnes, Sparkline } from "@/components/performance/Visuels";
import { ModaleObjectifCommercial, ModaleObjectifsDefaut } from "@/components/performance/ModalesObjectifs";
import { DownloadIcon, PencilIcon, SearchIcon, TrendUpIcon } from "@/components/icons";
import { PointPresence } from "@/components/BadgePresence";

type CleTri =
  | "rang"
  | "score"
  | "ventes"
  | "chiffre_affaires"
  | "taux_conversion"
  | "taux_annulation"
  | "panier_moyen"
  | "nouveaux_clients"
  | "commission"
  | "progression"
  | "evolution_ca";

const COLONNES: { cle: CleTri; label: string; aide: string }[] = [
  { cle: "score", label: "Score", aide: "Score /100 : CA 40 %, ventes 25 %, conversion 20 %, fiabilité (peu d'annulations) 15 %" },
  { cle: "ventes", label: "Ventes", aide: "Commandes confirmées, en préparation, en livraison ou livrées / commandes envoyées" },
  { cle: "chiffre_affaires", label: "CA", aide: "Chiffre d'affaires des ventes de la période" },
  { cle: "progression", label: "Objectif", aide: "Progression vers l'objectif de la période (le trait marque l'attendu à date)" },
  { cle: "evolution_ca", label: "Évolution", aide: "CA comparé à la période précédente de même durée" },
  { cle: "taux_conversion", label: "Conversion", aide: "Ventes ÷ commandes envoyées" },
  { cle: "taux_annulation", label: "Annulation", aide: "Commandes annulées ÷ commandes envoyées" },
  { cle: "panier_moyen", label: "Panier moyen", aide: "CA ÷ ventes" },
  { cle: "nouveaux_clients", label: "Nouveaux clients", aide: "Clients dont la toute première commande tombe dans la période" },
  { cle: "commission", label: "Commission", aide: "Commissions générées par les ventes de la période" },
];

function valeurTri(l: LignePerformance, cle: CleTri): number {
  if (cle === "progression") return l.objectif.progression ?? -1;
  if (cle === "evolution_ca") return l.evolution_ca ?? -Infinity;
  return l[cle] as number;
}

function Carte({ titre, sousTitre, action, children, className = "" }: { titre: string; sousTitre?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-3xl border border-brand-line bg-white p-5 ${className}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-brand-ink">{titre}</h2>
          {sousTitre ? <p className="mt-0.5 text-[11px] text-brand-muted">{sousTitre}</p> : null}
        </div>
        {action}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Kpi({ label, valeur, detail, evolution, accent }: { label: string; valeur: string; detail?: string; evolution?: number | null; accent: string }) {
  return (
    <div className="relative overflow-hidden rounded-3xl border border-brand-line bg-white p-5">
      <span className="absolute inset-x-0 top-0 h-1" style={{ background: accent }} />
      <p className="text-[11px] font-semibold uppercase tracking-wide text-brand-muted">{label}</p>
      <p className="mt-2 text-2xl font-black text-brand-ink">{valeur}</p>
      <div className="mt-1 flex items-center gap-2">
        {evolution !== undefined ? <Evolution valeur={evolution} /> : null}
        {detail ? <span className="text-[11px] text-brand-muted">{detail}</span> : null}
      </div>
    </div>
  );
}

const MEDAILLES = [
  { emoji: "🥇", fond: "from-amber-300 to-yellow-500" },
  { emoji: "🥈", fond: "from-slate-200 to-slate-400" },
  { emoji: "🥉", fond: "from-orange-300 to-amber-600" },
];

/** Exporte le classement affiché en CSV (Excel, séparateur « ; »). */
function exporterCsv(lignes: LignePerformance[], periodeLabel: string) {
  const entetes = [
    "Rang", "Commercial", "Catégorie", "Statut", "Score", "Commandes envoyées", "Ventes", "Livrées", "Annulées", "CA (F)",
    "Panier moyen (F)", "Conversion (%)", "Annulation (%)", "Produits vendus", "Clients servis", "Nouveaux clients",
    "Commission (F)", "Objectif ventes", "Objectif CA (F)", "Progression objectif (%)", "Évolution CA (%)", "Dernière activité",
  ];
  const lignesCsv = lignes.map((l) => [
    l.rang, nomCommercial(l), l.categorie_commercial ? LIBELLE_CATEGORIE_PERF[l.categorie_commercial] : "", l.statut_performance, l.score,
    l.commandes_envoyees, l.ventes, l.livrees, l.annulees, l.chiffre_affaires, l.panier_moyen, Math.round(l.taux_conversion * 100),
    Math.round(l.taux_annulation * 100), l.produits_vendus, l.clients_servis, l.nouveaux_clients, l.commission, l.objectif.ventes ?? "",
    l.objectif.ca ?? "", l.objectif.progression !== null ? Math.round(l.objectif.progression * 100) : "",
    l.evolution_ca !== null ? Math.round(l.evolution_ca * 100) : "", l.derniere_activite ?? "",
  ]);
  const echapper = (v: unknown) => `"${String(v).replace(/"/g, '""')}"`;
  const contenu = "﻿" + [entetes, ...lignesCsv].map((ligne) => ligne.map(echapper).join(";")).join("\r\n");
  const lien = document.createElement("a");
  lien.href = URL.createObjectURL(new Blob([contenu], { type: "text/csv;charset=utf-8" }));
  lien.download = `performance-commerciaux-${periodeLabel.toLowerCase().replace(/\s+/g, "-")}.csv`;
  lien.click();
  URL.revokeObjectURL(lien.href);
}

/**
 * Performance & classements des commerciaux (GET /admin/commerciaux/performance) :
 * KPI de l'équipe, podium, évolution, distinctions, classement complet triable
 * (score, ventes, CA, conversion, objectifs…), commerciaux à féliciter / à
 * accompagner / inactifs, objectifs par défaut et individuels, export CSV.
 */
export default function PerformanceCommerciauxPage() {
  const { token } = useAuth();
  const [periode, setPeriode] = useState<PeriodePerformance>("mois");
  const [categorie, setCategorie] = useState<"" | CategorieCommercialPerf>("");
  const [donnees, setDonnees] = useState<PerformanceCommerciaux | null>(null);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState(false);
  const [tri, setTri] = useState<{ cle: CleTri; sens: "asc" | "desc" }>({ cle: "rang", sens: "asc" });
  const [recherche, setRecherche] = useState("");
  const [vueGraphique, setVueGraphique] = useState<"ca" | "ventes">("ca");
  const [modaleDefaut, setModaleDefaut] = useState(false);
  const [modaleCommercial, setModaleCommercial] = useState<LignePerformance | null>(null);

  const charger = useCallback(() => {
    if (!token) return;
    const params = new URLSearchParams({ periode });
    if (categorie) params.set("categorie", categorie);
    apiFetch<PerformanceCommerciaux>(`/admin/commerciaux/performance?${params}`, { token })
      .then((d) => {
        setDonnees(d);
        setErreur(false);
      })
      .catch(() => setErreur(true))
      .finally(() => setChargement(false));
  }, [token, periode, categorie]);

  useEffect(charger, [charger]);

  // L'indicateur de chargement s'allume au geste (changement de filtre ou rechargement).
  function changerPeriode(p: PeriodePerformance) {
    if (p === periode) return;
    setChargement(true);
    setPeriode(p);
  }

  function changerCategorie(c: "" | CategorieCommercialPerf) {
    if (c === categorie) return;
    setChargement(true);
    setCategorie(c);
  }

  function recharger() {
    setChargement(true);
    charger();
  }

  const libellePeriode = PERIODES_PERFORMANCE.find((p) => p.id === periode)?.label ?? "";

  const classementAffiche = useMemo(() => {
    if (!donnees) return [];
    const terme = recherche.trim().toLowerCase();
    const filtres = donnees.classement.filter((l) => !terme || nomCommercial(l).toLowerCase().includes(terme) || (l.telephone ?? "").includes(terme));
    return [...filtres].sort((a, b) => {
      const ecart = valeurTri(a, tri.cle) - valeurTri(b, tri.cle);
      return tri.sens === "asc" ? ecart : -ecart;
    });
  }, [donnees, recherche, tri]);

  const distinctions = useMemo(() => {
    if (!donnees) return [];
    const actifs = donnees.classement.filter((l) => l.commandes_envoyees > 0);
    const meilleur = (filtre: (l: LignePerformance) => boolean, valeur: (l: LignePerformance) => number) =>
      actifs.filter(filtre).sort((a, b) => valeur(b) - valeur(a))[0];
    return [
      { titre: "Meilleur vendeur", emoji: "🏆", ligne: meilleur((l) => l.chiffre_affaires > 0, (l) => l.chiffre_affaires), valeur: (l: LignePerformance) => `${formaterPrix(l.chiffre_affaires)} F de CA` },
      { titre: "Meilleure conversion", emoji: "🎯", ligne: meilleur((l) => l.commandes_envoyees >= 3, (l) => l.taux_conversion), valeur: (l: LignePerformance) => `${pourcentage(l.taux_conversion)} de ses commandes abouties` },
      { titre: "Plus forte progression", emoji: "🚀", ligne: meilleur((l) => l.evolution_ca !== null && l.evolution_ca > 0, (l) => l.evolution_ca ?? 0), valeur: (l: LignePerformance) => `CA ${l.evolution_ca !== null ? "+" + pourcentage(l.evolution_ca) : ""} vs période précédente` },
      { titre: "Conquérant", emoji: "🤝", ligne: meilleur((l) => l.nouveaux_clients > 0, (l) => l.nouveaux_clients), valeur: (l: LignePerformance) => `${l.nouveaux_clients} nouveau(x) client(s)` },
      { titre: "Plus régulier", emoji: "⚡", ligne: meilleur((l) => l.jours_actifs > 0, (l) => l.jours_actifs), valeur: (l: LignePerformance) => `Actif ${l.jours_actifs} jour(s) sur la période` },
    ].filter((d) => d.ligne);
  }, [donnees]);

  function trier(cle: CleTri) {
    setTri((t) => (t.cle === cle ? { cle, sens: t.sens === "asc" ? "desc" : "asc" } : { cle, sens: cle === "taux_annulation" ? "asc" : "desc" }));
  }

  if (erreur && !donnees) {
    return (
      <div className="flex flex-col items-center gap-3 py-16 text-center">
        <p className="text-sm text-rose-600">Impossible de charger la performance des commerciaux.</p>
        <button type="button" onClick={recharger} className="rounded-full border border-brand-line px-4 py-2 text-xs font-semibold text-brand-ink">
          Réessayer
        </button>
      </div>
    );
  }

  const e = donnees?.equipe;
  const podium = donnees ? donnees.classement.filter((l) => l.commandes_envoyees > 0).slice(0, 3) : [];
  const aFeliciter = donnees?.classement.filter((l) => l.statut_performance === "objectif_atteint" || l.statut_performance === "performant") ?? [];
  const aAccompagner =
    donnees?.classement
      .filter((l) => l.statut_performance === "sous_performance" || l.statut_performance === "a_surveiller")
      .sort((a, b) => (a.objectif.progression ?? a.score / 100) - (b.objectif.progression ?? b.score / 100)) ?? [];
  const inactifs = donnees?.classement.filter((l) => l.statut_performance === "inactif") ?? [];
  const totalCa = Math.max(1, e?.chiffre_affaires ?? 0);
  const contributions = donnees ? donnees.classement.filter((l) => l.chiffre_affaires > 0).sort((a, b) => b.chiffre_affaires - a.chiffre_affaires) : [];

  return (
    <div className="flex flex-col gap-6">
      {/* ── En-tête ───────────────────────────────────────────────────── */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0b2a6b] via-[#1d63e0] to-[#4fa6fe] p-6 text-white">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/70">Commerciaux</p>
            <h1 className="mt-1 text-2xl font-black">Performance &amp; classements</h1>
            <p className="mt-1 max-w-xl text-sm text-white/80">
              Qui vend le plus, qui progresse, qui atteint ses objectifs et qui a besoin d&apos;être accompagné.
              {donnees ? ` Période : du ${new Date(donnees.periode.debut).toLocaleDateString("fr-FR")} au ${new Date(donnees.periode.fin).toLocaleDateString("fr-FR")}.` : ""}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setModaleDefaut(true)}
              disabled={!donnees}
              className="flex h-10 items-center gap-2 rounded-full bg-white px-4 text-sm font-semibold text-[color:var(--brand-blue-end)] shadow-sm disabled:opacity-50"
            >
              🎯 Objectifs
            </button>
            <button
              type="button"
              onClick={() => exporterCsv(classementAffiche, libellePeriode)}
              disabled={!donnees}
              className="flex h-10 items-center gap-2 rounded-full border border-white/40 bg-white/10 px-4 text-sm font-semibold text-white disabled:opacity-50"
            >
              <DownloadIcon className="h-4 w-4" />
              Export CSV
            </button>
          </div>
        </div>

        <div className="relative mt-5 flex flex-wrap items-center gap-2">
          {PERIODES_PERFORMANCE.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => changerPeriode(p.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${periode === p.id ? "bg-white text-[color:var(--brand-blue-end)] shadow" : "bg-white/10 text-white hover:bg-white/20"}`}
            >
              {p.label}
            </button>
          ))}
          <span className="mx-1 h-5 w-px bg-white/30" />
          {(
            [
              ["", "Tous"],
              ["interne", "Internes"],
              ["independant", "Indépendants"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id || "tous"}
              type="button"
              onClick={() => changerCategorie(id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${categorie === id ? "bg-white text-[color:var(--brand-blue-end)] shadow" : "bg-white/10 text-white hover:bg-white/20"}`}
            >
              {label}
            </button>
          ))}
          {chargement ? <span className="ml-2 h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-label="Chargement" /> : null}
        </div>
      </div>

      {!donnees || !e ? (
        <p className="py-10 text-center text-sm text-brand-muted">Chargement de la performance…</p>
      ) : (
        <div className={`flex flex-col gap-6 transition-opacity ${chargement ? "opacity-60" : ""}`}>
          {/* ── KPI équipe ─────────────────────────────────────────────── */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Kpi label="Chiffre d'affaires" valeur={`${formaterPrix(e.chiffre_affaires)} F`} evolution={e.evolution_ca} detail={e.evolution_ca !== null ? "vs période préc." : undefined} accent="#1d63e0" />
            <Kpi label="Ventes" valeur={String(e.ventes)} detail={`sur ${e.commandes_envoyees} commandes envoyées · ${e.ventes_precedentes} la période préc.`} accent="#0EA5E9" />
            <Kpi label="Taux de conversion" valeur={pourcentage(e.taux_conversion)} detail={`${pourcentage(e.taux_annulation)} d'annulations`} accent="#10B981" />
            <Kpi label="Panier moyen" valeur={`${formaterPrix(Math.round(e.panier_moyen))} F`} detail={`${e.produits_vendus} produits vendus`} accent="#8B5CF6" />
            <Kpi label="Commissions générées" valeur={`${formaterPrix(e.commission)} F`} accent="#F59E0B" />
            <Kpi label="Nouveaux clients" valeur={String(e.nouveaux_clients)} detail="première commande sur la période" accent="#EC4899" />
            <Kpi label="Commerciaux actifs" valeur={`${e.actifs} / ${e.commerciaux}`} detail={`${e.inactifs} sans commande · score moyen ${e.score_moyen}`} accent="#14B8A6" />
            <Kpi
              label="Objectifs atteints"
              valeur={donnees.periode.avec_objectifs ? `${e.objectifs_atteints} / ${e.avec_objectif}` : "—"}
              detail={donnees.periode.avec_objectifs ? `${Math.round(donnees.periode.fraction_ecoulee * 100)} % de la période écoulée` : "Pas d'objectif sur « Depuis le début »"}
              accent="#22C55E"
            />
          </div>

          {/* ── Podium ────────────────────────────────────────────────── */}
          <Carte titre="Podium de la période" sousTitre="Les 3 meilleurs scores de performance — cliquez pour ouvrir la fiche">
            {podium.length === 0 ? (
              <p className="py-10 text-center text-sm text-brand-muted">Aucune commande sur cette période.</p>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3 md:items-end">
                {[podium[1], podium[0], podium[2]].map((l, place) => {
                  if (!l) return <div key={`vide-${place}`} className="hidden md:block" />;
                  const m = MEDAILLES[l.rang - 1];
                  const premier = l.rang === 1;
                  return (
                    <Link
                      key={l.user_id}
                      href={`/commerciaux/${l.user_id}`}
                      className={`group relative flex flex-col items-center overflow-hidden rounded-3xl border p-5 text-center transition hover:-translate-y-1 hover:shadow-xl ${
                        premier ? "border-amber-200 bg-gradient-to-b from-amber-50 to-white md:pb-8" : "border-brand-line bg-gradient-to-b from-[#F5F8FD] to-white"
                      } ${l.rang === 1 ? "md:order-2" : l.rang === 2 ? "md:order-1" : "md:order-3"}`}
                    >
                      <span className={`absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r ${m.fond}`} />
                      <span className={`mb-3 flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br text-xl shadow ${m.fond}`}>{m.emoji}</span>
                      <Avatar ligne={l} taille={premier ? 68 : 56} />
                      <p className="mt-3 text-base font-black text-brand-ink">{nomCommercial(l)}</p>
                      <div className="mt-1">
                        <BadgeStatut statut={l.statut_performance} />
                      </div>
                      <div className="mt-4 flex items-center gap-4">
                        <AnneauScore score={l.score} taille={premier ? 64 : 54} epaisseur={6} />
                        <div className="text-left text-xs">
                          <p className="font-black text-brand-ink">{formaterPrix(l.chiffre_affaires)} F</p>
                          <p className="text-brand-muted">
                            {l.ventes} vente(s) · {pourcentage(l.taux_conversion)} conv.
                          </p>
                          <p className="text-brand-muted">{l.nouveaux_clients} nouveau(x) client(s)</p>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </Carte>

          {/* ── Évolution + contributions ───────────────────────────────── */}
          <div className="grid gap-6 xl:grid-cols-5">
            <Carte
              titre={vueGraphique === "ca" ? "Chiffre d'affaires de l'équipe" : "Ventes de l'équipe"}
              sousTitre={`Par ${donnees.series.granularite} — survolez une barre pour le détail`}
              className="xl:col-span-3"
              action={
                <div className="flex rounded-full bg-[#EEF1F6] p-0.5">
                  {(["ca", "ventes"] as const).map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setVueGraphique(v)}
                      className={`rounded-full px-3 py-1 text-[11px] font-semibold ${vueGraphique === v ? "bg-white text-brand-ink shadow" : "text-brand-muted"}`}
                    >
                      {v === "ca" ? "CA" : "Ventes"}
                    </button>
                  ))}
                </div>
              }
            >
              <GraphiqueColonnes
                points={vueGraphique === "ca" ? donnees.series.ca : donnees.series.ventes}
                couleur={vueGraphique === "ca" ? "#1d63e0" : "#0EA5E9"}
                format={vueGraphique === "ca" ? (v) => `${formaterPrix(v)} F` : (v) => `${v} vente(s)`}
              />
            </Carte>

            <Carte titre="Qui fait le chiffre ?" sousTitre="Part de chaque commercial dans le CA de la période" className="xl:col-span-2">
              {contributions.length === 0 ? (
                <p className="py-6 text-center text-sm text-brand-muted">Aucun chiffre d&apos;affaires sur cette période.</p>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {contributions.slice(0, 7).map((l) => (
                    <div key={l.user_id}>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="truncate font-semibold text-brand-ink">{nomCommercial(l)}</span>
                        <span className="shrink-0 text-brand-muted">
                          {montantCompact(l.chiffre_affaires)} F · <span className="font-bold text-brand-ink">{pourcentage(l.chiffre_affaires / totalCa)}</span>
                        </span>
                      </div>
                      <div className="mt-1 h-2 rounded-full bg-[#EEF1F6]">
                        <div className="h-2 rounded-full bg-gradient-to-r from-[#4fa6fe] to-[#1d63e0] transition-all duration-700" style={{ width: `${(l.chiffre_affaires / totalCa) * 100}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Carte>
          </div>

          {/* ── Distinctions ───────────────────────────────────────────── */}
          <Carte titre="Distinctions" sousTitre="Le meilleur sur chaque critère de la période">
            {distinctions.length === 0 ? (
              <p className="py-6 text-center text-sm text-brand-muted">Pas encore assez d&apos;activité sur cette période.</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
                {distinctions.map((d) => (
                  <Link
                    key={d.titre}
                    href={`/commerciaux/${d.ligne!.user_id}`}
                    className="flex items-start gap-3 rounded-2xl border border-brand-line p-3.5 transition hover:border-[color:var(--brand-blue-end)] hover:bg-blue-50/40"
                  >
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#F5F8FD] text-2xl">{d.emoji}</span>
                    <span className="min-w-0">
                      <span className="block text-[10px] font-bold uppercase tracking-wide text-brand-muted">{d.titre}</span>
                      <span className="block text-sm font-bold leading-tight text-brand-ink">{nomCommercial(d.ligne!)}</span>
                      <span className="mt-0.5 block text-[11px] leading-snug text-brand-muted">{d.valeur(d.ligne!)}</span>
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </Carte>

          {/* ── Classement complet ─────────────────────────────────────── */}
          <Carte
            titre="Classement complet"
            sousTitre="Cliquez sur un en-tête pour trier · le trait gris sur la barre d'objectif marque ce qui est attendu à date"
            action={
              <div className="relative w-64">
                <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-muted" />
                <input
                  value={recherche}
                  onChange={(ev) => setRecherche(ev.target.value)}
                  placeholder="Rechercher un commercial…"
                  className="w-full rounded-full border border-brand-line bg-white py-2 pl-9 pr-3 text-xs text-brand-ink outline-none"
                />
              </div>
            }
          >
            <div className="-mx-5 overflow-x-auto">
              <table className="w-full min-w-[1180px] text-sm">
                <thead>
                  <tr className="border-y border-brand-line bg-[#F7F9FC] text-left text-[10px] font-bold uppercase tracking-wide text-brand-muted">
                    <th className="px-5 py-3">
                      <button type="button" onClick={() => trier("rang")} className="uppercase">
                        # {tri.cle === "rang" ? (tri.sens === "asc" ? "↑" : "↓") : ""}
                      </button>
                    </th>
                    <th className="px-3 py-3">Commercial</th>
                    {COLONNES.map((c) => (
                      <th key={c.cle} className="px-3 py-3" title={c.aide}>
                        <button type="button" onClick={() => trier(c.cle)} className={`uppercase ${tri.cle === c.cle ? "text-[color:var(--brand-blue-end)]" : ""}`}>
                          {c.label} {tri.cle === c.cle ? (tri.sens === "asc" ? "↑" : "↓") : ""}
                        </button>
                      </th>
                    ))}
                    <th className="px-3 py-3">Activité</th>
                    <th className="px-3 py-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-line">
                  {classementAffiche.map((l) => (
                    <tr key={l.user_id} className="transition hover:bg-[#F7F9FC]">
                      <td className="px-5 py-3">
                        <span
                          className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-black ${
                            l.rang === 1 ? "bg-amber-100 text-amber-700" : l.rang === 2 ? "bg-slate-200 text-slate-700" : l.rang === 3 ? "bg-orange-100 text-orange-700" : "bg-[#EEF1F6] text-brand-muted"
                          }`}
                        >
                          {l.rang}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <Link href={`/commerciaux/${l.user_id}`} className="flex items-center gap-2.5">
                          <span className="relative" title={l.en_ligne ? "En ligne" : "Hors ligne"}>
                            <Avatar ligne={l} taille={34} />
                            {l.en_ligne ? (
                              <span className="absolute -bottom-0.5 -right-0.5">
                                <PointPresence enLigne taille={11} />
                              </span>
                            ) : null}
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate font-bold text-brand-ink hover:text-[color:var(--brand-blue-end)]">{nomCommercial(l)}</span>
                            <span className="mt-0.5 flex items-center gap-1.5">
                              <BadgeStatut statut={l.statut_performance} />
                              {l.categorie_commercial ? <span className="text-[10px] text-brand-muted">{LIBELLE_CATEGORIE_PERF[l.categorie_commercial]}</span> : null}
                            </span>
                          </span>
                        </Link>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2">
                          <span className="w-7 text-sm font-black" style={{ color: couleurScore(l.score) }}>
                            {l.score}
                          </span>
                          <span className="h-1.5 w-14 rounded-full bg-[#EEF1F6]">
                            <span className="block h-1.5 rounded-full" style={{ width: `${l.score}%`, background: couleurScore(l.score) }} />
                          </span>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3">
                        <span className="font-bold text-brand-ink">{l.ventes}</span>
                        <span className="text-xs text-brand-muted"> / {l.commandes_envoyees}</span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 font-bold text-brand-ink">{formaterPrix(l.chiffre_affaires)} F</td>
                      <td className="px-3 py-3">
                        <BarreObjectif progression={l.objectif.progression} attendu={l.objectif.attendu_a_date} />
                        {l.objectif.ventes ? (
                          <p className="text-[10px] text-brand-muted">
                            {l.ventes}/{l.objectif.ventes} ventes{l.objectif.personnalise ? " · perso" : ""}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-3 py-3">
                        <Evolution valeur={l.evolution_ca} />
                      </td>
                      <td className="px-3 py-3 font-semibold text-brand-ink">{l.commandes_envoyees ? pourcentage(l.taux_conversion) : "—"}</td>
                      <td className={`px-3 py-3 font-semibold ${l.taux_annulation >= 0.3 ? "text-rose-600" : "text-brand-ink"}`}>{l.commandes_envoyees ? pourcentage(l.taux_annulation) : "—"}</td>
                      <td className="whitespace-nowrap px-3 py-3 text-brand-ink">{l.ventes ? `${formaterPrix(Math.round(l.panier_moyen))} F` : "—"}</td>
                      <td className="px-3 py-3 text-brand-ink">{l.nouveaux_clients}</td>
                      <td className="whitespace-nowrap px-3 py-3 text-brand-ink">{formaterPrix(l.commission)} F</td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2">
                          <Sparkline points={l.tendance} couleur={couleurScore(l.score)} largeur={64} hauteur={22} />
                          <span className="whitespace-nowrap text-[10px] text-brand-muted">{depuis(l.derniere_activite)}</span>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <button
                          type="button"
                          onClick={() => setModaleCommercial(l)}
                          className="flex h-8 w-8 items-center justify-center rounded-full bg-[#EEF1F6] text-brand-ink"
                          title="Définir son objectif"
                          aria-label={`Définir l'objectif de ${nomCommercial(l)}`}
                        >
                          <PencilIcon className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {classementAffiche.length === 0 ? (
                    <tr>
                      <td colSpan={COLONNES.length + 4} className="py-8 text-center text-sm text-brand-muted">
                        Aucun commercial.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </Carte>

          {/* ── À féliciter / à accompagner / inactifs ─────────────────── */}
          <div className="grid gap-6 lg:grid-cols-3">
            <Carte titre="🎉 À féliciter" sousTitre="Objectif atteint ou très bonne performance">
              <ListeSuivi lignes={aFeliciter} vide="Personne pour l'instant sur cette période." rendu={(l) => (l.objectif.progression !== null ? `${pourcentage(l.objectif.progression)} de l'objectif` : `Score ${l.score}`)} />
            </Carte>
            <Carte titre="🧭 À accompagner" sousTitre="En dessous du rythme attendu ou score faible">
              <ListeSuivi
                lignes={aAccompagner}
                vide="Aucun commercial en difficulté."
                rendu={(l) => (l.objectif.progression !== null ? `${pourcentage(l.objectif.progression)} (attendu ${pourcentage(l.objectif.attendu_a_date)})` : `Score ${l.score}`)}
              />
            </Carte>
            <Carte titre="💤 Inactifs sur la période" sousTitre="Aucune commande envoyée">
              <ListeSuivi lignes={inactifs} vide="Tout le monde a été actif." rendu={(l) => (l.derniere_activite ? `Dernière commande : ${depuis(l.derniere_activite).toLowerCase()}` : "Aucune commande à ce jour")} />
            </Carte>
          </div>

          <p className="flex items-center gap-2 text-[11px] text-brand-muted">
            <TrendUpIcon className="h-3.5 w-3.5" />
            Une vente = commande confirmée, en préparation, en livraison ou livrée. Score /100 = CA (40 %) + ventes (25 %) comparés au meilleur de l&apos;équipe, conversion (20 %) et fiabilité (15 %).
            Les objectifs mensuels sont ramenés à la période (semaine, trimestre, année).
          </p>
        </div>
      )}

      {modaleDefaut && donnees && token ? (
        <ModaleObjectifsDefaut
          objectifs={donnees.objectifs_defaut}
          token={token}
          onClose={() => setModaleDefaut(false)}
          onEnregistre={() => {
            setModaleDefaut(false);
            recharger();
          }}
        />
      ) : null}
      {modaleCommercial && token ? (
        <ModaleObjectifCommercial
          ligne={modaleCommercial}
          token={token}
          onClose={() => setModaleCommercial(null)}
          onEnregistre={() => {
            setModaleCommercial(null);
            recharger();
          }}
        />
      ) : null}
    </div>
  );
}

function ListeSuivi({ lignes, vide, rendu }: { lignes: LignePerformance[]; vide: string; rendu: (l: LignePerformance) => string }) {
  if (lignes.length === 0) return <p className="py-4 text-center text-xs text-brand-muted">{vide}</p>;
  return (
    <div className="flex flex-col divide-y divide-brand-line">
      {lignes.slice(0, 8).map((l) => (
        <Link key={l.user_id} href={`/commerciaux/${l.user_id}`} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
          <Avatar ligne={l} taille={30} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold text-brand-ink">{nomCommercial(l)}</span>
            <span className="block truncate text-[11px] text-brand-muted">{rendu(l)}</span>
          </span>
          <BadgeStatut statut={l.statut_performance} />
        </Link>
      ))}
    </div>
  );
}

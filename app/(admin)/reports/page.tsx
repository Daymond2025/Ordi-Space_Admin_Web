"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import { formaterPrix, libelleStatut, type IndicateursRapport, type RapportAdmin } from "@/lib/types";
import { DownloadIcon, HelpCircleIcon, ReportsIcon } from "@/components/icons";
import { PageHero } from "@/components/PageHero";

type IdPeriode = "mois" | "mois_dernier" | "7j" | "30j" | "3mois" | "annee" | "perso";

const PERIODES: { id: IdPeriode; label: string }[] = [
  { id: "7j", label: "7 jours" },
  { id: "30j", label: "30 jours" },
  { id: "mois", label: "Ce mois" },
  { id: "mois_dernier", label: "Mois dernier" },
  { id: "3mois", label: "3 mois" },
  { id: "annee", label: "Cette année" },
  { id: "perso", label: "Personnalisée" },
];

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function bornes(id: IdPeriode): { debut: string; fin: string } {
  const auj = new Date();
  const jour = (n: number) => new Date(auj.getFullYear(), auj.getMonth(), auj.getDate() - n);
  switch (id) {
    case "7j":
      return { debut: iso(jour(6)), fin: iso(auj) };
    case "30j":
      return { debut: iso(jour(29)), fin: iso(auj) };
    case "mois_dernier":
      return { debut: iso(new Date(auj.getFullYear(), auj.getMonth() - 1, 1)), fin: iso(new Date(auj.getFullYear(), auj.getMonth(), 0)) };
    case "3mois":
      return { debut: iso(new Date(auj.getFullYear(), auj.getMonth() - 2, 1)), fin: iso(auj) };
    case "annee":
      return { debut: iso(new Date(auj.getFullYear(), 0, 1)), fin: iso(auj) };
    default:
      return { debut: iso(new Date(auj.getFullYear(), auj.getMonth(), 1)), fin: iso(auj) };
  }
}

const dateCourte = (s: string) => new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(s));
const libellePoint = (date: string, granularite: "jour" | "mois") =>
  granularite === "mois"
    ? new Intl.DateTimeFormat("fr-FR", { month: "short", year: "2-digit" }).format(new Date(`${date}-01`))
    : new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit" }).format(new Date(date));

/** Variation en % par rapport à la période précédente (null si pas de base). */
function variation(actuel: number, precedent: number): number | null {
  if (!precedent) return null;
  return Math.round(((actuel - precedent) / precedent) * 100);
}

function Aide({ texte }: { texte: string }) {
  return (
    <span className="group relative inline-flex" tabIndex={0} aria-label={texte}>
      <HelpCircleIcon className="h-3.5 w-3.5 text-brand-muted" />
      <span className="pointer-events-none absolute left-1/2 top-5 z-30 hidden w-60 -translate-x-1/2 rounded-xl bg-brand-ink px-3 py-2 text-[11px] font-normal normal-case leading-snug text-white shadow-lg group-hover:block group-focus:block">
        {texte}
      </span>
    </span>
  );
}

function CarteIndicateur({
  label,
  valeur,
  aide,
  actuel,
  precedent,
  inverse = false,
}: {
  label: string;
  valeur: string;
  aide: string;
  actuel?: number;
  precedent?: number;
  /** Une hausse est mauvaise (ex. taux d'annulation). */
  inverse?: boolean;
}) {
  const v = actuel !== undefined && precedent !== undefined ? variation(actuel, precedent) : null;
  const bon = v !== null && (inverse ? v < 0 : v > 0);
  const mauvais = v !== null && (inverse ? v > 0 : v < 0);
  return (
    <div className="rounded-2xl border border-brand-line bg-white p-4">
      <p className="flex items-center gap-1.5 text-xs font-semibold text-brand-muted">
        {label} <Aide texte={aide} />
      </p>
      <p className="mt-2 text-2xl font-extrabold text-brand-ink">{valeur}</p>
      {v !== null ? (
        <p className={`mt-1 text-xs font-semibold ${bon ? "text-emerald-600" : mauvais ? "text-rose-600" : "text-brand-muted"}`}>
          {v > 0 ? "▲" : v < 0 ? "▼" : "="} {Math.abs(v)} % vs période précédente
        </p>
      ) : (
        <p className="mt-1 text-xs text-brand-muted">Pas de comparaison possible</p>
      )}
    </div>
  );
}

/** Histogramme une seule série (commandes ou montant) avec infobulle au survol. */
function Evolution({ rapport, mesure }: { rapport: RapportAdmin; mesure: "commandes" | "montant_commande" | "montant_livre" }) {
  const points = rapport.evolution.points;
  const max = Math.max(1, ...points.map((p) => p[mesure]));
  const [survol, setSurvol] = useState<number | null>(null);
  const pas = Math.ceil(points.length / 12);
  const format = (n: number) => (mesure === "commandes" ? `${n} commande${n > 1 ? "s" : ""}` : `${formaterPrix(n)} F`);

  return (
    <div>
      <div className="relative flex h-56 items-end gap-[2px] border-b border-brand-line" onMouseLeave={() => setSurvol(null)}>
        {points.map((p, i) => (
          <div
            key={p.date}
            className="relative flex h-full flex-1 cursor-default items-end"
            onMouseEnter={() => setSurvol(i)}
          >
            <div
              className={`w-full rounded-t-[4px] ${survol === i ? "bg-[color:var(--brand-blue-end)]" : "bg-blue-500/80"}`}
              style={{ height: `${(p[mesure] / max) * 100}%`, minHeight: p[mesure] > 0 ? 3 : 0 }}
            />
            {survol === i ? (
              <div className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 -translate-x-1/2 whitespace-nowrap rounded-lg bg-brand-ink px-2.5 py-1.5 text-[11px] text-white shadow-lg">
                <p className="font-semibold">{libellePoint(p.date, rapport.evolution.granularite)}</p>
                <p>{format(p[mesure])}</p>
                {mesure !== "commandes" ? <p className="text-white/70">{p.commandes} commande(s)</p> : null}
              </div>
            ) : null}
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex gap-[2px]">
        {points.map((p, i) => (
          <span key={p.date} className="flex-1 text-center text-[10px] text-brand-muted">
            {i % pas === 0 ? libellePoint(p.date, rapport.evolution.granularite) : ""}
          </span>
        ))}
      </div>
    </div>
  );
}

function TableauClassement<T>({
  titre,
  lignes,
  colonnes,
  barre,
  vide = "Aucune donnée sur la période.",
}: {
  titre: string;
  lignes: T[];
  colonnes: { label: string; rendu: (l: T) => React.ReactNode; droite?: boolean }[];
  /** Valeur servant à la barre proportionnelle sous la première colonne. */
  barre?: (l: T) => number;
  vide?: string;
}) {
  const max = barre ? Math.max(1, ...lignes.map(barre)) : 1;
  return (
    <section className="rounded-2xl border border-brand-line bg-white p-5">
      <h2 className="mb-3 text-sm font-bold text-brand-ink">{titre}</h2>
      {lignes.length === 0 ? (
        <p className="py-6 text-center text-sm text-brand-muted">{vide}</p>
      ) : (
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wide text-brand-muted">
              {colonnes.map((c) => (
                <th key={c.label} className={`pb-2 font-semibold ${c.droite ? "text-right" : ""}`}>
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {lignes.map((l, i) => (
              <tr key={i} className="border-t border-brand-line/70">
                {colonnes.map((c, j) => (
                  <td key={c.label} className={`py-2 ${c.droite ? "text-right tabular-nums" : ""}`}>
                    {c.rendu(l)}
                    {j === 0 && barre ? (
                      <div className="mt-1 h-1 rounded-full bg-brand-line/60">
                        <div className="h-1 rounded-full bg-blue-500/80" style={{ width: `${(barre(l) / max) * 100}%` }} />
                      </div>
                    ) : null}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

function exporterCsv(r: RapportAdmin) {
  const i = r.indicateurs;
  const lignes: (string | number)[][] = [
    ["Rapport Ordi'Space", `${r.periode.debut} au ${r.periode.fin}`],
    [],
    ["Indicateur", "Valeur", "Période précédente"],
    ["Commandes", i.commandes, r.precedent.commandes],
    ["Commandé (CFA)", i.montant_commande, r.precedent.montant_commande],
    ["Livré (CFA)", i.montant_livre, r.precedent.montant_livre],
    ["Encaissé (CFA)", i.montant_encaisse, r.precedent.montant_encaisse],
    ["Panier moyen (CFA)", i.panier_moyen, r.precedent.panier_moyen],
    ["Taux de livraison (%)", i.taux_livraison, r.precedent.taux_livraison],
    ["Taux d'annulation (%)", i.taux_annulation, r.precedent.taux_annulation],
    ["Nouveaux clients", i.nouveaux_clients, r.precedent.nouveaux_clients],
    ["Commission commerciaux (CFA)", i.commission_commerciaux ?? 0, ""],
    [],
    ["Date", "Commandes", "Commandé (CFA)", "Livré (CFA)"],
    ...r.evolution.points.map((p) => [p.date, p.commandes, p.montant_commande, p.montant_livre]),
    [],
    ["Produit", "Quantité", "Montant (CFA)"],
    ...r.top_produits.map((p) => [p.nom, p.quantite, p.montant]),
    [],
    ["Ville", "Commandes", "Montant (CFA)"],
    ...r.par_ville.map((v) => [v.nom, v.commandes, v.montant]),
    [],
    ["Commercial", "Commandes", "Livrées", "Annulées", "Livré (CFA)", "Commission (CFA)"],
    ...r.par_commercial.map((c) => [c.nom, c.commandes, c.livrees, c.annulees, c.montant_livre, c.commission]),
    [],
    ["Origine", "Commandes", "Montant (CFA)"],
    ...r.par_origine.map((o) => [o.nom, o.commandes, o.montant]),
  ];
  const csv = lignes.map((l) => l.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(";")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `rapport-ordispace-${r.periode.debut}-${r.periode.fin}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function RapportsPage() {
  const { token } = useAuth();
  const [periode, setPeriode] = useState<IdPeriode>("mois");
  const [perso, setPerso] = useState(() => bornes("mois"));
  const [rapport, setRapport] = useState<RapportAdmin | null>(null);
  // Période (debut|fin) du dernier rapport reçu ou en erreur : différente de la période choisie = chargement en cours.
  const [periodeChargee, setPeriodeChargee] = useState<string | null>(null);
  const [erreur, setErreur] = useState(false);
  const [mesure, setMesure] = useState<"commandes" | "montant_commande" | "montant_livre">("montant_commande");

  const dates = useMemo(() => (periode === "perso" ? perso : bornes(periode)), [periode, perso]);
  const chargement = periodeChargee !== `${dates.debut}|${dates.fin}`;

  useEffect(() => {
    if (!token || !dates.debut || !dates.fin || dates.debut > dates.fin) return;
    let annule = false;
    const demandee = `${dates.debut}|${dates.fin}`;
    apiFetch<RapportAdmin>(`/admin/rapports?date_debut=${dates.debut}&date_fin=${dates.fin}`, { token })
      .then((d) => {
        if (!annule) {
          setRapport(d);
          setErreur(false);
        }
      })
      .catch(() => !annule && setErreur(true))
      .finally(() => !annule && setPeriodeChargee(demandee));
    return () => {
      annule = true;
    };
  }, [token, dates]);

  const i: IndicateursRapport | undefined = rapport?.indicateurs;
  const p = rapport?.precedent;
  const statuts = rapport ? Object.entries(rapport.par_statut).sort((a, b) => b[1] - a[1]) : [];
  const maxStatut = Math.max(1, ...statuts.map(([, n]) => n));

  return (
    <div className="flex flex-col gap-6 print:gap-4">
      <PageHero
        titre="Rapports"
        description={
          rapport
            ? `Activité du ${dateCourte(rapport.periode.debut)} au ${dateCourte(rapport.periode.fin)}, comparée au ${dateCourte(rapport.periode_precedente.debut)} – ${dateCourte(rapport.periode_precedente.fin)}.`
            : "Ventes, livraisons, encaissements et performance sur la période choisie."
        }
        icone={ReportsIcon}
        action={
          rapport ? (
            <div className="flex gap-2 print:hidden">
              <button
                type="button"
                onClick={() => exporterCsv(rapport)}
                className="flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-[color:var(--brand-blue-end)]"
              >
                <DownloadIcon className="h-4 w-4" /> Export CSV
              </button>
              <button type="button" onClick={() => window.print()} className="rounded-full border border-white/60 px-4 py-2 text-sm font-semibold text-white">
                Imprimer / PDF
              </button>
            </div>
          ) : null
        }
      />

      <div className="flex flex-wrap items-center gap-2 print:hidden">
        {PERIODES.map((o) => (
          <button
            key={o.id}
            type="button"
            onClick={() => setPeriode(o.id)}
            className={`rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
              periode === o.id ? "bg-brand-ink text-white" : "border border-brand-line bg-white text-brand-ink hover:bg-brand-line/50"
            }`}
          >
            {o.label}
          </button>
        ))}
        {periode === "perso" ? (
          <span className="ml-2 flex items-center gap-2 text-xs text-brand-muted">
            Du
            <input type="date" value={perso.debut} max={perso.fin} onChange={(e) => setPerso((x) => ({ ...x, debut: e.target.value }))} className="rounded-lg border border-brand-line px-2 py-1.5 text-brand-ink" />
            au
            <input type="date" value={perso.fin} min={perso.debut} onChange={(e) => setPerso((x) => ({ ...x, fin: e.target.value }))} className="rounded-lg border border-brand-line px-2 py-1.5 text-brand-ink" />
          </span>
        ) : null}
        {chargement && rapport ? <span className="text-xs text-brand-muted">Mise à jour…</span> : null}
      </div>

      {erreur ? <p className="rounded-2xl bg-rose-50 p-4 text-sm text-rose-700">Le rapport n&apos;a pas pu être chargé. Réessayez.</p> : null}
      {!rapport && chargement ? <p className="py-16 text-center text-sm text-brand-muted">Chargement du rapport…</p> : null}

      {rapport && i && p ? (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <CarteIndicateur label="Commandé" valeur={`${formaterPrix(i.montant_commande)} F`} actuel={i.montant_commande} precedent={p.montant_commande}
              aide="Total à payer des commandes passées sur la période, hors commandes annulées (livrées ou non)." />
            <CarteIndicateur label="Livré" valeur={`${formaterPrix(i.montant_livre)} F`} actuel={i.montant_livre} precedent={p.montant_livre}
              aide="Total à payer des commandes passées sur la période et déjà livrées." />
            <CarteIndicateur label="Encaissé" valeur={`${formaterPrix(i.montant_encaisse)} F`} actuel={i.montant_encaisse} precedent={p.montant_encaisse}
              aide="Paiements confirmés reçus sur la période (Wave ou dépôt du livreur), à la date du paiement." />
            <CarteIndicateur label="Commandes" valeur={String(i.commandes)} actuel={i.commandes} precedent={p.commandes}
              aide="Nombre de commandes passées sur la période, tous statuts confondus." />
            <CarteIndicateur label="Panier moyen" valeur={`${formaterPrix(i.panier_moyen)} F`} actuel={i.panier_moyen} precedent={p.panier_moyen}
              aide="Montant commandé divisé par le nombre de commandes non annulées." />
            <CarteIndicateur label="Taux de livraison" valeur={`${i.taux_livraison} %`} actuel={i.taux_livraison} precedent={p.taux_livraison}
              aide="Part des commandes non annulées de la période qui sont déjà livrées." />
            <CarteIndicateur label="Taux d'annulation" valeur={`${i.taux_annulation} %`} actuel={i.taux_annulation} precedent={p.taux_annulation} inverse
              aide="Part des commandes de la période qui ont été annulées. Une baisse est une bonne nouvelle." />
            <CarteIndicateur label="Nouveaux clients" valeur={String(i.nouveaux_clients)} actuel={i.nouveaux_clients} precedent={p.nouveaux_clients}
              aide="Comptes clients créés sur la période." />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-brand-line bg-white p-4">
              <p className="text-xs font-semibold text-brand-muted">Produits vendus</p>
              <p className="mt-1 text-xl font-extrabold text-brand-ink">{i.produits_vendus ?? 0}</p>
            </div>
            <div className="rounded-2xl border border-brand-line bg-white p-4">
              <p className="text-xs font-semibold text-brand-muted">Clients acheteurs</p>
              <p className="mt-1 text-xl font-extrabold text-brand-ink">{i.clients_acheteurs ?? 0}</p>
            </div>
            <div className="rounded-2xl border border-brand-line bg-white p-4">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-brand-muted">
                Commission des commerciaux <Aide texte="Commissions créditées aux commerciaux sur les commandes livrées de la période." />
              </p>
              <p className="mt-1 text-xl font-extrabold text-brand-ink">{formaterPrix(i.commission_commerciaux ?? 0)} F</p>
            </div>
          </div>

          <section className="rounded-2xl border border-brand-line bg-white p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-sm font-bold text-brand-ink">
                Évolution {rapport.evolution.granularite === "mois" ? "par mois" : "par jour"}
              </h2>
              <div className="flex gap-1 rounded-full bg-brand-line/50 p-1 print:hidden">
                {([
                  ["montant_commande", "Commandé"],
                  ["montant_livre", "Livré"],
                  ["commandes", "Nombre de commandes"],
                ] as const).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setMesure(id)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${mesure === id ? "bg-white text-brand-ink shadow-sm" : "text-brand-muted"}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <Evolution rapport={rapport} mesure={mesure} />
          </section>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <section className="rounded-2xl border border-brand-line bg-white p-5">
              <h2 className="mb-3 text-sm font-bold text-brand-ink">Commandes par statut (actuel)</h2>
              {statuts.length === 0 ? (
                <p className="py-6 text-center text-sm text-brand-muted">Aucune commande sur la période.</p>
              ) : (
                <ul className="flex flex-col gap-2.5">
                  {statuts.map(([statut, n]) => (
                    <li key={statut} className="grid grid-cols-[140px_1fr_40px] items-center gap-3 text-sm">
                      <span className="text-brand-ink">{libelleStatut(statut)}</span>
                      <span className="h-2.5 rounded-full bg-brand-line/60">
                        <span className="block h-2.5 rounded-full bg-blue-500/80" style={{ width: `${(n / maxStatut) * 100}%` }} />
                      </span>
                      <span className="text-right font-semibold tabular-nums text-brand-ink">{n}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <TableauClassement
              titre="Origine des commandes"
              lignes={rapport.par_origine}
              barre={(o) => o.commandes}
              colonnes={[
                { label: "Origine", rendu: (o) => o.nom },
                { label: "Commandes", rendu: (o) => o.commandes, droite: true },
                { label: "Montant", rendu: (o) => `${formaterPrix(o.montant)} F`, droite: true },
              ]}
            />

            <TableauClassement
              titre="Top 10 produits"
              lignes={rapport.top_produits}
              barre={(x) => x.montant}
              colonnes={[
                { label: "Produit", rendu: (x) => <Link href={`/operations/produits/${x.produit_id}`} className="hover:underline">{x.nom}</Link> },
                { label: "Qté", rendu: (x) => x.quantite, droite: true },
                { label: "Montant", rendu: (x) => `${formaterPrix(x.montant)} F`, droite: true },
              ]}
            />

            <TableauClassement
              titre="Ventes par catégorie"
              lignes={rapport.par_categorie}
              barre={(x) => x.montant}
              colonnes={[
                { label: "Catégorie", rendu: (x) => x.nom },
                { label: "Qté", rendu: (x) => x.quantite, droite: true },
                { label: "Montant", rendu: (x) => `${formaterPrix(x.montant)} F`, droite: true },
              ]}
            />

            <TableauClassement
              titre="Top 10 villes de livraison"
              lignes={rapport.par_ville}
              barre={(x) => x.commandes}
              colonnes={[
                { label: "Ville / commune", rendu: (x) => x.nom },
                { label: "Commandes", rendu: (x) => x.commandes, droite: true },
                { label: "Montant", rendu: (x) => `${formaterPrix(x.montant)} F`, droite: true },
              ]}
            />

            <TableauClassement
              titre="Performance par commercial"
              lignes={rapport.par_commercial}
              barre={(x) => x.montant_livre}
              colonnes={[
                {
                  label: "Commercial",
                  rendu: (x) =>
                    x.commercial_id ? (
                      <Link href={`/commerciaux/${x.commercial_id}`} className="hover:underline">
                        {x.nom}
                        {x.est_ia ? <span className="ml-1.5 rounded bg-violet-100 px-1.5 text-[10px] font-semibold text-violet-700">IA</span> : null}
                      </Link>
                    ) : (
                      x.nom
                    ),
                },
                { label: "Cmd", rendu: (x) => x.commandes, droite: true },
                { label: "Livrées", rendu: (x) => x.livrees, droite: true },
                { label: "Livré", rendu: (x) => `${formaterPrix(x.montant_livre)} F`, droite: true },
                { label: "Commission", rendu: (x) => `${formaterPrix(x.commission)} F`, droite: true },
              ]}
            />
          </div>
        </>
      ) : null}
    </div>
  );
}

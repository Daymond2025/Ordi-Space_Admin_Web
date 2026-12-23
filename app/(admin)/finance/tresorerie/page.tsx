"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useAuth } from "@/context/AuthContext";
import { chaineRequete, dateJ, exporterCsv, fcfa } from "@/lib/stock";
import { moisCourt, useCompta, usePeriodeCompta, type BlocEngagement, type LigneCompte } from "@/lib/compta";
import { Badge, Carte, CarteChiffre, EnTete, Erreur, PiedExport } from "@/components/stock/ui";
import { BarrePeriode, BarresEntreesSorties, MontantSigne, Note } from "@/components/comptabilite/ui";

type Tresorerie = {
  periode: { du: string; au: string };
  lignes: LigneCompte[];
  encaissements: number;
  decaissements: number;
  flux_net: number;
  solde_ouverture?: number;
  solde_cloture?: number;
  granularite: "jour" | "mois";
  points: { date: string; encaissements: number; decaissements: number; solde?: number }[];
  en_attente: { especes_livreurs: BlocEngagement; ventes_non_soldees: BlocEngagement; paiements_en_ligne: { nombre: number; montant: number } };
};

/** L'argent qui entre et qui sort réellement, et celui qui n'est pas encore arrivé. */
export default function TresoreriePage() {
  const { token } = useAuth();
  const [filtres, setFiltres] = usePeriodeCompta();
  const { data: t, erreur } = useCompta<Tresorerie>(token, `/admin/comptabilite/tresorerie${chaineRequete({ date_debut: filtres.date_debut, date_fin: filtres.date_fin })}`);
  const entrees = t?.lignes.filter((l) => l.nature === "encaissement") ?? [];
  const sorties = t?.lignes.filter((l) => l.nature === "decaissement") ?? [];

  function exporter() {
    if (!t) return;
    exporterCsv("tresorerie", ["Ligne", "Sens", "Montant (FCFA)"], [
      ...entrees.map((l) => [l.libelle, "Entrée", l.montant]),
      ...sorties.map((l) => [l.libelle, "Sortie", -l.montant]),
      ["Solde de la période", "", t.flux_net],
      ...(t.solde_ouverture !== undefined ? [["Argent disponible en début de période", "", t.solde_ouverture], ["Argent disponible en fin de période", "", t.solde_cloture ?? ""]] : []),
      ...(t.points.some((p) => p.solde !== undefined) ? [[], ["Date", "Entrées − sorties", "Argent disponible après"], ...t.points.map((p) => [p.date, p.encaissements - p.decaissements, p.solde ?? ""])] : []),
    ]);
  }

  return (
    <div className="flex flex-col gap-5">
      <EnTete titre="Trésorerie" description="L’argent réellement entré et sorti, et celui qui n’est pas encore arrivé dans les caisses d’Ordi’Space." />
      <BarrePeriode filtres={filtres} onChange={setFiltres} />
      <Erreur message={erreur} />
      {!t ? (
        <p className="py-16 text-center text-sm text-brand-muted">Calcul…</p>
      ) : (
        <>
          <div className={`grid gap-3 sm:grid-cols-2 ${t.solde_ouverture !== undefined ? "xl:grid-cols-5" : "xl:grid-cols-3"}`}>
            {t.solde_ouverture !== undefined ? <CarteChiffre titre="Disponible en début de période" ton="gris" valeur={fcfa(t.solde_ouverture)} /> : null}
            <CarteChiffre titre="Argent entré" valeur={fcfa(t.encaissements)} />
            <CarteChiffre titre="Argent sorti" ton="orange" valeur={fcfa(t.decaissements)} />
            <CarteChiffre titre="Solde de la période" ton={t.flux_net < 0 ? "rouge" : "vert"} valeur={<MontantSigne v={t.flux_net} />} />
            {t.solde_cloture !== undefined ? (
              <CarteChiffre titre="Disponible en fin de période" ton={t.solde_cloture < 0 ? "rouge" : "vert"} valeur={fcfa(t.solde_cloture)} sous="Début de période + entrées − sorties" />
            ) : null}
          </div>

          <Carte titre={t.granularite === "jour" ? "Entrées et sorties jour par jour" : "Entrées et sorties mois par mois"}>
            <BarresEntreesSorties points={t.points.map((p) => ({ x: t.granularite === "jour" ? dateJ(p.date)?.slice(0, 5) ?? p.date : moisCourt(p.date), entrees: p.encaissements, sorties: p.decaissements }))} />
          </Carte>

          <div className="grid gap-5 lg:grid-cols-2">
            <Carte titre="D’où vient l’argent">
              <Liste lignes={entrees} total={t.encaissements} ton="bleu" />
            </Carte>
            <Carte titre="Où part l’argent">
              <Liste lignes={sorties} total={t.decaissements} ton="orange" />
            </Carte>
          </div>

          <Carte titre="Argent pas encore arrivé (à ce jour)">
            <div className="grid gap-4 lg:grid-cols-3">
              <Attente bloc={t.en_attente.especes_livreurs}>
                {t.en_attente.especes_livreurs.lignes?.map((l) => (
                  <li key={l.id} className="flex items-center justify-between gap-2 py-1.5">
                    <span>{l.nom ?? "Livreur"}{l.en_retard ? <> <Badge ton="rouge">{l.en_retard} en retard</Badge></> : null}</span>
                    <span className="font-semibold">{fcfa(l.montant)}</span>
                  </li>
                ))}
              </Attente>
              <Attente bloc={t.en_attente.ventes_non_soldees}>
                {t.en_attente.ventes_non_soldees.lignes?.slice(0, 8).map((l) => (
                  <li key={l.id} className="flex items-center justify-between gap-2 py-1.5">
                    <Link href={`/clients/commandes/${l.id}`} className="truncate hover:underline">{l.nom}</Link>
                    <span className="whitespace-nowrap font-semibold">{fcfa(l.montant)}</span>
                  </li>
                ))}
                {(t.en_attente.ventes_non_soldees.lignes?.length ?? 0) > 8 ? (
                  <li className="py-1.5"><Link href="/finance/engagements" className="text-xs font-semibold text-[color:var(--brand-blue-end)]">Voir les {t.en_attente.ventes_non_soldees.lignes?.length} commandes →</Link></li>
                ) : null}
              </Attente>
              <div className="rounded-xl border border-brand-line p-4">
                <p className="text-sm font-bold text-brand-ink">Paiements en ligne non confirmés</p>
                <p className="text-xs text-brand-muted">Paiements Wave lancés par des clients et pas encore confirmés.</p>
                <p className="mt-2 text-xl font-extrabold text-brand-ink">{fcfa(t.en_attente.paiements_en_ligne.montant)}</p>
                <p className="text-xs text-brand-muted">{t.en_attente.paiements_en_ligne.nombre} paiement(s)</p>
              </div>
            </div>
          </Carte>
          <Note>Les espèces encaissées par un livreur comptent comme entrées le jour du paiement ; tant qu’elles ne sont pas déposées, elles apparaissent aussi dans « Espèces encore chez les livreurs ».</Note>
          <PiedExport onCsv={exporter} />
        </>
      )}
    </div>
  );
}

function Liste({ lignes, total, ton }: { lignes: LigneCompte[]; total: number; ton: "bleu" | "orange" }) {
  const visibles = lignes.filter((l) => l.montant > 0);
  if (visibles.length === 0) return <p className="py-6 text-center text-sm text-brand-muted">Aucun mouvement sur la période.</p>;
  return (
    <ul className="flex flex-col gap-3">
      {visibles.sort((a, b) => b.montant - a.montant).map((l) => (
        <li key={l.cle}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
            <Link href={`/finance/journal?categorie=${l.cle}`} className="text-brand-ink hover:underline">{l.libelle}</Link>
            <span className="whitespace-nowrap font-semibold text-brand-ink">{fcfa(l.montant)}</span>
          </div>
          <div className="h-2 rounded-full bg-gray-100">
            <div className="h-2 rounded-full" style={{ width: `${Math.max(2, (l.montant / (total || 1)) * 100)}%`, background: ton === "bleu" ? "#257de0" : "#d0631c" }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function Attente({ bloc, children }: { bloc: BlocEngagement; children: ReactNode }) {
  return (
    <div className="rounded-xl border border-brand-line p-4">
      <p className="text-sm font-bold text-brand-ink">{bloc.libelle}</p>
      <p className="text-xs text-brand-muted">{bloc.aide}</p>
      <p className="mt-2 text-xl font-extrabold text-brand-ink">{fcfa(bloc.montant)}</p>
      {bloc.lignes && bloc.lignes.length ? <ul className="mt-2 divide-y divide-brand-line text-sm">{children}</ul> : null}
    </div>
  );
}

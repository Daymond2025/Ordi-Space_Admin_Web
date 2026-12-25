"use client";

import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { chaineRequete, fcfa, pct } from "@/lib/stock";
import { moisCourt, useCompta, usePeriodeCompta, variation, type Synthese } from "@/lib/compta";
import { Carte, CarteChiffre, EnTete, Erreur } from "@/components/stock/ui";
import { BarrePeriode, BarresEntreesSorties, BarresSignees, MontantSigne, Note, Variation } from "@/components/comptabilite/ui";

/** Tableau de bord du gestionnaire de comptabilité. */
export default function ComptabilitePage() {
  const { token } = useAuth();
  const [filtres, setFiltres] = usePeriodeCompta();
  const { data: s, erreur } = useCompta<Synthese>(token, `/admin/comptabilite/synthese${chaineRequete({ date_debut: filtres.date_debut, date_fin: filtres.date_fin })}`);
  const c = s?.chiffres;
  const m = (cle: string) => s?.resultat.find((l) => l.cle === cle)?.montant ?? 0;

  return (
    <div className="flex flex-col gap-5">
      <EnTete titre="Comptabilité" description="Ce que vend Ordi’Space, ce qu’elle gagne, ce qu’elle reverse et l’argent qui entre et qui sort — calculé à partir des données de la plateforme." />
      <BarrePeriode filtres={filtres} onChange={setFiltres} />
      <Erreur message={erreur} />

      {!s || !c ? (
        <p className="py-16 text-center text-sm text-brand-muted">Calcul de la comptabilité…</p>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <CarteChiffre
              titre="Bénéfice d’Ordi’Space"
              ton={c.benefice < 0 ? "rouge" : "vert"}
              valeur={<MontantSigne v={c.benefice} className={c.benefice < 0 ? "text-red-600" : ""} />}
              sous={<>{c.taux_benefice !== null ? `${pct(c.taux_benefice)} du chiffre d’affaires · ` : ""}<Variation v={variation(c.benefice, s.precedente.benefice)} /></>}
            />
            <CarteChiffre
              titre="Chiffre d’affaires net"
              valeur={fcfa(c.chiffre_affaires_net)}
              sous={<>{c.commandes_livrees} vente{c.commandes_livrees > 1 ? "s" : ""} livrée{c.commandes_livrees > 1 ? "s" : ""} · <Variation v={variation(c.chiffre_affaires_net, s.precedente.chiffre_affaires_net)} /></>}
            />
            <CarteChiffre titre="Argent entré" valeur={fcfa(c.encaissements)} sous={<>Sorti : {fcfa(c.decaissements)}</>} />
            <CarteChiffre
              titre="Solde de trésorerie"
              ton={c.flux_net < 0 ? "orange" : "bleu"}
              valeur={<MontantSigne v={c.flux_net} />}
              sous="Entrées moins sorties sur la période"
            />
          </div>

          {c.parts_estimees.commandes > 0 ? (
            <Note ton="orange">
              {c.parts_estimees.commandes} vente{c.parts_estimees.commandes > 1 ? "s" : ""} livrée{c.parts_estimees.commandes > 1 ? "s" : ""} sans part fournisseur enregistrée : la part ({fcfa(c.parts_estimees.montant)}) est estimée à partir du prix fournisseur.{" "}
              <Link href="/finance/ventes" className="font-semibold underline">Voir les ventes</Link>
            </Note>
          ) : null}
          {c.ventes_sans_cout.commandes > 0 ? (
            <Note ton="orange">
              {c.ventes_sans_cout.commandes} vente{c.ventes_sans_cout.commandes > 1 ? "s" : ""} de produits Ordi’Space ({fcfa(c.ventes_sans_cout.montant)}) sans coût d’achat enregistré dans le stock : leur bénéfice est surestimé.
            </Note>
          ) : null}
          {m("cessions_partenaires") > 0 ? (
            <Note>Les ventes aux partenaires ({fcfa(m("cessions_partenaires"))}) sont comptées au prix de cession : leur coût d’achat n’est pas enregistré dans la plateforme.</Note>
          ) : null}

          <div className="grid gap-5 xl:grid-cols-5">
            <Carte titre="Comment se forme le bénéfice" className="xl:col-span-2" action={<Link href="/finance/resultat" className="text-sm font-semibold text-[color:var(--brand-blue-end)]">Détail →</Link>}>
              <ul className="flex flex-col divide-y divide-brand-line text-sm">
                <Etape label="Chiffre d’affaires net" aide="Ventes livrées − remises + frais de livraison" v={c.chiffre_affaires_net} fort />
                <Etape label="Part reversée aux fournisseurs" v={-m("part_fournisseurs")} />
                {m("cout_achat") ? <Etape label="Coût d’achat du stock Ordi’Space" v={-m("cout_achat")} /> : null}
                <Etape label="Marge sur les ventes" v={c.marge_ventes} fort />
                <Etape label="Autres revenus" aide="Partenaires, commissions externes, Garantix" v={c.revenus - c.marge_ventes} />
                <Etape label="Commissions et récompenses" aide="Commerciaux, apporteurs, recruteurs, parrainage" v={-c.charges} />
                <Etape label="Bénéfice d’Ordi’Space" v={c.benefice} total />
              </ul>
            </Carte>
            <Carte titre="Bénéfice des 12 derniers mois" className="xl:col-span-3">
              <BarresSignees
                libelle="Bénéfice mensuel"
                points={s.evolution.map((e) => ({ x: moisCourt(e.mois), y: e.benefice, info: <span className="block text-brand-muted">CA net : {fcfa(e.chiffre_affaires_net)}</span> }))}
              />
            </Carte>
          </div>

          <div className="grid gap-5 xl:grid-cols-5">
            <Carte titre="Argent entré et sorti — 12 derniers mois" className="xl:col-span-3" action={<Link href="/finance/tresorerie" className="text-sm font-semibold text-[color:var(--brand-blue-end)]">Trésorerie →</Link>}>
              <BarresEntreesSorties points={s.evolution.map((e) => ({ x: moisCourt(e.mois), entrees: e.encaissements, sorties: e.decaissements }))} />
            </Carte>
            <Carte titre="Dettes et créances aujourd’hui" className="xl:col-span-2" action={<Link href="/finance/engagements" className="text-sm font-semibold text-[color:var(--brand-blue-end)]">Détail →</Link>}>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-orange-50 p-3">
                  <p className="text-xs font-semibold text-orange-800">Ordi’Space doit</p>
                  <p className="text-lg font-extrabold text-orange-900">{fcfa(s.engagements.total_a_payer)}</p>
                </div>
                <div className="rounded-xl bg-blue-50 p-3">
                  <p className="text-xs font-semibold text-blue-800">On doit à Ordi’Space</p>
                  <p className="text-lg font-extrabold text-blue-900">{fcfa(s.engagements.total_a_recevoir)}</p>
                </div>
              </div>
              <ul className="mt-3 flex flex-col divide-y divide-brand-line text-sm">
                {[...s.engagements.a_payer, ...s.engagements.a_recevoir]
                  .filter((b) => b.montant > 0)
                  .sort((a, b) => b.montant - a.montant)
                  .slice(0, 6)
                  .map((b) => (
                    <li key={b.cle} className="flex items-center justify-between gap-3 py-2">
                      <span className="text-brand-ink">{b.libelle}</span>
                      <span className={`whitespace-nowrap font-semibold ${s.engagements.a_payer.includes(b) ? "text-orange-700" : "text-blue-700"}`}>{fcfa(b.montant)}</span>
                    </li>
                  ))}
              </ul>
              {s.engagements.retraits_en_attente > 0 ? (
                <p className="mt-2 text-xs text-brand-muted">Dont {fcfa(s.engagements.retraits_en_attente)} de demandes de retrait en attente.</p>
              ) : null}
            </Carte>
          </div>
        </>
      )}
    </div>
  );
}

function Etape({ label, aide, v, fort, total }: { label: string; aide?: string; v: number; fort?: boolean; total?: boolean }) {
  return (
    <li className={`flex items-start justify-between gap-3 py-2.5 ${total ? "rounded-xl border-t-0 bg-emerald-50 px-3" : ""}`}>
      <span>
        <span className={fort || total ? "font-bold text-brand-ink" : "text-brand-ink"}>{label}</span>
        {aide ? <span className="block text-xs text-brand-muted">{aide}</span> : null}
      </span>
      <MontantSigne v={v} signe={fort || total ? undefined : v < 0 ? "−" : "+"} className={`${fort || total ? "font-bold" : ""} ${total && v < 0 ? "text-red-600" : total ? "text-emerald-800" : ""}`} />
    </li>
  );
}

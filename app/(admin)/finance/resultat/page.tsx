"use client";

import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { chaineRequete, exporterCsv, fcfa, pct } from "@/lib/stock";
import { libellePeriode, useCompta, usePeriodeCompta, type LigneCompte, type Synthese } from "@/lib/compta";
import { Carte, EnTete, Erreur, PiedExport } from "@/components/stock/ui";
import { BarrePeriode, MontantSigne, Note } from "@/components/comptabilite/ui";

/** Explication de chaque ligne, pour qu'un non-comptable comprenne d'où vient le chiffre. */
const AIDES: Record<string, string> = {
  ventes: "Prix des produits des commandes livrées sur la période (date de livraison).",
  remises: "Réductions accordées aux clients (Privilège Space).",
  frais_livraison: "Frais de livraison payés par les clients.",
  part_fournisseurs: "Ce qui revient aux fournisseurs sur ces ventes : prix fournisseur, ou prix de vente moins la commission Ordi’Space pour les anciens produits.",
  cout_achat: "Prix fournisseur des appareils d’Ordi’Space vendus (module stock), qu’ils aient été achetés, confiés en dépôt-vente ou sous-traités.",
  cout_livraisons: "Le livreur garde les frais de livraison payés par le client : ils sont donc reversés ici. Quand le module stock a noté le prix réel de la course, c’est ce prix qui compte.",
  frais_stock: "Frais d’approche des appareils et courses de livraison échouées, imputés aux unités vendues (module stock).",
  commissions_points_relais: "Commissions dues aux points relais pour les ventes sorties de chez eux (module stock).",
  cessions_partenaires: "Approvisionnements payés par les partenaires, au prix de cession.",
  commissions_externes: "Commission due par les fournisseurs sur leurs ventes faites hors plateforme.",
  garantix: "Abonnements Garantix payés par les clients.",
  commissions_commerciaux: "Commission des commerciaux sur les ventes livrées, comptée le jour de la livraison, corrections de l’admin comprises. Une vente annulée disparaît avec sa commission. Jamais facturée au client : elle est prise sur le bénéfice.",
  commissions_livreurs: "Commissions des livreurs, revendeurs et techniciens sur les ventes de leur Boutique, comptées le jour de la livraison de la vente.",
  remuneration_recruteurs: "Commissions et paiements hebdomadaires des recruteurs.",
  parrainage: "Crédits versés aux clients parrains quand leur filleul est livré.",
};

export default function CompteResultatPage() {
  const { token } = useAuth();
  const [filtres, setFiltres] = usePeriodeCompta();
  const { data: s, erreur } = useCompta<Synthese>(token, `/admin/comptabilite/synthese${chaineRequete({ date_debut: filtres.date_debut, date_fin: filtres.date_fin })}`);
  const l = (cle: string) => s?.resultat.find((x) => x.cle === cle);
  const c = s?.chiffres;

  function exporter() {
    if (!s || !c) return;
    const lignes = s.resultat.map((x) => [x.libelle, x.nature === "produit" ? "Revenu" : "Charge", x.nature === "produit" ? x.montant : -x.montant]);
    exporterCsv("compte-de-resultat", ["Ligne", "Nature", "Montant (FCFA)"], [
      ...lignes,
      ["Chiffre d’affaires net", "Sous-total", c.chiffre_affaires_net],
      ["Marge sur les ventes", "Sous-total", c.marge_ventes],
      ["Revenus d’Ordi’Space", "Sous-total", c.revenus],
      ["Commissions et récompenses", "Sous-total", -c.charges],
      ["Bénéfice d’Ordi’Space", "Résultat", c.benefice],
    ]);
  }

  return (
    <div className="flex flex-col gap-5">
      <EnTete titre="Compte de résultat" description={s ? `Ce qu’Ordi’Space a gagné ${libellePeriode(s.periode.du, s.periode.au)}.` : "Ce qu’Ordi’Space a gagné sur la période."} />
      <BarrePeriode filtres={filtres} onChange={setFiltres} />
      <Erreur message={erreur} />
      {!s || !c ? (
        <p className="py-16 text-center text-sm text-brand-muted">Calcul…</p>
      ) : (
        <>
          <Carte>
            <table className="w-full text-sm">
              <tbody>
                <Groupe titre="1. Ventes" />
                <Ligne l={l("ventes")} />
                <Ligne l={l("remises")} />
                <Ligne l={l("frais_livraison")} />
                <SousTotal label="Chiffre d’affaires net" v={c.chiffre_affaires_net} aide="Ce que les clients doivent payer pour les ventes livrées." />
                <Ligne l={l("part_fournisseurs")} />
                <Ligne l={l("cout_achat")} />
                <Ligne l={l("cout_livraisons")} />
                <Ligne l={l("frais_stock")} />
                <SousTotal label="Marge sur les ventes" v={c.marge_ventes} aide="Ce qui reste à Ordi’Space une fois les fournisseurs, le stock et les livreurs payés." />
                <Groupe titre="2. Autres revenus" />
                <Ligne l={l("cessions_partenaires")} />
                <Ligne l={l("commissions_externes")} />
                <Ligne l={l("garantix")} />
                <SousTotal label="Revenus d’Ordi’Space" v={c.revenus} />
                <Groupe titre="3. Commissions et récompenses versées" />
                <Ligne l={l("commissions_commerciaux")} />
                <Ligne l={l("commissions_points_relais")} />
                <Ligne l={l("commissions_livreurs")} />
                <Ligne l={l("remuneration_recruteurs")} />
                <Ligne l={l("parrainage")} />
                <SousTotal label="Total des commissions et récompenses" v={-c.charges} />
                <tr>
                  <td colSpan={2} className="pt-4">
                    <div className={`flex items-center justify-between rounded-2xl px-4 py-4 ${c.benefice < 0 ? "bg-red-50" : "bg-emerald-50"}`}>
                      <div>
                        <p className="text-base font-extrabold text-brand-ink">{c.benefice < 0 ? "Perte d’Ordi’Space" : "Bénéfice d’Ordi’Space"}</p>
                        <p className="text-xs text-brand-muted">
                          Revenus − commissions et récompenses{c.taux_benefice !== null ? ` · ${pct(c.taux_benefice)} du chiffre d’affaires net` : ""}
                        </p>
                      </div>
                      <MontantSigne v={c.benefice} className={`text-xl font-extrabold ${c.benefice < 0 ? "text-red-600" : "text-emerald-800"}`} />
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </Carte>
          <Note>
            Calculé uniquement avec ce que la plateforme enregistre : les frais hors plateforme (loyer, salaires, transport…) n’y figurent pas. Une vente compte le jour de sa livraison.
            Cliquez sur une ligne pour voir les opérations qui la composent.
          </Note>
          {c.parts_estimees.commandes > 0 ? (
            <Note ton="orange">Dont {fcfa(c.parts_estimees.montant)} de part fournisseur estimée sur {c.parts_estimees.commandes} vente(s) livrée(s) sans crédit fournisseur enregistré.</Note>
          ) : null}
          <PiedExport onCsv={exporter} />
        </>
      )}
    </div>
  );
}

function Groupe({ titre }: { titre: string }) {
  return (
    <tr>
      <td colSpan={2} className="pb-1 pt-5 text-xs font-bold uppercase tracking-wide text-brand-muted first:pt-0">{titre}</td>
    </tr>
  );
}

function Ligne({ l }: { l?: LigneCompte }) {
  if (!l) return null;
  const charge = l.nature === "charge";
  return (
    <tr className="border-b border-brand-line last:border-0">
      <td className="py-2.5 pr-4">
        <Link href={`/finance/journal?categorie=${l.cle}`} className="text-brand-ink hover:text-[color:var(--brand-blue-end)] hover:underline">
          {l.libelle}
        </Link>
        <span className="block text-xs text-brand-muted">{AIDES[l.cle]}</span>
      </td>
      <td className="py-2.5 text-right align-top">
        <MontantSigne v={l.montant} signe={l.montant === 0 ? undefined : charge ? "−" : "+"} className={l.montant === 0 ? "text-brand-muted" : charge ? "text-orange-700" : "text-brand-ink"} />
      </td>
    </tr>
  );
}

function SousTotal({ label, v, aide }: { label: string; v: number; aide?: string }) {
  return (
    <tr className="bg-gray-50">
      <td className="px-3 py-2.5 font-bold text-brand-ink">
        {label}
        {aide ? <span className="block text-xs font-normal text-brand-muted">{aide}</span> : null}
      </td>
      <td className="px-3 py-2.5 text-right align-top font-bold">
        <MontantSigne v={v} className={v < 0 ? "text-red-600" : "text-brand-ink"} />
      </td>
    </tr>
  );
}

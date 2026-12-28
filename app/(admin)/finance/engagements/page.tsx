"use client";

import Link from "next/link";
import { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { exporterCsv, fcfa } from "@/lib/stock";
import { useCompta, type BlocEngagement, type Engagements } from "@/lib/compta";
import { Badge, Carte, CarteChiffre, EnTete, Erreur, PiedExport } from "@/components/stock/ui";
import { MontantSigne, Note } from "@/components/comptabilite/ui";
import { BoutonPayerFournisseur } from "@/components/BoutonPayerFournisseur";

/** Blocs dont chaque ligne est un fournisseur à payer directement d'ici. */
const PAYABLES = ["fournisseurs", "achats_stock"];

/** Où aller pour régler chaque dette ou encaisser chaque créance. */
const LIENS: Record<string, { href: string; label: string }> = {
  fournisseurs: { href: "/finance/fournisseurs", label: "Payer les fournisseurs" },
  achats_stock: { href: "/finance/dettes-stock", label: "Régler les dettes du stock" },
  commerciaux: { href: "/commerciaux/retraits", label: "Retraits des commerciaux" },
  apporteurs: { href: "/livreurs/retraits", label: "Retraits des apporteurs" },
  recruteurs: { href: "/recruteurs", label: "Espace recruteurs" },
  especes_livreurs: { href: "/livreurs", label: "Espace livreurs" },
};

/** Ce qu'Ordi'Space doit et ce qu'on lui doit, aujourd'hui. */
export default function EngagementsPage() {
  const { token } = useAuth();
  const [version, setVersion] = useState(0);
  const { data: e, erreur } = useCompta<Engagements>(token, `/admin/comptabilite/engagements?v=${version}`);
  const recharger = () => setVersion((v) => v + 1);

  function exporter() {
    if (!e) return;
    const lignes: (string | number | null)[][] = [];
    for (const [sens, blocs] of [["Ordi’Space doit", e.a_payer], ["On doit à Ordi’Space", e.a_recevoir]] as const) {
      for (const b of blocs) {
        if (b.lignes?.length) b.lignes.forEach((l) => lignes.push([sens, b.libelle, l.nom, l.montant]));
        else lignes.push([sens, b.libelle, null, b.montant]);
      }
    }
    exporterCsv("dettes-et-creances", ["Sens", "Catégorie", "Tiers", "Montant (FCFA)"], lignes);
  }

  return (
    <div className="flex flex-col gap-5">
      <EnTete titre="Dettes et créances" description="Ce qu’Ordi’Space doit encore payer et ce qu’on lui doit, à la date d’aujourd’hui." />
      <Erreur message={erreur} />
      {!e ? (
        <p className="py-16 text-center text-sm text-brand-muted">Calcul…</p>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <CarteChiffre titre="Ordi’Space doit" ton="orange" valeur={fcfa(e.total_a_payer)} sous={e.retraits_en_attente > 0 ? `dont ${fcfa(e.retraits_en_attente)} de retraits demandés` : undefined} />
            <CarteChiffre titre="On doit à Ordi’Space" valeur={fcfa(e.total_a_recevoir)} />
            <CarteChiffre
              titre="Position nette"
              ton={e.total_a_recevoir - e.total_a_payer < 0 ? "rouge" : "vert"}
              valeur={<MontantSigne v={e.total_a_recevoir - e.total_a_payer} />}
              sous="Créances moins dettes"
            />
          </div>
          <div className="grid gap-5 lg:grid-cols-2">
            <Carte titre="Ordi’Space doit">
              <div className="flex flex-col gap-3">{e.a_payer.map((b) => <Bloc key={b.cle} bloc={b} ton="orange" onPaye={recharger} />)}</div>
            </Carte>
            <Carte titre="On doit à Ordi’Space">
              <div className="flex flex-col gap-3">{e.a_recevoir.map((b) => <Bloc key={b.cle} bloc={b} ton="bleu" />)}</div>
              {e.paiements_en_ligne_en_attente.nombre > 0 ? (
                <p className="mt-3 text-xs text-brand-muted">
                  En plus : {e.paiements_en_ligne_en_attente.nombre} paiement(s) en ligne non confirmé(s) pour {fcfa(e.paiements_en_ligne_en_attente.montant)} (non comptés).
                </p>
              ) : null}
            </Carte>
          </div>
          <Note>Les montants sont ceux enregistrés aujourd’hui dans la plateforme ; ils ne dépendent pas de la période choisie dans les autres pages.</Note>
          <PiedExport onCsv={exporter} />
        </>
      )}
    </div>
  );
}

function Bloc({ bloc, ton, onPaye }: { bloc: BlocEngagement; ton: "orange" | "bleu"; onPaye?: () => void }) {
  const payable = PAYABLES.includes(bloc.cle);
  const [ouvert, setOuvert] = useState(payable);
  const lignes = bloc.lignes ?? [];
  const lien = LIENS[bloc.cle];
  return (
    <div className="rounded-xl border border-brand-line">
      <button type="button" onClick={() => setOuvert((o) => !o)} disabled={lignes.length === 0} className="flex w-full items-start justify-between gap-3 p-4 text-left disabled:cursor-default">
        <span>
          <span className="block text-sm font-bold text-brand-ink">{bloc.libelle}</span>
          <span className="block text-xs text-brand-muted">{bloc.aide}</span>
        </span>
        <span className="flex shrink-0 flex-col items-end gap-1">
          <span className={`text-base font-extrabold ${bloc.montant === 0 ? "text-brand-muted" : ton === "orange" ? "text-orange-700" : "text-blue-700"}`}>{fcfa(bloc.montant)}</span>
          {lignes.length ? <span className="text-xs text-brand-muted">{lignes.length} {ouvert ? "▲" : "▼"}</span> : null}
        </span>
      </button>
      {ouvert && lignes.length ? (
        <ul className="divide-y divide-brand-line border-t border-brand-line px-4 text-sm">
          {lignes.map((l) => (
            <li key={l.id} className="flex items-center justify-between gap-3 py-2">
              <span className="truncate">
                {bloc.cle === "ventes_non_soldees" ? <Link href={`/clients/commandes/${l.id}`} className="hover:underline">{l.nom}</Link> : payable ? <Link href={`/fournisseurs/${l.id}`} className="hover:underline">{l.nom}</Link> : (l.nom ?? "—")}
                {l.en_retard ? <> <Badge ton="rouge">{l.en_retard} dépôt(s) en retard</Badge></> : null}
              </span>
              <span className="flex items-center gap-2">
                <span className="whitespace-nowrap font-semibold">{fcfa(l.montant)}</span>
                {payable ? <BoutonPayerFournisseur fournisseurId={Number(l.id)} nom={l.nom} montant={l.montant} onPaye={onPaye} /> : null}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      {lien && bloc.montant > 0 ? (
        <div className="border-t border-brand-line px-4 py-2 text-right">
          <Link href={lien.href} className="text-xs font-semibold text-[color:var(--brand-blue-end)]">{lien.label} →</Link>
        </div>
      ) : null}
    </div>
  );
}

"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import { chaineRequete, dateHeure, dateJ, exporterCsv, fcfa } from "@/lib/stock";
import { NATURES, usePeriodeCompta, type Ecriture, type Nature, type Pagine } from "@/lib/compta";
import { Badge, CarteChiffre, ChargerPlus, EnTete, Erreur, messageErreur, PiedExport, Tableau, usePaginationStock } from "@/components/stock/ui";
import { BarrePeriode, MontantSigne } from "@/components/comptabilite/ui";

type Reponse = {
  categories: { cle: string; libelle: string; nature: Nature }[];
  totaux: { produits: number; charges: number; encaissements: number; decaissements: number };
  soldes?: { tresorerie_ouverture: number; tresorerie_cloture: number };
  liste: Pagine<Ecriture>;
};

const TONS: Record<Nature, "vert" | "orange" | "bleu" | "rouge"> = { produit: "vert", charge: "orange", encaissement: "bleu", decaissement: "rouge" };

/** Journal de toutes les opérations financières de la période, exportable pour un comptable. */
export default function JournalComptaPage() {
  return (
    <Suspense fallback={<p className="py-16 text-center text-sm text-brand-muted">Chargement…</p>}>
      <Journal />
    </Suspense>
  );
}

function Journal() {
  const { token } = useAuth();
  const recherche = useSearchParams();
  const [filtres, setFiltres] = usePeriodeCompta();
  const [nature, setNature] = useState("");
  const [categorie, setCategorie] = useState(recherche.get("categorie") ?? "");
  const [texte, setTexte] = useState("");
  const [q, setQ] = useState("");
  const [erreurExport, setErreurExport] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setQ(texte), 350);
    return () => clearTimeout(t);
  }, [texte]);

  const params = { date_debut: filtres.date_debut, date_fin: filtres.date_fin, nature, categorie, q };
  const { lignes, meta, total, erreur, suivante, finie } = usePaginationStock<Ecriture, Reponse>(`/admin/comptabilite/journal${chaineRequete(params)}`, (d) => d.liste);
  const categories = (meta?.categories ?? []).filter((c) => !nature || c.nature === nature);

  async function exporter() {
    if (!token) return;
    try {
      const d = await apiFetch<Reponse>(`/admin/comptabilite/journal${chaineRequete({ ...params, tout: 1 })}`, { token });
      exporterCsv("journal-comptable", ["Date", "Nature", "Catégorie", "Libellé", "Tiers", "Commande", "Référence", "Montant (FCFA)", "Montant signé", "Trésorerie après", "Résultat cumulé"], d.liste.data.map((e) => [
        dateJ(e.date), NATURES[e.nature].label, e.libelle_categorie, e.libelle, e.tiers, e.commande_id, e.reference, e.montant,
        NATURES[e.nature].signe === "−" ? -e.montant : e.montant,
        e.solde_tresorerie ?? "", e.resultat_cumule ?? "",
      ]));
    } catch (e) {
      setErreurExport(messageErreur(e));
    }
  }

  const sel = "rounded-xl border border-brand-line bg-white px-3 py-2 text-sm text-brand-ink";
  return (
    <div className="flex flex-col gap-5">
      <EnTete titre="Journal des opérations" description="Toutes les opérations financières enregistrées sur la période : revenus, charges, entrées et sorties d’argent." />
      <BarrePeriode filtres={filtres} onChange={setFiltres}>
        <select className={sel} value={nature} onChange={(e) => { setNature(e.target.value); setCategorie(""); }} aria-label="Nature">
          <option value="">Toutes les natures</option>
          {(Object.keys(NATURES) as Nature[]).map((n) => <option key={n} value={n}>{NATURES[n].label}</option>)}
        </select>
        <select className={sel} value={categorie} onChange={(e) => setCategorie(e.target.value)} aria-label="Catégorie">
          <option value="">Toutes les catégories</option>
          {categories.map((c) => <option key={c.cle} value={c.cle}>{c.libelle}</option>)}
        </select>
        <input value={texte} onChange={(e) => setTexte(e.target.value)} placeholder="Libellé, tiers, référence, #commande…" className={`${sel} min-w-[200px] flex-1`} aria-label="Recherche" />
      </BarrePeriode>

      {meta ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <CarteChiffre titre="Revenus" ton="vert" valeur={fcfa(meta.totaux.produits)} />
          <CarteChiffre titre="Charges" ton="orange" valeur={fcfa(meta.totaux.charges)} />
          <CarteChiffre titre="Entrées d’argent" valeur={fcfa(meta.totaux.encaissements)} />
          <CarteChiffre titre="Sorties d’argent" ton="rouge" valeur={fcfa(meta.totaux.decaissements)} />
        </div>
      ) : null}
      {meta?.soldes ? (
        <div className="grid gap-3 sm:grid-cols-3">
          <CarteChiffre titre="Argent disponible en début de période" valeur={fcfa(meta.soldes.tresorerie_ouverture)} />
          <CarteChiffre titre="Argent disponible en fin de période" ton={meta.soldes.tresorerie_cloture < 0 ? "rouge" : "vert"} valeur={fcfa(meta.soldes.tresorerie_cloture)} />
          <CarteChiffre titre="Bénéfice de la période" ton={meta.totaux.produits - meta.totaux.charges < 0 ? "rouge" : "vert"} valeur={fcfa(meta.totaux.produits - meta.totaux.charges)} />
        </div>
      ) : null}
      <p className="-mt-2 text-xs text-brand-muted">
        Chaque ligne indique ce qui reste après l’opération : l’argent disponible pour une entrée ou une sortie d’argent, le bénéfice cumulé de la période pour un revenu ou une charge (calculés sur toutes les opérations, même filtrées).
      </p>

      <Erreur message={erreur ?? erreurExport} />
      <Tableau
        lignes={lignes}
        cle={(e) => e.id}
        vide="Aucune opération pour ces critères."
        colonnes={[
          { titre: "Date", rendu: (e) => dateHeure(e.date) },
          { titre: "Nature", rendu: (e) => <Badge ton={TONS[e.nature]}>{NATURES[e.nature].label}</Badge> },
          {
            titre: "Opération",
            rendu: (e) => (
              <span>
                <span className="text-brand-ink">{e.libelle}</span>
                <span className="block text-xs text-brand-muted">{e.libelle_categorie}</span>
              </span>
            ),
          },
          { titre: "Tiers", rendu: (e) => e.tiers ?? "—" },
          {
            titre: "Réf.",
            rendu: (e) => (
              <span className="text-xs">
                {e.commande_id ? <Link href={`/clients/commandes/${e.commande_id}`} className="font-semibold text-[color:var(--brand-blue-end)] hover:underline">#{e.commande_id}</Link> : null}
                {e.reference ? <span className="block text-brand-muted">{e.reference}</span> : null}
                {!e.commande_id && !e.reference ? "—" : null}
              </span>
            ),
          },
          {
            titre: "Montant",
            classe: "text-right",
            rendu: (e) => {
              // Une reprise (commission annulée) est une charge négative : elle s'ajoute au résultat.
              const moins = (NATURES[e.nature].signe === "−") !== (e.montant < 0);
              return <MontantSigne v={e.montant} signe={moins ? "−" : "+"} className={`font-semibold ${moins ? "text-orange-700" : "text-brand-ink"}`} />;
            },
          },
          {
            titre: "Reste après",
            classe: "text-right",
            rendu: (e) => {
              const tresorerie = e.solde_tresorerie !== null && e.solde_tresorerie !== undefined;
              const v = tresorerie ? e.solde_tresorerie : e.resultat_cumule;
              if (v === null || v === undefined) return "—";
              return (
                <span className="whitespace-nowrap">
                  <span className={`font-semibold ${v < 0 ? "text-rose-600" : "text-brand-ink"}`}>{fcfa(v)}</span>
                  <span className="block text-[11px] text-brand-muted">{tresorerie ? "argent disponible" : "bénéfice cumulé"}</span>
                </span>
              );
            },
          },
        ]}
      />
      <ChargerPlus onVisible={suivante} finie={finie} />
      <PiedExport onCsv={exporter} total={total} />
    </div>
  );
}

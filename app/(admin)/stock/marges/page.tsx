"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { chaineRequete, CIRCUITS, dateJ, exporterCsv, libelleType, pct, type Pagine } from "@/lib/stock";
import { GardeStock } from "@/components/stock/GardeStock";
import { Badge, BarreFiltres, CarteChiffre, ChargerPlus, EnTete, Erreur, Montant, NonDispo, PiedExport, Tableau, useFiltresStock, usePaginationStock } from "@/components/stock/ui";

type LigneColis = {
  id: number;
  commande_id: number;
  date_livraison: string;
  produit: string | null;
  circuit: string;
  type_transaction: string;
  prix_vente: number;
  prix_achat: number | null;
  total_couts: number;
  marge_reelle: number | null;
  marge_pct: number | null;
  alerte: "negative" | "faible" | null;
  origine: "reprise" | "catalogue" | null;
};
type Reponse = {
  totaux: { colis: number; chiffre_affaires: number; achats: number; couts: number; marge: number | null; marge_pct: number | null; colis_sans_marge: number };
  seuil_marge_faible: number;
  colis: Pagine<LigneColis>;
};

export default function MargesStock() {
  return <GardeStock page="marges">{() => <Liste />}</GardeStock>;
}

function Liste() {
  const router = useRouter();
  const [filtres, setFiltres] = useFiltresStock();
  const [circuit, setCircuit] = useState("");
  const [faible, setFaible] = useState(false);
  const chemin = `/admin/stock/colis${chaineRequete({
    date_debut: filtres.date_debut, date_fin: filtres.date_fin, lieu_id: filtres.lieu_id, fournisseur_id: filtres.fournisseur_id,
    type_transaction: filtres.type_transaction, circuit, marge_faible: faible ? 1 : null,
  })}`;
  const { lignes, meta, total, charge, finie, erreur, suivante } = usePaginationStock<LigneColis, Reponse>(chemin, (d) => d.colis);
  const t = meta?.totaux;
  const sel = "rounded-xl border border-brand-line bg-white px-3 py-2 text-sm";

  return (
    <>
      <EnTete titre="Marge par produit" description="Marge réelle de chaque colis livré : prix de vente − prix d’achat − commissions − surcoût de livraison − coûts antérieurs." />
      <BarreFiltres
        champs={["periode", "lieu", "fournisseur", "type"]}
        filtres={filtres}
        onChange={setFiltres}
        extra={
          <>
            <select className={sel} value={circuit} onChange={(e) => setCircuit(e.target.value)} aria-label="Circuit">
              <option value="">Tous les circuits</option>
              {Object.entries(CIRCUITS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={faible} onChange={(e) => setFaible(e.target.checked)} /> Marge faible uniquement
            </label>
          </>
        }
      />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <CarteChiffre titre="Colis livrés" valeur={t ? t.colis : <NonDispo />} />
        <CarteChiffre titre="Chiffre d’affaires" valeur={<Montant v={t?.colis ? t.chiffre_affaires : null} />} />
        <CarteChiffre titre="Achats" valeur={<Montant v={t?.colis ? t.achats : null} />} ton="gris" />
        <CarteChiffre titre="Coûts" valeur={<Montant v={t?.colis ? t.couts : null} />} ton="orange" />
        <CarteChiffre titre="Marge réelle" valeur={<Montant v={t?.marge ?? null} />} sous={t?.marge_pct !== null && t?.marge_pct !== undefined ? pct(t.marge_pct) : undefined} ton="vert" />
      </div>
      {t && t.colis_sans_marge > 0 ? (
        <p className="text-xs text-brand-muted">{t.colis_sans_marge} colis sans prix d’achat connu : comptés dans le chiffre d’affaires, pas dans la marge.</p>
      ) : null}
      <Erreur message={erreur} />
      {!charge ? (
        <p className="py-10 text-center text-sm text-brand-muted">Chargement…</p>
      ) : (
        <Tableau
          lignes={lignes}
          cle={(l) => l.id}
          onClic={(l) => router.push(`/stock/marges/${l.id}`)}
          classeLigne={(l) => (l.alerte === "negative" ? "bg-red-50" : l.alerte === "faible" ? "bg-amber-50" : "")}
          vide="Aucun colis livré sur la période."
          colonnes={[
            { titre: "Livré le", rendu: (l) => dateJ(l.date_livraison) },
            { titre: "Commande", rendu: (l) => `#${l.commande_id}` },
            {
              titre: "Produit", carte: "titre" as const,
              rendu: (l) => (
                <span>
                  <span className="font-semibold">{l.produit}</span>
                  {l.origine === "reprise" ? <span className="block text-[11px] text-brand-muted">Historique repris</span> : l.origine === "catalogue" ? <span className="block text-[11px] text-brand-muted">Vendu hors stock identifié</span> : null}
                </span>
              ),
            },
            { titre: "Circuit", carte: "statut" as const, rendu: (l) => <Badge ton="gris">{CIRCUITS[l.circuit] ?? l.circuit}</Badge> },
            { titre: "Type", rendu: (l) => libelleType(l.type_transaction) },
            { titre: "Prix de vente", carte: "pied" as const, classe: "text-right", rendu: (l) => <Montant v={l.prix_vente} /> },
            { titre: "Prix d’achat", classe: "text-right", rendu: (l) => <Montant v={l.prix_achat} /> },
            { titre: "Coûts", classe: "text-right", rendu: (l) => <Montant v={l.total_couts} /> },
            {
              titre: "Marge réelle", carte: "pied" as const,
              classe: "text-right",
              rendu: (l) => (
                <span className={l.marge_reelle !== null && l.marge_reelle < 0 ? "font-bold text-red-600" : "font-bold"}>
                  <Montant v={l.marge_reelle} />
                  <span className="block text-xs font-normal text-brand-muted">{pct(l.marge_pct)}</span>
                </span>
              ),
            },
            { titre: "Alerte", rendu: (l) => (l.alerte === "negative" ? <Badge ton="rouge">Négative</Badge> : l.alerte === "faible" ? <Badge ton="orange">Faible</Badge> : null) },
          ]}
        />
      )}
      <ChargerPlus onVisible={suivante} finie={finie} />
      <PiedExport
        total={total}
        onCsv={() =>
          exporterCsv(
            "stock-marges",
            ["Livré le", "Commande", "Produit", "Circuit", "Type", "Prix de vente", "Prix d'achat", "Coûts", "Marge réelle", "Marge %"],
            lignes.map((l) => [dateJ(l.date_livraison), l.commande_id, l.produit, CIRCUITS[l.circuit], libelleType(l.type_transaction), l.prix_vente, l.prix_achat, l.total_couts, l.marge_reelle, l.marge_pct]),
          )
        }
      />
    </>
  );
}

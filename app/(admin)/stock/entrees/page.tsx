"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { chaineRequete, dateJ, exporterCsv, libelleType, type DroitsStock, type LieuCourt, type Pagine, ongletDemande } from "@/lib/stock";
import { GardeStock } from "@/components/stock/GardeStock";
import { Badge, BadgeStatut, BarreFiltres, BoutonPrincipal, ChargerPlus, EnTete, Erreur, Montant, Onglets, PiedExport, Tableau, Texte, useFiltresStock, usePaginationStock } from "@/components/stock/ui";

type LigneEntree = {
  id: number;
  numero: string | null;
  date: string;
  fournisseur: string | null;
  type_transaction: string;
  lieu: LieuCourt | null;
  articles: number;
  total_achat: number | null;
  saisi_par: string;
  statut: string;
};
type Reponse = { compteurs: Record<string, number>; entrees: Pagine<LigneEntree> };
type Onglet = "brouillon" | "a_valider" | "validee" | "refusee";

export default function EntreesStock() {
  return <GardeStock page="entrees">{(d) => <Liste droits={d} />}</GardeStock>;
}

function Liste({ droits }: { droits: DroitsStock }) {
  const router = useRouter();
  const [filtres, setFiltres] = useFiltresStock();
  const [onglet, setOnglet] = useState<Onglet>(() => ongletDemande<Onglet>(["brouillon", "a_valider", "validee", "refusee"], "a_valider"));
  const chemin = `/admin/stock/entrees${chaineRequete({
    onglet, q: filtres.q, fournisseur_id: filtres.fournisseur_id, type_transaction: filtres.type_transaction, lieu_id: filtres.lieu_id,
    date_debut: filtres.date_debut, date_fin: filtres.date_fin,
  })}`;
  const { lignes, meta, total, charge, finie, erreur, suivante } = usePaginationStock<LigneEntree, Reponse>(chemin, (d) => d.entrees);
  const c = meta?.compteurs ?? {};
  const prix = droits.voit_prix_achat;

  return (
    <>
      <EnTete
        titre="Entrées"
        description="Réceptions fournisseur : la gestionnaire saisit, le DG valide. Le stock n’augmente qu’à la validation."
        action={<BoutonPrincipal onClick={() => router.push("/stock/entrees/nouvelle")}>+ Nouvelle entrée</BoutonPrincipal>}
      />
      <Onglets
        actif={onglet}
        onChange={setOnglet}
        onglets={[
          { id: "brouillon", label: "Brouillons", compteur: c.brouillon },
          { id: "a_valider", label: "À valider", compteur: c.a_valider },
          { id: "validee", label: "Validées" },
          { id: "refusee", label: "Refusées", compteur: c.refusee },
        ]}
      />
      <BarreFiltres champs={["periode", "fournisseur", "type", "lieu", "recherche"]} filtres={filtres} onChange={setFiltres} placeholder="N° d’entrée ou de bon" />
      <Erreur message={erreur} />
      {!charge ? (
        <p className="py-10 text-center text-sm text-brand-muted">Chargement…</p>
      ) : (
        <Tableau
          lignes={lignes}
          cle={(l) => l.id}
          onClic={(l) => router.push(`/stock/entrees/${l.id}`)}
          vide="Aucune entrée dans cet onglet."
          colonnes={[
            { titre: "N°", carte: "titre" as const, rendu: (l) => <span className="font-semibold">{l.numero ?? "Brouillon"}</span> },
            { titre: "Date", rendu: (l) => <Texte v={dateJ(l.date)} /> },
            { titre: "Fournisseur", rendu: (l) => <Texte v={l.fournisseur} /> },
            { titre: "Type", rendu: (l) => <Badge ton="gris">{libelleType(l.type_transaction)}</Badge> },
            { titre: "Lieu d’arrivée", rendu: (l) => <Texte v={l.lieu?.nom ?? (l.type_transaction === "sous_traitance" ? "Reste chez le fournisseur" : null)} /> },
            { titre: "Articles", carte: "pied" as const, classe: "text-right", rendu: (l) => l.articles },
            ...(prix ? [{ titre: "Total d’achat", carte: "pied" as const, classe: "text-right", rendu: (l: LigneEntree) => <Montant v={l.total_achat} /> }] : []),
            { titre: "Saisi par", rendu: (l) => l.saisi_par },
            { titre: "Statut", carte: "statut" as const, rendu: (l) => <BadgeStatut statut={l.statut} /> },
          ]}
        />
      )}
      <ChargerPlus onVisible={suivante} finie={finie} />
      <PiedExport
        total={total}
        onCsv={() =>
          exporterCsv(
            "stock-entrees",
            ["N°", "Date", "Fournisseur", "Type", "Lieu", "Articles", ...(prix ? ["Total d'achat"] : []), "Saisi par", "Statut"],
            lignes.map((l) => [l.numero, dateJ(l.date), l.fournisseur, libelleType(l.type_transaction), l.lieu?.nom, l.articles, ...(prix ? [l.total_achat] : []), l.saisi_par, l.statut]),
          )
        }
      />
    </>
  );
}

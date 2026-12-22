"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { chaineRequete, dateHeure, exporterCsv, type DroitsStock, type Pagine } from "@/lib/stock";
import { GardeStock } from "@/components/stock/GardeStock";
import { BadgeStatut, BarreFiltres, ChargerPlus, EnTete, Erreur, Montant, Onglets, PiedExport, Tableau, Texte, useFiltresStock, usePaginationStock } from "@/components/stock/ui";

type LigneST = {
  id: number;
  commande_id: number;
  date: string;
  produit: string | null;
  quantite: number;
  fournisseur: string | null;
  client: string | null;
  commune: string | null;
  prix_vente: number;
  prix_fournisseur: number | null;
  statut: string;
};
type Reponse = { compteurs: Record<string, number>; sous_traitances: Pagine<LigneST> };
type Onglet = "a_envoyer" | "en_attente" | "livrees" | "annulees";

export default function SousTraitanceStock() {
  return <GardeStock page="sous_traitance">{(d) => <Liste droits={d} />}</GardeStock>;
}

function Liste({ droits }: { droits: DroitsStock }) {
  const router = useRouter();
  const [filtres, setFiltres] = useFiltresStock();
  const [onglet, setOnglet] = useState<Onglet>("a_envoyer");
  const chemin = `/admin/stock/sous-traitance${chaineRequete({ onglet, fournisseur_id: filtres.fournisseur_id })}`;
  const { lignes, meta, total, charge, finie, erreur, suivante } = usePaginationStock<LigneST, Reponse>(chemin, (d) => d.sous_traitances);
  const c = meta?.compteurs ?? {};
  const prix = droits.voit_prix_achat;

  return (
    <>
      <EnTete titre="Sous-traitance" description="Commandes livrées directement par le fournisseur : envoyez-lui la fiche, puis suivez chaque étape." />
      <Onglets
        actif={onglet}
        onChange={setOnglet}
        onglets={[
          { id: "a_envoyer", label: "À envoyer", compteur: c.a_envoyer },
          { id: "en_attente", label: "En attente fournisseur", compteur: c.en_attente },
          { id: "livrees", label: "Livrées" },
          { id: "annulees", label: "Annulées / échecs" },
        ]}
      />
      <BarreFiltres champs={["fournisseur"]} filtres={filtres} onChange={setFiltres} />
      <Erreur message={erreur} />
      {!charge ? (
        <p className="py-10 text-center text-sm text-brand-muted">Chargement…</p>
      ) : (
        <Tableau
          lignes={lignes}
          cle={(l) => l.id}
          onClic={(l) => router.push(`/stock/sous-traitance/${l.id}`)}
          vide="Aucune sous-traitance dans cet onglet."
          colonnes={[
            { titre: "Commande", carte: "titre" as const, rendu: (l) => <span className="font-semibold">#{l.commande_id}</span> },
            { titre: "Date", rendu: (l) => dateHeure(l.date) },
            { titre: "Produit", rendu: (l) => `${l.quantite > 1 ? `${l.quantite} × ` : ""}${l.produit ?? ""}` },
            { titre: "Fournisseur", rendu: (l) => <Texte v={l.fournisseur} /> },
            { titre: "Client", rendu: (l) => <Texte v={l.client} /> },
            { titre: "Commune", rendu: (l) => <Texte v={l.commune} /> },
            { titre: "Prix de vente", carte: "pied" as const, classe: "text-right", rendu: (l) => <Montant v={l.prix_vente} /> },
            ...(prix ? [{ titre: "Prix fournisseur", carte: "pied" as const, classe: "text-right", rendu: (l: LigneST) => <Montant v={l.prix_fournisseur} /> }] : []),
            { titre: "Statut", carte: "statut" as const, rendu: (l) => <BadgeStatut statut={l.statut} /> },
          ]}
        />
      )}
      <ChargerPlus onVisible={suivante} finie={finie} />
      <PiedExport
        total={total}
        onCsv={() =>
          exporterCsv(
            "stock-sous-traitance",
            ["Commande", "Date", "Produit", "Quantité", "Fournisseur", "Client", "Commune", "Prix de vente", ...(prix ? ["Prix fournisseur"] : []), "Statut"],
            lignes.map((l) => [l.commande_id, dateHeure(l.date), l.produit, l.quantite, l.fournisseur, l.client, l.commune, l.prix_vente, ...(prix ? [l.prix_fournisseur] : []), l.statut]),
          )
        }
      />
    </>
  );
}

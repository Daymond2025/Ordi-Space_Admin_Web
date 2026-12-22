"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { chaineRequete, dateHeure, exporterCsv, type DroitsStock, type LieuCourt, type Pagine, ongletDemande } from "@/lib/stock";
import { GardeStock } from "@/components/stock/GardeStock";
import { Badge, BadgeStatut, BarreFiltres, BoutonPrincipal, ChargerPlus, EnTete, Erreur, Onglets, PiedExport, Tableau, Texte, useFiltresStock, usePaginationStock } from "@/components/stock/ui";

type LigneTransfert = {
  id: number;
  numero: string;
  date_depart: string;
  de: LieuCourt | null;
  vers: LieuCourt | null;
  articles: number;
  cree_par: string;
  statut: string;
  heures_ecoulees: number;
  en_retard: boolean;
};
type Reponse = { compteurs: Record<string, number>; transferts: Pagine<LigneTransfert> };
type Onglet = "en_transit" | "a_recevoir" | "recus" | "avec_ecart";

export default function TransfertsStock() {
  return <GardeStock page="transferts">{(d) => <Liste droits={d} />}</GardeStock>;
}

function Liste({ droits }: { droits: DroitsStock }) {
  const router = useRouter();
  const [filtres, setFiltres] = useFiltresStock();
  const [onglet, setOnglet] = useState<Onglet>(() => ongletDemande<Onglet>(["en_transit", "a_recevoir", "recus", "avec_ecart"], droits.lieu_id ? "a_recevoir" : "en_transit"));
  const chemin = `/admin/stock/transferts${chaineRequete({ onglet, q: filtres.q, lieu_id: filtres.lieu_id, date_debut: filtres.date_debut, date_fin: filtres.date_fin })}`;
  const { lignes, meta, total, charge, finie, erreur, suivante } = usePaginationStock<LigneTransfert, Reponse>(chemin, (d) => d.transferts);
  const c = meta?.compteurs ?? {};

  return (
    <>
      <EnTete
        titre="Transferts"
        description="Déplacements entre l’entrepôt et les points relais. Chaque unité est scannée au départ et à l’arrivée."
        action={<BoutonPrincipal onClick={() => router.push("/stock/transferts/nouveau")}>+ Nouveau transfert</BoutonPrincipal>}
      />
      <Onglets
        actif={onglet}
        onChange={setOnglet}
        onglets={[
          { id: "en_transit", label: "En transit", compteur: c.en_transit },
          ...(droits.lieu_id ? [{ id: "a_recevoir" as const, label: "À recevoir chez moi", compteur: c.a_recevoir }] : []),
          { id: "recus", label: "Reçus" },
          { id: "avec_ecart", label: "Avec écart", compteur: c.avec_ecart },
        ]}
      />
      <BarreFiltres champs={["periode", "lieu", "recherche"]} filtres={filtres} onChange={setFiltres} placeholder="N° de transfert" />
      <Erreur message={erreur} />
      {!charge ? (
        <p className="py-10 text-center text-sm text-brand-muted">Chargement…</p>
      ) : (
        <Tableau
          lignes={lignes}
          cle={(l) => l.id}
          onClic={(l) => router.push(`/stock/transferts/${l.id}`)}
          classeLigne={(l) => (l.en_retard ? "bg-red-50" : "")}
          vide="Aucun transfert dans cet onglet."
          colonnes={[
            { titre: "N°", carte: "titre" as const, rendu: (l) => <span className="font-semibold">{l.numero}</span> },
            { titre: "Départ", rendu: (l) => dateHeure(l.date_depart) },
            { titre: "De → Vers", rendu: (l) => <Texte v={`${l.de?.nom ?? "?"} → ${l.vers?.nom ?? "?"}`} /> },
            { titre: "Articles", carte: "pied" as const, classe: "text-right", rendu: (l) => l.articles },
            { titre: "Créé par", rendu: (l) => l.cree_par },
            {
              titre: "Statut", carte: "statut" as const,
              rendu: (l) => (
                <span className="flex flex-wrap gap-1">
                  <BadgeStatut statut={l.statut} />
                  {l.en_retard ? <Badge ton="rouge">En retard ({l.heures_ecoulees} h)</Badge> : null}
                </span>
              ),
            },
          ]}
        />
      )}
      <ChargerPlus onVisible={suivante} finie={finie} />
      <PiedExport
        total={total}
        onCsv={() =>
          exporterCsv("stock-transferts", ["N°", "Départ", "De", "Vers", "Articles", "Créé par", "Statut"], lignes.map((l) => [l.numero, dateHeure(l.date_depart), l.de?.nom, l.vers?.nom, l.articles, l.cree_par, l.statut]))
        }
      />
    </>
  );
}

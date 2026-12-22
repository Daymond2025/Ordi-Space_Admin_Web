"use client";

import Link from "next/link";
import { useState } from "react";
import { chaineRequete, dateHeure, exporterCsv, LIBELLES_MOUVEMENTS, type MouvementStock, type Pagine } from "@/lib/stock";
import { GardeStock } from "@/components/stock/GardeStock";
import { BarreFiltres, ChargerPlus, EnTete, Erreur, Montant, PiedExport, Tableau, Texte, useFiltresStock, usePaginationStock } from "@/components/stock/ui";

type Reponse = { mouvements: Pagine<MouvementStock>; types: string[]; utilisateurs: { id: number; nom: string }[] };

export default function JournalStock() {
  return <GardeStock page="journal">{() => <Liste />}</GardeStock>;
}

function Liste() {
  const [filtres, setFiltres] = useFiltresStock();
  const [type, setType] = useState("");
  const [utilisateur, setUtilisateur] = useState("");
  const chemin = `/admin/stock/journal${chaineRequete({
    date_debut: filtres.date_debut, date_fin: filtres.date_fin, lieu_id: filtres.lieu_id, q: filtres.q, type, user_id: utilisateur,
  })}`;
  const { lignes, meta, total, charge, finie, erreur, suivante } = usePaginationStock<MouvementStock, Reponse>(chemin, (d) => d.mouvements);
  const sel = "rounded-xl border border-brand-line bg-white px-3 py-2 text-sm";

  return (
    <>
      <EnTete titre="Journal" description="Tous les mouvements de stock, dans l’ordre. Le journal ne se modifie ni ne s’efface : une erreur se corrige par un nouveau mouvement." />
      <BarreFiltres
        champs={["periode", "lieu", "recherche"]}
        filtres={filtres}
        onChange={setFiltres}
        placeholder="N° de série, commande ou référence"
        extra={
          <>
            <select className={sel} value={type} onChange={(e) => setType(e.target.value)} aria-label="Type de mouvement">
              <option value="">Tous les mouvements</option>
              {meta?.types.map((t) => <option key={t} value={t}>{LIBELLES_MOUVEMENTS[t] ?? t}</option>)}
            </select>
            <select className={sel} value={utilisateur} onChange={(e) => setUtilisateur(e.target.value)} aria-label="Utilisateur">
              <option value="">Tous les utilisateurs</option>
              {meta?.utilisateurs.map((u) => <option key={u.id} value={u.id}>{u.nom}</option>)}
            </select>
          </>
        }
      />
      <Erreur message={erreur} />
      {!charge ? (
        <p className="py-10 text-center text-sm text-brand-muted">Chargement…</p>
      ) : (
        <Tableau
          lignes={lignes}
          cle={(m) => m.id}
          vide="Aucun mouvement sur la période."
          colonnes={[
            { titre: "Date", rendu: (m) => dateHeure(m.date) },
            { titre: "Mouvement", carte: "titre" as const, rendu: (m) => <span className="font-semibold">{LIBELLES_MOUVEMENTS[m.type] ?? m.type}</span> },
            { titre: "Produit", rendu: (m) => (m.produit ? <Link href={`/stock/produits/${m.produit.id}`} className="hover:underline">{m.produit.nom}</Link> : <Texte v={null} />) },
            { titre: "Unité", rendu: (m) => (m.unite ? <Link href={`/stock/unites/${m.unite.id}`} className="font-mono text-xs hover:underline">{m.unite.identifiant}</Link> : <Texte v={null} />) },
            { titre: "Qté", carte: "pied" as const, classe: "text-right", rendu: (m) => m.quantite },
            { titre: "De → Vers", rendu: (m) => <Texte v={[m.de?.nom, m.vers?.nom].filter(Boolean).join(" → ") || null} /> },
            { titre: "Valeur", carte: "pied" as const, classe: "text-right", rendu: (m) => <Montant v={m.valeur} /> },
            { titre: "Référence", rendu: (m) => <Texte v={m.reference ?? (m.commande_id ? `CMD-${m.commande_id}` : null)} /> },
            { titre: "Motif", rendu: (m) => <span className="text-xs text-brand-muted">{m.motif}</span> },
            { titre: "Fait par", rendu: (m) => <span>{m.fait_par}{m.valide_par ? <span className="block text-xs text-brand-muted">validé par {m.valide_par}</span> : null}</span> },
          ]}
        />
      )}
      <ChargerPlus onVisible={suivante} finie={finie} />
      <PiedExport
        total={total}
        onCsv={() =>
          exporterCsv(
            "stock-journal",
            ["Date", "Mouvement", "Produit", "Unité", "Quantité", "De", "Vers", "Valeur", "Référence", "Motif", "Fait par", "Validé par"],
            lignes.map((m) => [dateHeure(m.date), LIBELLES_MOUVEMENTS[m.type] ?? m.type, m.produit?.nom, m.unite?.identifiant, m.quantite, m.de?.nom, m.vers?.nom, m.valeur, m.reference, m.motif, m.fait_par, m.valide_par]),
          )
        }
      />
    </>
  );
}

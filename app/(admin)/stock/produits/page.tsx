"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import { chaineRequete, ETATS, exporterCsv, libelleType, pct, useOptionsStock, type DroitsStock } from "@/lib/stock";
import { GardeStock } from "@/components/stock/GardeStock";
import { Badge, BarreFiltres, BoutonPrincipal, EnTete, Erreur, messageErreur, Montant, PiedExport, Tableau, Texte, useFiltresStock } from "@/components/stock/ui";

export type LigneProduit = {
  id: number;
  nom: string;
  photo_url: string | null;
  categorie: string | null;
  etat: string;
  type_transaction: string | null;
  fournisseur: string | null;
  disponible: number;
  reserve: number;
  non_publie: number;
  seuil_alerte: number;
  prix_achat: number | null;
  prix_vente: number | null;
  marge_entree: number | null;
  suivi_serie: boolean;
  produit_id: number | null;
  source_reference: "stock" | "catalogue" | null;
  catalogue_non_identifie: number;
};

export default function ProduitsStock() {
  return (
    <GardeStock page="produits">
      {(d) => (
        <Suspense>
          <Liste droits={d} />
        </Suspense>
      )}
    </GardeStock>
  );
}

function Liste({ droits }: { droits: DroitsStock }) {
  const { token } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const options = useOptionsStock(token);
  const [filtres, setFiltres] = useFiltresStock();
  const [categorie, setCategorie] = useState("");
  const [marque, setMarque] = useState("");
  const [etat, setEtat] = useState("");
  const [dispo, setDispo] = useState(params.get("disponibilite") ?? "tous");
  const [resultat, setResultat] = useState<{ cle: string; lignes: LigneProduit[] } | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  const cle = chaineRequete({
    q: filtres.q, lieu_id: filtres.lieu_id, fournisseur_id: filtres.fournisseur_id, type_transaction: filtres.type_transaction,
    categorie_id: categorie, marque, etat, disponibilite: dispo,
  });

  useEffect(() => {
    if (!token) return;
    apiFetch<LigneProduit[]>(`/admin/stock/produits${cle}`, { token })
      .then((lignes) => setResultat({ cle, lignes }))
      .catch((e) => setErreur(messageErreur(e)));
  }, [token, cle]);

  const lignes = resultat?.lignes ?? [];
  const sel = "rounded-xl border border-brand-line bg-white px-3 py-2 text-sm";
  const prix = droits.voit_prix_achat;

  return (
    <>
      <EnTete
        titre="Produits"
        description="Modèles du catalogue de stock : quantités disponibles et réservées, prix et marge d’entrée."
        action={droits.role !== "responsable_relais" ? <BoutonPrincipal onClick={() => router.push("/stock/produits/nouveau")}>+ Nouveau produit</BoutonPrincipal> : undefined}
      />
      <BarreFiltres
        champs={["recherche", "lieu", "fournisseur", "type"]}
        filtres={filtres}
        onChange={setFiltres}
        placeholder="Nom, modèle ou numéro de série"
        extra={
          <>
            <select className={sel} value={categorie} onChange={(e) => setCategorie(e.target.value)} aria-label="Catégorie">
              <option value="">Toutes catégories</option>
              {options?.categories.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
            </select>
            <select className={sel} value={marque} onChange={(e) => setMarque(e.target.value)} aria-label="Marque">
              <option value="">Toutes marques</option>
              {options?.marques.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
            <select className={sel} value={etat} onChange={(e) => setEtat(e.target.value)} aria-label="État">
              <option value="">Tous états</option>
              {Object.entries(ETATS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <select className={sel} value={dispo} onChange={(e) => setDispo(e.target.value)} aria-label="Disponibilité">
              <option value="tous">Tous</option>
              <option value="disponibles">Disponibles</option>
              <option value="rupture">En rupture</option>
            </select>
          </>
        }
      />
      <Erreur message={erreur} />
      {!resultat ? (
        <p className="py-10 text-center text-sm text-brand-muted">Chargement…</p>
      ) : (
        <Tableau
          lignes={lignes}
          cle={(l) => l.id}
          onClic={(l) => router.push(`/stock/produits/${l.id}`)}
          vide="Aucun produit ne correspond aux filtres."
          colonnes={[
            {
              titre: "Photo",
              mobile: false,
              rendu: (l) =>
                l.photo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={l.photo_url} alt="" className="h-10 w-10 rounded-lg border border-brand-line object-cover" />
                ) : (
                  <span className="block h-10 w-10 rounded-lg bg-gray-100" />
                ),
            },
            {
              titre: "Produit",
              rendu: (l) => (
                <span>
                  <span className="font-semibold">{l.nom}</span>
                  {l.non_publie > 0 ? <span className="ml-2"><Badge ton="orange">{l.non_publie} non publiée(s)</Badge></span> : null}
                </span>
              ),
            },
            { titre: "Catégorie", rendu: (l) => <Texte v={l.categorie} /> },
            { titre: "État", rendu: (l) => <Badge ton="bleu">{ETATS[l.etat] ?? l.etat}</Badge> },
            { titre: "Type", rendu: (l) => (l.type_transaction ? <Badge ton="gris">{libelleType(l.type_transaction)}</Badge> : <Texte v={null} />) },
            {
              titre: "Fournisseur",
              rendu: (l) => (
                <span>
                  <Texte v={l.fournisseur ?? (l.source_reference === "catalogue" ? "Ordi’Space" : null)} />
                  {l.source_reference === "catalogue" ? <span className="block text-[11px] text-brand-muted">selon le catalogue</span> : null}
                </span>
              ),
            },
            {
              titre: "Disponible",
              classe: "text-right",
              rendu: (l) =>
                l.type_transaction === "sous_traitance" ? (
                  <span className="text-xs text-brand-muted">Chez le fournisseur</span>
                ) : (
                  <span className="inline-flex flex-col items-end gap-1">
                    <Badge ton={l.disponible === 0 ? "rouge" : l.disponible <= l.seuil_alerte ? "orange" : "vert"}>{l.disponible}</Badge>
                    {l.catalogue_non_identifie > 0 ? <span className="text-[11px] text-brand-muted" title="Quantité au catalogue sans numéro de série saisi">+{l.catalogue_non_identifie} au catalogue</span> : null}
                  </span>
                ),
            },
            { titre: "Réservé", classe: "text-right", rendu: (l) => l.reserve },
            ...(prix ? [{ titre: "Prix d’achat", classe: "text-right", rendu: (l: LigneProduit) => <Montant v={l.prix_achat} /> }] : []),
            { titre: "Prix de vente", classe: "text-right", rendu: (l) => <Montant v={l.prix_vente} /> },
            ...(prix
              ? [{
                  titre: "Marge d’entrée",
                  classe: "text-right",
                  rendu: (l: LigneProduit) =>
                    l.marge_entree === null ? <Texte v={null} /> : (
                      <span className={l.marge_entree < 0 ? "text-red-600" : ""}>
                        <Montant v={l.marge_entree} />
                        <span className="block text-xs text-brand-muted">{l.prix_vente ? pct(Math.round((l.marge_entree / l.prix_vente) * 1000) / 10) : ""}</span>
                      </span>
                    ),
                }]
              : []),
          ]}
        />
      )}
      <PiedExport
        total={lignes.length}
        onCsv={() =>
          exporterCsv(
            "stock-produits",
            ["Produit", "Catégorie", "État", "Type", "Fournisseur", "Disponible", "Réservé", ...(prix ? ["Prix d'achat"] : []), "Prix de vente", ...(prix ? ["Marge d'entrée"] : [])],
            lignes.map((l) => [l.nom, l.categorie, ETATS[l.etat], libelleType(l.type_transaction), l.fournisseur, l.disponible, l.reserve, ...(prix ? [l.prix_achat] : []), l.prix_vente, ...(prix ? [l.marge_entree] : [])]),
          )
        }
      />
    </>
  );
}

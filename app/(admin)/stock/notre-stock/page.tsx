"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { GardeStock } from "@/components/stock/GardeStock";
import { useRessource } from "@/lib/compta-saisies";
import { API_STOCK, n, STATUTS_PRODUIT, type DroitsEcran, type ProduitLigne } from "@/lib/stock-gestion";
import { F, Photo, StkShell } from "@/components/stock-gestion/stk";
import { Chargement } from "@/components/comptabilite/cpt";

const FILTRES: [string, string, (p: ProduitLigne) => boolean][] = [
  ["", "Tous", () => true],
  ["ok", "En stock", (p) => p.statut === "ok"],
  ["bas", "Stock bas", (p) => p.statut === "bas"],
  ["rupture", "Rupture", (p) => p.statut === "rupture"],
  ["cat", "Au catalogue", (p) => !!p.publie],
  ["rel", "En point relais", (p) => p.relais > 0],
  ["non", "Non distribués", (p) => !p.publie && p.relais === 0],
];

/** « Notre stock » : tous les produits, même en rupture ; un clic ouvre la fiche. */
export default function NotreStock() {
  return <GardeStock page="tableau_de_bord">{() => <Contenu />}</GardeStock>;
}

function Contenu() {
  const { token } = useAuth();
  const { data, erreur } = useRessource<{ produits: ProduitLigne[]; droits: DroitsEcran }>(token, `${API_STOCK}/produits`);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [filtre, setFiltre] = useState("");

  const categories = useMemo(() => [...new Set((data?.produits ?? []).map((p) => p.categorie).filter(Boolean) as string[])].sort(), [data]);
  const liste = useMemo(() => {
    const ok = FILTRES.find((f) => f[0] === filtre)?.[2] ?? (() => true);
    const t = q.trim().toLowerCase();
    return (data?.produits ?? []).filter((p) => ok(p) && (!cat || p.categorie === cat) && (!t || [p.nom, p.marque, p.modele, p.categorie].join(" ").toLowerCase().includes(t)));
  }, [data, q, cat, filtre]);

  return (
    <StkShell>
      <h2>
        Notre <em className="grad">stock</em>
      </h2>
      {!data ? (
        <Chargement erreur={erreur} />
      ) : (
        <>
          <div className="f2">
            <input type="search" placeholder="Rechercher un produit" aria-label="Rechercher" value={q} onChange={(e) => setQ(e.target.value)} />
            <select aria-label="Catégorie" value={cat} onChange={(e) => setCat(e.target.value)}>
              <option value="">Toutes les catégories</option>
              {categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
          <div className="puces" role="group" aria-label="Filtrer">
            {FILTRES.map(([k, l, f]) => (
              <button key={k} type="button" aria-pressed={filtre === k} onClick={() => setFiltre(k)}>
                {l} {data.produits.filter(f).length}
              </button>
            ))}
          </div>
          {liste.length ? (
            <div className="gr">
              {liste.map((p) => {
                const s = STATUTS_PRODUIT[p.statut ?? "ok"];
                return (
                  <Link key={p.id} href={`/stock/produits/${p.id}`} className={`pc${p.disponibles ? "" : " vid"}`}>
                    <Photo url={p.photo_url} categorie={p.categorie} />
                    <span className="c">
                      <h3>{p.nom}</h3>
                      <span className="ligne-sp">
                        <span>
                          <span className="q">{n(p.disponibles)}</span> disponibles
                        </span>
                        {p.chez_fournisseur ? <span className="tag b">Chez le fournisseur</span> : <span className={`tag ${s.ton}`}>{s.label}</span>}
                      </span>
                      <span className="bas">
                        <span>{n(p.vendus)} vendus</span>
                        <span>{p.prix_vente ? F(p.prix_vente) : "Prix à fixer"}</span>
                      </span>
                    </span>
                  </Link>
                );
              })}
            </div>
          ) : (
            <p className="vide">Aucun produit trouvé</p>
          )}
        </>
      )}
    </StkShell>
  );
}

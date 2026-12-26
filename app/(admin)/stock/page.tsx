"use client";

import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { GardeStock } from "@/components/stock/GardeStock";
import { useRessource } from "@/lib/compta-saisies";
import { API_STOCK, n, STATUTS_PRODUIT, type Accueil } from "@/lib/stock-gestion";
import { ArtStock, Bord, F, Historique, I, StkShell, Trait } from "@/components/stock-gestion/stk";
import { Chargement } from "@/components/comptabilite/cpt";

/** Accueil du gestionnaire de stock : le stock général, l'argent, à réapprovisionner, l'historique. */
export default function AccueilStock() {
  return <GardeStock page="tableau_de_bord">{() => <Contenu />}</GardeStock>;
}

function Contenu() {
  const { token } = useAuth();
  const { data, erreur } = useRessource<Accueil>(token, `${API_STOCK}/accueil`);

  return (
    <StkShell>
      {!data ? (
        <Chargement erreur={erreur} />
      ) : (
        <>
          <section className="hero">
            <div>
              <h2>
                Stock <em>général</em>
              </h2>
              <Trait />
              <p className="num">{n(data.general.disponibles)}</p>
              <p className="sous">
                produits disponibles, {n(data.general.modeles)} modèles
                {data.general.reserves ? (
                  <>
                    <br />
                    {n(data.general.reserves)} réservés par des commandes
                  </>
                ) : null}
              </p>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 16 }}>
                <Link href="/stock/notre-stock" className="btn pri fl">
                  Voir notre stock
                  <i>{I.fleche}</i>
                </Link>
                {data.droits.peut_entree ? (
                  <Link href="/stock/entrees/nouvelle" className="btn">
                    {I.plus} Ajouter du stock
                  </Link>
                ) : null}
              </div>
            </div>
            <div className="art">
              <ArtStock />
            </div>
          </section>

          <Bord c={data.general} voitArgent={data.droits.voit_argent} />

          <div className="deux">
            <section className="carte">
              <header>
                <h3>Produits les plus rentables</h3>
              </header>
              {data.droits.voit_argent ? (
                data.rentables.length ? (
                  data.rentables.map((p) => (
                    <Link key={p.id} href={`/stock/produits/${p.id}`} className="rg">
                      <span>{p.nom}</span>
                      <b>{F(p.benefice)}</b>
                    </Link>
                  ))
                ) : (
                  <p className="mut">Aucune vente avec un prix fournisseur connu</p>
                )
              ) : (
                <p className="mut">Réservé au DG et au gestionnaire</p>
              )}
            </section>
            <section className="carte">
              <header>
                <h3>À réapprovisionner</h3>
              </header>
              {data.a_reapprovisionner.length ? (
                data.a_reapprovisionner.map((p) => (
                  <Link key={p.id} href={`/stock/produits/${p.id}`} className="rg">
                    <span>{p.nom}</span>
                    <span className={`tag ${STATUTS_PRODUIT[p.statut ?? "ok"].ton}`}>{p.disponibles > 0 ? `${n(p.disponibles)} restants` : "Rupture"}</span>
                  </Link>
                ))
              ) : (
                <p className="mut">Rien à commander</p>
              )}
            </section>
          </div>

          <Historique liste={data.historique} avecNom />
        </>
      )}
    </StkShell>
  );
}

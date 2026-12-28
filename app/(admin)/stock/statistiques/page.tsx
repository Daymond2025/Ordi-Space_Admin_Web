"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import { chaineRequete, CIRCUITS, dateJ, fcfa, libelleType, pct, TYPES_DECLARATION, type DroitsStock, type LieuCourt } from "@/lib/stock";
import { GardeStock } from "@/components/stock/GardeStock";
import { BoutonPayerFournisseur } from "@/components/BoutonPayerFournisseur";
import { Barres, BarresH, Courbe } from "@/components/stock/Graphiques";
import { BarreFiltres, Carte, CarteChiffre, EnTete, Erreur, messageErreur, Montant, NonDispo, PiedExport, Tableau, Texte, useFiltresStock } from "@/components/stock/ui";

type ValeurNb = { nombre: number; valeur: number | null };
type Stats = {
  valeur_stock: { propre: { valeur: number; unites: number } | null; depot: { valeur: number; unites: number } | null; courbe: { date: string; valeur: number }[] };
  par_lieu: (LieuCourt & { unites: number; valeur: number | null })[];
  ventes: { granularite: "jour" | "semaine"; points: { date: string; colis: number; chiffre_affaires: number }[]; colis: number; chiffre_affaires: number; marge_entree_moyenne_pct: number | null };
  marges: {
    parCircuit: { circuit: string; colis: number; marge: number | null; marge_pct: number | null }[];
    ouPart: Record<string, number>;
    parType: { type_transaction: string; colis: number; chiffre_affaires: number; marge: number | null; marge_pct: number | null }[];
    dettes: { fournisseur_id: number | null; fournisseur: string | null; achat: number; vente_depot: number; vente_sous_traitance: number; total: number }[];
    commissionsRelais: { lieu: string | null; colis: number; montant: number }[];
  } | null;
  top_produits: { produit: string | null; unites: number; chiffre_affaires: number; marge: number | null }[];
  ruptures: { id: number; produit: string; depuis_jours: number | null }[];
  dormants: { seuil_jours: number; lignes: { id: number; produit: string; unites: number; plus_ancien_jours: number; valeur: number | null }[] };
  pertes: ({ lieu: string | null } & Record<string, ValeurNb | string | null>)[];
};

const OU_PART: Record<string, string> = {
  commissions_commerciaux: "Commissions commerciaux",
  commissions_points_relais: "Commissions points relais",
  surcouts_livraison: "Surcoûts de livraison",
  livraisons_echouees: "Livraisons échouées",
  autres_couts_unites: "Autres coûts (transport, approche)",
};
const f = (v: number) => fcfa(v) ?? "";
const jourCourt = (iso: string) => {
  const [, m, j] = iso.split("-");
  return `${j}/${m}`;
};

export default function StatistiquesStock() {
  return <GardeStock page="statistiques">{(d) => <Contenu droits={d} />}</GardeStock>;
}

function Contenu({ droits }: { droits: DroitsStock }) {
  const { token } = useAuth();
  const [filtres, setFiltres] = useFiltresStock();
  const [res, setRes] = useState<{ cle: string; s: Stats } | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const cle = chaineRequete({ date_debut: filtres.date_debut, date_fin: filtres.date_fin, lieu_id: filtres.lieu_id, fournisseur_id: filtres.fournisseur_id, type_transaction: filtres.type_transaction });

  useEffect(() => {
    if (!token) return;
    apiFetch<Stats>(`/admin/stock/statistiques${cle}`, { token })
      .then((s) => setRes({ cle, s }))
      .catch((e) => setErreur(messageErreur(e)));
  }, [token, cle, version]);

  const s = res?.s;
  const prix = droits.voit_prix_achat;

  return (
    <>
      <EnTete titre="Statistiques" description="Valeur du stock, ventes, marges, ruptures et produits dormants. Une donnée absente s’affiche « Non disponible », jamais 0." />
      <BarreFiltres champs={["periode", "lieu", "fournisseur", "type"]} filtres={filtres} onChange={setFiltres} />
      <Erreur message={erreur} />
      {!s ? (
        <p className="py-10 text-center text-sm text-brand-muted">Chargement…</p>
      ) : (
        <div className={`flex flex-col gap-5 transition-opacity ${res?.cle !== cle ? "opacity-60" : ""}`}>
          {/* 1. valeur du stock */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <CarteChiffre titre="Stock propre (achat-vente)" valeur={prix ? <Montant v={s.valeur_stock.propre?.valeur ?? null} /> : <NonDispo />} sous={s.valeur_stock.propre ? `${s.valeur_stock.propre.unites} unité(s)` : undefined} />
            <CarteChiffre titre="Stock en dépôt-vente" valeur={prix ? <Montant v={s.valeur_stock.depot?.valeur ?? null} /> : <NonDispo />} sous={s.valeur_stock.depot ? `${s.valeur_stock.depot.unites} unité(s)` : undefined} ton="gris" />
            <CarteChiffre titre="Colis vendus" valeur={s.ventes.colis} sous={<Montant v={s.ventes.colis ? s.ventes.chiffre_affaires : null} />} ton="vert" />
            <CarteChiffre titre="Marge d’entrée moyenne" valeur={s.ventes.marge_entree_moyenne_pct === null ? <NonDispo /> : pct(s.ventes.marge_entree_moyenne_pct)} ton="orange" />
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            {prix ? (
              <Carte titre="Évolution de la valeur du stock propre">
                <Courbe points={s.valeur_stock.courbe.map((p) => ({ x: jourCourt(p.date), y: p.valeur }))} format={f} />
              </Carte>
            ) : null}
            <Carte titre={`Ventes par ${s.ventes.granularite}`}>
              <Barres
                points={s.ventes.points.map((p) => ({ x: jourCourt(p.date), y: p.colis, info: <span className="block text-brand-muted">{fcfa(p.chiffre_affaires)}</span> }))}
                format={(v) => `${v} colis`}
              />
            </Carte>
          </div>

          {/* 2. stock par lieu */}
          <Carte titre="Stock par lieu">
            <BarresH lignes={s.par_lieu.map((l) => ({ label: l.nom, v: l.unites, sous: prix && l.valeur !== null ? `· ${fcfa(l.valeur)}` : undefined }))} format={(v) => `${v} unité(s)`} />
          </Carte>

          {/* 4-6. marges (DG) */}
          {s.marges ? (
            <>
              <div className="grid gap-5 lg:grid-cols-2">
                <Carte titre="Marge réelle par circuit">
                  <BarresH lignes={s.marges.parCircuit.map((c) => ({ label: CIRCUITS[c.circuit] ?? c.circuit, v: c.marge, sous: c.colis ? `${c.colis} colis · ${pct(c.marge_pct) ?? ""}` : undefined }))} format={f} />
                </Carte>
                <Carte titre="Où part l’argent">
                  <BarresH lignes={Object.entries(OU_PART).map(([k, label]) => ({ label, v: s.marges!.ouPart[k] ?? null, alerte: true }))} format={f} />
                </Carte>
              </div>
              <Carte titre="Par type de transaction">
                <Tableau
                  lignes={s.marges.parType}
                  cle={(l) => l.type_transaction}
                  colonnes={[
                    { titre: "Type", rendu: (l) => <span className="font-semibold">{libelleType(l.type_transaction)}</span> },
                    { titre: "Colis", classe: "text-right", rendu: (l) => l.colis },
                    { titre: "Chiffre d’affaires", classe: "text-right", rendu: (l) => <Montant v={l.colis ? l.chiffre_affaires : null} /> },
                    { titre: "Marge réelle", classe: "text-right", rendu: (l) => <Montant v={l.marge} /> },
                    { titre: "Marge %", classe: "text-right", rendu: (l) => <Texte v={pct(l.marge_pct)} /> },
                  ]}
                />
              </Carte>
              <div className="grid gap-5 lg:grid-cols-2">
                <Carte titre="Dettes fournisseurs dues">
                  <Tableau
                    lignes={s.marges.dettes}
                    cle={(l) => l.fournisseur ?? "?"}
                    vide="Aucune dette due."
                    colonnes={[
                      { titre: "Fournisseur", rendu: (l) => <Texte v={l.fournisseur} /> },
                      { titre: "Achats", classe: "text-right", rendu: (l) => <Montant v={l.achat} /> },
                      { titre: "Dépôt-vente", classe: "text-right", rendu: (l) => <Montant v={l.vente_depot} /> },
                      { titre: "Sous-traitance", classe: "text-right", rendu: (l) => <Montant v={l.vente_sous_traitance} /> },
                      { titre: "Total", classe: "text-right", rendu: (l) => <span className="font-bold"><Montant v={l.total} /></span> },
                      {
                        titre: "",
                        classe: "text-right",
                        rendu: (l) =>
                          l.fournisseur_id ? (
                            <BoutonPayerFournisseur fournisseurId={l.fournisseur_id} nom={l.fournisseur} montant={l.total} onPaye={() => setVersion((v) => v + 1)} />
                          ) : null,
                      },
                    ]}
                  />
                </Carte>
                <Carte titre="Commissions par point relais">
                  <Tableau
                    lignes={s.marges.commissionsRelais}
                    cle={(l) => l.lieu ?? "?"}
                    vide="Aucune commission sur la période."
                    colonnes={[
                      { titre: "Point relais", rendu: (l) => <Texte v={l.lieu} /> },
                      { titre: "Colis", classe: "text-right", rendu: (l) => l.colis },
                      { titre: "Montant", classe: "text-right", rendu: (l) => <Montant v={l.montant} /> },
                    ]}
                  />
                </Carte>
              </div>
            </>
          ) : null}

          {/* 7. top produits */}
          <Carte titre={`Top 10 produits (${s.marges ? "par marge réelle" : "par unités vendues"})`}>
            <Tableau
              lignes={s.top_produits}
              cle={(l) => l.produit ?? "?"}
              vide="Aucune vente sur la période."
              colonnes={[
                { titre: "Produit", rendu: (l) => <span className="font-semibold">{l.produit}</span> },
                { titre: "Unités", classe: "text-right", rendu: (l) => l.unites },
                { titre: "Chiffre d’affaires", classe: "text-right", rendu: (l) => <Montant v={l.chiffre_affaires} /> },
                ...(s.marges ? [{ titre: "Marge réelle", classe: "text-right", rendu: (l: Stats["top_produits"][number]) => <Montant v={l.marge} /> }] : []),
              ]}
            />
          </Carte>

          <div className="grid gap-5 lg:grid-cols-2">
            {/* 8. ruptures */}
            <Carte titre={`Ruptures (${s.ruptures.length})`}>
              <Tableau
                lignes={s.ruptures}
                cle={(l) => l.id}
                vide="Aucune rupture."
                colonnes={[
                  { titre: "Produit", rendu: (l) => <Link href={`/stock/produits/${l.id}`} className="font-semibold hover:underline">{l.produit}</Link> },
                  { titre: "Depuis", classe: "text-right", rendu: (l) => <Texte v={l.depuis_jours === null ? null : `${l.depuis_jours} j`} /> },
                ]}
              />
            </Carte>
            {/* 9. dormants */}
            <Carte titre={`Produits dormants (plus de ${s.dormants.seuil_jours} jours sans vente)`}>
              <Tableau
                lignes={s.dormants.lignes}
                cle={(l) => l.id}
                vide="Aucun produit dormant."
                colonnes={[
                  { titre: "Produit", rendu: (l) => <Link href={`/stock/produits/${l.id}`} className="font-semibold hover:underline">{l.produit}</Link> },
                  { titre: "Unités", classe: "text-right", rendu: (l) => l.unites },
                  { titre: "Plus ancienne", classe: "text-right", rendu: (l) => `${l.plus_ancien_jours} j` },
                  ...(prix ? [{ titre: "Valeur", classe: "text-right", rendu: (l: Stats["dormants"]["lignes"][number]) => <Montant v={l.valeur} /> }] : []),
                ]}
              />
            </Carte>
          </div>

          {/* 10. pertes */}
          <Carte titre="Pertes et écarts validés par lieu">
            <Tableau
              lignes={s.pertes}
              cle={(l) => l.lieu ?? "?"}
              vide="Aucune perte ni écart validé sur la période."
              colonnes={[
                { titre: "Lieu", rendu: (l) => <Texte v={l.lieu} /> },
                ...Object.entries(TYPES_DECLARATION).map(([k, label]) => ({
                  titre: label.split(" (")[0],
                  classe: "text-right",
                  rendu: (l: Stats["pertes"][number]) => {
                    const v = l[k] as ValeurNb | undefined;
                    if (!v || v.nombre === 0) return <span className="text-brand-muted">0</span>;
                    return <span>{v.nombre}{prix && v.valeur !== null ? <span className="block text-xs text-brand-muted">{fcfa(v.valeur)}</span> : null}</span>;
                  },
                })),
              ]}
            />
          </Carte>
          <p className="text-xs text-brand-muted">Période : {dateJ(filtres.date_debut)} au {dateJ(filtres.date_fin)}</p>
          <PiedExport />
        </div>
      )}
    </>
  );
}

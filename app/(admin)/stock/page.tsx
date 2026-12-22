"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import { chaineRequete, LIBELLES_MOUVEMENTS, pct, dateHeure, type DroitsStock, type LieuCourt, type MouvementStock } from "@/lib/stock";
import { GardeStock } from "@/components/stock/GardeStock";
import { BarreFiltres, BoutonPrincipal, Carte, CarteChiffre, EnTete, Erreur, messageErreur, Montant, NonDispo, Tableau, Texte, useFiltresStock } from "@/components/stock/ui";

type TableauDeBord = {
  cartes: {
    stock_propre: { valeur: number | null; unites: number };
    stock_depot: { valeur: number | null; unites: number };
    ventes: { colis: number; chiffre_affaires: number };
    marge: { valeur: number | null; pct: number | null; variation_pct: number | null } | null;
    ruptures: { nombre: number };
    pertes: { valeur: number | null; declarations: number };
  };
  par_lieu: (LieuCourt & { unites: number; reservees: number; disponibles: number; valeur: number | null })[];
  a_traiter: { cle: string; libelle: string; nombre: number; lien: string }[];
  derniers_mouvements: MouvementStock[];
};

export default function TableauDeBordStock() {
  return <GardeStock page="tableau_de_bord">{(d) => <Contenu droits={d} />}</GardeStock>;
}

function Contenu({ droits }: { droits: DroitsStock }) {
  const { token } = useAuth();
  const router = useRouter();
  const [filtres, setFiltres] = useFiltresStock();
  const [donnees, setDonnees] = useState<{ cle: string; d: TableauDeBord } | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const cle = chaineRequete({ date_debut: filtres.date_debut, date_fin: filtres.date_fin, lieu_id: filtres.lieu_id });

  useEffect(() => {
    if (!token) return;
    apiFetch<TableauDeBord>(`/admin/stock/tableau-de-bord${cle}`, { token })
      .then((d) => setDonnees({ cle, d }))
      .catch((e) => setErreur(messageErreur(e)));
  }, [token, cle]);

  const d = donnees?.d;
  const totaux = d?.par_lieu.reduce(
    (t, l) => ({ unites: t.unites + l.unites, reservees: t.reservees + l.reservees, disponibles: t.disponibles + l.disponibles, valeur: l.valeur === null ? null : (t.valeur ?? 0) + l.valeur }),
    { unites: 0, reservees: 0, disponibles: 0, valeur: 0 as number | null },
  );

  return (
    <>
      <EnTete
        titre="Tableau de bord du stock"
        description="Ce que vaut le stock, où il se trouve, et ce qui demande une action."
        action={droits.pages.includes("entrees") ? <BoutonPrincipal onClick={() => router.push("/stock/entrees/nouvelle")}>+ Nouvelle entrée</BoutonPrincipal> : undefined}
      />
      <BarreFiltres champs={["periode", "lieu"]} filtres={filtres} onChange={setFiltres} />
      <Erreur message={erreur} />

      {!d ? (
        <p className="py-10 text-center text-sm text-brand-muted">Chargement…</p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            <CarteChiffre titre="Stock propre" valeur={<Montant v={d.cartes.stock_propre.valeur} />} sous={`${d.cartes.stock_propre.unites} unité(s) en achat-vente`} />
            <CarteChiffre titre="Stock en dépôt" valeur={<Montant v={d.cartes.stock_depot.valeur} />} sous={`${d.cartes.stock_depot.unites} unité(s) en dépôt-vente`} />
            <CarteChiffre titre="Ventes de la période" valeur={`${d.cartes.ventes.colis} colis`} sous={<>CA : <Montant v={d.cartes.ventes.chiffre_affaires} /></>} ton="vert" />
            {d.cartes.marge ? (
              <CarteChiffre
                titre="Marge réelle"
                valeur={<Montant v={d.cartes.marge.valeur} />}
                sous={
                  <>
                    {pct(d.cartes.marge.pct) ?? <NonDispo />} ·{" "}
                    {d.cartes.marge.variation_pct === null ? (
                      "variation non disponible"
                    ) : (
                      <span className={d.cartes.marge.variation_pct >= 0 ? "text-emerald-700" : "text-red-600"}>
                        {d.cartes.marge.variation_pct >= 0 ? "+" : ""}
                        {pct(d.cartes.marge.variation_pct)} vs période précédente
                      </span>
                    )}
                  </>
                }
                ton="vert"
              />
            ) : null}
            <CarteChiffre
              titre="Ruptures"
              valeur={`${d.cartes.ruptures.nombre} produit(s)`}
              ton={d.cartes.ruptures.nombre > 0 ? "rouge" : "gris"}
              lien={<Link href="/stock/produits?disponibilite=rupture" className="text-xs font-semibold text-[color:var(--brand-blue-end)] underline">Voir la liste</Link>}
            />
            <CarteChiffre titre="Pertes de la période" valeur={<Montant v={d.cartes.pertes.valeur} />} sous={`${d.cartes.pertes.declarations} déclaration(s) validée(s)`} ton="rouge" />
          </div>

          <div className="grid gap-5 lg:grid-cols-5">
            <Carte titre="Stock par lieu" className="lg:col-span-3">
              <Tableau
                lignes={d.par_lieu}
                cle={(l) => l.id}
                onClic={(l) => {
                  setFiltres({ lieu_id: String(l.id) });
                  router.push("/stock/produits");
                }}
                vide="Aucun lieu actif. Créez l’entrepôt et les points relais dans Paramètres."
                colonnes={[
                  { titre: "Lieu", rendu: (l) => <span className="font-semibold">{l.nom}</span> },
                  { titre: "Unités", rendu: (l) => l.unites, classe: "text-right" },
                  { titre: "Réservées", rendu: (l) => l.reservees, classe: "text-right" },
                  { titre: "Disponibles", rendu: (l) => l.disponibles, classe: "text-right" },
                  ...(droits.voit_prix_achat ? [{ titre: "Valeur", rendu: (l: (typeof d.par_lieu)[number]) => <Montant v={l.valeur} />, classe: "text-right" }] : []),
                ]}
                pied={
                  totaux ? (
                    <tr>
                      <td className="px-4 py-3">Total</td>
                      <td className="px-4 py-3 text-right">{totaux.unites}</td>
                      <td className="px-4 py-3 text-right">{totaux.reservees}</td>
                      <td className="px-4 py-3 text-right">{totaux.disponibles}</td>
                      {droits.voit_prix_achat ? <td className="px-4 py-3 text-right"><Montant v={totaux.valeur} /></td> : null}
                    </tr>
                  ) : undefined
                }
              />
            </Carte>

            <Carte titre="À traiter" className="lg:col-span-2">
              <ul className="flex flex-col gap-2">
                {d.a_traiter.map((a) => (
                  <li key={a.cle}>
                    <Link
                      href={a.lien}
                      className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm transition hover:bg-gray-50 ${a.nombre > 0 ? "border-amber-200 bg-amber-50/50" : "border-brand-line"}`}
                    >
                      <span className="text-brand-ink">{a.libelle}</span>
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${a.nombre > 0 ? "bg-red-500 text-white" : "bg-gray-100 text-gray-500"}`}>{a.nombre}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Carte>
          </div>

          <Carte titre="Derniers mouvements" action={droits.pages.includes("journal") ? <Link href="/stock/journal" className="text-sm font-semibold text-[color:var(--brand-blue-end)] underline">Tout voir</Link> : undefined}>
            <Tableau
              lignes={d.derniers_mouvements}
              cle={(m) => m.id}
              vide="Aucun mouvement pour l’instant."
              colonnes={[
                { titre: "Date", rendu: (m) => dateHeure(m.date) },
                { titre: "Type", rendu: (m) => LIBELLES_MOUVEMENTS[m.type] ?? m.type },
                { titre: "Produit", rendu: (m) => <Texte v={m.produit?.nom} /> },
                { titre: "Lieu", rendu: (m) => <Texte v={m.vers?.nom ?? m.de?.nom} /> },
                { titre: "Auteur", rendu: (m) => m.fait_par },
              ]}
            />
          </Carte>
        </>
      )}
    </>
  );
}

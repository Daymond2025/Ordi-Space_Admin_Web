"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import { chaineRequete, dateHeure, duree, exporterCsv, useOptionsStock, type DroitsStock, type LieuCourt, type Pagine, ongletDemande } from "@/lib/stock";
import { GardeStock } from "@/components/stock/GardeStock";
import { BoutonScanChamp } from "@/components/stock/Scanner";
import { Badge, BadgeStatut, BarreFiltres, Bouton, ChargerPlus, Champ, classeChamp, EnTete, Erreur, messageErreur, Modale, Onglets, PiedExport, Succes, Tableau, Texte, useFiltresStock, usePaginationStock } from "@/components/stock/ui";

type LigneSortie = {
  id: number;
  commande_id: number;
  heure_validation: string | null;
  minutes_ecoulees: number | null;
  en_retard: boolean;
  produits: { nom: string; quantite: number }[];
  lieu: LieuCourt | null;
  commune_client: string | null;
  circuit: "direct" | "commercial";
  commercial: string | null;
  statut: string;
  sortie_sans_scan: boolean;
  retour_confirme: boolean;
};
type Reponse = { compteurs: Record<string, number>; sorties: Pagine<LigneSortie> };
type Onglet = "a_preparer" | "prete" | "chez_livreur" | "livree" | "echouee";

export default function SortiesStock() {
  return <GardeStock page="sorties">{(d) => <Liste droits={d} />}</GardeStock>;
}

function Liste({ droits }: { droits: DroitsStock }) {
  const router = useRouter();
  const [filtres, setFiltres] = useFiltresStock();
  const [onglet, setOnglet] = useState<Onglet>(() => ongletDemande<Onglet>(["a_preparer", "prete", "chez_livreur", "livree", "echouee"], "a_preparer"));
  const [retour, setRetour] = useState(false);
  const [succes, setSucces] = useState<string | null>(null);
  const chemin = `/admin/stock/sorties${chaineRequete({ onglet, q: filtres.q, lieu_id: filtres.lieu_id })}`;
  const { lignes, meta, total, charge, finie, erreur, suivante } = usePaginationStock<LigneSortie, Reponse>(chemin, (d) => d.sorties);
  const c = meta?.compteurs ?? {};

  return (
    <>
      <EnTete
        titre="Sorties et retours"
        description="Commandes à préparer : scan de l’unité réservée, contrôles, remise au livreur, livraison ou échec."
        action={<Bouton ton="neutre" onClick={() => setRetour(true)}>Retour client</Bouton>}
      />
      <Succes message={succes} />
      <Onglets
        actif={onglet}
        onChange={setOnglet}
        onglets={[
          { id: "a_preparer", label: "À préparer", compteur: c.a_preparer },
          { id: "prete", label: "Prêtes", compteur: c.prete },
          { id: "chez_livreur", label: "Chez le livreur", compteur: c.chez_livreur },
          { id: "livree", label: "Livrées" },
          { id: "echouee", label: "Échecs", compteur: c.echouee },
        ]}
      />
      <BarreFiltres champs={droits.lieu_id ? ["recherche"] : ["lieu", "recherche"]} filtres={filtres} onChange={setFiltres} placeholder="N° de commande" />
      <Erreur message={erreur} />
      {!charge ? (
        <p className="py-10 text-center text-sm text-brand-muted">Chargement…</p>
      ) : (
        <Tableau
          lignes={lignes}
          cle={(l) => l.id}
          onClic={(l) => router.push(`/stock/sorties/${l.id}`)}
          classeLigne={(l) => (l.en_retard ? "bg-red-50" : "")}
          vide="Aucune commande dans cet onglet."
          colonnes={[
            { titre: "Commande", carte: "titre" as const, rendu: (l) => <span className="font-semibold">#{l.commande_id}</span> },
            { titre: "Validée", rendu: (l) => <Texte v={dateHeure(l.heure_validation)} /> },
            {
              titre: "Attente", carte: "statut" as const,
              rendu: (l) => (l.en_retard ? <Badge ton="rouge">{duree(l.minutes_ecoulees)}</Badge> : <Texte v={duree(l.minutes_ecoulees)} />),
            },
            { titre: "Produits", rendu: (l) => l.produits.map((p) => `${p.quantite > 1 ? `${p.quantite} × ` : ""}${p.nom}`).join(", ") },
            { titre: "Lieu de sortie", rendu: (l) => <Texte v={l.lieu?.nom} /> },
            { titre: "Commune client", rendu: (l) => <Texte v={l.commune_client} /> },
            { titre: "Circuit", rendu: (l) => (l.circuit === "commercial" ? <Badge ton="bleu">Commercial : {l.commercial}</Badge> : <Badge ton="gris">Direct</Badge>) },
            {
              titre: "Statut", carte: "statut" as const,
              rendu: (l) => (
                <span className="flex flex-wrap gap-1">
                  <BadgeStatut statut={l.statut} />
                  {l.sortie_sans_scan ? <Badge ton="orange">Sortie sans scan</Badge> : null}
                  {l.statut === "echouee" && !l.retour_confirme ? <Badge ton="rouge">Retour à confirmer</Badge> : null}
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
          exporterCsv(
            "stock-sorties",
            ["Commande", "Validée", "Attente (min)", "Produits", "Lieu", "Commune", "Circuit", "Statut"],
            lignes.map((l) => [l.commande_id, dateHeure(l.heure_validation), l.minutes_ecoulees, l.produits.map((p) => `${p.quantite} x ${p.nom}`).join(" | "), l.lieu?.nom, l.commune_client, l.circuit, l.statut]),
          )
        }
      />
      {retour ? (
        <FenetreRetourClient
          lieuDefaut={droits.lieu_id}
          onFermer={() => setRetour(false)}
          onFait={() => {
            setRetour(false);
            setSucces("Retour client enregistré.");
          }}
        />
      ) : null}
    </>
  );
}

function FenetreRetourClient({ lieuDefaut, onFermer, onFait }: { lieuDefaut: number | null; onFermer: () => void; onFait: () => void }) {
  const { token } = useAuth();
  const options = useOptionsStock(token);
  const [v, setV] = useState({ commande_id: "", code: "", motif: "", etat_constate: "", decision: "", lieu_id: lieuDefaut ? String(lieuDefaut) : "", montant_rembourse: "" });
  const [photo, setPhoto] = useState<File | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const maj = (k: keyof typeof v, val: string) => setV((a) => ({ ...a, [k]: val }));
  const pret = Object.values(v).every((x) => x !== "") && photo;

  async function enregistrer() {
    if (!token || !pret) return;
    setEnvoi(true);
    setErreur(null);
    const fd = new FormData();
    Object.entries(v).forEach(([k, x]) => fd.append(k, x));
    fd.append("photo", photo!);
    try {
      await apiFetch("/admin/stock/sorties/retour-client", { method: "POST", token, body: fd });
      onFait();
    } catch (e) {
      setErreur(messageErreur(e));
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <Modale titre="Retour client" onFermer={onFermer} large>
      <div className="grid gap-4 md:grid-cols-2">
        <Champ label="N° de commande" requis><input type="number" className={classeChamp} value={v.commande_id} onChange={(e) => maj("commande_id", e.target.value)} /></Champ>
        <Champ label="N° de série de l’article rendu" requis>
          <div className="flex gap-2">
            <input className={`${classeChamp} font-mono`} value={v.code} onChange={(e) => maj("code", e.target.value)} />
            <BoutonScanChamp onCode={(c) => maj("code", c)} />
          </div>
        </Champ>
        <Champ label="Motif" requis>
          <select className={classeChamp} value={v.motif} onChange={(e) => maj("motif", e.target.value)}>
            <option value="">Choisir…</option>
            <option value="retractation">Rétractation</option>
            <option value="defaut">Défaut</option>
            <option value="erreur_produit">Erreur de produit</option>
            <option value="autre">Autre</option>
          </select>
        </Champ>
        <Champ label="État constaté" requis>
          <select className={classeChamp} value={v.etat_constate} onChange={(e) => maj("etat_constate", e.target.value)}>
            <option value="">Choisir…</option>
            <option value="bon_etat">Bon état</option>
            <option value="abime">Abîmé</option>
            <option value="en_panne">En panne</option>
          </select>
        </Champ>
        <Champ label="Photo de l’état" requis>
          <input type="file" accept="image/*" capture="environment" className={classeChamp} onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
        </Champ>
        <Champ label="Décision" requis>
          <select className={classeChamp} value={v.decision} onChange={(e) => maj("decision", e.target.value)}>
            <option value="">Choisir…</option>
            <option value="remettre_en_stock">Remettre en stock</option>
            <option value="sav">Envoyer au SAV</option>
            <option value="rendre_fournisseur">Rendre au fournisseur</option>
          </select>
        </Champ>
        <Champ label="Lieu de réception" requis>
          <select className={classeChamp} value={v.lieu_id} onChange={(e) => maj("lieu_id", e.target.value)} disabled={Boolean(lieuDefaut)}>
            <option value="">Choisir…</option>
            {options?.lieux.filter((l) => l.statut === "actif").map((l) => <option key={l.id} value={l.id}>{l.nom}</option>)}
          </select>
        </Champ>
        <Champ label="Montant remboursé (FCFA)" requis aide="0 si aucun remboursement.">
          <input type="number" min={0} className={classeChamp} value={v.montant_rembourse} onChange={(e) => maj("montant_rembourse", e.target.value)} />
        </Champ>
      </div>
      <div className="mt-4"><Erreur message={erreur} /></div>
      <div className="mt-4 flex justify-end gap-2">
        <Bouton ton="neutre" onClick={onFermer}>Annuler</Bouton>
        <Bouton onClick={enregistrer} disabled={!pret || envoi}>{envoi ? "Patientez…" : "Enregistrer le retour"}</Bouton>
      </div>
    </Modale>
  );
}

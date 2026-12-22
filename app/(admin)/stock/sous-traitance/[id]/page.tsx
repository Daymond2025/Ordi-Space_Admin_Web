"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import { dateHeure, isoJour, type DroitsStock, type ProduitCourt } from "@/lib/stock";
import { GardeStock } from "@/components/stock/GardeStock";
import { BoutonScanChamp } from "@/components/stock/Scanner";
import { BadgeStatut, Bouton, Carte, Champ, classeChamp, EnTete, Erreur, messageErreur, Modale, Montant, Succes, Texte } from "@/components/stock/ui";

type ST = {
  id: number;
  commande_id: number;
  statut: string;
  produit: ProduitCourt | null;
  quantite: number;
  fournisseur: string | null;
  prix_vente: number;
  prix_fournisseur: number | null;
  envoyee_le: string | null;
  acceptee_le: string | null;
  livree_le: string | null;
  numero_serie: string | null;
  frais_livraison: number | null;
  frais_payes_par: string | null;
  motif: string | null;
  fiche: string;
  lien_whatsapp: string | null;
};

const PAYEURS: Record<string, string> = { client: "Le client", fournisseur: "Le fournisseur", ordispace: "Ordi’Space" };
const ETAPES = [
  { id: "envoyee", label: "Fiche envoyée" },
  { id: "acceptee", label: "Acceptée par le fournisseur" },
  { id: "livree", label: "Livrée au client" },
];
const RANG: Record<string, number> = { a_envoyer: 0, envoyee: 1, acceptee: 2, livree: 3 };

export default function FicheSousTraitance() {
  return <GardeStock page="sous_traitance">{(d) => <Contenu droits={d} />}</GardeStock>;
}

function Contenu({ droits }: { droits: DroitsStock }) {
  const { id } = useParams<{ id: string }>();
  const { token } = useAuth();
  const [st, setSt] = useState<ST | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [succes, setSucces] = useState<string | null>(null);
  const [fenetre, setFenetre] = useState<"livree" | "echouee" | "annulee" | null>(null);
  const [livraison, setLivraison] = useState({ date: isoJour(new Date()), numero_serie: "", frais_livraison: "", frais_payes_par: "" });
  const [motif, setMotif] = useState("");
  const [enCours, setEnCours] = useState(false);

  const charger = useCallback(() => {
    if (!token) return;
    apiFetch<ST>(`/admin/stock/sous-traitance/${id}`, { token }).then(setSt).catch((e) => setErreur(messageErreur(e)));
  }, [token, id]);
  useEffect(charger, [charger]);

  if (!st) return <><Erreur message={erreur} />{!erreur ? <p className="py-10 text-center text-sm text-brand-muted">Chargement…</p> : null}</>;
  const cloturee = ["livree", "annulee", "echouee"].includes(st.statut);
  const rang = RANG[st.statut] ?? 0;

  async function etape(etape: string, extra: Record<string, unknown> = {}, message = "Étape enregistrée.") {
    if (!token || !st) return;
    setEnCours(true);
    setErreur(null);
    try {
      await apiFetch(`/admin/stock/sous-traitance/${st.id}/etape`, { method: "POST", token, body: { etape, ...extra } });
      setFenetre(null);
      setSucces(message);
      charger();
    } catch (e) {
      setErreur(messageErreur(e));
    } finally {
      setEnCours(false);
    }
  }

  async function copier() {
    if (!st) return;
    try {
      await navigator.clipboard.writeText(st.fiche);
      setSucces("Fiche copiée : collez-la dans votre message au fournisseur.");
    } catch {
      setErreur("Copie impossible sur cet appareil : sélectionnez le texte à la main.");
    }
  }

  return (
    <>
      <EnTete titre={`Sous-traitance · commande #${st.commande_id}`} retour={<Link href="/stock/sous-traitance">← Sous-traitance</Link>} />
      <Succes message={succes} />
      <Erreur message={erreur} />

      <div className="grid gap-5 lg:grid-cols-2">
        <Carte titre="Fiche à envoyer au fournisseur">
          <pre className="whitespace-pre-wrap rounded-xl bg-gray-50 p-4 text-sm text-brand-ink">{st.fiche}</pre>
          <div className="mt-3 flex flex-wrap gap-2">
            <Bouton ton="neutre" onClick={copier}>Copier</Bouton>
            {st.lien_whatsapp ? (
              <a href={st.lien_whatsapp} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white">
                Envoyer par WhatsApp
              </a>
            ) : (
              <span className="text-xs text-brand-muted">Aucun téléphone fournisseur enregistré pour WhatsApp.</span>
            )}
          </div>
        </Carte>

        <Carte titre="Suivi">
          <div className="mb-4 flex flex-wrap gap-2"><BadgeStatut statut={st.statut} /></div>
          <ol className="flex flex-col gap-3">
            {ETAPES.map((e, i) => {
              const fait = rang > i;
              const suivante = !cloturee && rang === i;
              const date = e.id === "envoyee" ? st.envoyee_le : e.id === "acceptee" ? st.acceptee_le : st.livree_le;
              return (
                <li key={e.id} className={`flex items-center gap-3 rounded-xl border p-3 ${fait ? "border-emerald-200 bg-emerald-50" : "border-brand-line"}`}>
                  <span className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${fait ? "bg-emerald-600 text-white" : "bg-gray-100 text-brand-muted"}`}>{fait ? "✓" : i + 1}</span>
                  <span className="flex-1 text-sm">
                    <span className="font-semibold">{e.label}</span>
                    {date ? <span className="block text-xs text-brand-muted">{dateHeure(date)}</span> : null}
                  </span>
                  {suivante ? (
                    e.id === "livree" ? (
                      <Bouton ton="vert" onClick={() => setFenetre("livree")}>Marquer livrée</Bouton>
                    ) : (
                      <Bouton disabled={enCours} onClick={() => etape(e.id)}>Fait</Bouton>
                    )
                  ) : null}
                </li>
              );
            })}
          </ol>
          {!cloturee ? (
            <div className="mt-4 flex gap-2">
              <Bouton ton="rouge" onClick={() => setFenetre("echouee")}>Échec</Bouton>
              <Bouton ton="neutre" onClick={() => setFenetre("annulee")}>Annuler</Bouton>
            </div>
          ) : null}
          {st.motif ? <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-800">Motif : {st.motif}</p> : null}
        </Carte>
      </div>

      <Carte titre="Détails">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm md:grid-cols-4">
          <div><dt className="text-xs text-brand-muted">Produit</dt><dd className="font-semibold">{st.quantite > 1 ? `${st.quantite} × ` : ""}{st.produit?.nom}</dd></div>
          <div><dt className="text-xs text-brand-muted">Fournisseur</dt><dd><Texte v={st.fournisseur} /></dd></div>
          <div><dt className="text-xs text-brand-muted">Prix de vente</dt><dd><Montant v={st.prix_vente} /></dd></div>
          {droits.voit_prix_achat ? <div><dt className="text-xs text-brand-muted">Prix fournisseur</dt><dd><Montant v={st.prix_fournisseur} /></dd></div> : null}
          <div><dt className="text-xs text-brand-muted">N° de série livré</dt><dd className="font-mono"><Texte v={st.numero_serie} /></dd></div>
          <div><dt className="text-xs text-brand-muted">Frais de livraison</dt><dd><Montant v={st.frais_livraison} /></dd></div>
          <div><dt className="text-xs text-brand-muted">Payés par</dt><dd><Texte v={st.frais_payes_par ? PAYEURS[st.frais_payes_par] : null} /></dd></div>
        </dl>
      </Carte>

      {fenetre === "livree" ? (
        <Modale titre="Livraison par le fournisseur" onFermer={() => setFenetre(null)}>
          <div className="grid gap-3">
            <Champ label="Date de livraison" requis><input type="date" className={classeChamp} value={livraison.date} onChange={(e) => setLivraison({ ...livraison, date: e.target.value })} /></Champ>
            <Champ label="N° de série livré" requis>
              <div className="flex gap-2">
                <input className={`${classeChamp} font-mono`} value={livraison.numero_serie} onChange={(e) => setLivraison({ ...livraison, numero_serie: e.target.value })} />
                <BoutonScanChamp onCode={(c) => setLivraison((l) => ({ ...l, numero_serie: c }))} />
              </div>
            </Champ>
            <Champ label="Frais de livraison" requis><input type="number" min={0} className={classeChamp} value={livraison.frais_livraison} onChange={(e) => setLivraison({ ...livraison, frais_livraison: e.target.value })} /></Champ>
            <Champ label="Payés par" requis>
              <select className={classeChamp} value={livraison.frais_payes_par} onChange={(e) => setLivraison({ ...livraison, frais_payes_par: e.target.value })}>
                <option value="">Choisir…</option>
                {Object.entries(PAYEURS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </Champ>
            <div className="flex justify-end gap-2">
              <Bouton ton="neutre" onClick={() => setFenetre(null)}>Annuler</Bouton>
              <Bouton
                ton="vert"
                disabled={!livraison.numero_serie.trim() || livraison.frais_livraison === "" || !livraison.frais_payes_par || enCours}
                onClick={() => etape("livree", { ...livraison, frais_livraison: Number(livraison.frais_livraison) }, "Livraison enregistrée : vente, dette fournisseur et marge calculées.")}
              >
                Confirmer la livraison
              </Bouton>
            </div>
          </div>
        </Modale>
      ) : null}
      {fenetre === "echouee" || fenetre === "annulee" ? (
        <Modale titre={fenetre === "echouee" ? "Échec de la sous-traitance" : "Annuler la sous-traitance"} onFermer={() => setFenetre(null)}>
          <Champ label="Motif" requis><textarea rows={3} className={classeChamp} value={motif} onChange={(e) => setMotif(e.target.value)} /></Champ>
          <div className="mt-4 flex justify-end gap-2">
            <Bouton ton="neutre" onClick={() => setFenetre(null)}>Retour</Bouton>
            <Bouton ton="rouge" disabled={!motif.trim() || enCours} onClick={() => etape(fenetre, { motif }, fenetre === "echouee" ? "Échec enregistré." : "Sous-traitance annulée.")}>Confirmer</Bouton>
          </div>
        </Modale>
      ) : null}
    </>
  );
}

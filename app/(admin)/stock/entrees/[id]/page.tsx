"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import { dateHeure, dateJ, fcfa, libelleType, rafraichirDroitsStock, type DroitsStock, type LieuCourt, type ProduitCourt, type TypeTransaction } from "@/lib/stock";
import { GardeStock } from "@/components/stock/GardeStock";
import { FormulaireEntree, ligneVide } from "@/components/stock/FormulaireEntree";
import { Badge, BadgeStatut, Bouton, Carte, Champ, classeChamp, Confirmation, EnTete, Erreur, FichierPrive, messageErreur, Montant, Succes, Tableau, Texte } from "@/components/stock/ui";

type Ligne = {
  id: number;
  stock_produit_id: number;
  produit: ProduitCourt | null;
  numero_serie_fabricant: string | null;
  numero_revendeur: string | null;
  photo_etiquette: string | null;
  quantite: number;
  prix_achat: number | null;
  prix_vente: number;
  frais_approche: number | null;
};
type Entree = {
  id: number;
  numero: string | null;
  statut: string;
  fournisseur_id: number;
  fournisseur: string | null;
  type_transaction: TypeTransaction;
  lieu_id: number | null;
  lieu: LieuCourt | null;
  date_reception: string;
  bon_livraison: string | null;
  reference_bon: string | null;
  motif_refus: string | null;
  saisi_par: string;
  valide_par: string | null;
  envoyee_le: string | null;
  validee_le: string | null;
  created_at: string;
  lignes: Ligne[];
  peut_valider: boolean;
  peut_modifier: boolean;
};

const MESSAGES_OK: Record<string, string> = {
  brouillon: "Brouillon enregistré.",
  a_valider: "Entrée envoyée au DG pour validation.",
};

export default function FicheEntree() {
  return (
    <GardeStock page="entrees">
      {(d) => (
        <Suspense>
          <Contenu droits={d} />
        </Suspense>
      )}
    </GardeStock>
  );
}

function Contenu({ droits }: { droits: DroitsStock }) {
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  const { token } = useAuth();
  const [e, setE] = useState<Entree | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [succes, setSucces] = useState<string | null>(MESSAGES_OK[params.get("ok") ?? ""] ?? null);
  const [edition, setEdition] = useState(false);
  const [fenetre, setFenetre] = useState<"valider" | "refuser" | null>(null);
  const [motif, setMotif] = useState("");
  const [enCours, setEnCours] = useState(false);

  const charger = useCallback(() => {
    if (!token) return;
    apiFetch<Entree>(`/admin/stock/entrees/${id}`, { token }).then(setE).catch((x) => setErreur(messageErreur(x)));
  }, [token, id]);
  useEffect(charger, [charger]);

  if (!e) return <><Erreur message={erreur} />{!erreur ? <p className="py-10 text-center text-sm text-brand-muted">Chargement…</p> : null}</>;

  const perte = e.lignes.some((l) => l.prix_achat !== null && l.prix_vente < l.prix_achat);
  const qte = e.lignes.reduce((t, l) => t + l.quantite, 0);
  const totalAchat = droits.voit_prix_achat ? e.lignes.reduce((t, l) => t + (l.prix_achat ?? 0) * l.quantite, 0) : null;
  const totalVente = e.lignes.reduce((t, l) => t + l.prix_vente * l.quantite, 0);

  async function agir(action: "valider" | "refuser") {
    if (!token || !e) return;
    setEnCours(true);
    setErreur(null);
    try {
      await apiFetch(`/admin/stock/entrees/${e.id}/${action}`, { method: "POST", token, body: action === "refuser" ? { motif } : { accepter_vente_a_perte: perte } });
      setFenetre(null);
      setSucces(action === "valider" ? "Entrée validée : les unités sont en stock (non publiées). Pensez à « Distribuer » depuis la fiche produit." : "Entrée refusée : la gestionnaire est invitée à la corriger.");
      rafraichirDroitsStock(token);
      charger();
    } catch (x) {
      setErreur(messageErreur(x));
    } finally {
      setEnCours(false);
    }
  }

  if (edition && e.peut_modifier) {
    return (
      <>
        <EnTete titre={`Modifier ${e.numero ?? "le brouillon"}`} retour={<button type="button" onClick={() => setEdition(false)}>← Annuler la modification</button>} />
        <FormulaireEntree
          initial={{
            id: e.id,
            fournisseur_id: String(e.fournisseur_id),
            type_transaction: e.type_transaction,
            lieu_id: e.lieu_id ? String(e.lieu_id) : "",
            date_reception: e.date_reception,
            reference_bon: e.reference_bon ?? "",
            bon_livraison: e.bon_livraison,
            motif_refus: e.statut === "refusee" ? e.motif_refus : null,
            lignes: e.lignes.map((l) =>
              ligneVide({
                stock_produit_id: String(l.stock_produit_id),
                numero_serie_fabricant: l.numero_serie_fabricant ?? "",
                numero_revendeur: l.numero_revendeur ?? "",
                saisie_manuelle: Boolean(l.photo_etiquette),
                photo_etiquette: l.photo_etiquette,
                quantite: String(l.quantite),
                prix_achat: l.prix_achat !== null ? String(l.prix_achat) : "",
                prix_vente: String(l.prix_vente),
                frais_approche: l.frais_approche ? String(l.frais_approche) : "",
              }),
            ),
          }}
          onEnregistre={(r) => {
            setEdition(false);
            setSucces(MESSAGES_OK[r.statut] ?? "Entrée enregistrée.");
            rafraichirDroitsStock(token);
            charger();
          }}
        />
      </>
    );
  }

  return (
    <>
      <EnTete
        titre={e.numero ? `Entrée ${e.numero}` : "Brouillon d’entrée"}
        retour={<Link href="/stock/entrees">← Entrées</Link>}
        action={
          <>
            {e.peut_modifier ? <Bouton ton="neutre" onClick={() => setEdition(true)}>{e.statut === "refusee" ? "Corriger et renvoyer" : "Modifier"}</Bouton> : null}
            {e.peut_valider ? (
              <>
                <Bouton ton="rouge" onClick={() => setFenetre("refuser")}>Refuser</Bouton>
                <Bouton ton="vert" onClick={() => setFenetre("valider")}>Valider</Bouton>
              </>
            ) : null}
          </>
        }
      />
      <Succes message={succes} />
      <Erreur message={erreur} />
      {e.statut === "refusee" && e.motif_refus ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"><span className="font-bold">Motif du refus :</span> {e.motif_refus}</div>
      ) : null}
      {perte && droits.voit_prix_achat ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">⚠ Au moins un article a un prix de vente inférieur à son prix d’achat.</div>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-5">
        <Carte titre="Bon de livraison" className="lg:col-span-2">
          {e.bon_livraison ? <FichierPrive chemin={e.bon_livraison} alt="Bon de livraison" className="w-full rounded-xl border border-brand-line" /> : <p className="text-sm text-brand-muted">Aucun bon joint.</p>}
        </Carte>
        <div className="flex flex-col gap-5 lg:col-span-3">
          <Carte>
            <div className="mb-3 flex flex-wrap gap-2">
              <BadgeStatut statut={e.statut} />
              <Badge ton="gris">{libelleType(e.type_transaction)}</Badge>
            </div>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
              <div><dt className="text-xs text-brand-muted">Fournisseur</dt><dd className="font-semibold"><Texte v={e.fournisseur} /></dd></div>
              <div><dt className="text-xs text-brand-muted">Date de réception</dt><dd><Texte v={dateJ(e.date_reception)} /></dd></div>
              <div><dt className="text-xs text-brand-muted">Lieu d’arrivée</dt><dd><Texte v={e.lieu?.nom ?? (e.type_transaction === "sous_traitance" ? "Reste chez le fournisseur" : null)} /></dd></div>
              <div><dt className="text-xs text-brand-muted">Référence du bon</dt><dd><Texte v={e.reference_bon} /></dd></div>
              <div><dt className="text-xs text-brand-muted">Saisi par</dt><dd>{e.saisi_par} <span className="text-xs text-brand-muted">{dateHeure(e.envoyee_le ?? e.created_at)}</span></dd></div>
              <div><dt className="text-xs text-brand-muted">Validé / refusé par</dt><dd><Texte v={e.valide_par ? `${e.valide_par} · ${dateHeure(e.validee_le)}` : null} /></dd></div>
            </dl>
          </Carte>
          <div className="grid grid-cols-3 gap-3">
            <Carte><p className="text-xs text-brand-muted">Articles</p><p className="text-xl font-extrabold">{qte}</p></Carte>
            {droits.voit_prix_achat ? <Carte><p className="text-xs text-brand-muted">Total achat</p><p className="text-lg font-extrabold"><Montant v={totalAchat} /></p></Carte> : null}
            <Carte><p className="text-xs text-brand-muted">Total vente</p><p className="text-lg font-extrabold"><Montant v={totalVente} /></p></Carte>
          </div>
        </div>
      </div>

      <Tableau
        lignes={e.lignes}
        cle={(l) => l.id}
        classeLigne={(l) => (l.prix_achat !== null && l.prix_vente < l.prix_achat ? "bg-red-50" : "")}
        colonnes={[
          { titre: "Produit", rendu: (l) => <span className="font-semibold">{l.produit?.nom}</span> },
          { titre: "N° de série", rendu: (l) => <span className="font-mono text-xs">{[l.numero_serie_fabricant, l.numero_revendeur].filter(Boolean).join(" / ") || "—"}</span> },
          { titre: "Étiquette", carte: "image" as const, rendu: (l) => (l.photo_etiquette ? <FichierPrive chemin={l.photo_etiquette} alt="Étiquette" className="h-12 w-12 rounded-lg object-cover" /> : <span className="text-xs text-brand-muted">Scannée</span>) },
          { titre: "Qté", classe: "text-right", rendu: (l) => l.quantite },
          ...(droits.voit_prix_achat ? [{ titre: "Prix d’achat", carte: "pied" as const, classe: "text-right", rendu: (l: Ligne) => <Montant v={l.prix_achat} /> }] : []),
          { titre: "Prix de vente", carte: "pied" as const, classe: "text-right", rendu: (l) => <Montant v={l.prix_vente} /> },
          ...(droits.voit_prix_achat
            ? [{
                titre: "Marge / unité", carte: "pied" as const,
                classe: "text-right",
                rendu: (l: Ligne) => {
                  const m = l.prix_achat === null ? null : l.prix_vente - l.prix_achat - (l.frais_approche ?? 0);
                  return <span className={m !== null && m < 0 ? "font-bold text-red-600" : ""}><Montant v={m} /></span>;
                },
              }]
            : []),
        ]}
      />

      {fenetre === "valider" ? (
        <Confirmation
          titre="Valider l’entrée"
          ton="vert"
          confirmer={perte ? "Valider malgré la vente à perte" : "Valider"}
          enCours={enCours}
          onFermer={() => setFenetre(null)}
          onConfirmer={() => agir("valider")}
          message={
            <>
              <p>{qte} article(s) vont entrer en stock{e.lieu ? ` à ${e.lieu.nom}` : ""}. Les prix d’achat seront verrouillés.</p>
              {e.type_transaction === "achat_vente" && totalAchat ? <p className="mt-2">Une dette fournisseur de {fcfa(totalAchat)} sera enregistrée.</p> : null}
              {perte ? <p className="mt-2 font-semibold text-red-700">Attention : certains articles seront vendus à perte.</p> : null}
            </>
          }
        />
      ) : null}
      {fenetre === "refuser" ? (
        <Confirmation
          titre="Refuser l’entrée"
          ton="rouge"
          confirmer="Refuser"
          enCours={enCours}
          desactive={motif.trim().length < 5}
          onFermer={() => setFenetre(null)}
          onConfirmer={() => agir("refuser")}
          message="La gestionnaire verra le motif et pourra corriger puis renvoyer l’entrée."
        >
          <Champ label="Motif du refus" requis>
            <textarea className={classeChamp} rows={3} value={motif} onChange={(x) => setMotif(x.target.value)} />
          </Champ>
        </Confirmation>
      ) : null}
    </>
  );
}

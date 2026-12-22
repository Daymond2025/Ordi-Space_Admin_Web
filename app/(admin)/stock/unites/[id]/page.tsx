"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import { dateHeure, dateJ, libelleType, LIBELLES_MOUVEMENTS, STATUTS_UNITE, type DroitsStock, type MouvementStock, type UniteCourte } from "@/lib/stock";
import { GardeStock } from "@/components/stock/GardeStock";
import { Badge, Carte, EnTete, Erreur, FichierPrive, messageErreur, Montant, Texte } from "@/components/stock/ui";

type FicheUnite = UniteCourte & {
  photo_etiquette: string | null;
  fournisseur: string | null;
  entree: { id: number; numero: string } | null;
  fin_garantie: string | null;
  frise: MouvementStock[];
  vente: { commande_id: number; client: string | null; date_livraison: string | null; fin_garantie: string | null; colis_id: number | null } | null;
  transfert_en_cours: { id: number; numero: string } | null;
};

export default function FicheUniteStock() {
  return <GardeStock page="produits">{(d) => <Contenu droits={d} />}</GardeStock>;
}

function Contenu({ droits }: { droits: DroitsStock }) {
  const { id } = useParams<{ id: string }>();
  const { token } = useAuth();
  const [u, setU] = useState<FicheUnite | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    apiFetch<FicheUnite>(`/admin/stock/unites/${id}`, { token }).then(setU).catch((e) => setErreur(messageErreur(e)));
  }, [token, id]);

  if (!u) return <><Erreur message={erreur} />{!erreur ? <p className="py-10 text-center text-sm text-brand-muted">Chargement…</p> : null}</>;
  const statut = STATUTS_UNITE[u.statut];
  const garantieActive = u.vente?.fin_garantie ? new Date(u.vente.fin_garantie) >= new Date() : null;

  return (
    <>
      <EnTete
        titre={u.identifiant}
        description={u.produit?.nom}
        retour={u.produit ? <Link href={`/stock/produits/${u.produit.id}`}>← {u.produit.nom}</Link> : <Link href="/stock/produits">← Produits</Link>}
      />
      <Erreur message={erreur} />

      <div className="grid gap-5 lg:grid-cols-3">
        <Carte titre="Identité" className="lg:col-span-2">
          <div className="mb-4 flex flex-wrap gap-2">
            <Badge ton={statut?.ton ?? "gris"}>{statut?.label ?? u.statut}</Badge>
            <Badge ton="gris">{libelleType(u.type_transaction)}</Badge>
            {u.publie ? <Badge ton="vert">Publiée</Badge> : <Badge ton="orange">Non publiée</Badge>}
            {u.transfert_en_cours ? (
              <Link href={`/stock/transferts/${u.transfert_en_cours.id}`}><Badge ton="bleu">En transfert : {u.transfert_en_cours.numero}</Badge></Link>
            ) : null}
          </div>
          <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
            <div><dt className="text-xs text-brand-muted">N° de série fabricant</dt><dd className="font-mono font-semibold"><Texte v={u.numero_serie_fabricant} /></dd></div>
            <div><dt className="text-xs text-brand-muted">N° revendeur</dt><dd className="font-mono font-semibold"><Texte v={u.numero_revendeur} /></dd></div>
            <div><dt className="text-xs text-brand-muted">Lieu actuel</dt><dd><Texte v={u.lieu?.nom} /></dd></div>
            <div><dt className="text-xs text-brand-muted">Fournisseur</dt><dd><Texte v={u.fournisseur} /></dd></div>
            <div><dt className="text-xs text-brand-muted">Date d’entrée</dt><dd><Texte v={dateJ(u.date_entree)} /></dd></div>
            <div>
              <dt className="text-xs text-brand-muted">Entrée</dt>
              <dd>{u.entree ? <Link className="font-semibold text-brand-blue underline" href={`/stock/entrees/${u.entree.id}`}>{u.entree.numero}</Link> : <Texte v={null} />}</dd>
            </div>
            {droits.voit_prix_achat ? <div><dt className="text-xs text-brand-muted">Prix d’achat</dt><dd className="font-semibold"><Montant v={u.prix_achat} /></dd></div> : null}
            <div><dt className="text-xs text-brand-muted">Prix de vente</dt><dd className="font-semibold"><Montant v={u.prix_vente} /></dd></div>
            {droits.voit_prix_achat ? <div><dt className="text-xs text-brand-muted">Coûts antérieurs (transport, approche…)</dt><dd><Montant v={u.couts_anterieurs} /></dd></div> : null}
          </dl>
        </Carte>

        <Carte titre="Photo de l’étiquette">
          {u.photo_etiquette ? (
            <FichierPrive chemin={u.photo_etiquette} alt="Étiquette du numéro de série" className="w-full rounded-xl border border-brand-line" />
          ) : (
            <p className="text-sm text-brand-muted">Aucune photo d’étiquette.</p>
          )}
        </Carte>
      </div>

      {u.vente ? (
        <Carte titre="Vente et garantie">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm md:grid-cols-4">
            <div><dt className="text-xs text-brand-muted">Commande</dt><dd className="font-semibold">#{u.vente.commande_id}</dd></div>
            <div><dt className="text-xs text-brand-muted">Client</dt><dd><Texte v={u.vente.client} /></dd></div>
            <div><dt className="text-xs text-brand-muted">Livrée le</dt><dd><Texte v={dateJ(u.vente.date_livraison)} /></dd></div>
            <div>
              <dt className="text-xs text-brand-muted">Fin de garantie</dt>
              <dd className="flex items-center gap-2">
                <Texte v={u.vente.fin_garantie ? dateJ(u.vente.fin_garantie) : "Sans garantie"} />
                {garantieActive === true ? <Badge ton="vert">Active</Badge> : garantieActive === false ? <Badge ton="gris">Expirée</Badge> : null}
              </dd>
            </div>
          </dl>
          {u.vente.colis_id ? (
            <Link href={`/stock/marges/${u.vente.colis_id}`} className="mt-4 inline-block text-sm font-semibold text-brand-blue underline">Voir la marge réelle de ce colis →</Link>
          ) : null}
        </Carte>
      ) : null}

      <Carte titre="Vie de l’unité">
        {u.frise.length === 0 ? (
          <p className="text-sm text-brand-muted">Aucun mouvement enregistré.</p>
        ) : (
          <ol className="relative ml-3 border-l-2 border-brand-line">
            {u.frise.map((m) => (
              <li key={m.id} className="mb-5 ml-5 last:mb-0">
                <span className="absolute -left-[7px] mt-1.5 h-3 w-3 rounded-full border-2 border-white bg-brand-blue" />
                <p className="text-sm font-bold text-brand-ink">{LIBELLES_MOUVEMENTS[m.type] ?? m.type}</p>
                <p className="text-xs text-brand-muted">
                  {dateHeure(m.date)} · {m.fait_par}
                  {m.valide_par ? ` · validé par ${m.valide_par}` : ""}
                </p>
                {m.de || m.vers ? <p className="text-xs text-brand-ink">{[m.de?.nom, m.vers?.nom].filter(Boolean).join(" → ")}</p> : null}
                {m.reference || m.commande_id ? <p className="text-xs text-brand-muted">{m.reference ?? `Commande #${m.commande_id}`}</p> : null}
                {m.motif ? <p className="mt-1 rounded-lg bg-gray-50 px-2 py-1 text-xs italic text-brand-ink">{m.motif}</p> : null}
              </li>
            ))}
          </ol>
        )}
      </Carte>
    </>
  );
}

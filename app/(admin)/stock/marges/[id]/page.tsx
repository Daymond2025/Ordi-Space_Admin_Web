"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import { CIRCUITS, dateJ, libelleType, pct, type LieuCourt } from "@/lib/stock";
import { GardeStock } from "@/components/stock/GardeStock";
import { Badge, Carte, EnTete, Erreur, messageErreur, Montant, NonDispo, Texte } from "@/components/stock/ui";

type Colis = {
  id: number;
  commande_id: number;
  date_livraison: string;
  produit: string | null;
  circuit: string;
  type_transaction: string;
  prix_vente: number;
  prix_achat: number | null;
  marge_entree: number | null;
  commission_commercial: number | null;
  commission_point_relais: number | null;
  surcout_livraison: number | null;
  couts_anterieurs: number | null;
  total_couts: number;
  marge_reelle: number | null;
  marge_pct: number | null;
  alerte: "negative" | "faible" | null;
  origine: "reprise" | "catalogue" | null;
  commercial: string | null;
  lieu_sortie: LieuCourt | null;
  livreur: string | null;
  fournisseur: string | null;
  unite: { id: number; identifiant: string } | null;
};

export default function FicheColis() {
  return <GardeStock page="marges">{() => <Contenu />}</GardeStock>;
}

function Contenu() {
  const { id } = useParams<{ id: string }>();
  const { token } = useAuth();
  const [c, setC] = useState<Colis | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    apiFetch<Colis>(`/admin/stock/colis/${id}`, { token }).then(setC).catch((e) => setErreur(messageErreur(e)));
  }, [token, id]);

  if (!c) return <><Erreur message={erreur} />{!erreur ? <p className="py-10 text-center text-sm text-brand-muted">Chargement…</p> : null}</>;

  const lignes: { label: string; v: number | null; signe: "+" | "−" | "="; aide?: string }[] = [
    { label: "Prix de vente", v: c.prix_vente, signe: "+" },
    { label: "Prix d’achat", v: c.prix_achat, signe: "−" },
    { label: "Commission commercial", v: c.commission_commercial, signe: "−", aide: c.commercial ?? "Circuit direct" },
    { label: "Commission point relais", v: c.commission_point_relais, signe: "−", aide: c.lieu_sortie?.nom },
    { label: "Surcoût de livraison", v: c.surcout_livraison, signe: "−", aide: c.livreur ?? undefined },
    { label: "Coûts antérieurs (transport, approche, échecs)", v: c.couts_anterieurs, signe: "−" },
  ];

  return (
    <>
      <EnTete titre={`Colis · commande #${c.commande_id}`} description={c.produit ?? undefined} retour={<Link href="/stock/marges">← Marge par produit</Link>} />
      <Erreur message={erreur} />
      <div className="grid gap-5 lg:grid-cols-3">
        <Carte titre="Calcul de la marge réelle" className="lg:col-span-2">
          <ul className="divide-y divide-brand-line">
            {lignes.map((l) => (
              <li key={l.label} className="flex items-center gap-3 py-3 text-sm">
                <span className={`w-5 text-center text-lg font-bold ${l.signe === "+" ? "text-emerald-600" : "text-red-500"}`}>{l.signe}</span>
                <span className="flex-1">
                  {l.label}
                  {l.aide ? <span className="block text-xs text-brand-muted">{l.aide}</span> : null}
                </span>
                <span className="font-semibold">{l.v === null ? <NonDispo /> : <Montant v={l.v} />}</span>
              </li>
            ))}
            <li className="flex items-center gap-3 py-4">
              <span className="w-5 text-center text-lg font-bold text-brand-ink">=</span>
              <span className="flex-1 text-base font-extrabold">Marge réelle</span>
              <span className={`text-xl font-extrabold ${c.marge_reelle !== null && c.marge_reelle < 0 ? "text-red-600" : "text-emerald-700"}`}>
                {c.marge_reelle === null ? <NonDispo /> : <Montant v={c.marge_reelle} />} <span className="text-sm font-semibold text-brand-muted">{pct(c.marge_pct)}</span>
              </span>
            </li>
          </ul>
          {lignes.some((l) => l.v === null) ? <p className="mt-2 text-xs text-brand-muted">« Non disponible » : coût inconnu, non compté dans la marge (jamais remplacé par 0).</p> : null}
        </Carte>
        <Carte titre="Contexte">
          <div className="mb-3 flex flex-wrap gap-2">
            <Badge ton="gris">{CIRCUITS[c.circuit] ?? c.circuit}</Badge>
            <Badge ton="gris">{libelleType(c.type_transaction)}</Badge>
            {c.origine === "reprise" ? <Badge ton="bleu">Historique repris</Badge> : c.origine === "catalogue" ? <Badge ton="bleu">Vendu hors stock identifié</Badge> : null}
            {c.alerte === "negative" ? <Badge ton="rouge">Marge négative</Badge> : c.alerte === "faible" ? <Badge ton="orange">Marge faible</Badge> : null}
          </div>
          <dl className="flex flex-col gap-2 text-sm">
            <div><dt className="text-xs text-brand-muted">Livré le</dt><dd>{dateJ(c.date_livraison)}</dd></div>
            <div><dt className="text-xs text-brand-muted">Marge d’entrée</dt><dd><Montant v={c.marge_entree} /></dd></div>
            <div><dt className="text-xs text-brand-muted">Fournisseur</dt><dd><Texte v={c.fournisseur} /></dd></div>
            <div><dt className="text-xs text-brand-muted">Lieu de sortie</dt><dd><Texte v={c.lieu_sortie?.nom} /></dd></div>
            <div>
              <dt className="text-xs text-brand-muted">Unité</dt>
              <dd>{c.unite ? <Link href={`/stock/unites/${c.unite.id}`} className="font-mono text-brand-blue underline">{c.unite.identifiant}</Link> : <Texte v={null} />}</dd>
            </div>
          </dl>
        </Carte>
      </div>
    </>
  );
}

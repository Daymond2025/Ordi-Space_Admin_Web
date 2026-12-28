"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import { formaterDate, formaterPrix, type PortefeuilleGlobalAdmin } from "@/lib/types";
import { FinanceIcon } from "@/components/icons";
import { PageHero } from "@/components/PageHero";
import { BoutonPayerFournisseur } from "@/components/BoutonPayerFournisseur";
import type { Engagements } from "@/lib/compta";

type AVerser = { id: number; nom: string | null; portefeuille: number; stock: number };

const ONGLETS_STATUT = [
  { id: "tous", label: "Tous" },
  { id: "en_attente", label: "En attente" },
  { id: "paye", label: "Payé" },
] as const;

const ONGLETS_PERIODE = [
  { id: "aujourd_hui", label: "Aujourd'hui" },
  { id: "semaine", label: "Cette semaine" },
  { id: "semaine_derniere", label: "Semaine dernière" },
  { id: "mois", label: "Ce mois" },
  { id: "tout", label: "Tout" },
] as const;

/**
 * Portefeuille global du Coordinateur (GET /coordinateur/portefeuille,
 * agrège tous les fournisseurs) — le règlement groupé par fournisseur
 * En tête : chaque fournisseur à qui Ordi'Space doit de l'argent (portefeuille
 * + dettes du stock, GET /admin/comptabilite/engagements) avec son bouton « Payer ».
 */
export default function PaiementsFournisseursPage() {
  const { token } = useAuth();
  const [statut, setStatut] = useState<(typeof ONGLETS_STATUT)[number]["id"]>("tous");
  const [periode, setPeriode] = useState<(typeof ONGLETS_PERIODE)[number]["id"]>("tout");
  const [portefeuille, setPortefeuille] = useState<PortefeuilleGlobalAdmin | null>(null);
  const [erreur, setErreur] = useState(false);
  const [aVerser, setAVerser] = useState<AVerser[] | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!token) return;
    let annule = false;
    apiFetch<Engagements>("/admin/comptabilite/engagements", { token })
      .then((e) => {
        if (annule) return;
        const parId = new Map<number, AVerser>();
        for (const cle of ["fournisseurs", "achats_stock"] as const) {
          for (const l of e.a_payer.find((b) => b.cle === cle)?.lignes ?? []) {
            const id = Number(l.id);
            const f = parId.get(id) ?? { id, nom: l.nom, portefeuille: 0, stock: 0 };
            if (cle === "fournisseurs") f.portefeuille += l.montant;
            else f.stock += l.montant;
            parId.set(id, f);
          }
        }
        setAVerser([...parId.values()].sort((a, b) => b.portefeuille + b.stock - (a.portefeuille + a.stock)));
      })
      .catch(() => {
        if (!annule) setAVerser([]);
      });
    return () => {
      annule = true;
    };
  }, [token, version]);

  const apresPaiement = () => {
    setVersion((v) => v + 1);
    setPortefeuille(null);
  };

  useEffect(() => {
    if (!token) return;
    let annule = false;
    const params = new URLSearchParams({ per_page: "50", periode });
    if (statut !== "tous") params.set("statut", statut);

    apiFetch<PortefeuilleGlobalAdmin>(`/coordinateur/portefeuille?${params}`, { token })
      .then((data) => {
        if (!annule) {
          setPortefeuille(data);
          setErreur(false);
        }
      })
      .catch(() => {
        if (!annule) setErreur(true);
      });

    return () => {
      annule = true;
    };
  }, [token, statut, periode, version]);

  return (
    <div className="flex flex-col gap-6">
      <PageHero
        titre="Paiements fournisseurs"
        description="Ventes à reverser aux fournisseurs et paiements déjà faits, tous fournisseurs confondus."
        icone={FinanceIcon}
        stats={[
          { valeur: portefeuille ? `${formaterPrix(portefeuille.solde_general)} CFA` : "—", label: "Solde général" },
          { valeur: portefeuille ? `${formaterPrix(portefeuille.total_en_attente)} CFA` : "—", label: "En attente" },
          { valeur: portefeuille ? `${formaterPrix(portefeuille.total_paye)} CFA` : "—", label: "Payé" },
        ]}
      />

      <section className="rounded-2xl border border-brand-line bg-white p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-brand-ink">À payer maintenant</h2>
            <p className="text-xs text-brand-muted">Ventes à reverser et dettes du stock, réglées en une fois par fournisseur.</p>
          </div>
          {aVerser && aVerser.length > 0 ? (
            <p className="text-lg font-extrabold text-emerald-700">
              {formaterPrix(aVerser.reduce((s, f) => s + f.portefeuille + f.stock, 0))} CFA
            </p>
          ) : null}
        </div>
        {aVerser === null ? (
          <p className="py-4 text-center text-sm text-brand-muted">Chargement…</p>
        ) : aVerser.length === 0 ? (
          <p className="py-4 text-center text-sm text-brand-muted">Aucun fournisseur à payer pour le moment.</p>
        ) : (
          <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {aVerser.map((f) => (
              <div key={f.id} className="flex items-center justify-between gap-3 rounded-xl border border-brand-line p-3">
                <div className="min-w-0">
                  <Link href={`/fournisseurs/${f.id}`} className="block truncate text-sm font-bold text-brand-ink hover:underline">
                    {f.nom ?? "Fournisseur"}
                  </Link>
                  <p className="text-xs text-brand-muted">
                    {formaterPrix(f.portefeuille + f.stock)} CFA
                    {f.stock > 0 ? ` · dont stock ${formaterPrix(f.stock)}` : ""}
                  </p>
                </div>
                <BoutonPayerFournisseur fournisseurId={f.id} nom={f.nom} onPaye={apresPaiement} />
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="flex items-center justify-between gap-4">
        <div className="flex gap-2">
          {ONGLETS_STATUT.map((o) => (
            <button
              key={o.id}
              type="button"
              onClick={() => setStatut(o.id)}
              className={`rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                statut === o.id ? "bg-brand-ink text-white" : "border border-brand-line bg-white text-brand-muted"
              }`}
            >
              {o.label}
            </button>
          ))}
        </div>

        <select
          value={periode}
          onChange={(e) => setPeriode(e.target.value as (typeof ONGLETS_PERIODE)[number]["id"])}
          className="rounded-full border border-brand-line bg-white px-4 py-2 text-xs font-semibold text-brand-ink outline-none"
        >
          {ONGLETS_PERIODE.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-2">
        {erreur ? (
          <p className="py-10 text-center text-sm text-rose-600">Impossible de charger le portefeuille.</p>
        ) : portefeuille === null ? (
          <p className="py-10 text-center text-sm text-brand-muted">Chargement…</p>
        ) : portefeuille.transactions.data.length === 0 ? (
          <p className="py-10 text-center text-sm text-brand-muted">Aucune transaction dans cette catégorie.</p>
        ) : (
          portefeuille.transactions.data.map((t) => (
            <div key={t.id} className="flex items-center justify-between rounded-2xl border border-brand-line bg-white p-4 text-sm">
              <div>
                <p className="font-bold text-brand-ink">{t.nom_produit ?? "Vente"}</p>
                <p className="text-xs text-brand-muted">
                  {t.nom_fournisseur ?? "Fournisseur inconnu"} · {formaterDate(t.date_transaction)}
                </p>
              </div>
              <div className="text-right">
                <p className="font-semibold text-brand-ink">{formaterPrix(t.montant)} CFA</p>
                <p className={`text-xs ${t.statut === "paye" ? "text-green-600" : "text-orange-600"}`}>
                  {t.statut === "paye" ? "Payé" : "En attente"}
                </p>
              </div>
            </div>
          ))
        )}
      </div>

      <Link href="/fournisseurs" className="text-center text-xs font-semibold text-[color:var(--brand-blue-end)]">
        Régler un fournisseur précis →
      </Link>
    </div>
  );
}

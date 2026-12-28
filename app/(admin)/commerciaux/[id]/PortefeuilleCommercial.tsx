"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { ApiRequestError, apiFetch } from "@/lib/api";
import { formaterDate, formaterPrix } from "@/lib/types";

type Mouvement = { id: number; type: "credit" | "debit"; montant: string | number; libelle: string; client_nom: string | null; solde_apres: string | number | null; date_transaction: string };
type Retrait = { id: number; montant: string | number; operateur: string; telephone: string; statut: string; reference: string | null; created_at: string; traite_le: string | null };
type Donnees = {
  solde: number;
  en_cours_de_retrait: number;
  disponible: number;
  total_gagne: number;
  total_repris: number;
  total_retire: number;
  controle: { coherent: boolean; solde_selon_historique: number; retraits_payes_non_deduits: number; ecart_solde: number; solde_negatif: boolean };
  transactions: Mouvement[];
  retraits: Retrait[];
};

const STATUT: Record<string, [string, string]> = {
  en_attente: ["En attente", "bg-amber-50 text-amber-700"],
  valide: ["Payé", "bg-emerald-50 text-emerald-700"],
  refuse: ["Refusé", "bg-rose-50 text-rose-700"],
};

/** Portefeuille du commercial vu par l'admin : solde, retraits, historique et contrôle de cohérence. */
export function PortefeuilleCommercial({ commercialId }: { commercialId: number }) {
  const { token } = useAuth();
  const [d, setD] = useState<Donnees | null>(null);
  const [erreur, setErreur] = useState(false);
  const [n, setN] = useState(0);
  const [enCours, setEnCours] = useState(false);
  const [onglet, setOnglet] = useState<"mouvements" | "retraits">("mouvements");

  useEffect(() => {
    if (!token) return;
    let annule = false;
    apiFetch<Donnees>(`/admin/commerciaux/${commercialId}/portefeuille`, { token })
      .then((r) => !annule && (setD(r), setErreur(false)))
      .catch(() => !annule && setErreur(true));
    return () => {
      annule = true;
    };
  }, [token, commercialId, n]);

  const corriger = async () => {
    if (!token || !d) return;
    const apres = d.controle.solde_selon_historique - d.controle.retraits_payes_non_deduits;
    if (!confirm(`Corriger ce portefeuille ? Le solde passera de ${formaterPrix(d.solde)} F à ${formaterPrix(apres)} F. La correction est inscrite au journal.`)) return;
    setEnCours(true);
    try {
      await apiFetch(`/admin/commerciaux/${commercialId}/portefeuille/corriger`, { method: "POST", token });
      setN((x) => x + 1);
    } catch (e) {
      alert(e instanceof ApiRequestError ? e.message : "Correction impossible.");
    } finally {
      setEnCours(false);
    }
  };

  if (erreur) return <p className="text-sm text-rose-600">Impossible de charger le portefeuille.</p>;
  if (!d) return <p className="py-6 text-center text-sm text-brand-muted">Chargement du portefeuille…</p>;

  const corrigeable = d.controle.retraits_payes_non_deduits >= 0.01 || Math.abs(d.controle.ecart_solde) >= 0.01;

  return (
    <div className="flex flex-col gap-3 rounded-3xl border border-brand-line bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-bold text-brand-ink">Portefeuille</p>
          <p className="text-3xl font-extrabold text-brand-ink">{formaterPrix(d.solde)} F</p>
          {d.en_cours_de_retrait > 0 ? (
            <p className="text-xs text-amber-700">
              Dont {formaterPrix(d.en_cours_de_retrait)} F en cours de retrait · disponible {formaterPrix(d.disponible)} F
            </p>
          ) : null}
        </div>
        {d.controle.coherent ? (
          <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">✓ Cohérent avec l’historique</span>
        ) : (
          <div className="max-w-sm rounded-2xl bg-rose-50 p-3 text-xs text-rose-700">
            <p className="font-bold">Écart détecté</p>
            {d.controle.retraits_payes_non_deduits > 0 ? <p>{formaterPrix(d.controle.retraits_payes_non_deduits)} F de retraits payés non déduits.</p> : null}
            {Math.abs(d.controle.ecart_solde) >= 0.01 ? <p>Selon les mouvements, le solde devrait être {formaterPrix(d.controle.solde_selon_historique)} F.</p> : null}
            {d.controle.solde_negatif ? <p>Solde négatif : commission reprise après un retrait déjà payé.</p> : null}
            {corrigeable ? (
              <button type="button" onClick={corriger} disabled={enCours} className="mt-2 rounded-full bg-rose-600 px-3 py-1.5 font-semibold text-white disabled:opacity-60">
                {enCours ? "Correction…" : "Corriger"}
              </button>
            ) : null}
          </div>
        )}
      </div>

      <div className="grid grid-cols-3 gap-2 text-center text-xs">
        <div className="rounded-2xl bg-emerald-50 p-3">
          <p className="text-emerald-700">Total gagné</p>
          <p className="text-base font-extrabold text-emerald-800">{formaterPrix(d.total_gagne)} F</p>
        </div>
        <div className="rounded-2xl bg-sky-50 p-3">
          <p className="text-sky-700">Retiré (payé)</p>
          <p className="text-base font-extrabold text-sky-800">{formaterPrix(d.total_retire)} F</p>
        </div>
        <div className="rounded-2xl bg-rose-50 p-3">
          <p className="text-rose-700">Repris (annulations)</p>
          <p className="text-base font-extrabold text-rose-800">{formaterPrix(d.total_repris)} F</p>
        </div>
      </div>

      <div className="flex gap-2">
        {(["mouvements", "retraits"] as const).map((o) => (
          <button
            key={o}
            type="button"
            onClick={() => setOnglet(o)}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold ${onglet === o ? "bg-brand-ink text-white" : "border border-brand-line text-brand-muted"}`}
          >
            {o === "mouvements" ? `Mouvements (${d.transactions.length})` : `Demandes de retrait (${d.retraits.length})`}
          </button>
        ))}
      </div>

      <ul className="flex max-h-96 flex-col divide-y divide-brand-line overflow-y-auto text-sm">
        {onglet === "mouvements" ? (
          d.transactions.length === 0 ? (
            <li className="py-4 text-center text-xs text-brand-muted">Aucun mouvement.</li>
          ) : (
            d.transactions.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-3 py-2">
                <div>
                  <p className="font-semibold text-brand-ink">{t.libelle}</p>
                  <p className="text-xs text-brand-muted">
                    {formaterDate(t.date_transaction)}
                    {t.client_nom ? ` · ${t.client_nom}` : ""}
                  </p>
                </div>
                <div className="text-right">
                  <p className={`font-bold ${t.type === "credit" ? "text-emerald-700" : "text-rose-600"}`}>
                    {t.type === "credit" ? "+" : "−"}
                    {formaterPrix(Number(t.montant))} F
                  </p>
                  {t.solde_apres != null ? <p className="text-xs text-brand-muted">Solde : {formaterPrix(Number(t.solde_apres))} F</p> : null}
                </div>
              </li>
            ))
          )
        ) : d.retraits.length === 0 ? (
          <li className="py-4 text-center text-xs text-brand-muted">Aucune demande.</li>
        ) : (
          d.retraits.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-3 py-2">
              <div>
                <p className="font-semibold text-brand-ink">{formaterPrix(Number(r.montant))} F</p>
                <p className="text-xs text-brand-muted">
                  {r.operateur} · {r.telephone} · demandé le {formaterDate(r.created_at)}
                  {r.reference ? ` · réf. ${r.reference}` : ""}
                </p>
              </div>
              <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${STATUT[r.statut]?.[1] ?? "bg-slate-100 text-slate-600"}`}>{STATUT[r.statut]?.[0] ?? r.statut}</span>
            </li>
          ))
        )}
      </ul>
    </div>
  );
}

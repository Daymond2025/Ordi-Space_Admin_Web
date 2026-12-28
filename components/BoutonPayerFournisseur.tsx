"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useAuth } from "@/context/AuthContext";
import { ApiRequestError, apiFetch } from "@/lib/api";
import { formaterPrix } from "@/lib/types";
import { XIcon } from "@/components/icons";

export const MODES_PAIEMENT = ["Espèces", "Wave", "Orange Money", "MTN Money", "Moov Money", "Virement", "Chèque"];

type APayer = {
  portefeuille: number;
  ventes_en_attente: number;
  dettes_stock: number;
  nombre_dettes_stock: number;
  total: number;
  stock_reglable: boolean;
};

/**
 * Bouton « Payer » d'un fournisseur, le même dans tous les modules (fiche
 * fournisseur, comptabilité, stock). Il ouvre une fenêtre qui montre ce
 * qu'Ordi'Space lui doit (GET /fournisseurs/{id}/a-payer : portefeuille + dettes
 * du stock) et règle tout en une fois (POST /fournisseurs/{id}/payer). Le
 * paiement apparaît aussitôt dans la trésorerie de la comptabilité.
 */
export function BoutonPayerFournisseur({
  fournisseurId,
  nom,
  montant,
  onPaye,
  className,
  libelle = "Payer",
}: {
  fournisseurId: number;
  nom: string | null;
  /** Montant affiché sur la ligne : le bouton est masqué s'il est nul. */
  montant?: number | null;
  onPaye?: () => void;
  className?: string;
  libelle?: string;
}) {
  const [ouvert, setOuvert] = useState(false);
  if (montant !== undefined && (montant ?? 0) <= 0) return null;

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOuvert(true);
        }}
        className={
          className ??
          "inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700"
        }
      >
        {libelle}
      </button>
      {/* Portail + arrêt de la propagation : le bouton peut être posé dans une carte ou une ligne cliquable. */}
      {ouvert
        ? createPortal(
            <div onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
              <ModalePaiementFournisseur
                fournisseurId={fournisseurId}
                nom={nom}
                onFermer={() => setOuvert(false)}
                onPaye={() => {
                  setOuvert(false);
                  onPaye?.();
                }}
              />
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

function ModalePaiementFournisseur({
  fournisseurId,
  nom,
  onFermer,
  onPaye,
}: {
  fournisseurId: number;
  nom: string | null;
  onFermer: () => void;
  onPaye: () => void;
}) {
  const { token } = useAuth();
  const [du, setDu] = useState<APayer | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [mode, setMode] = useState(MODES_PAIEMENT[1]);
  const [reference, setReference] = useState("");
  const [date, setDate] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [fait, setFait] = useState<number | null>(null);

  useEffect(() => {
    if (!token) return;
    apiFetch<APayer>(`/fournisseurs/${fournisseurId}/a-payer`, { token })
      .then(setDu)
      .catch((e) => setErreur(e instanceof ApiRequestError ? e.message : "Impossible de calculer le montant dû."));
  }, [fournisseurId, token]);

  async function payer() {
    if (!token || !du) return;
    if (mode !== "Espèces" && !reference.trim()) {
      setErreur("Saisissez la référence du paiement (n° de transaction, de virement ou de chèque).");
      return;
    }
    setEnCours(true);
    setErreur(null);
    try {
      const r = await apiFetch<{ total: number }>(`/fournisseurs/${fournisseurId}/payer`, {
        method: "POST",
        token,
        body: { mode_paiement: mode, reference_paiement: reference.trim() || null, date_paiement: date || null },
      });
      setFait(r.total);
    } catch (e) {
      setErreur(e instanceof ApiRequestError ? (e.fields?.fournisseur?.[0] ?? e.message) : "Le paiement n’a pas pu être enregistré.");
    } finally {
      setEnCours(false);
    }
  }

  const champ = "mt-1 w-full rounded-xl border border-brand-line bg-white px-3 py-2 text-sm text-brand-ink outline-none focus:border-[color:var(--brand-blue-end)]";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4" onClick={fait !== null ? onPaye : onFermer}>
      <div className="relative w-full max-w-md rounded-3xl bg-white p-6 text-left shadow-xl" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Payer le fournisseur">
        <button
          type="button"
          onClick={fait !== null ? onPaye : onFermer}
          aria-label="Fermer"
          className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full bg-brand-line/60 text-brand-ink"
        >
          <XIcon className="h-4 w-4" />
        </button>
        <h2 className="text-lg font-extrabold text-brand-ink">Payer {nom ?? "le fournisseur"}</h2>

        {fait !== null ? (
          <div className="mt-4 flex flex-col gap-4">
            <p className="rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
              Paiement de {formaterPrix(fait)} F enregistré. Il apparaît dans la trésorerie de la comptabilité.
            </p>
            <button type="button" onClick={onPaye} className="rounded-full bg-brand-ink px-4 py-2.5 text-sm font-semibold text-white">
              Fermer
            </button>
          </div>
        ) : !du ? (
          <p className={`mt-4 text-sm ${erreur ? "text-rose-600" : "text-brand-muted"}`}>{erreur ?? "Calcul du montant dû…"}</p>
        ) : (
          <div className="mt-4 flex flex-col gap-3">
            <div className="rounded-2xl bg-slate-50 px-4 py-3 text-sm">
              <div className="flex justify-between gap-3">
                <span className="text-brand-muted">
                  Portefeuille{du.ventes_en_attente > 0 ? ` (${du.ventes_en_attente} vente${du.ventes_en_attente > 1 ? "s" : ""})` : ""}
                </span>
                <span className="font-semibold text-brand-ink">{formaterPrix(du.portefeuille)} F</span>
              </div>
              {du.dettes_stock > 0 ? (
                <div className="mt-1 flex justify-between gap-3">
                  <span className="text-brand-muted">
                    Stock : achats, dépôt-vente, sous-traitance ({du.nombre_dettes_stock})
                  </span>
                  <span className={`font-semibold ${du.stock_reglable ? "text-brand-ink" : "text-brand-muted line-through"}`}>{formaterPrix(du.dettes_stock)} F</span>
                </div>
              ) : null}
              <div className="mt-2 flex justify-between gap-3 border-t border-brand-line pt-2">
                <span className="font-bold text-brand-ink">Total à payer</span>
                <span className="text-lg font-extrabold text-emerald-700">{formaterPrix(du.total)} F</span>
              </div>
              {du.dettes_stock > 0 && !du.stock_reglable ? (
                <p className="mt-2 text-[11px] text-amber-700">Les dettes du stock se règlent par un administrateur ayant accès à Finance.</p>
              ) : null}
            </div>

            {du.total > 0 ? (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <label className="text-xs font-semibold text-brand-muted">
                    Mode de paiement
                    <select value={mode} onChange={(e) => setMode(e.target.value)} className={champ}>
                      {MODES_PAIEMENT.map((m) => (
                        <option key={m}>{m}</option>
                      ))}
                    </select>
                  </label>
                  <label className="text-xs font-semibold text-brand-muted">
                    Date (facultatif)
                    <input type="date" value={date} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setDate(e.target.value)} className={champ} />
                  </label>
                </div>
                <label className="text-xs font-semibold text-brand-muted">
                  Référence {mode === "Espèces" ? "(facultatif)" : ""}
                  <input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="N° de transaction, de virement…" className={champ} />
                </label>
                {erreur ? <p className="text-xs text-rose-600">{erreur}</p> : null}
                <button
                  type="button"
                  onClick={payer}
                  disabled={enCours}
                  className="mt-1 rounded-full bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
                >
                  {enCours ? "Enregistrement…" : `Payer ${formaterPrix(du.total)} F`}
                </button>
              </>
            ) : (
              <p className="text-sm text-brand-muted">Rien à payer à ce fournisseur pour le moment.</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

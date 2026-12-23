"use client";

import { useState } from "react";
import { apiFetch, ApiRequestError } from "@/lib/api";
import { formaterPrix, type CommandeDetailAdmin, type CommissionCommandeAdmin } from "@/lib/types";
import { CashIcon, PencilIcon } from "@/components/icons";

function etiquette(c: CommissionCommandeAdmin): { texte: string; style: string } {
  if (c.reprise) return { texte: "Reprise", style: "bg-slate-100 text-slate-600" };
  if (c.creditee) return { texte: "Versée au portefeuille", style: "bg-emerald-50 text-emerald-600" };
  return { texte: "Versée à la livraison", style: "bg-amber-50 text-amber-700" };
}

/**
 * Détail commande : commission du commercial lié à la commande. L'admin la
 * voit (montant, barème, état du versement) et peut la corriger. Si elle a
 * déjà été versée, le portefeuille du commercial est ajusté de la différence.
 */
export function CarteCommission({
  commande,
  token,
  onModifiee,
}: {
  commande: CommandeDetailAdmin;
  token: string;
  onModifiee: () => void;
}) {
  const commission = commande.commission;
  const [edition, setEdition] = useState(false);
  const [montant, setMontant] = useState("");
  const [motif, setMotif] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [succes, setSucces] = useState<string | null>(null);

  if (!commission || !commande.commercial) return null;

  const nomCommercial = `${commande.commercial.user.prenom ?? ""} ${commande.commercial.user.nom ?? ""}`.trim() || "Le commercial";
  const tag = etiquette(commission);
  const saisi = montant.trim() === "" ? NaN : Number(montant.replace(/\s/g, "").replace(",", "."));
  const ecart = Number.isFinite(saisi) ? Math.round((saisi - commission.montant) * 100) / 100 : 0;

  function ouvrir() {
    setMontant(String(commission!.montant));
    setMotif("");
    setErreur(null);
    setSucces(null);
    setEdition(true);
  }

  async function enregistrer() {
    if (!Number.isFinite(saisi) || saisi < 0) {
      setErreur("Saisissez un montant valide (0 ou plus).");
      return;
    }
    if (ecart === 0) {
      setErreur("Le montant est identique à la commission actuelle.");
      return;
    }
    setEnCours(true);
    setErreur(null);
    try {
      await apiFetch(`/admin/commandes/${commande.id}/commission`, {
        method: "PATCH",
        token,
        body: { montant: saisi, motif: motif.trim() || null },
      });
      setEdition(false);
      setSucces(
        commission!.creditee
          ? `Commission mise à jour : ${formaterPrix(Math.abs(ecart))} CFA ${ecart > 0 ? "ajoutés au" : "retirés du"} portefeuille de ${nomCommercial}.`
          : `Commission mise à jour. ${nomCommercial} a été notifié.`
      );
      onModifiee();
    } catch (e) {
      setErreur(e instanceof ApiRequestError ? e.message : "Impossible de modifier la commission.");
    } finally {
      setEnCours(false);
    }
  }

  return (
    <div className="rounded-3xl border border-brand-line bg-white p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
            <CashIcon className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-bold text-brand-ink">Commission du commercial</p>
            <p className="text-xs text-brand-muted">
              {nomCommercial}
              {commission.categorie_commercial ? ` · ${commission.categorie_commercial === "independant" ? "Indépendant" : "Interne"}` : ""}
            </p>
          </div>
        </div>
        {commission.applicable ? (
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${tag.style}`}>{tag.texte}</span>
        ) : null}
      </div>

      {!commission.applicable ? (
        <p className="mt-4 text-sm text-brand-muted">{commission.raison}</p>
      ) : (
        <>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl bg-[#F5F8FF] p-4">
              <p className="text-xs text-brand-muted">Commission retenue</p>
              <p className="mt-1 text-2xl font-black text-brand-ink">{formaterPrix(commission.montant)} CFA</p>
              {commission.manuelle ? <p className="mt-1 text-[11px] font-semibold text-[#0062FF]">Fixée par l&apos;admin</p> : null}
            </div>
            <div className="rounded-2xl bg-[#F7F8FA] p-4">
              <p className="text-xs text-brand-muted">Barème (par produit vendu)</p>
              <p className="mt-1 text-lg font-bold text-brand-ink">{formaterPrix(commission.calculee)} CFA</p>
            </div>
            <div className="rounded-2xl bg-[#F7F8FA] p-4">
              <p className="text-xs text-brand-muted">Portefeuille du commercial</p>
              <p className="mt-1 text-lg font-bold text-brand-ink">
                {commission.solde_portefeuille !== null ? `${formaterPrix(commission.solde_portefeuille)} CFA` : "—"}
              </p>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-2xl bg-amber-50/60 px-4 py-3 text-xs text-brand-ink">
            <span>
              Payé par le client : <strong>{formaterPrix(commande.montant_net ?? Number(commande.montant_total))} CFA</strong>
            </span>
            <span className="text-brand-muted">
              La commission n&apos;est pas ajoutée à ce montant : elle est déduite du bénéfice d&apos;Ordi&apos;Space.
            </span>
          </div>

          {succes ? <p className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">{succes}</p> : null}

          {edition ? (
            <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-brand-line p-4">
              <label className="flex flex-col gap-1 text-xs font-semibold text-brand-ink">
                Nouvelle commission (CFA)
                <input
                  type="number"
                  min={0}
                  step={50}
                  inputMode="numeric"
                  value={montant}
                  onChange={(e) => setMontant(e.target.value)}
                  className="h-11 rounded-xl border border-brand-line px-3 text-sm font-normal outline-none focus:border-[#0062FF]"
                  autoFocus
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold text-brand-ink">
                Motif (envoyé au commercial, facultatif)
                <input
                  type="text"
                  maxLength={500}
                  value={motif}
                  onChange={(e) => setMotif(e.target.value)}
                  placeholder="Ex. : prime pour une vente difficile"
                  className="h-11 rounded-xl border border-brand-line px-3 text-sm font-normal outline-none focus:border-[#0062FF]"
                />
              </label>
              {commission.creditee && Number.isFinite(saisi) && ecart !== 0 ? (
                <p className={`rounded-xl px-3 py-2 text-xs ${ecart > 0 ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
                  La commission a déjà été versée : {formaterPrix(Math.abs(ecart))} CFA seront {ecart > 0 ? "ajoutés au" : "retirés du"} portefeuille
                  de {nomCommercial}.
                </p>
              ) : null}
              {!commission.creditee ? (
                <p className="text-xs text-brand-muted">Ce montant sera versé au commercial à la livraison, à la place du barème.</p>
              ) : null}
              {erreur ? <p className="text-xs font-semibold text-rose-600">{erreur}</p> : null}
              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEdition(false)}
                  className="h-10 rounded-xl border border-brand-line px-4 text-xs font-semibold text-brand-muted hover:bg-[#F7F8FA]"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  onClick={enregistrer}
                  disabled={enCours}
                  className="h-10 rounded-xl bg-[#0062FF] px-4 text-xs font-semibold text-white hover:bg-[#0052D9] disabled:opacity-60"
                >
                  {enCours ? "Enregistrement…" : "Enregistrer la commission"}
                </button>
              </div>
            </div>
          ) : commission.modifiable ? (
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={ouvrir}
                className="flex h-10 items-center gap-2 rounded-xl border border-brand-line px-4 text-xs font-semibold text-brand-ink hover:bg-[#F7F8FA]"
              >
                <PencilIcon className="h-4 w-4" />
                Modifier la commission
              </button>
            </div>
          ) : (
            <p className="mt-4 text-xs text-brand-muted">{commission.raison}</p>
          )}
        </>
      )}
    </div>
  );
}

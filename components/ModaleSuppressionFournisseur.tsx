"use client";

import { useEffect, useState } from "react";
import { ModalSaisie } from "@/components/ModalSaisie";
import { ApiRequestError, apiFetch } from "@/lib/api";

type ApercuSuppression = {
  fournisseur: { id: number; nom: string };
  produits_supprimes: number;
  produits_retires: number;
  commandes_gardees: number;
  blocages: string[];
  blocages_compte_test: string[];
  argent_annule: number;
};

/**
 * Suppression DÉFINITIVE d'un fournisseur — GET puis DELETE /fournisseurs/{id}
 * (SuppressionFournisseur côté backend). Garde-fou : l'admin retape le nom de
 * l'entreprise. Tant qu'il reste quelque chose à régler (commande en cours,
 * argent dû, appareils en dépôt), le backend refuse et la liste est affichée.
 * Case « Compte de test » : tout est effacé (commandes contenant ses produits,
 * argent dû, stock), sans aucune trace — réservé aux comptes fictifs.
 */
export function ModaleSuppressionFournisseur({
  fournisseurId,
  nomEntreprise,
  token,
  onSupprime,
  onFermer,
}: {
  fournisseurId: number;
  nomEntreprise: string;
  token: string;
  onSupprime: () => void;
  onFermer: () => void;
}) {
  const [apercu, setApercu] = useState<ApercuSuppression | null>(null);
  const [erreurApercu, setErreurApercu] = useState<string | null>(null);
  const [compteTest, setCompteTest] = useState(false);
  const blocages = apercu ? (compteTest ? apercu.blocages_compte_test : apercu.blocages) : [];

  useEffect(() => {
    apiFetch<ApercuSuppression>(`/fournisseurs/${fournisseurId}/suppression`, { token })
      .then(setApercu)
      .catch((e) => setErreurApercu(e instanceof ApiRequestError ? e.message : "Impossible de préparer la suppression."));
  }, [fournisseurId, token]);

  async function supprimer(saisie: string): Promise<string | void> {
    if (saisie.trim().toLowerCase() !== nomEntreprise.trim().toLowerCase()) {
      return `Saisissez exactement « ${nomEntreprise} » pour confirmer.`;
    }
    if (blocages.length > 0) {
      return "Réglez d’abord les points ci-dessus.";
    }
    try {
      await apiFetch(`/fournisseurs/${fournisseurId}`, { method: "DELETE", token, body: { confirmation: saisie.trim(), compte_test: compteTest } });
      onSupprime();
    } catch (e) {
      if (e instanceof ApiRequestError) return e.fields?.fournisseur?.join(" ") ?? e.fields?.confirmation?.[0] ?? e.message;
      return "Impossible de supprimer le fournisseur.";
    }
  }

  return (
    <ModalSaisie
      titre={`Supprimer définitivement ${nomEntreprise}`}
      resume={
        <div className="flex flex-col gap-2">
          {erreurApercu ? <p className="text-xs text-rose-600">{erreurApercu}</p> : null}
          {!apercu && !erreurApercu ? <p className="text-xs text-brand-muted">Vérification…</p> : null}
          {apercu ? (
            <>
              <p className="text-xs text-brand-ink">
                Seront effacés : son compte et sa fiche entreprise, {apercu.produits_supprimes} produit(s) jamais vendu(s) avec photos et
                discussions, ses négociations, notifications et messages. Il disparaît des listes, fiches et statistiques (chiffre d’affaires
                compris).
              </p>
              <label
                className={`flex cursor-pointer items-start gap-2 rounded-xl border px-3 py-2 text-xs transition ${
                  compteTest ? "border-rose-300 bg-rose-50 text-rose-800" : "border-slate-200 bg-white text-brand-ink"
                }`}
              >
                <input
                  type="checkbox"
                  className="mt-0.5 accent-rose-600"
                  checked={compteTest}
                  onChange={(e) => setCompteTest(e.target.checked)}
                />
                <span>
                  <span className="font-semibold">Compte de test : tout effacer</span>
                  <span className="block text-[11px] opacity-80">
                    À cocher uniquement pour un faux fournisseur. Efface aussi {apercu.commandes_gardees} commande(s) contenant ses produits
                    (livraisons, commissions, garanties), son portefeuille
                    {apercu.argent_annule > 0 ? ` (${apercu.argent_annule.toLocaleString("fr-FR")} F annulés)` : ""}, ses paiements, ventes
                    externes et son stock. Aucune trace ne reste ; la comptabilité est recalculée sans lui.
                  </span>
                </span>
              </label>
              {!compteTest && (apercu.produits_retires > 0 || apercu.commandes_gardees > 0) ? (
                <p className="text-xs text-brand-muted">
                  Gardés pour l’historique, sans lien vers lui : {apercu.commandes_gardees} commande(s) de clients et {apercu.produits_retires}{" "}
                  produit(s) déjà vendu(s) (retirés de la plateforme), ainsi que l’argent déjà versé ou encaissé, pour que la comptabilité
                  passée reste juste.
                </p>
              ) : null}
              {blocages.length > 0 ? (
                <div className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  <p className="font-semibold">Impossible pour l’instant :</p>
                  <ul className="mt-1 list-disc pl-4">
                    {blocages.map((b) => (
                      <li key={b}>{b}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
              <p className="text-xs font-semibold text-rose-600">Cette action est irréversible.</p>
            </>
          ) : null}
        </div>
      }
      libelle={`Pour confirmer, saisissez le nom de l’entreprise (${nomEntreprise})`}
      placeholder={nomEntreprise}
      confirmer="Supprimer définitivement"
      danger
      onConfirmer={supprimer}
      onFermer={onFermer}
    />
  );
}

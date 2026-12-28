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
};

/**
 * Suppression DÉFINITIVE d'un fournisseur — GET puis DELETE /fournisseurs/{id}
 * (SuppressionFournisseur côté backend). Garde-fou : l'admin retape le nom de
 * l'entreprise. Tant qu'il reste quelque chose à régler (commande en cours,
 * argent dû, appareils en dépôt), le backend refuse et la liste est affichée.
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

  useEffect(() => {
    apiFetch<ApercuSuppression>(`/fournisseurs/${fournisseurId}/suppression`, { token })
      .then(setApercu)
      .catch((e) => setErreurApercu(e instanceof ApiRequestError ? e.message : "Impossible de préparer la suppression."));
  }, [fournisseurId, token]);

  async function supprimer(saisie: string): Promise<string | void> {
    if (saisie.trim().toLowerCase() !== nomEntreprise.trim().toLowerCase()) {
      return `Saisissez exactement « ${nomEntreprise} » pour confirmer.`;
    }
    if (apercu && apercu.blocages.length > 0) {
      return "Réglez d’abord les points ci-dessus.";
    }
    try {
      await apiFetch(`/fournisseurs/${fournisseurId}`, { method: "DELETE", token, body: { confirmation: saisie.trim() } });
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
              {apercu.produits_retires > 0 || apercu.commandes_gardees > 0 ? (
                <p className="text-xs text-brand-muted">
                  Gardés pour l’historique, sans lien vers lui : {apercu.commandes_gardees} commande(s) de clients et {apercu.produits_retires}{" "}
                  produit(s) déjà vendu(s) (retirés de la plateforme), ainsi que l’argent déjà versé ou encaissé, pour que la comptabilité
                  passée reste juste.
                </p>
              ) : null}
              {apercu.blocages.length > 0 ? (
                <div className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  <p className="font-semibold">Impossible pour l’instant :</p>
                  <ul className="mt-1 list-disc pl-4">
                    {apercu.blocages.map((b) => (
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

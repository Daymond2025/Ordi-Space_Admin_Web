"use client";

import { ModalSaisie } from "@/components/ModalSaisie";
import { ApiRequestError, apiFetch } from "@/lib/api";

/**
 * Suppression DÉFINITIVE d'une commande (commandes de test, d'étude…) —
 * DELETE /admin/commandes/{id}. Garde-fou : l'admin retape le numéro de la
 * commande. Le backend refuse si de l'argent a déjà circulé (fournisseur
 * payé, parrainage versé, confirmation encaissée) : le message est affiché.
 */
export function ModaleSuppressionCommande({
  commande,
  token,
  onSupprimee,
  onFermer,
}: {
  commande: { id: number; nom_produit?: string | null; client?: string | null };
  token: string;
  onSupprimee: () => void;
  onFermer: () => void;
}) {
  async function supprimer(saisie: string): Promise<string | void> {
    if (saisie.replace(/^n°\s*/i, "") !== String(commande.id)) {
      return `Saisissez exactement le numéro ${commande.id} pour confirmer.`;
    }
    try {
      await apiFetch(`/admin/commandes/${commande.id}`, { method: "DELETE", token, body: { confirmation: String(commande.id) } });
      onSupprimee();
    } catch (e) {
      if (e instanceof ApiRequestError) return e.fields?.commande?.[0] ?? e.fields?.confirmation?.[0] ?? e.message;
      return "Impossible de supprimer la commande.";
    }
  }

  return (
    <ModalSaisie
      titre={`Supprimer définitivement la commande n°${commande.id}`}
      resume={
        <div className="flex flex-col gap-1.5">
          {commande.nom_produit || commande.client ? (
            <p className="font-semibold">{[commande.nom_produit, commande.client].filter(Boolean).join(" · ")}</p>
          ) : null}
          <p className="text-xs text-brand-muted">
            La commande, sa livraison, son paiement et sa discussion seront effacés. Le stock réservé revient au catalogue et la commission
            éventuellement créditée au commercial lui est reprise.
          </p>
          <p className="text-xs font-semibold text-rose-600">Cette action est irréversible.</p>
        </div>
      }
      libelle={`Pour confirmer, saisissez le numéro de la commande (${commande.id})`}
      placeholder={String(commande.id)}
      confirmer="Supprimer définitivement"
      danger
      onConfirmer={supprimer}
      onFermer={onFermer}
    />
  );
}

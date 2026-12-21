"use client";

import { useState } from "react";
import { apiFetch, ApiRequestError } from "@/lib/api";
import { formaterDateHeure, type CommandeDetailAdmin } from "@/lib/types";

type Action = "client_injoignable" | "numero_incorrect" | "reportee" | "en_attente" | "annulee";

const ACTIONS: { valeur: Action; libelle: string; aide: string; style: string }[] = [
  {
    valeur: "client_injoignable",
    libelle: "Client injoignable",
    aide: "Le client ne répond pas (répondeur, téléphone éteint…). Le commercial est notifié et la commande passe dans la liste « Injoignable ».",
    style: "border-amber-200 bg-amber-50 text-amber-700",
  },
  {
    valeur: "numero_incorrect",
    libelle: "Numéro incorrect",
    aide: "Le numéro du client est faux ou attribué à quelqu'un d'autre. Le commercial est notifié pour le corriger.",
    style: "border-rose-200 bg-rose-50 text-rose-600",
  },
  {
    valeur: "reportee",
    libelle: "Reporter la livraison",
    aide: "Le client demande une autre date. Le commercial est notifié avec la nouvelle date de livraison.",
    style: "border-violet-200 bg-violet-50 text-violet-700",
  },
  {
    valeur: "en_attente",
    libelle: "Client joint",
    aide: "Le client a été joint : la commande revient en attente de traitement. Le commercial est notifié.",
    style: "border-emerald-200 bg-emerald-50 text-emerald-700",
  },
  {
    valeur: "annulee",
    libelle: "Annuler la commande",
    aide: "La commande est annulée : le stock revient au catalogue, la commission éventuellement créditée est reprise, et le commercial est notifié avec le motif.",
    style: "border-rose-300 bg-rose-50 text-rose-700",
  },
];

const STATUTS_SUIVI = ["client_injoignable", "numero_incorrect", "reportee"];

/** Statuts depuis lesquels on peut encore joindre le client (avant la livraison). */
const STATUTS_JOIGNABLES = ["en_attente", "validee", "en_preparation", "reportee", "client_injoignable", "numero_incorrect"];

/** Une fois la commande partie en livraison (ou livrée), seule l'annulation reste possible ici. */
const STATUTS_ANNULABLES_SEULEMENT = ["en_livraison", "livree"];

/**
 * Suivi du client depuis le détail commande : après l'appel du client, l'admin
 * consigne le résultat (injoignable, numéro incorrect, report avec nouvelle date)
 * avec un motif. Le motif est publié dans la discussion de la commande et le
 * commercial est notifié.
 */
export function SuiviClient({
  commande,
  token,
  onEnregistre,
}: {
  commande: CommandeDetailAdmin;
  token: string;
  onEnregistre: () => void;
}) {
  const [action, setAction] = useState<Action | null>(null);
  const [motif, setMotif] = useState("");
  const [dateReport, setDateReport] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [succes, setSucces] = useState<string | null>(null);

  const statut = commande.statut_commande;
  const enSuivi = STATUTS_SUIVI.includes(statut);
  const joignable = STATUTS_JOIGNABLES.includes(statut);

  const annulableSeulement = STATUTS_ANNULABLES_SEULEMENT.includes(statut);

  if (!joignable && !enSuivi && !annulableSeulement) return null;

  const actions = annulableSeulement
    ? ACTIONS.filter((a) => a.valeur === "annulee")
    : ACTIONS.filter((a) => a.valeur !== statut && (a.valeur !== "en_attente" || enSuivi));
  const actionChoisie = ACTIONS.find((a) => a.valeur === action) ?? null;
  const dateRequise = action === "reportee";
  const motifRequis = action !== null && action !== "en_attente";

  // Commercial humain à prévenir (l'agent IA n'a pas d'application).
  const commercial = commande.commercial && commande.commercial.type_commercial !== "ia" ? commande.commercial : null;
  const nomCommercial = commercial ? [commercial.user.prenom, commercial.user.nom].filter(Boolean).join(" ") : null;

  function choisir(a: Action) {
    setAction(a === action ? null : a);
    setErreur(null);
    setSucces(null);
  }

  async function enregistrer() {
    if (!action || enCours) return;
    // Le bouton reste cliquable : on dit ce qui manque au lieu de le griser.
    if (dateRequise && dateReport === "") {
      setErreur("Choisissez la nouvelle date et heure de livraison.");
      return;
    }
    if (dateRequise && new Date(dateReport).getTime() <= Date.now()) {
      setErreur("La nouvelle date de livraison doit être dans le futur.");
      return;
    }
    if (motifRequis && motif.trim() === "") {
      setErreur("Indiquez le motif : il est envoyé au commercial.");
      return;
    }
    setEnCours(true);
    setErreur(null);
    setSucces(null);
    try {
      await apiFetch(`/admin/commandes/${commande.id}/statut`, {
        method: "PATCH",
        token,
        body: {
          statut_commande: action,
          ...(motif.trim() ? { motif: motif.trim() } : {}),
          ...(action === "reportee" ? { date_report: new Date(dateReport).toISOString() } : {}),
        },
      });
      setAction(null);
      setMotif("");
      setDateReport("");
      const fait = action === "annulee" ? "Commande annulée." : "Suivi du client enregistré.";
      setSucces(nomCommercial ? `${action === "annulee" ? "Commande annulée : " : ""}${nomCommercial} a été notifié.` : fait);
      onEnregistre();
    } catch (e) {
      setErreur(e instanceof ApiRequestError ? e.message : "Impossible d'enregistrer le suivi du client.");
    } finally {
      setEnCours(false);
    }
  }

  return (
    <div className="rounded-3xl border border-brand-line bg-white p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-bold text-brand-ink">Suivi du client</p>
          <p className="text-xs text-brand-muted">
            Après avoir appelé le client, consignez le résultat (ou annulez la commande)
            {nomCommercial ? ` : le commercial ${nomCommercial} est notifié.` : commande.commercial ? "." : " (commande sans commercial à notifier)."}
          </p>
        </div>
      </div>

      {enSuivi && (commande.motif_statut || commande.date_report) ? (
        <div className="mt-4 rounded-2xl bg-[#F6F7FB] px-4 py-3 text-sm">
          {commande.date_report ? (
            <p className="text-brand-ink">
              <span className="font-semibold">Livraison reportée au :</span> {formaterDateHeure(commande.date_report)}
            </p>
          ) : null}
          {commande.motif_statut ? (
            <p className="mt-0.5 whitespace-pre-line text-brand-ink">
              <span className="font-semibold">Motif :</span> {commande.motif_statut}
            </p>
          ) : null}
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-2">
        {actions.map((a) => (
          <button
            key={a.valeur}
            type="button"
            onClick={() => choisir(a.valeur)}
            className={`rounded-full border px-4 py-2 text-xs font-semibold transition ${
              action === a.valeur ? `${a.style} ring-2 ring-offset-1 ring-current` : "border-brand-line bg-white text-brand-ink hover:bg-[#F6F7FB]"
            }`}
          >
            {a.libelle}
          </button>
        ))}
      </div>

      {succes ? <p className="mt-4 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700">{succes}</p> : null}

      {actionChoisie ? (
        <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-brand-line p-4">
          <p className="text-xs text-brand-muted">{actionChoisie.aide}</p>

          {dateRequise ? (
            <label className="flex flex-col gap-1.5 text-xs font-medium text-brand-muted">
              Nouvelle date et heure de livraison
              <input
                type="datetime-local"
                value={dateReport}
                min={maintenantLocal()}
                onChange={(e) => {
                  setDateReport(e.target.value);
                  setErreur(null);
                }}
                className="h-11 rounded-xl border border-brand-line px-3 text-sm text-brand-ink outline-none focus:border-[color:var(--brand-blue-end)]"
              />
            </label>
          ) : null}

          <label className="flex flex-col gap-1.5 text-xs font-medium text-brand-muted">
            {motifRequis ? (commercial ? "Motif (envoyé au commercial)" : "Motif") : "Commentaire (facultatif)"}
            <textarea
              value={motif}
              onChange={(e) => {
                setMotif(e.target.value);
                setErreur(null);
              }}
              maxLength={500}
              rows={3}
              placeholder={
                action === "client_injoignable"
                  ? "Ex. : trois appels, tombe sur le répondeur"
                  : action === "reportee"
                    ? "Ex. : le client est en déplacement jusqu'à jeudi"
                    : action === "numero_incorrect"
                      ? "Ex. : le numéro appartient à une autre personne"
                      : action === "annulee"
                        ? "Ex. : le client a renoncé à son achat"
                        : "Ex. : client joint, livraison confirmée"
              }
              className="rounded-xl border border-brand-line px-3 py-2 text-sm text-brand-ink outline-none focus:border-[color:var(--brand-blue-end)]"
            />
          </label>

          {erreur ? <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-600">{erreur}</p> : null}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAction(null)}
              className="h-10 rounded-xl border border-brand-line px-4 text-xs font-semibold text-brand-ink"
            >
              Fermer
            </button>
            <button
              type="button"
              onClick={enregistrer}
              disabled={enCours}
              className={`h-10 cursor-pointer rounded-xl px-5 text-xs font-semibold text-white disabled:cursor-wait disabled:opacity-60 ${
                action === "annulee" ? "bg-rose-600" : "bg-brand-ink"
              }`}
            >
              {enCours
                ? "Envoi…"
                : action === "annulee"
                  ? commercial
                    ? "Annuler et notifier le commercial"
                    : "Annuler la commande"
                  : commercial
                    ? "Notifier le commercial"
                    : "Enregistrer"}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** Valeur « maintenant » au format d'un champ datetime-local (heure locale). */
function maintenantLocal(): string {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import { formaterDateHeure, type ReponseJournalAudit } from "@/lib/types";
import { SearchIcon } from "./icons";

const LIBELLES_ROLES: Record<string, string> = {
  administrateur: "Admin",
  coordinateur: "Coordinateur",
  commercial: "Commercial",
  client: "Client",
  fournisseur: "Fournisseur",
  livreur: "Livreur",
  revendeur: "Revendeur",
  recruteur: "Recruteur",
  partenaire: "Partenaire",
};

const STYLES_ROLES: Record<string, string> = {
  administrateur: "bg-slate-900 text-white",
  coordinateur: "bg-blue-100 text-blue-700",
  commercial: "bg-amber-100 text-amber-800",
  client: "bg-emerald-100 text-emerald-700",
  livreur: "bg-orange-100 text-orange-700",
  fournisseur: "bg-violet-100 text-violet-700",
};

const LIBELLES_ACTIONS: Record<string, string> = {
  commande_creee: "Commande créée",
  commande_modifiee: "Commande modifiée",
  commande_statut_modifie: "Statut de commande modifié",
  commande_supprimee: "Commande supprimée",
  acompte_confirmation_paye: "Confirmation payée",
  garantix_souscription: "Souscription GarantiX",
  panne_declaree: "Panne déclarée",
  privilege_utilise: "Privilège utilisé",
  panier_ajout: "Ajout au panier",
  tutoriel_vu: "Tutoriel consulté",
  commercial_cree: "Commercial créé",
  commercial_modifie: "Commercial modifié",
  commercial_statut: "Statut du commercial modifié",
  commercial_supprime: "Commercial supprimé",
  commercial_produit_assigne: "Produit assigné au commercial",
  commercial_produit_desassigne: "Produit retiré au commercial",
  clients_importes: "Clients importés",
  compte_client_supprime: "Compte client supprimé",
  reclamation_creee: "Réclamation créée",
  reclamation_modifiee: "Réclamation modifiée",
  reclamation_annulee: "Réclamation annulée",
};

/** Libellé français de l'action ; à défaut, le code rendu lisible. */
const libelleAction = (action: string) => LIBELLES_ACTIONS[action] ?? action.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

/** Lien vers l'élément concerné, quand l'admin a un écran pour l'ouvrir. */
function lienConcerne(role: string, id: number): string | null {
  switch (role) {
    case "client":
      return `/clients/consultation/${id}`;
    case "commercial":
      return `/commerciaux/${id}`;
    case "livreur":
      return `/livreurs/${id}`;
    case "fournisseur":
      return `/fournisseurs/${id}`;
    case "coordinateur":
      return `/coordinateurs/${id}`;
    default:
      return null;
  }
}

/**
 * Journal d'audit (Paramètres, super-admin) : qui a fait quoi, quand, sur quoi —
 * toutes les actions enregistrées par la plateforme, des plus récentes aux plus anciennes.
 */
export function JournalAudit() {
  const { token } = useAuth();
  const [saisie, setSaisie] = useState("");
  const [terme, setTerme] = useState("");
  const [action, setAction] = useState("");
  const [role, setRole] = useState("");
  const [debut, setDebut] = useState("");
  const [fin, setFin] = useState("");
  const [page, setPage] = useState(1);
  const [donnees, setDonnees] = useState<ReponseJournalAudit | null>(null);
  const [erreur, setErreur] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      if (saisie.trim() !== terme) {
        setTerme(saisie.trim());
        setPage(1);
      }
    }, 350);
    return () => clearTimeout(t);
  }, [saisie, terme]);

  /** Chaque changement de filtre repart de la première page. */
  function filtrer(setter: (v: string) => void, valeur: string) {
    setter(valeur);
    setPage(1);
  }

  useEffect(() => {
    if (!token) return;
    let annule = false;
    const params = new URLSearchParams({ per_page: "30", page: String(page) });
    if (terme) params.set("q", terme);
    if (action) params.set("action", action);
    if (role) params.set("role", role);
    if (debut) params.set("date_debut", debut);
    if (fin) params.set("date_fin", fin);
    apiFetch<ReponseJournalAudit>(`/admin/journal-audit?${params}`, { token })
      .then((d) => {
        if (!annule) {
          setDonnees(d);
          setErreur(false);
        }
      })
      .catch(() => !annule && setErreur(true));
    return () => {
      annule = true;
    };
  }, [token, terme, action, role, debut, fin, page]);

  const entrees = donnees?.entrees;
  const filtreActif = terme || action || role || debut || fin;

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-2xl border border-brand-line bg-white p-5">
        <h2 className="text-base font-bold text-brand-ink">Journal d&apos;audit</h2>
        <p className="mt-1 text-sm text-brand-muted">
          Toutes les actions enregistrées sur la plateforme : changements de statut, créations, suppressions, imports… avec leur auteur, la date et l&apos;adresse IP.
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <div className="relative">
            <SearchIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-muted" />
            <input
              type="search"
              value={saisie}
              onChange={(e) => setSaisie(e.target.value)}
              placeholder="Texte, auteur ou n° de commande…"
              aria-label="Rechercher dans le journal"
              className="h-10 w-72 rounded-full border border-brand-line pl-9 pr-3 text-sm focus:border-[color:var(--brand-blue-end)] focus:outline-none"
            />
          </div>
          <select value={action} onChange={(e) => filtrer(setAction, e.target.value)} aria-label="Type d'action" className="h-10 rounded-full border border-brand-line bg-white px-3 text-sm">
            <option value="">Toutes les actions</option>
            {donnees?.actions.map((a) => (
              <option key={a} value={a}>
                {libelleAction(a)}
              </option>
            ))}
          </select>
          <select value={role} onChange={(e) => filtrer(setRole, e.target.value)} aria-label="Rôle de l'auteur" className="h-10 rounded-full border border-brand-line bg-white px-3 text-sm">
            <option value="">Tous les auteurs</option>
            {Object.entries(LIBELLES_ROLES).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
          <label className="flex items-center gap-1.5 text-xs text-brand-muted">
            Du <input type="date" value={debut} onChange={(e) => filtrer(setDebut, e.target.value)} className="h-10 rounded-lg border border-brand-line px-2 text-sm text-brand-ink" />
          </label>
          <label className="flex items-center gap-1.5 text-xs text-brand-muted">
            au <input type="date" value={fin} onChange={(e) => filtrer(setFin, e.target.value)} className="h-10 rounded-lg border border-brand-line px-2 text-sm text-brand-ink" />
          </label>
          {filtreActif ? (
            <button
              type="button"
              onClick={() => {
                setSaisie("");
                setAction("");
                setRole("");
                setDebut("");
                setFin("");
                setPage(1);
              }}
              className="text-xs font-semibold text-[color:var(--brand-blue-end)]"
            >
              Effacer les filtres
            </button>
          ) : null}
        </div>
      </div>

      {erreur ? <p className="rounded-2xl bg-rose-50 p-4 text-sm text-rose-700">Le journal n&apos;a pas pu être chargé.</p> : null}

      <div className="overflow-hidden rounded-2xl border border-brand-line bg-white">
        <table className="w-full text-sm">
          <thead className="bg-brand-line/30">
            <tr className="text-left text-[11px] uppercase tracking-wide text-brand-muted">
              <th className="px-4 py-3 font-semibold">Date</th>
              <th className="px-4 py-3 font-semibold">Auteur</th>
              <th className="px-4 py-3 font-semibold">Action</th>
              <th className="px-4 py-3 font-semibold">Détail</th>
              <th className="px-4 py-3 font-semibold">Concerne</th>
            </tr>
          </thead>
          <tbody>
            {!entrees ? (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-brand-muted">
                  Chargement…
                </td>
              </tr>
            ) : entrees.data.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-brand-muted">
                  Aucune action {filtreActif ? "pour ces filtres" : "enregistrée"}.
                </td>
              </tr>
            ) : (
              entrees.data.map((e) => {
                const lien = e.concerne ? lienConcerne(e.concerne.role, e.concerne.id) : null;
                return (
                  <tr key={e.id} className="border-t border-brand-line/70 align-top">
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-brand-muted">
                      {formaterDateHeure(e.date)}
                      {e.adresse_ip ? <span className="block text-[10px]">IP {e.adresse_ip}</span> : null}
                    </td>
                    <td className="px-4 py-3">
                      {e.acteur ? (
                        <>
                          <span className="block font-semibold text-brand-ink">{e.acteur.nom || `Compte n°${e.acteur.id}`}</span>
                          <span className={`mt-0.5 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${STYLES_ROLES[e.acteur.role] ?? "bg-brand-line text-brand-muted"}`}>
                            {LIBELLES_ROLES[e.acteur.role] ?? e.acteur.role}
                          </span>
                        </>
                      ) : (
                        <span className="text-xs text-brand-muted">Système</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold text-brand-ink">{libelleAction(e.action)}</td>
                    <td className="max-w-md px-4 py-3 text-xs text-brand-ink">
                      {e.details ?? "—"}
                      {e.commande_id ? (
                        <Link href={`/clients/commandes/${e.commande_id}`} className="ml-1 font-semibold text-[color:var(--brand-blue-end)] hover:underline">
                          Commande n°{e.commande_id}
                        </Link>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {e.concerne ? (
                        lien ? (
                          <Link href={lien} className="font-semibold text-[color:var(--brand-blue-end)] hover:underline">
                            {e.concerne.nom || `Compte n°${e.concerne.id}`}
                          </Link>
                        ) : (
                          e.concerne.nom
                        )
                      ) : (
                        <span className="text-brand-muted">—</span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>

        {entrees && entrees.last_page > 1 ? (
          <div className="flex items-center justify-between border-t border-brand-line px-4 py-3 text-xs">
            <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded-full border border-brand-line px-3 py-1.5 font-semibold disabled:opacity-40">
              Précédent
            </button>
            <span className="text-brand-muted">
              Page {entrees.current_page} / {entrees.last_page} · {entrees.total} actions
            </span>
            <button
              type="button"
              disabled={page >= entrees.last_page}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-full border border-brand-line px-3 py-1.5 font-semibold disabled:opacity-40"
            >
              Suivant
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

"use client";

import { useCallback, useEffect, useState, type ComponentType, type SVGProps } from "react";
import { useAuth } from "@/context/AuthContext";
import { ApiRequestError, apiFetch } from "@/lib/api";
import { LIBELLE_STATUT_COMPTE, STYLE_STATUT_COMPTE, type Pagination, type StatutCompte } from "@/lib/types";
import { PageHero } from "@/components/PageHero";
import { ModaleProvisionnerUtilisateur } from "@/components/ModaleProvisionnerUtilisateur";
import { PencilIcon, PlusIcon, SearchIcon, TrashIcon, UserAvatarIcon, XIcon } from "@/components/icons";

type RoleTelephone = "revendeur" | "recruteur";

type CompteTelephone = {
  id: number;
  nom: string;
  prenom: string | null;
  telephone: string | null;
  email: string | null;
  photo: string | null;
  statut_compte: StatutCompte;
  created_at: string;
  profil_recruteur?: { ville: string | null } | null;
};

const CHAMP = "h-11 rounded-xl border border-brand-line px-3 text-sm";

function nomComplet(c: CompteTelephone): string {
  return `${c.prenom ? `${c.prenom} ` : ""}${c.nom}`;
}

/** Modification de l'identité d'un compte (nom, prénom, téléphone, ville du recruteur). */
function ModaleModifierCompte({ compte, role, token, onClose, onModifie }: { compte: CompteTelephone; role: RoleTelephone; token: string; onClose: () => void; onModifie: () => void }) {
  const [nom, setNom] = useState(compte.nom);
  const [prenom, setPrenom] = useState(compte.prenom ?? "");
  const [telephone, setTelephone] = useState(compte.telephone ?? "");
  const [ville, setVille] = useState(compte.profil_recruteur?.ville ?? "");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function enregistrer() {
    setErreur(null);
    setEnCours(true);
    try {
      await apiFetch(`/admin/utilisateurs/${compte.id}`, {
        method: "PATCH",
        token,
        body: { nom, prenom: prenom || null, telephone, ...(role === "recruteur" ? { ville: ville || null } : {}) },
      });
      onModifie();
    } catch (e) {
      setErreur(e instanceof ApiRequestError ? e.message : "Impossible d'enregistrer les modifications.");
    } finally {
      setEnCours(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4" onClick={onClose}>
      <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-brand-ink">Modifier {nomComplet(compte)}</h2>
          <button type="button" onClick={onClose} className="flex h-8 w-8 items-center justify-center rounded-full bg-[#EEF1F6] text-brand-muted" aria-label="Fermer">
            <XIcon className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-2 text-xs text-brand-muted">Le numéro est l&apos;identifiant de connexion (code WhatsApp) : le changer change le numéro avec lequel il se connecte.</p>
        {erreur ? <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-600">{erreur}</p> : null}
        <div className="mt-4 flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-3">
            <input value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Nom" className={CHAMP} />
            <input value={prenom} onChange={(e) => setPrenom(e.target.value)} placeholder="Prénom (optionnel)" className={CHAMP} />
          </div>
          <input value={telephone} onChange={(e) => setTelephone(e.target.value)} placeholder="Téléphone (WhatsApp)" className={CHAMP} />
          {role === "recruteur" ? <input value={ville} onChange={(e) => setVille(e.target.value)} placeholder="Ville d'activité (optionnel)" className={CHAMP} /> : null}
        </div>
        <button
          type="button"
          onClick={enregistrer}
          disabled={enCours || !nom.trim() || !telephone.trim()}
          className="bg-gradient-brand-blue mt-5 flex h-11 w-full items-center justify-center rounded-full text-sm font-semibold text-white disabled:opacity-50"
        >
          {enCours ? "Enregistrement…" : "Enregistrer"}
        </button>
      </div>
    </div>
  );
}

/**
 * Gestion des comptes Revendeur ou Recruteur par l'Admin (CRUD complet) :
 * liste avec recherche, création, modification, suspension/réactivation,
 * fermeture des sessions et suppression. Ces deux rôles se connectent avec
 * leur numéro WhatsApp + code ; ils peuvent aussi créer leur compte eux-mêmes
 * depuis l'app Revendeur & Recruteur. Routes génériques /admin/utilisateurs.
 */
export function GestionComptesTelephone({
  role,
  titre,
  libelle,
  description,
  icone,
}: {
  role: RoleTelephone;
  titre: string;
  /** Libellé au singulier, minuscule (« revendeur »). */
  libelle: string;
  description: string;
  icone: ComponentType<SVGProps<SVGSVGElement>>;
}) {
  const { token } = useAuth();
  const [comptes, setComptes] = useState<CompteTelephone[] | null>(null);
  const [recherche, setRecherche] = useState("");
  const [rechercheAppliquee, setRechercheAppliquee] = useState("");

  // Arrivée depuis la recherche globale (?recherche=…) : on pré-remplit le filtre.
  useEffect(() => {
    const initiale = new URLSearchParams(window.location.search).get("recherche");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lecture unique de l'adresse au montage
    if (initiale) setRecherche(initiale);
  }, []);
  const [filtre, setFiltre] = useState<"tous" | StatutCompte>("tous");
  const [creation, setCreation] = useState(false);
  const [edition, setEdition] = useState<CompteTelephone | null>(null);
  const [enCours, setEnCours] = useState<number | null>(null);
  const [message, setMessage] = useState<{ type: "ok" | "erreur"; texte: string } | null>(null);

  const charger = useCallback(() => {
    if (!token) return;
    const params = new URLSearchParams({ type_utilisateur: role, per_page: "100" });
    if (rechercheAppliquee) params.set("search", rechercheAppliquee);
    apiFetch<Pagination<CompteTelephone>>(`/admin/utilisateurs?${params}`, { token })
      .then((page) => setComptes(page.data))
      .catch(() => setMessage({ type: "erreur", texte: `Impossible de charger les ${libelle}s.` }));
  }, [token, role, rechercheAppliquee, libelle]);

  useEffect(charger, [charger]);

  // Recherche appliquée après une courte pause de frappe.
  useEffect(() => {
    const t = setTimeout(() => setRechercheAppliquee(recherche.trim()), 350);
    return () => clearTimeout(t);
  }, [recherche]);

  const visibles = (comptes ?? []).filter((c) => (filtre === "tous" ? c.statut_compte !== "supprime" : c.statut_compte === filtre));
  const compter = (statut: StatutCompte) => (comptes ?? []).filter((c) => c.statut_compte === statut).length;

  async function action(c: CompteTelephone, chemin: string, corps: unknown, methode: string, confirmation: string | null, succes: string) {
    if (!token || (confirmation && !confirm(confirmation))) return;
    setEnCours(c.id);
    setMessage(null);
    try {
      const reponse = await apiFetch<Partial<CompteTelephone> | null>(chemin, { method: methode, token, body: corps });
      // Mise à jour immédiate de la ligne avec la réponse du serveur (statut), puis rechargement.
      if (reponse && typeof reponse === "object" && "statut_compte" in reponse) {
        setComptes((liste) => liste?.map((x) => (x.id === c.id ? { ...x, statut_compte: reponse.statut_compte as StatutCompte } : x)) ?? liste);
      }
      setMessage({ type: "ok", texte: succes });
      charger();
    } catch (e) {
      setMessage({ type: "erreur", texte: e instanceof ApiRequestError ? e.message : "Action impossible, réessayez." });
    } finally {
      setEnCours(null);
    }
  }

  const ONGLETS: { id: "tous" | StatutCompte; label: string }[] = [
    { id: "tous", label: "Tous" },
    { id: "actif", label: "Actifs" },
    { id: "suspendu", label: "Suspendus" },
    { id: "supprime", label: "Supprimés" },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHero
        titre={titre}
        description={description}
        icone={icone}
        stats={[
          { valeur: comptes ? comptes.filter((c) => c.statut_compte !== "supprime").length : "—", label: "Comptes" },
          { valeur: compter("actif"), label: "Actifs" },
          { valeur: compter("suspendu"), label: "Suspendus" },
        ]}
        action={
          <button
            type="button"
            onClick={() => setCreation(true)}
            className="flex h-10 shrink-0 items-center gap-2 rounded-full bg-white px-4 text-sm font-semibold text-[color:var(--brand-blue-end)] shadow-sm"
          >
            <PlusIcon className="h-4 w-4" />
            Nouveau {libelle}
          </button>
        }
      />

      {creation && token ? (
        <ModaleProvisionnerUtilisateur
          role={role}
          token={token}
          onClose={() => setCreation(false)}
          onCree={() => {
            setCreation(false);
            setMessage({ type: "ok", texte: `Compte ${libelle} créé : il peut se connecter avec son numéro WhatsApp.` });
            charger();
          }}
        />
      ) : null}

      {edition && token ? (
        <ModaleModifierCompte
          compte={edition}
          role={role}
          token={token}
          onClose={() => setEdition(null)}
          onModifie={() => {
            setEdition(null);
            setMessage({ type: "ok", texte: "Compte mis à jour." });
            charger();
          }}
        />
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-80">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-muted" />
          <input
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            placeholder={`Rechercher un ${libelle} (nom, téléphone)…`}
            className="w-full rounded-full border border-brand-line bg-white py-2.5 pl-10 pr-4 text-sm text-brand-ink outline-none"
          />
        </div>
        <div className="flex gap-1.5">
          {ONGLETS.map((o) => (
            <button
              key={o.id}
              type="button"
              onClick={() => setFiltre(o.id)}
              className={`rounded-full px-3.5 py-2 text-xs font-semibold ${filtre === o.id ? "bg-gradient-brand-blue text-white" : "border border-brand-line bg-white text-brand-muted"}`}
            >
              {o.label}
            </button>
          ))}
        </div>
      </div>

      {message ? (
        <p className={`rounded-xl px-4 py-2.5 text-sm ${message.type === "ok" ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-600"}`}>{message.texte}</p>
      ) : null}

      {comptes === null ? (
        <p className="py-10 text-center text-sm text-brand-muted">Chargement…</p>
      ) : visibles.length === 0 ? (
        <p className="py-10 text-center text-sm text-brand-muted">Aucun {libelle}{rechercheAppliquee ? " pour cette recherche" : ""}.</p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-brand-line bg-white">
          <table className="w-full min-w-[820px] text-sm">
            <thead className="bg-[#F7F9FC] text-left text-[11px] font-semibold uppercase tracking-wide text-brand-muted">
              <tr>
                <th className="px-3 py-3">{libelle}</th>
                <th className="px-3 py-3">Téléphone</th>
                {role === "recruteur" ? <th className="px-3 py-3">Ville</th> : null}
                <th className="px-3 py-3">Inscrit le</th>
                <th className="px-3 py-3">Statut</th>
                <th className="px-3 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-line">
              {visibles.map((c) => {
                const supprime = c.statut_compte === "supprime";
                const occupe = enCours === c.id;
                return (
                  <tr key={c.id} className={supprime ? "opacity-60" : ""}>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#EEF1F6] text-brand-muted">
                          {c.photo ? (
                            // eslint-disable-next-line @next/next/no-img-element -- domaine backend dynamique
                            <img src={c.photo} alt="" className="h-full w-full object-cover" />
                          ) : (
                            <UserAvatarIcon className="h-4 w-4" />
                          )}
                        </span>
                        <span className="font-bold text-brand-ink">{nomComplet(c)}</span>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-brand-muted">{c.telephone ?? "—"}</td>
                    {role === "recruteur" ? <td className="px-3 py-3 text-brand-muted">{c.profil_recruteur?.ville ?? "—"}</td> : null}
                    <td className="whitespace-nowrap px-3 py-3 text-brand-muted">{new Date(c.created_at).toLocaleDateString("fr-FR")}</td>
                    <td className="px-3 py-3">
                      <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${STYLE_STATUT_COMPTE[c.statut_compte]}`}>{LIBELLE_STATUT_COMPTE[c.statut_compte]}</span>
                    </td>
                    <td className="px-3 py-3">
                      {supprime ? null : (
                        <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setEdition(c)}
                            disabled={occupe}
                            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#EEF1F6] text-brand-ink disabled:opacity-50"
                            aria-label="Modifier"
                            title="Modifier"
                          >
                            <PencilIcon className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              c.statut_compte === "actif"
                                ? action(c, `/admin/utilisateurs/${c.id}/statut`, { statut_compte: "suspendu" }, "PATCH", `Suspendre ${nomComplet(c)} ? Il sera déconnecté et ne pourra plus se connecter.`, "Compte suspendu.")
                                : action(c, `/admin/utilisateurs/${c.id}/statut`, { statut_compte: "actif" }, "PATCH", null, "Compte réactivé.")
                            }
                            disabled={occupe}
                            className={`rounded-full px-2.5 py-1.5 text-[11px] font-semibold disabled:opacity-50 ${c.statut_compte === "actif" ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-600"}`}
                          >
                            {c.statut_compte === "actif" ? "Suspendre" : "Réactiver"}
                          </button>
                          <button
                            type="button"
                            onClick={() => action(c, `/admin/utilisateurs/${c.id}/deconnecter`, undefined, "POST", `Fermer toutes les sessions de ${nomComplet(c)} ?`, "Sessions fermées : il devra se reconnecter.")}
                            disabled={occupe}
                            className="rounded-full border border-brand-line px-3 py-1.5 text-xs font-semibold text-brand-muted disabled:opacity-50"
                          >
                            Déconnecter
                          </button>
                          <button
                            type="button"
                            onClick={() => action(c, `/admin/utilisateurs/${c.id}/statut`, { statut_compte: "supprime" }, "PATCH", `Supprimer le compte de ${nomComplet(c)} ? Action irréversible : il ne pourra plus jamais se connecter (son historique est conservé).`, "Compte supprimé.")}
                            disabled={occupe}
                            className="flex h-8 w-8 items-center justify-center rounded-full bg-rose-600 text-white disabled:opacity-50"
                            aria-label="Supprimer"
                            title="Supprimer"
                          >
                            <TrashIcon className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

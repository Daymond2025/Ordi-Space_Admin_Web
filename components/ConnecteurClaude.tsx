"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { ApiRequestError, apiFetch } from "@/lib/api";
import { CheckIcon, PlusIcon, ShieldCheckIcon } from "@/components/icons";

type JetonMcp = {
  id: number;
  nom: string;
  fin_du_jeton: string;
  cree_par: string;
  cree_le: string;
  derniere_utilisation: string | null;
  revoque_le: string | null;
  actif: boolean;
};

const OUTILS = [
  ["resume_activite", "Point général : chiffre d'affaires, commandes par statut, encaissements, livraisons, stock en alerte"],
  ["comptabilite", "Encaissements, dus aux fournisseurs, commissions, retraits en attente, soldes"],
  ["lister_commandes / detail_commande", "Commandes avec filtres, et le détail complet d'une commande"],
  ["performance_commerciaux", "Classement, objectifs, présence et commissions des commerciaux"],
  ["lister_retraits", "Demandes de retrait (commerciaux, livreurs, revendeurs, recruteurs)"],
  ["rechercher_clients", "Clients et meilleurs clients"],
  ["catalogue_produits", "Catalogue, ruptures, stock faible, meilleures ventes"],
  ["lister_fournisseurs", "Fournisseurs et ce que la plateforme leur doit"],
  ["resume_recruteurs", "Recruteurs terrain et affiches QR"],
] as const;

function date(iso: string | null): string {
  return iso ? new Date(iso).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }) : "—";
}

function BoutonCopier({ texte, libelle }: { texte: string; libelle: string }) {
  const [copie, setCopie] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(texte);
          setCopie(true);
          setTimeout(() => setCopie(false), 2000);
        } catch {
          // Presse-papiers indisponible : l'admin sélectionne le texte à la main.
        }
      }}
      className="flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-brand-ink px-3.5 text-xs font-semibold text-white"
    >
      {copie ? <CheckIcon className="h-3.5 w-3.5" /> : null}
      {copie ? "Copié" : libelle}
    </button>
  );
}

/**
 * Connecteur Claude (serveur MCP lecture seule de l'Admin, /mcp) : adresse
 * du serveur, jetons d'accès (créés, montrés une seule fois, révocables) et
 * marche à suivre pour l'ajouter dans Claude. Réservé au super-admin.
 */
export function ConnecteurClaude() {
  const { token } = useAuth();
  const [url, setUrl] = useState<string | null>(null);
  const [jetons, setJetons] = useState<JetonMcp[] | null>(null);
  const [nom, setNom] = useState("Claude du PDG");
  const [nouveau, setNouveau] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  const charger = useCallback(() => {
    if (!token) return;
    apiFetch<{ url_serveur: string; jetons: JetonMcp[] }>("/admin/mcp/jetons", { token })
      .then((d) => {
        setUrl(d.url_serveur);
        setJetons(d.jetons);
      })
      .catch((e) => setErreur(e instanceof ApiRequestError ? e.message : "Impossible de charger les jetons."));
  }, [token]);

  useEffect(charger, [charger]);

  async function creer() {
    if (!token || !nom.trim()) return;
    setEnCours(true);
    setErreur(null);
    try {
      const r = await apiFetch<{ jeton: string; url_serveur: string }>("/admin/mcp/jetons", { method: "POST", token, body: { nom: nom.trim() } });
      setNouveau(r.jeton);
      setUrl(r.url_serveur);
      charger();
    } catch (e) {
      setErreur(e instanceof ApiRequestError ? e.message : "Impossible de créer le jeton.");
    } finally {
      setEnCours(false);
    }
  }

  async function revoquer(j: JetonMcp) {
    if (!token || !confirm(`Révoquer le jeton « ${j.nom} » ? Claude n'aura plus accès aux données avec ce jeton.`)) return;
    try {
      await apiFetch(`/admin/mcp/jetons/${j.id}/revoquer`, { method: "POST", token });
      charger();
    } catch (e) {
      setErreur(e instanceof ApiRequestError ? e.message : "Impossible de révoquer le jeton.");
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <section className="rounded-2xl border border-brand-line bg-white p-5">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <ShieldCheckIcon className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-bold text-brand-ink">Connecteur Claude — accès en lecture seule</p>
            <p className="mt-0.5 text-xs text-brand-muted">
              Claude peut consulter les commandes, la comptabilité et les autres données de l&apos;administration. Il ne peut rien modifier : aucune action
              n&apos;est disponible et toute écriture est bloquée par la base de données. Chaque appel est journalisé.
            </p>
          </div>
        </div>

        <div className="mt-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-brand-muted">Adresse du serveur</p>
          <div className="mt-1.5 flex items-center gap-2">
            <code className="flex-1 truncate rounded-xl bg-[#F5F7FA] px-3 py-2.5 font-mono text-sm text-brand-ink">{url ?? "…"}</code>
            {url ? <BoutonCopier texte={url} libelle="Copier" /> : null}
          </div>
        </div>
      </section>

      {erreur ? <p className="rounded-xl bg-rose-50 px-4 py-2.5 text-sm text-rose-600">{erreur}</p> : null}

      {nouveau ? (
        <section className="rounded-2xl border-2 border-amber-300 bg-amber-50 p-5">
          <p className="text-sm font-bold text-amber-900">Jeton créé : copiez-le maintenant</p>
          <p className="mt-0.5 text-xs text-amber-800">Il ne sera plus jamais affiché. Ne le partagez pas : il donne accès à toutes les données en lecture.</p>
          <div className="mt-3 flex items-center gap-2">
            <code className="flex-1 break-all rounded-xl bg-white px-3 py-2.5 font-mono text-xs text-brand-ink ring-1 ring-amber-200">{nouveau}</code>
            <BoutonCopier texte={nouveau} libelle="Copier le jeton" />
          </div>
          <button type="button" onClick={() => setNouveau(null)} className="mt-3 text-xs font-semibold text-amber-900 underline">
            J&apos;ai copié le jeton
          </button>
        </section>
      ) : null}

      <section className="rounded-2xl border border-brand-line bg-white p-5">
        <p className="text-sm font-bold text-brand-ink">Ajouter le connecteur dans Claude</p>
        <ol className="mt-3 flex flex-col gap-2 text-sm text-brand-ink">
          {[
            "Créez un jeton ci-dessous et copiez-le.",
            "Dans Claude : Paramètres → Connecteurs → Ajouter un connecteur personnalisé.",
            "Nom : Ordi'Space Admin. URL du serveur : l'adresse ci-dessus.",
            "Authentification par en-tête de requête : en-tête Authorization, valeur « Bearer » suivie d'un espace et du jeton.",
            "Enregistrez, puis activez le connecteur dans une conversation.",
          ].map((etape, i) => (
            <li key={etape} className="flex gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#EEF1F6] text-xs font-bold text-brand-muted">{i + 1}</span>
              <span>{etape}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="rounded-2xl border border-brand-line bg-white p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-brand-ink">Jetons d&apos;accès</p>
            <p className="mt-0.5 text-xs text-brand-muted">Un jeton par appareil ou par personne ; révoquez-le s&apos;il est perdu ou n&apos;est plus utilisé.</p>
          </div>
          <div className="flex items-center gap-2">
            <input
              value={nom}
              onChange={(e) => setNom(e.target.value)}
              placeholder="Nom du jeton"
              maxLength={100}
              className="h-10 w-56 rounded-full border border-brand-line px-4 text-sm"
            />
            <button
              type="button"
              onClick={creer}
              disabled={enCours || !nom.trim()}
              className="bg-gradient-brand-blue flex h-10 items-center gap-1.5 rounded-full px-4 text-sm font-semibold text-white disabled:opacity-50"
            >
              <PlusIcon className="h-4 w-4" />
              {enCours ? "Création…" : "Créer un jeton"}
            </button>
          </div>
        </div>

        {jetons === null ? (
          <p className="py-6 text-center text-sm text-brand-muted">Chargement…</p>
        ) : jetons.length === 0 ? (
          <p className="py-6 text-center text-sm text-brand-muted">Aucun jeton pour l&apos;instant.</p>
        ) : (
          <table className="mt-4 w-full text-sm">
            <thead className="text-left text-[11px] font-semibold uppercase tracking-wide text-brand-muted">
              <tr className="border-b border-brand-line">
                <th className="py-2">Nom</th>
                <th className="py-2">Jeton</th>
                <th className="py-2">Créé</th>
                <th className="py-2">Dernière utilisation</th>
                <th className="py-2">Statut</th>
                <th className="py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-line">
              {jetons.map((j) => (
                <tr key={j.id}>
                  <td className="py-2.5 font-semibold text-brand-ink">{j.nom}</td>
                  <td className="py-2.5 font-mono text-xs text-brand-muted">osmcp_…{j.fin_du_jeton}</td>
                  <td className="py-2.5 text-xs text-brand-muted">
                    {date(j.cree_le)} · {j.cree_par}
                  </td>
                  <td className="py-2.5 text-xs text-brand-muted">{date(j.derniere_utilisation)}</td>
                  <td className="py-2.5">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${j.actif ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
                      {j.actif ? "Actif" : `Révoqué le ${date(j.revoque_le)}`}
                    </span>
                  </td>
                  <td className="py-2.5 text-right">
                    {j.actif ? (
                      <button type="button" onClick={() => revoquer(j)} className="rounded-full bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-600">
                        Révoquer
                      </button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="rounded-2xl border border-brand-line bg-white p-5">
        <p className="text-sm font-bold text-brand-ink">Ce que Claude peut consulter</p>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {OUTILS.map(([outil, description]) => (
            <li key={outil} className="rounded-xl bg-[#F7F9FC] p-3">
              <p className="font-mono text-xs font-semibold text-[color:var(--brand-blue-end)]">{outil}</p>
              <p className="mt-0.5 text-xs text-brand-muted">{description}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

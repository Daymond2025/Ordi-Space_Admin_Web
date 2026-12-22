"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useAuth } from "@/context/AuthContext";
import { apiFetch, ApiRequestError } from "@/lib/api";
import {
  ecrireFiltres,
  fcfa,
  isoJour,
  lireFiltres,
  TYPES_TRANSACTION,
  useOptionsStock,
  type FiltresStock,
  type Pagine,
  type Ton,
} from "@/lib/stock";
import { DownloadIcon, XIcon } from "@/components/icons";

// ------------------------------------------------------------- affichage

export function NonDispo() {
  return <span className="text-sm font-normal text-gray-400">Non disponible</span>;
}

/** Montant « 125 000 FCFA », ou « Non disponible » en gris (jamais 0 pour une donnée absente). */
export function Montant({ v, className = "" }: { v: number | string | null | undefined; className?: string }) {
  const t = fcfa(v);
  return t ? <span className={`whitespace-nowrap ${className}`}>{t}</span> : <NonDispo />;
}

export function Texte({ v }: { v: ReactNode | null | undefined }) {
  return v === null || v === undefined || v === "" ? <NonDispo /> : <>{v}</>;
}

const TONS: Record<Ton, string> = {
  vert: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  orange: "bg-amber-50 text-amber-700 ring-amber-600/20",
  rouge: "bg-red-50 text-red-700 ring-red-600/20",
  gris: "bg-gray-100 text-gray-600 ring-gray-500/20",
  bleu: "bg-blue-50 text-blue-700 ring-blue-600/20",
};

export function Badge({ ton, children }: { ton: Ton; children: ReactNode }) {
  return <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${TONS[ton]}`}>{children}</span>;
}

/** Statuts des listes (entrées, déclarations, transferts…) → couleur du cahier des écrans. */
export function BadgeStatut({ statut }: { statut: string }) {
  const table: Record<string, [string, Ton]> = {
    brouillon: ["Brouillon", "gris"],
    a_valider: ["En attente", "orange"],
    validee: ["Validée", "vert"],
    refusee: ["Refusée", "rouge"],
    en_transit: ["En transit", "orange"],
    recu: ["Reçu", "vert"],
    recu_avec_ecart: ["Reçu avec écart", "rouge"],
    a_preparer: ["À préparer", "orange"],
    prete: ["Prête", "bleu"],
    chez_livreur: ["Chez le livreur", "orange"],
    livree: ["Livrée", "vert"],
    echouee: ["Échouée", "rouge"],
    annulee: ["Annulée", "gris"],
    a_envoyer: ["À envoyer", "orange"],
    envoyee: ["Envoyée", "orange"],
    acceptee: ["Acceptée", "bleu"],
    en_cours: ["En cours", "orange"],
    termine: ["Terminé", "bleu"],
    envoye: ["Envoyé au DG", "vert"],
    actif: ["Actif", "vert"],
    suspendu: ["Suspendu", "orange"],
    ferme: ["Fermé", "gris"],
  };
  const [label, ton] = table[statut] ?? [statut, "gris" as Ton];
  return <Badge ton={ton}>{label}</Badge>;
}

export function Erreur({ message }: { message: string | null }) {
  return message ? <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{message}</div> : null;
}

export function Succes({ message }: { message: string | null }) {
  return message ? <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{message}</div> : null;
}

export function messageErreur(e: unknown): string {
  return e instanceof ApiRequestError || e instanceof Error ? e.message : "Une erreur est survenue.";
}

export function Carte({ titre, action, children, className = "" }: { titre?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-brand-line bg-white p-5 ${className}`}>
      {titre || action ? (
        <div className="mb-4 flex items-center justify-between gap-3">
          {titre ? <h2 className="text-base font-bold text-brand-ink">{titre}</h2> : <span />}
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function CarteChiffre({ titre, valeur, sous, ton = "bleu", lien }: { titre: string; valeur: ReactNode; sous?: ReactNode; ton?: Ton; lien?: ReactNode }) {
  const bord: Record<Ton, string> = { vert: "border-t-emerald-500", orange: "border-t-amber-500", rouge: "border-t-red-500", gris: "border-t-gray-300", bleu: "border-t-[color:var(--brand-blue-end)]" };
  return (
    <div className={`flex flex-col gap-1 rounded-2xl border border-t-4 border-brand-line bg-white p-4 ${bord[ton]}`}>
      <p className="text-xs font-semibold uppercase tracking-wide text-brand-muted">{titre}</p>
      <div className="text-xl font-extrabold text-brand-ink">{valeur}</div>
      {sous ? <div className="text-xs text-brand-muted">{sous}</div> : null}
      {lien}
    </div>
  );
}

// -------------------------------------------------------------- en-tête

export function EnTete({ titre, description, action, retour }: { titre: string; description?: string; action?: ReactNode; retour?: ReactNode }) {
  return (
    <div className="bg-gradient-brand-blue relative mt-2 overflow-hidden rounded-3xl px-6 py-6 print:bg-none print:px-0">
      {retour ? <div className="mb-2 text-sm text-white/80 print:hidden">{retour}</div> : null}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold text-white print:text-black">{titre}</h1>
        {action ? <div className="flex flex-wrap gap-2 print:hidden">{action}</div> : null}
      </div>
      {description ? <p className="mt-1 text-sm text-white/80 print:text-gray-600">{description}</p> : null}
    </div>
  );
}

export function BoutonPrincipal({ children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      {...props}
      className={`inline-flex items-center justify-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-bold text-[color:var(--brand-blue-end)] shadow-sm transition hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50 ${props.className ?? ""}`}
    >
      {children}
    </button>
  );
}

export function Bouton({ ton = "bleu", children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { ton?: "bleu" | "vert" | "rouge" | "neutre" }) {
  const styles = {
    bleu: "bg-gradient-brand-blue text-white",
    vert: "bg-emerald-600 text-white hover:bg-emerald-700",
    rouge: "bg-red-600 text-white hover:bg-red-700",
    neutre: "border border-brand-line bg-white text-brand-ink hover:bg-gray-50",
  };
  return (
    <button
      type="button"
      {...props}
      className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold shadow-sm transition disabled:cursor-not-allowed disabled:opacity-50 ${styles[ton]} ${props.className ?? ""}`}
    >
      {children}
    </button>
  );
}

// --------------------------------------------------------------- onglets

export function Onglets<T extends string>({ onglets, actif, onChange }: { onglets: { id: T; label: string; compteur?: number }[]; actif: T; onChange: (id: T) => void }) {
  return (
    <div className="flex gap-1 overflow-x-auto rounded-2xl bg-gray-100 p-1 print:hidden">
      {onglets.map((o) => (
        <button
          key={o.id}
          type="button"
          onClick={() => onChange(o.id)}
          className={`flex items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2 text-sm font-semibold transition ${
            actif === o.id ? "bg-white text-brand-ink shadow-sm" : "text-brand-muted hover:text-brand-ink"
          }`}
        >
          {o.label}
          {o.compteur !== undefined && o.compteur > 0 ? (
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${actif === o.id ? "bg-red-500 text-white" : "bg-red-100 text-red-700"}`}>{o.compteur}</span>
          ) : null}
        </button>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- champs

export function Champ({ label, requis, aide, erreur, children, className = "" }: { label: string; requis?: boolean; aide?: ReactNode; erreur?: string | null; children: ReactNode; className?: string }) {
  return (
    <label className={`flex flex-col gap-1.5 ${className}`}>
      <span className="text-sm font-semibold text-brand-ink">
        {label}
        {requis ? <span className="ml-0.5 text-red-600">*</span> : null}
      </span>
      {children}
      {aide ? <span className="text-xs text-brand-muted">{aide}</span> : null}
      {erreur ? <span className="text-xs text-red-600">{erreur}</span> : null}
    </label>
  );
}

export const classeChamp =
  "w-full rounded-xl border border-brand-line bg-white px-3 py-2.5 text-sm text-brand-ink outline-none transition focus:border-[color:var(--brand-blue-end)] focus:ring-2 focus:ring-blue-100 disabled:bg-gray-50";

// ---------------------------------------------------------------- filtres

type ChampFiltre = "periode" | "lieu" | "fournisseur" | "type" | "recherche";

const PERIODES = [
  { id: "mois", label: "Ce mois" },
  { id: "mois_dernier", label: "Mois dernier" },
  { id: "7j", label: "7 jours" },
  { id: "30j", label: "30 jours" },
  { id: "annee", label: "Cette année" },
  { id: "tout", label: "Tout" },
  { id: "perso", label: "Dates…" },
];

function bornesPeriode(id: string): { date_debut?: string; date_fin?: string } {
  const a = new Date();
  const j = (n: number) => new Date(a.getFullYear(), a.getMonth(), a.getDate() - n);
  switch (id) {
    case "mois_dernier":
      return { date_debut: isoJour(new Date(a.getFullYear(), a.getMonth() - 1, 1)), date_fin: isoJour(new Date(a.getFullYear(), a.getMonth(), 0)) };
    case "7j":
      return { date_debut: isoJour(j(6)), date_fin: isoJour(a) };
    case "30j":
      return { date_debut: isoJour(j(29)), date_fin: isoJour(a) };
    case "annee":
      return { date_debut: isoJour(new Date(a.getFullYear(), 0, 1)), date_fin: isoJour(a) };
    case "tout":
      return { date_debut: "2020-01-01", date_fin: isoJour(a) };
    default:
      return { date_debut: isoJour(new Date(a.getFullYear(), a.getMonth(), 1)), date_fin: isoJour(a) };
  }
}

/** Filtres partagés par toutes les pages du stock, mémorisés d'une page à l'autre. */
export function useFiltresStock(): [FiltresStock & { periode?: string }, (f: Partial<FiltresStock & { periode?: string }>) => void] {
  const [filtres, setFiltres] = useState<FiltresStock & { periode?: string }>(() => {
    const lus = lireFiltres() as FiltresStock & { periode?: string };
    return lus.date_debut ? lus : { ...lus, periode: "mois", ...bornesPeriode("mois") };
  });
  const maj = useCallback((f: Partial<FiltresStock & { periode?: string }>) => {
    setFiltres((avant) => {
      const suivant = { ...avant, ...f };
      if (f.periode && f.periode !== "perso") Object.assign(suivant, bornesPeriode(f.periode));
      ecrireFiltres(suivant);
      return suivant;
    });
  }, []);
  return [filtres, maj];
}

export function BarreFiltres({
  champs,
  filtres,
  onChange,
  placeholder = "Rechercher…",
  extra,
}: {
  champs: ChampFiltre[];
  filtres: FiltresStock & { periode?: string };
  onChange: (f: Partial<FiltresStock & { periode?: string }>) => void;
  placeholder?: string;
  extra?: ReactNode;
}) {
  const { token } = useAuth();
  const options = useOptionsStock(token);
  const [texte, setTexte] = useState(filtres.q ?? "");
  const premier = useRef(true);

  useEffect(() => {
    if (premier.current) {
      premier.current = false;
      return;
    }
    const t = setTimeout(() => onChange({ q: texte }), 350);
    return () => clearTimeout(t);
  }, [texte, onChange]);

  const sel = "rounded-xl border border-brand-line bg-white px-3 py-2 text-sm text-brand-ink";
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-brand-line bg-white p-3 print:hidden">
      {champs.includes("periode") ? (
        <>
          <select className={sel} value={filtres.periode ?? "mois"} onChange={(e) => onChange({ periode: e.target.value })} aria-label="Période">
            {PERIODES.map((p) => (
              <option key={p.id} value={p.id}>{p.label}</option>
            ))}
          </select>
          {filtres.periode === "perso" ? (
            <>
              <input type="date" className={sel} value={filtres.date_debut ?? ""} onChange={(e) => onChange({ date_debut: e.target.value })} aria-label="Du" />
              <input type="date" className={sel} value={filtres.date_fin ?? ""} onChange={(e) => onChange({ date_fin: e.target.value })} aria-label="Au" />
            </>
          ) : null}
        </>
      ) : null}
      {champs.includes("lieu") ? (
        <select className={sel} value={filtres.lieu_id ?? ""} onChange={(e) => onChange({ lieu_id: e.target.value })} aria-label="Lieu">
          <option value="">Tous les lieux</option>
          {options?.lieux.map((l) => (
            <option key={l.id} value={l.id}>{l.nom}</option>
          ))}
        </select>
      ) : null}
      {champs.includes("fournisseur") ? (
        <select className={sel} value={filtres.fournisseur_id ?? ""} onChange={(e) => onChange({ fournisseur_id: e.target.value })} aria-label="Fournisseur">
          <option value="">Tous les fournisseurs</option>
          {options?.fournisseurs.map((f) => (
            <option key={f.id} value={f.id}>{f.nom}</option>
          ))}
        </select>
      ) : null}
      {champs.includes("type") ? (
        <select className={sel} value={filtres.type_transaction ?? ""} onChange={(e) => onChange({ type_transaction: e.target.value })} aria-label="Type de transaction">
          <option value="">Tous les types</option>
          {TYPES_TRANSACTION.map((t) => (
            <option key={t.id} value={t.id}>{t.label}</option>
          ))}
        </select>
      ) : null}
      {extra}
      {champs.includes("recherche") ? (
        <input
          type="text"
          value={texte}
          onChange={(e) => setTexte(e.target.value)}
          placeholder={placeholder}
          className={`${sel} min-w-[200px] flex-1`}
          aria-label="Recherche"
        />
      ) : null}
    </div>
  );
}

// ------------------------------------------------- tableau / cartes mobiles

export type Colonne<T> = { titre: string; rendu: (l: T) => ReactNode; classe?: string; mobile?: boolean };

/** Tableau sur ordinateur, cartes sur téléphone. */
export function Tableau<T>({
  colonnes,
  lignes,
  cle,
  onClic,
  vide = "Aucun élément.",
  classeLigne,
  pied,
}: {
  colonnes: Colonne<T>[];
  lignes: T[];
  cle: (l: T) => string | number;
  onClic?: (l: T) => void;
  vide?: string;
  classeLigne?: (l: T) => string;
  pied?: ReactNode;
}) {
  if (lignes.length === 0) {
    return <p className="rounded-2xl border border-dashed border-brand-line bg-white px-4 py-10 text-center text-sm text-brand-muted">{vide}</p>;
  }
  return (
    <>
      <div className="hidden overflow-x-auto rounded-2xl border border-brand-line bg-white md:block print:block">
        <table className="w-full text-left text-sm">
          <thead className="bg-gray-50 text-xs font-semibold uppercase tracking-wide text-brand-muted">
            <tr>
              {colonnes.map((c) => (
                <th key={c.titre} className={`px-4 py-3 ${c.classe ?? ""}`}>{c.titre}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-brand-line">
            {lignes.map((l) => (
              <tr
                key={cle(l)}
                onClick={onClic ? () => onClic(l) : undefined}
                className={`${onClic ? "cursor-pointer hover:bg-blue-50/40" : ""} ${classeLigne?.(l) ?? ""}`}
              >
                {colonnes.map((c) => (
                  <td key={c.titre} className={`px-4 py-3 align-middle text-brand-ink ${c.classe ?? ""}`}>{c.rendu(l)}</td>
                ))}
              </tr>
            ))}
          </tbody>
          {pied ? <tfoot className="border-t-2 border-brand-line bg-gray-50 font-bold">{pied}</tfoot> : null}
        </table>
      </div>
      <div className="flex flex-col gap-3 md:hidden print:hidden">
        {lignes.map((l) => (
          <div
            key={cle(l)}
            onClick={onClic ? () => onClic(l) : undefined}
            className={`rounded-2xl border border-brand-line bg-white p-4 ${onClic ? "cursor-pointer active:bg-blue-50" : ""} ${classeLigne?.(l) ?? ""}`}
          >
            {colonnes
              .filter((c) => c.mobile !== false)
              .map((c) => (
                <div key={c.titre} className="flex items-start justify-between gap-3 py-1 text-sm">
                  <span className="shrink-0 text-xs font-semibold uppercase text-brand-muted">{c.titre}</span>
                  <span className="text-right text-brand-ink">{c.rendu(l)}</span>
                </div>
              ))}
          </div>
        ))}
      </div>
    </>
  );
}

// ------------------------------------------------ pagination par défilement

/**
 * 25 lignes par page, la page suivante se charge en arrivant en bas de la liste.
 * `chemin` contient déjà les filtres ; il change → la liste repart de la page 1.
 */
export function usePaginationStock<T, M = Record<string, unknown>>(chemin: string | null, extraire: (data: M) => Pagine<T>) {
  const { token } = useAuth();
  const [etat, setEtat] = useState<{ cle: string | null; lignes: T[]; page: number; derniere: number; meta: M | null; total: number }>({
    cle: null, lignes: [], page: 0, derniere: 1, meta: null, total: 0,
  });
  const [erreur, setErreur] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const enCours = useRef(false);
  const extraireRef = useRef(extraire);
  useEffect(() => {
    extraireRef.current = extraire;
  });

  const charger = useCallback(
    async (page: number, cle: string) => {
      if (!token || !chemin || enCours.current) return;
      enCours.current = true;
      try {
        const sep = chemin.includes("?") ? "&" : "?";
        const data = await apiFetch<M>(`${chemin}${sep}page=${page}`, { token });
        const p = extraireRef.current(data);
        setEtat((avant) => ({
          cle,
          lignes: page === 1 || avant.cle !== cle ? p.data : [...avant.lignes, ...p.data],
          page: p.current_page,
          derniere: p.last_page,
          meta: data,
          total: p.total,
        }));
        setErreur(null);
      } catch (e) {
        setErreur(messageErreur(e));
      } finally {
        enCours.current = false;
      }
    },
    [token, chemin],
  );

  const cleCourante = `${chemin}#${version}`;
  useEffect(() => {
    void charger(1, cleCourante);
  }, [charger, cleCourante]);

  const suivante = useCallback(() => {
    if (etat.cle === cleCourante && etat.page < etat.derniere) void charger(etat.page + 1, cleCourante);
  }, [etat, charger, cleCourante]);

  return {
    lignes: etat.cle === cleCourante || etat.cle?.startsWith(`${chemin}#`) ? etat.lignes : [],
    meta: etat.meta,
    total: etat.total,
    charge: etat.cle?.startsWith(`${chemin}#`) ?? false,
    finie: etat.page >= etat.derniere,
    erreur,
    suivante,
    recharger: () => setVersion((v) => v + 1),
  };
}

export function ChargerPlus({ onVisible, finie }: { onVisible: () => void; finie: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (finie || !ref.current) return;
    const obs = new IntersectionObserver((entrees) => entrees[0]?.isIntersecting && onVisible(), { rootMargin: "200px" });
    obs.observe(ref.current);
    return () => obs.disconnect();
  }, [onVisible, finie]);
  return finie ? null : <div ref={ref} className="py-4 text-center text-xs text-brand-muted print:hidden">Chargement…</div>;
}

export function PiedExport({ onCsv, total }: { onCsv?: () => void; total?: number }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
      <span className="text-xs text-brand-muted">{total !== undefined ? `${total} ligne${total > 1 ? "s" : ""}` : ""}</span>
      <div className="flex gap-2">
        {onCsv ? (
          <Bouton ton="neutre" onClick={onCsv}>
            <DownloadIcon className="h-4 w-4" /> Exporter CSV
          </Bouton>
        ) : null}
        <Bouton ton="neutre" onClick={() => window.print()}>
          <DownloadIcon className="h-4 w-4" /> Exporter PDF
        </Bouton>
      </div>
    </div>
  );
}

// ------------------------------------------------------------- fenêtres

export function Modale({ titre, onFermer, children, large }: { titre: string; onFermer: () => void; children: ReactNode; large?: boolean }) {
  useEffect(() => {
    const f = (e: KeyboardEvent) => e.key === "Escape" && onFermer();
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, [onFermer]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4" onClick={onFermer}>
      <div
        className={`max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white p-6 shadow-xl sm:rounded-3xl ${large ? "sm:max-w-3xl" : "sm:max-w-lg"}`}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={titre}
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-brand-ink">{titre}</h2>
          <button type="button" onClick={onFermer} aria-label="Fermer" className="rounded-full p-1.5 text-brand-muted hover:bg-gray-100">
            <XIcon className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Confirmation intégrée à la page (jamais la fenêtre du navigateur), avec rappel de l'action. */
export function Confirmation({
  titre,
  message,
  confirmer = "Confirmer",
  ton = "bleu",
  onConfirmer,
  onFermer,
  enCours,
  children,
  desactive,
}: {
  titre: string;
  message: ReactNode;
  confirmer?: string;
  ton?: "bleu" | "vert" | "rouge";
  onConfirmer: () => void;
  onFermer: () => void;
  enCours?: boolean;
  children?: ReactNode;
  desactive?: boolean;
}) {
  return (
    <Modale titre={titre} onFermer={onFermer}>
      <div className="text-sm text-brand-ink">{message}</div>
      {children ? <div className="mt-4">{children}</div> : null}
      <div className="mt-6 flex justify-end gap-2">
        <Bouton ton="neutre" onClick={onFermer}>Annuler</Bouton>
        <Bouton ton={ton} onClick={onConfirmer} disabled={enCours || desactive}>{enCours ? "Patientez…" : confirmer}</Bouton>
      </div>
    </Modale>
  );
}

// ------------------------------------------------- justificatifs privés

/** Image ou PDF stocké en privé : récupéré avec le jeton de session, jamais par une URL publique. */
export function useFichierPrive(chemin: string | null | undefined): string | null {
  const { token } = useAuth();
  const [url, setUrl] = useState<{ chemin: string; url: string } | null>(null);
  useEffect(() => {
    if (!chemin || !token) return;
    let annule = false;
    let objet: string | null = null;
    const base = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000/api/v1";
    fetch(`${base}/admin/stock/fichier?chemin=${encodeURIComponent(chemin)}`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => (r.ok ? r.blob() : null))
      .then((b) => {
        if (b && !annule) {
          objet = URL.createObjectURL(b);
          setUrl({ chemin, url: objet });
        }
      })
      .catch(() => {});
    return () => {
      annule = true;
      if (objet) URL.revokeObjectURL(objet);
    };
  }, [chemin, token]);
  return url && url.chemin === chemin ? url.url : null;
}

export function FichierPrive({ chemin, alt, className = "" }: { chemin: string | null | undefined; alt: string; className?: string }) {
  const url = useFichierPrive(chemin);
  if (!chemin) return <NonDispo />;
  if (!url) return <span className="text-xs text-brand-muted">Chargement…</span>;
  if (chemin.toLowerCase().endsWith(".pdf")) {
    return (
      <a href={url} target="_blank" rel="noreferrer" className="text-sm font-semibold text-[color:var(--brand-blue-end)] underline">
        Ouvrir le PDF
      </a>
    );
  }
  return (
    <a href={url} target="_blank" rel="noreferrer">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt={alt} className={`rounded-xl border border-brand-line object-contain ${className}`} />
    </a>
  );
}

"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { isoJour } from "@/lib/stock";
import type { Chiffres, LigneCompte } from "@/lib/compta";

/* Comptabilité, saisies à la main (fiche technique de la direction, 24/12/2026). */

export const API_COMPTA = "/admin/comptabilite";

export type Compte = { id: number; nom: string; type: string; ordre: number; actif: boolean };

export type Reglages = {
  comptes: Compte[];
  types_depense: string[];
  types_charge: string[];
  types_investissement: string[];
  types_dette: string[];
  date_depart: string;
  produits_stock: { id: number; nom: string }[];
};

export type Accueil = {
  periode: { debut: string; fin: string };
  tout_ce_quon_a: number;
  argent_disponible: { montant: number; derniere_verification: { date: string; montant: number } | null; flux_depuis: number };
  montant_securise: number;
  argent_produits: { stock: number; autres: number; total: number };
  a_payer: { total: number; commissions_livraisons: number; charges: number; dettes: number; portefeuilles: number };
  disposition: { comptes: { id: number; nom: string; type: string; compte: number | null; montant: number }[]; non_reparti: number };
  resultat: LigneCompte[];
  tresorerie: LigneCompte[];
  chiffres: Chiffres & {
    benefice_depart: number;
    benefice_final: number;
    depenses_entreprise: number;
    livraison_notre_charge: number;
    frais_commandes: number;
    autres_revenus: number;
  };
};

export type Operation = {
  id: number;
  nature: "depense" | "charge" | "avance" | "investissement" | "retour" | "securise" | "reglement" | "apport" | "ajustement";
  sens: number;
  type: string | null;
  libelle: string;
  montant: number;
  date: string;
  compte_id: number | null;
  compte: string | null;
  auteur: string | null;
  beneficiaire: string | null;
  objet: string | null;
  commande_id: number | null;
  charge_fixe_id: number | null;
  periode: string | null;
  deja_garde: boolean;
  recu: string | null;
  note: string | null;
  par: string | null;
  cree_le: string;
};

export type ChargeFixe = {
  id: number;
  libelle: string;
  type: string | null;
  montant: number;
  beneficiaire: string | null;
  jour_paiement: number | null;
  salaire: boolean;
  debut: string;
  fin: string | null;
  actif_ce_mois: boolean;
  avances: number;
  deja_paye: number;
  reste: number;
  paye: boolean;
  paiements: Operation[];
};

export type Charges = { mois: string; charges: ChargeFixe[]; total: number; reste: number; prorata_jours_passes: number };

export type PartAPayer = { commande_id: number; date: string; objet: "commission_relais" | "livraison"; groupe: string; beneficiaire: string; client: string | null; montant: number };

export type APayer = {
  date_depart: string;
  parts: PartAPayer[];
  charges: { charge_fixe_id: number; periode: string; libelle: string; type: string | null; beneficiaire: string | null; salaire: boolean; montant: number; avances: number; deja_paye: number; reste: number }[];
  dettes: { id: number; libelle: string; type: string | null; beneficiaire: string | null; echeance: string | null; date: string; note: string | null; montant: number; reste: number }[];
  total_parts: number;
  total_charges: number;
  total_dettes: number;
  portefeuilles: { cle: string; libelle: string; aide: string; montant: number; lignes: { id: number; nom: string; montant: number }[] }[];
};

export type Investissement = {
  id: number | string;
  origine: "manuel" | "stock";
  type: string;
  libelle: string;
  quantite: number | null;
  reference?: string;
  fournisseur?: string | null;
  date: string;
  date_retour_prevue: string | null;
  stock_produit_id: number | null;
  stock_produit: string | null;
  sortant: number;
  entrant: number;
  benefice: number;
  en_cours: number;
  perdu: number;
  termine: boolean;
  note: string | null;
};

export type Investissements = { investissements: Investissement[]; totaux: { sortant: number; entrant: number; benefice: number; en_cours: number; perdu: number } };

export type Objectif = {
  id: number;
  sorte: "vendre" | "gagner";
  libelle: string;
  montant: number;
  debut: string;
  fin: string;
  mois: number;
  realise: number;
  progression: number;
  semaines: { debut: string; fin: string; mois: string; cible: number; realise: number | null; etat: "passee" | "en_cours" | "a_venir" }[];
};

export type Verification = { id: number; date: string; lignes: { compte_id: number; nom: string; montant: number }[]; total_compte: number; attendu: number | null; ecart: number | null; note: string | null; par: string | null };

export type Trace = { id: number; date: string; par: string | null; action: string; objet: string; libelle: string; ancien_montant: number | null; nouveau_montant: number | null };

export const LIBELLE_NATURE: Record<Operation["nature"], string> = {
  depense: "Dépense",
  charge: "Charge fixe",
  avance: "Avance",
  investissement: "Investissement",
  retour: "Retour",
  securise: "Sécurisé",
  reglement: "Paiement",
  apport: "Argent ajouté",
  ajustement: "Ajustement",
};

export const LIBELLE_ACTION: Record<string, string> = { creation: "Ajout", modification: "Changement", suppression: "Suppression", paiement: "Paiement" };

// ------------------------------------------------------------------ périodes
// Une semaine va du lundi au dimanche ; elle appartient au mois de son lundi.
// Le lundi, la page s'ouvre sur la semaine passée (réunion du lundi).

export type Echelle = "jour" | "semaine" | "mois" | "annee" | "tout";
export type PeriodeSaisie = { echelle: Echelle; ref: string };

export const ECHELLES: { id: Echelle; label: string }[] = [
  { id: "jour", label: "Jour" },
  { id: "semaine", label: "Semaine" },
  { id: "mois", label: "Mois" },
  { id: "annee", label: "Année" },
  { id: "tout", label: "Tout" },
];

const jour = (s: string) => new Date(`${s}T00:00:00`);

export function lundi(d: Date): Date {
  const r = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  r.setDate(r.getDate() - ((r.getDay() + 6) % 7));
  return r;
}

/** Semaine ouverte par défaut : la semaine passée le lundi, sinon la semaine en cours. */
export function semaineParDefaut(): string {
  const a = new Date();
  const l = lundi(a);
  if (a.getDay() === 1) l.setDate(l.getDate() - 7);
  return isoJour(l);
}

export function bornes(p: PeriodeSaisie): { date_debut: string; date_fin: string } {
  const d = jour(p.ref);
  switch (p.echelle) {
    case "jour":
      return { date_debut: p.ref, date_fin: p.ref };
    case "semaine": {
      const l = lundi(d);
      const f = new Date(l);
      f.setDate(f.getDate() + 6);
      return { date_debut: isoJour(l), date_fin: isoJour(f) };
    }
    case "mois":
      return { date_debut: isoJour(new Date(d.getFullYear(), d.getMonth(), 1)), date_fin: isoJour(new Date(d.getFullYear(), d.getMonth() + 1, 0)) };
    case "annee":
      return { date_debut: `${d.getFullYear()}-01-01`, date_fin: `${d.getFullYear()}-12-31` };
    default:
      return { date_debut: "2020-01-01", date_fin: isoJour(new Date()) };
  }
}

export function decaler(p: PeriodeSaisie, sens: 1 | -1): PeriodeSaisie {
  const d = jour(p.ref);
  if (p.echelle === "jour") d.setDate(d.getDate() + sens);
  if (p.echelle === "semaine") d.setDate(d.getDate() + 7 * sens);
  if (p.echelle === "mois") d.setMonth(d.getMonth() + sens, 1);
  if (p.echelle === "annee") d.setFullYear(d.getFullYear() + sens, 0, 1);
  return { ...p, ref: isoJour(d) };
}

export function libelle(p: PeriodeSaisie): string {
  const d = jour(p.ref);
  const court = (x: Date) => x.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
  switch (p.echelle) {
    case "jour":
      return d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    case "semaine": {
      const l = lundi(d);
      const f = new Date(l);
      f.setDate(f.getDate() + 6);
      // n-ième lundi du mois : la semaine porte le mois de son lundi.
      const n = Math.floor((l.getDate() - 1) / 7) + 1;
      return `Semaine ${n} de ${l.toLocaleDateString("fr-FR", { month: "long" })} · ${court(l)} – ${court(f)}`;
    }
    case "mois":
      return d.toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
    case "annee":
      return String(d.getFullYear());
    default:
      return "Depuis le début";
  }
}

const CLE = "ordispace.compta.saisies.periode";

export function usePeriodeSaisie(defaut: Echelle = "semaine"): [PeriodeSaisie, (p: PeriodeSaisie) => void] {
  const [p, setP] = useState<PeriodeSaisie>(() => {
    if (typeof window !== "undefined") {
      try {
        const lu = JSON.parse(window.sessionStorage.getItem(CLE) ?? "null") as PeriodeSaisie | null;
        if (lu?.echelle && lu.ref) return lu;
      } catch {
        // valeur illisible
      }
    }
    return { echelle: defaut, ref: defaut === "semaine" ? semaineParDefaut() : isoJour(new Date()) };
  });
  const maj = useCallback((n: PeriodeSaisie) => {
    window.sessionStorage.setItem(CLE, JSON.stringify(n));
    setP(n);
  }, []);
  return [p, maj];
}

/** Charge une ressource ; `recharger()` relance la requête. */
export function useRessource<T>(token: string | null, chemin: string | null): { data: T | null; erreur: string | null; recharger: () => void } {
  const [etat, setEtat] = useState<{ cle: string | null; data: T | null; erreur: string | null }>({ cle: null, data: null, erreur: null });
  const [tour, setTour] = useState(0);
  useEffect(() => {
    if (!token || !chemin) return;
    let annule = false;
    apiFetch<T>(chemin, { token })
      .then((data) => !annule && setEtat({ cle: chemin, data, erreur: null }))
      .catch((e: unknown) => !annule && setEtat({ cle: chemin, data: null, erreur: e instanceof Error ? e.message : "Impossible de charger les données." }));
    return () => {
      annule = true;
    };
  }, [token, chemin, tour]);
  return { data: etat.cle === chemin ? etat.data : null, erreur: etat.erreur, recharger: () => setTour((t) => t + 1) };
}

export const aujourdhui = () => isoJour(new Date());
export const moisCourant = () => isoJour(new Date()).slice(0, 7);
export const nomMois = (cle: string) => new Date(`${cle}-01T00:00:00`).toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
export const dateCourte = (s: string | null | undefined) => (s ? new Date(s.length === 10 ? `${s}T00:00:00` : s).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" }) : "—");

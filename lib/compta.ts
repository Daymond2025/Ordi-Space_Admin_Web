"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { isoJour, type Pagine } from "@/lib/stock";

/** Gestionnaire de comptabilité (espace Finance) : types et outils partagés. */

export type Nature = "produit" | "charge" | "encaissement" | "decaissement";
export type LigneCompte = { cle: string; libelle: string; nature: Nature; montant: number };

export type Chiffres = {
  commandes_livrees: number;
  volume_ventes: number;
  chiffre_affaires_net: number;
  marge_ventes: number;
  revenus: number;
  charges: number;
  benefice: number;
  taux_benefice: number | null;
  encaissements: number;
  decaissements: number;
  flux_net: number;
  ventes_sans_cout: { commandes: number; montant: number };
  parts_estimees: { commandes: number; montant: number };
};

export type BlocEngagement = {
  cle: string;
  libelle: string;
  aide: string;
  montant: number;
  lignes?: { id: number | string; nom: string | null; montant: number; paiements?: number; en_retard?: number }[];
};

export type Synthese = {
  periode: { du: string; au: string };
  resultat: LigneCompte[];
  tresorerie: LigneCompte[];
  chiffres: Chiffres;
  precedente: { du: string; au: string; chiffre_affaires_net: number; revenus: number; benefice: number; encaissements: number; decaissements: number; commandes_livrees: number };
  evolution: { mois: string; chiffre_affaires_net: number; revenus: number; benefice: number; encaissements: number; decaissements: number }[];
  engagements: { total_a_payer: number; total_a_recevoir: number; retraits_en_attente: number; a_payer: BlocEngagement[]; a_recevoir: BlocEngagement[] };
};

export type Engagements = {
  a_payer: BlocEngagement[];
  a_recevoir: BlocEngagement[];
  total_a_payer: number;
  total_a_recevoir: number;
  retraits_en_attente: number;
  paiements_en_ligne_en_attente: { nombre: number; montant: number };
};

export type Vente = {
  commande_id: number;
  date: string;
  client: string | null;
  commercial: string | null;
  livreur_boutique: string | null;
  produits: string[];
  ventes: number;
  remise: number;
  frais_livraison: number;
  part_fournisseurs: number;
  commission_prelevee_fournisseurs: number;
  cout_achat: number;
  commission_commercial: number;
  commission_livreur: number;
  parrainage: number;
  /** Course payée au livreur (module stock). */
  cout_livraison?: number;
  commission_point_relais?: number;
  /** Frais d'approche et courses échouées des unités vendues (module stock). */
  frais_stock?: number;
  benefice: number;
  part_estimee: boolean;
  cout_inconnu: boolean;
  montant_client: number;
  encaisse: number;
  reste_a_encaisser: number;
};

export type Ecriture = {
  id: number;
  date: string;
  nature: Nature;
  categorie: string;
  libelle_categorie: string;
  libelle: string;
  tiers: string | null;
  commande_id: number | null;
  reference: string | null;
  montant: number;
  /** Argent disponible juste après cette entrée/sortie (null pour un revenu ou une charge). */
  solde_tresorerie?: number | null;
  /** Bénéfice de la période jusqu'à ce revenu/cette charge compris (null pour un mouvement d'argent). */
  resultat_cumule?: number | null;
};

export type { Pagine };

export const NATURES: Record<Nature, { label: string; signe: "+" | "−" }> = {
  produit: { label: "Revenu", signe: "+" },
  charge: { label: "Charge", signe: "−" },
  encaissement: { label: "Entrée d’argent", signe: "+" },
  decaissement: { label: "Sortie d’argent", signe: "−" },
};

export const ROLES_RETRAIT: Record<string, string> = {
  commercial: "Commercial",
  livreur: "Livreur",
  revendeur: "Revendeur",
  technicien_maintenance: "Technicien",
  recruteur: "Recruteur",
};

// ---------------------------------------------------------------- période

export const PERIODES = [
  { id: "mois", label: "Ce mois" },
  { id: "mois_dernier", label: "Mois dernier" },
  { id: "trimestre", label: "Ce trimestre" },
  { id: "annee", label: "Cette année" },
  { id: "annee_derniere", label: "Année dernière" },
  { id: "30j", label: "30 derniers jours" },
  { id: "tout", label: "Depuis le début" },
  { id: "perso", label: "Dates…" },
];

export type FiltresCompta = { periode: string; date_debut: string; date_fin: string };

export function bornesPeriode(id: string): { date_debut: string; date_fin: string } {
  const a = new Date();
  const an = a.getFullYear();
  switch (id) {
    case "mois_dernier":
      return { date_debut: isoJour(new Date(an, a.getMonth() - 1, 1)), date_fin: isoJour(new Date(an, a.getMonth(), 0)) };
    case "trimestre":
      return { date_debut: isoJour(new Date(an, Math.floor(a.getMonth() / 3) * 3, 1)), date_fin: isoJour(a) };
    case "annee":
      return { date_debut: isoJour(new Date(an, 0, 1)), date_fin: isoJour(a) };
    case "annee_derniere":
      return { date_debut: isoJour(new Date(an - 1, 0, 1)), date_fin: isoJour(new Date(an - 1, 11, 31)) };
    case "30j":
      return { date_debut: isoJour(new Date(an, a.getMonth(), a.getDate() - 29)), date_fin: isoJour(a) };
    case "tout":
      return { date_debut: "2020-01-01", date_fin: isoJour(a) };
    default:
      return { date_debut: isoJour(new Date(an, a.getMonth(), 1)), date_fin: isoJour(a) };
  }
}

const CLE_FILTRES = "ordispace.compta.periode";

/** Période choisie, mémorisée d'une page à l'autre de la comptabilité. */
export function usePeriodeCompta(): [FiltresCompta, (f: Partial<FiltresCompta>) => void] {
  const [filtres, setFiltres] = useState<FiltresCompta>(() => {
    if (typeof window !== "undefined") {
      try {
        const lu = JSON.parse(window.localStorage.getItem(CLE_FILTRES) ?? "null") as FiltresCompta | null;
        if (lu?.periode) return lu.periode === "perso" ? lu : { periode: lu.periode, ...bornesPeriode(lu.periode) };
      } catch {
        // valeur illisible : période par défaut
      }
    }
    return { periode: "mois", ...bornesPeriode("mois") };
  });
  const maj = useCallback((f: Partial<FiltresCompta>) => {
    setFiltres((avant) => {
      const suivant = { ...avant, ...f };
      if (f.periode && f.periode !== "perso") Object.assign(suivant, bornesPeriode(f.periode));
      window.localStorage.setItem(CLE_FILTRES, JSON.stringify(suivant));
      return suivant;
    });
  }, []);
  return [filtres, maj];
}

/** Chargement d'une ressource de la comptabilité ; relancé quand le chemin change. */
export function useCompta<T>(token: string | null, chemin: string | null): { data: T | null; erreur: string | null; charge: boolean } {
  const [etat, setEtat] = useState<{ chemin: string | null; data: T | null; erreur: string | null }>({ chemin: null, data: null, erreur: null });
  useEffect(() => {
    if (!token || !chemin) return;
    let annule = false;
    apiFetch<T>(chemin, { token })
      .then((data) => !annule && setEtat({ chemin, data, erreur: null }))
      .catch((e: unknown) => !annule && setEtat({ chemin, data: null, erreur: e instanceof Error ? e.message : "Impossible de charger les données." }));
    return () => {
      annule = true;
    };
  }, [token, chemin]);
  const aJour = etat.chemin === chemin;
  return { data: etat.data, erreur: aJour ? etat.erreur : null, charge: aJour };
}

export const libellePeriode = (du: string, au: string) => {
  const f = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" });
  return `du ${f(du)} au ${f(au)}`;
};

export const moisCourt = (cle: string) => {
  const [a, m] = cle.split("-").map(Number);
  return new Date(a, m - 1, 1).toLocaleDateString("fr-FR", { month: "short", year: "2-digit" });
};

/** Variation en % entre deux valeurs (null si la base est nulle). */
export function variation(actuel: number, avant: number): number | null {
  if (!avant) return null;
  return Math.round(((actuel - avant) / Math.abs(avant)) * 1000) / 10;
}

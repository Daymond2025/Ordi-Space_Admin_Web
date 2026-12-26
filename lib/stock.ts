"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { apiFetch } from "@/lib/api";

// ---------------------------------------------------------------- types

export type RoleStock = "dg" | "gestionnaire" | "coordinateur" | "responsable_relais";
export type PageStock =
  | "tableau_de_bord" | "produits" | "entrees" | "transferts" | "sorties" | "sous_traitance"
  | "declarations" | "marges" | "statistiques" | "journal" | "parametres";

export type DroitsStock = {
  role: RoleStock;
  lieu_id: number | null;
  lieu: LieuCourt | null;
  voit_prix_achat: boolean;
  voit_marges: boolean;
  pages: PageStock[];
  compteurs: { entrees: number; transferts: number; declarations: number };
};

export type LieuCourt = { id: number; nom: string; type: "entrepot" | "point_relais" };
export type ProduitCourt = { id: number; nom: string; marque: string; modele: string; etat: string; suivi_serie: boolean; photo_url: string | null };
export type UniteCourte = {
  id: number;
  identifiant: string;
  numero_serie_fabricant: string | null;
  numero_revendeur: string | null;
  statut: string;
  publie: boolean;
  type_transaction: TypeTransaction;
  lieu: LieuCourt | null;
  prix_achat: number | null;
  prix_vente: number;
  couts_anterieurs: number | null;
  commande_id: number | null;
  date_entree: string | null;
  produit: ProduitCourt | null;
};
export type MouvementStock = {
  id: number;
  date: string;
  type: string;
  quantite: number;
  produit: { id: number; nom: string } | null;
  unite: { id: number; identifiant: string } | null;
  de: LieuCourt | null;
  vers: LieuCourt | null;
  valeur: number | null;
  commande_id: number | null;
  reference: string | null;
  motif: string | null;
  fait_par: string;
  valide_par: string | null;
};
export type TypeTransaction = "achat_vente" | "depot_vente" | "sous_traitance";
export type Pagine<T> = { data: T[]; current_page: number; last_page: number; total: number };

export type OptionsStock = {
  lieux: (LieuCourt & { statut: string; commune: string | null })[];
  fournisseurs: { id: number; nom: string }[];
  livreurs: { id: number; nom: string }[];
  categories: { id: number; nom: string; impose_serie: boolean }[];
  communes: { id: number; nom: string }[];
  marques: string[];
  role?: "dg" | "gestionnaire" | "coordinateur" | "responsable_relais";
};

// ------------------------------------------------------------- libellés

export const TYPES_TRANSACTION: { id: TypeTransaction; label: string; aide: string }[] = [
  { id: "achat_vente", label: "Achat-vente", aide: "ORDI’SPACE achète et devient propriétaire. Dette fournisseur payée à l’achat." },
  { id: "depot_vente", label: "Dépôt-vente", aide: "Le fournisseur reste propriétaire jusqu’à la vente. Dette due à la vente ; un invendu peut être rendu." },
  { id: "sous_traitance", label: "Sous-traitance", aide: "Le fournisseur garde le produit et livre lui-même. Aucun mouvement de stock." },
];
export const libelleType = (t?: string | null) => TYPES_TRANSACTION.find((x) => x.id === t)?.label ?? "—";

export const ETATS: Record<string, string> = { neuf: "Neuf", reconditionne: "Reconditionné", occasion: "Occasion" };

export const STATUTS_UNITE: Record<string, { label: string; ton: Ton }> = {
  en_stock: { label: "En stock", ton: "vert" },
  reserve: { label: "Réservé", ton: "orange" },
  en_transit: { label: "En transit", ton: "orange" },
  chez_livreur: { label: "Chez le livreur", ton: "orange" },
  retour_attendu: { label: "Retour attendu", ton: "orange" },
  vendu: { label: "Vendu", ton: "vert" },
  sav: { label: "SAV", ton: "rouge" },
  perdu: { label: "Perdu", ton: "rouge" },
  restitue: { label: "Restitué", ton: "gris" },
};

export const LIBELLES_MOUVEMENTS: Record<string, string> = {
  entree: "Entrée fournisseur",
  publication: "Publication",
  transfert_depart: "Départ de transfert",
  transfert_reception: "Réception de transfert",
  reservation: "Réservation",
  liberation: "Réservation libérée",
  changement_lieu: "Changement de lieu",
  sortie_vente: "Sortie (remise au livreur)",
  livraison: "Livraison",
  echec_livraison: "Échec de livraison",
  retour: "Retour au lieu",
  retour_client: "Retour client",
  restitution: "Restitution au fournisseur",
  casse: "Casse",
  perte: "Perte",
  vol: "Vol",
  correction_plus: "Correction +",
  correction_moins: "Correction −",
  sav: "Envoi au SAV",
  identification: "Numéro de série enregistré",
  echange: "Échange client",
  reparation: "Remis en stock (réparé)",
};

export const TYPES_DECLARATION: Record<string, string> = {
  casse: "Casse",
  perte: "Perte",
  vol: "Vol",
  correction_plus: "Correction +",
  correction_moins: "Correction −",
  restitution: "Restitution au fournisseur (dépôt-vente)",
};

export const CIRCUITS: Record<string, string> = {
  direct_entrepot: "Direct · entrepôt",
  direct_relais: "Direct · point relais",
  commercial_entrepot: "Commercial · entrepôt",
  commercial_relais: "Commercial · point relais",
  sous_traitance: "Sous-traitance",
};

export const MOTIFS_TRANSFERT: Record<string, string> = {
  reapprovisionnement: "Réapprovisionnement",
  commande_client: "Commande client",
  equilibrage: "Équilibrage",
  retour_entrepot: "Retour à l’entrepôt",
};

export const LIBELLES_ROLES: Record<RoleStock, string> = {
  dg: "DG",
  gestionnaire: "Gestionnaire de stock",
  coordinateur: "Coordinateur",
  responsable_relais: "Responsable de point relais",
};

export type Ton = "vert" | "orange" | "rouge" | "gris" | "bleu";

// ------------------------------------------------------------ formatage

/** « 125 000 FCFA » (espace pour les milliers, pas de décimale). null → null (« Non disponible »). */
export function fcfa(v: number | string | null | undefined): string | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "string" ? parseFloat(v) : v;
  if (!Number.isFinite(n)) return null;
  return `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(Math.round(n)).replace(/ | /g, " ")} FCFA`;
}

const TZ = "Africa/Abidjan";
export const dateJ = (iso?: string | null) =>
  iso ? new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: TZ }).format(new Date(iso)) : null;
export const heure = (iso?: string | null) =>
  iso ? new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: TZ }).format(new Date(iso)) : null;
export const dateHeure = (iso?: string | null) => (iso ? `${dateJ(iso)} ${heure(iso)}` : null);
export const pct = (v: number | null | undefined) => (v === null || v === undefined ? null : `${String(v).replace(".", ",")} %`);

export function duree(minutes: number | null | undefined): string | null {
  if (minutes === null || minutes === undefined) return null;
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  if (h < 48) return `${h} h ${String(minutes % 60).padStart(2, "0")}`;
  return `${Math.floor(h / 24)} j`;
}

export const isoJour = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// ----------------------------------------------------- droits (partagés)

let droitsCache: DroitsStock | null = null;
let chargementDroits: Promise<void> | null = null;
const abonnes = new Set<() => void>();

function notifier() {
  abonnes.forEach((f) => f());
}

/** Recharge le rôle et les compteurs rouges du menu (après une action qui les change). */
export function rafraichirDroitsStock(token: string | null) {
  if (!token) return;
  chargementDroits = apiFetch<DroitsStock>("/admin/stock/moi", { token })
    .then((d) => {
      droitsCache = d;
      notifier();
    })
    .catch(() => {})
    .finally(() => {
      chargementDroits = null;
    });
}

export function useDroitsStock(token: string | null): DroitsStock | null {
  const droits = useSyncExternalStore(
    (f) => {
      abonnes.add(f);
      return () => abonnes.delete(f);
    },
    () => droitsCache,
    () => null,
  );
  useEffect(() => {
    if (token && !droitsCache && !chargementDroits) rafraichirDroitsStock(token);
  }, [token]);
  return droits;
}

// ----------------------------------------------------- options (partagées)

let optionsCache: OptionsStock | null = null;

export function useOptionsStock(token: string | null): OptionsStock | null {
  const [options, setOptions] = useState<OptionsStock | null>(optionsCache);
  useEffect(() => {
    if (!token || optionsCache) return;
    apiFetch<OptionsStock>("/admin/stock/options", { token })
      .then((o) => {
        optionsCache = o;
        setOptions(o);
      })
      .catch(() => {});
  }, [token]);
  return options;
}

export function invaliderOptionsStock() {
  optionsCache = null;
}

// ------------------------------------------------- filtres mémorisés

export type FiltresStock = {
  date_debut?: string;
  date_fin?: string;
  lieu_id?: string;
  fournisseur_id?: string;
  type_transaction?: string;
  q?: string;
};

const CLE_FILTRES = "ordispace-stock-filtres";

/** Les filtres choisis restent actifs quand on change de page (mémorisés pour la session). */
export function lireFiltres(): FiltresStock {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(sessionStorage.getItem(CLE_FILTRES) ?? "{}");
  } catch {
    return {};
  }
}

export function ecrireFiltres(f: FiltresStock) {
  sessionStorage.setItem(CLE_FILTRES, JSON.stringify(f));
}

export function chaineRequete(params: Record<string, string | number | boolean | null | undefined>): string {
  const p = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== null && v !== undefined && v !== "" && v !== false) p.set(k, String(v === true ? 1 : v));
  });
  const s = p.toString();
  return s ? `?${s}` : "";
}

// --------------------------------------------------------------- export

/** Export CSV (séparateur « ; », BOM pour Excel). */
export function exporterCsv(nom: string, entetes: string[], lignes: (string | number | null | undefined)[][]) {
  const echapper = (v: string | number | null | undefined) => {
    const s = v === null || v === undefined ? "" : String(v);
    return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const contenu = "﻿" + [entetes, ...lignes].map((l) => l.map(echapper).join(";")).join("\r\n");
  const url = URL.createObjectURL(new Blob([contenu], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${nom}-${isoJour(new Date())}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Onglet demandé par le lien (« ?onglet=a_preparer », depuis le tableau de bord),
 * s'il fait partie des onglets de la page. Les pages du stock ne s'affichent
 * qu'une fois les droits chargés, côté navigateur : l'adresse est lisible.
 */
export function ongletDemande<T extends string>(permis: readonly T[], defaut: T): T {
  if (typeof window === "undefined") return defaut;
  const params = new URLSearchParams(window.location.search);
  const demande = params.get("onglet") ?? (params.get("vue") === "inventaire" ? "inventaires" : null);
  return demande && (permis as readonly string[]).includes(demande) ? (demande as T) : defaut;
}

"use client";

/** Gestionnaire de stock (fiche technique du 24/12/2026) : types et libellés des écrans. */

export const API_STOCK = "/admin/stock/gestion";

export type Compteurs = {
  introduits: number;
  depot: number;
  depot_sans_numero: number;
  non_identifie?: number;
  relais: number;
  catalogue: number;
  reserves: number;
  en_route: number;
  vendus: number;
  defectueux: number;
  echanges: number;
  pertes: number;
  restitues: number;
  chez_fournisseur: number;
  disponibles: number;
  juste: boolean;
  statut?: "ok" | "bas" | "rupture";
  publie?: boolean;
  type_transaction?: string | null;
  prix_vente?: number | null;
  // Argent : null pour les rôles qui ne voient pas les prix d'achat
  prix_fournisseur?: number | null;
  benefice: number | null;
  ventes_sans_marge: number | null;
  total_ventes: number;
  cout_stock: number | null;
  achete_total: number | null;
  valeur_pertes: number | null;
};

export type DroitsEcran = {
  role: string;
  voit_argent: boolean;
  voit_clients: boolean;
  peut_numeros: boolean;
  peut_distribuer: boolean;
  peut_entree: boolean;
  peut_actions: boolean;
  peut_modifier: boolean;
};

export type ProduitLigne = Compteurs & { id: number; nom: string; photo_url: string | null; categorie?: string | null; marque?: string; modele?: string };

export type Evenement =
  | {
      genre: "vente";
      date: string;
      produit: { id: number; nom: string; photo_url: string | null } | null;
      quantite: number;
      commande_id: number | null;
      client: string | null;
      telephone: string | null;
      montant: number | null;
      lieu: string | null;
      livre_le: string | null;
      vendeur: string | null;
      numeros: string[];
      origine: string | null;
    }
  | {
      genre: "mouvement";
      date: string;
      produit: { id: number; nom: string; photo_url: string | null } | null;
      type: string;
      quantite: number;
      numero: string | null;
      de: string | null;
      vers: string | null;
      motif: string | null;
      reference: string | null;
      commande_id: number | null;
      fait_par: string;
    };

export type Accueil = {
  general: Compteurs & { modeles: number };
  rentables: ProduitLigne[];
  a_reapprovisionner: ProduitLigne[];
  historique: Evenement[];
  droits: DroitsEcran;
};

export type UniteLigne = {
  id: number | null;
  numero: string | null;
  nombre?: number;
  etiquette: Etiquette;
  lieu: string | null;
  publie: boolean;
  commande_id: number | null;
  client: string | null;
  telephone: string | null;
  vendu_le: string | null;
  enregistre_le: string | null;
};

export type Fiche = {
  produit: {
    id: number;
    nom: string;
    photos: string[];
    categorie: string | null;
    marque: string;
    modele: string;
    processeur: string | null;
    memoire_ram: string | null;
    stockage: string | null;
    ecran: string | null;
    etat: string;
    garantie_mois: number;
    seuil_alerte: number;
    suivi_serie: boolean;
    cree_le: string | null;
    fournisseur: string | null;
  };
  compteurs: Compteurs;
  catalogue: { id: number; nom: string; prix_vente: number; quantite: number; actif: boolean; garantie_mois: number | null; catalogues: string[] } | null;
  points_relais: { id: number; nom: string; chez_eux: number; vendus: number }[];
  unites: UniteLigne[];
  historique: Evenement[];
  droits: DroitsEcran;
};

export type Etiquette = "stock" | "relais" | "reserve" | "vendu" | "defectueux" | "perdu" | "restitue";

/** Étiquettes de la fiche technique : libellé et couleur (classe .tag). */
export const ETIQUETTES: Record<Etiquette, { label: string; ton: string }> = {
  stock: { label: "En stock", ton: "" },
  relais: { label: "Point relais", ton: "k" },
  reserve: { label: "Réservé", ton: "b" },
  vendu: { label: "Vendu", ton: "v" },
  defectueux: { label: "Défectueux", ton: "o" },
  perdu: { label: "Perdu", ton: "r" },
  restitue: { label: "Restitué", ton: "" },
};

export const STATUTS_PRODUIT: Record<string, { label: string; ton: string }> = {
  ok: { label: "En stock", ton: "" },
  bas: { label: "Stock bas", ton: "o" },
  rupture: { label: "Rupture", ton: "r" },
};

/** Libellés des mouvements dans l'historique (liste fermée du module + gestionnaire). */
export const MOUVEMENTS: Record<string, { label: string; ton?: string }> = {
  entree: { label: "Entrée", ton: "k" },
  publication: { label: "Mis au catalogue" },
  transfert_depart: { label: "Envoyé" },
  transfert_reception: { label: "Reçu" },
  reservation: { label: "Réservé" },
  liberation: { label: "Libéré" },
  changement_lieu: { label: "Changement de lieu" },
  sortie_vente: { label: "Sorti pour livraison" },
  livraison: { label: "Livré", ton: "v" },
  echec_livraison: { label: "Livraison échouée", ton: "o" },
  retour: { label: "Retour" },
  retour_client: { label: "Retour client", ton: "o" },
  restitution: { label: "Restitué au fournisseur" },
  casse: { label: "Casse", ton: "o" },
  perte: { label: "Perte", ton: "r" },
  vol: { label: "Vol", ton: "r" },
  correction_plus: { label: "Correction +" },
  correction_moins: { label: "Correction −", ton: "r" },
  sav: { label: "Défectueux", ton: "o" },
  identification: { label: "Numéro de série" },
  echange: { label: "Échange", ton: "o" },
  reparation: { label: "Remis en stock", ton: "v" },
};

export const ETATS_PRODUIT: Record<string, string> = { neuf: "Neuf", reconditionne: "Reconditionné", occasion: "Occasion" };

export const n = (v: number | null | undefined) => Math.round(v ?? 0).toLocaleString("fr-FR").replace(/\s/g, "\u00a0");
export const jourCourt = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString("fr-FR") : null);
export const telLien = (t?: string | null) => (t ? `tel:${t.replace(/[^\d+]/g, "")}` : undefined);

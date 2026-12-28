export type Pagination<T> = {
  data: T[];
  current_page: number;
  last_page: number;
  total: number;
};

export function formaterPrix(prix: string | number): string {
  const nombre = typeof prix === "string" ? parseFloat(prix) : prix;
  return new Intl.NumberFormat("fr-FR").format(nombre);
}

export function formaterDate(iso: string): string {
  return new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(iso));
}

export function formaterDateHeure(iso: string): string {
  return new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

// --- Produits ---------------------------------------------------------

export type FamilleCategorie = "ordinateur" | "accessoires" | "logiciels";

export const LIBELLE_FAMILLE_CATEGORIE: Record<FamilleCategorie, string> = {
  ordinateur: "Ordinateur",
  accessoires: "Accessoires",
  logiciels: "Logiciels",
};

export type Categorie = {
  id: number;
  nom_categorie: string;
  description: string | null;
  /** Onglet de l'écran "Catégorie" de la Boutique des livreurs ; `ordre_filtre` non nul = proposée comme choix du filtre. */
  famille: FamilleCategorie | null;
  /** Logiciels : titre de la section ("Pack office", "Navigateur"…). */
  groupe: string | null;
  /** Nom court affiché sur la tuile (à défaut : `nom_categorie`). */
  libelle: string | null;
  ordre_filtre: number | null;
};

export type ImageProduit = {
  id: number;
  url_image: string;
  ordre_affichage: number;
};

export type StatutProduit = "en_attente" | "valide" | "rejete" | "corrige";

export type Produit = {
  id: number;
  nom_produit: string;
  description: string | null;
  prix: string;
  quantite_stock: number;
  type_livraison: "physique" | "numerique";
  duree_garantie_mois: number | null;
  statut_produit: StatutProduit;
  categorie: Categorie;
  images: ImageProduit[];
  fournisseur?: { id: number; nom_entreprise: string } | null;
  est_booste: boolean;
  marque: string | null;
  etat_produit: string | null;
  processeur: string | null;
  memoire_ram: string | null;
  stockage: string | null;
  taille: string | null;
  systeme_exploitation: string | null;
  carte_graphique: string | null;
  couleur: string | null;
  prix_vente: string | null;
  commission_apporteur: string | null;
  /** Commission d'un commercial indépendant par produit vendu — null = montant par défaut (2 500 F). */
  commission_commercial_independant: string | null;
  prix_barre: string | null;
  pourcentage_reduction: number | null;
  frais_livraison?: { montant: string; localite: { id: number; nom: string } | null }[];
  /** Incitation marketing (liste prédéfinie côté mobile). */
  cadeaux: string[] | null;
  /** Contenu matériel du carton — distinct de `cadeaux`. */
  contenu_pack: string[] | null;
  /** Marge Ordi'Space = prix_vente − prix, calculée côté backend — null tant que non publié. */
  commission_ordispace: number | null;
};

export const LIBELLE_STATUT_PRODUIT: Record<StatutProduit, string> = {
  en_attente: "En attente",
  valide: "Validé",
  rejete: "Rejeté",
  corrige: "Corrigé",
};

export const STYLE_STATUT_PRODUIT: Record<StatutProduit, string> = {
  en_attente: "bg-amber-100 text-amber-600",
  valide: "bg-emerald-100 text-emerald-600",
  rejete: "bg-rose-100 text-rose-600",
  corrige: "bg-sky-100 text-sky-600",
};

// --- GarantiX -----------------------------------------------------------

export type PrestationGarantix = {
  id: number;
  libelle: string;
  ordre_affichage: number;
};

export type FormuleGarantix = {
  id: number;
  nom: string;
  libelle_complet: string;
  libelle_badge: string | null;
  prix_annuel: string;
  frequence_interventions: number;
  description: string | null;
  ordre_affichage: number;
  actif: boolean;
  prestations: PrestationGarantix[];
};

export type ExclusionGarantix = {
  id: number;
  libelle: string;
};

// --- Tutoriels / Formations ----------------------------------------------

/** formation_vente : formation spécifique de vente, visible des seuls commerciaux (app Commercial). */
export type TypeTutoriel = "tutoriel_rapide" | "formation" | "formation_vente";
export type StatutTutoriel = "brouillon" | "publie";

export type Tutoriel = {
  id: number;
  titre: string;
  type: TypeTutoriel;
  url_video: string | null;
  /** URL publique de la vidéo téléversée depuis l'appareil (alternative au lien YouTube). */
  fichier_video: string | null;
  id_video_youtube: string | null;
  contenu: string | null;
  image_couverture: string | null;
  statut: StatutTutoriel;
  date_publication: string | null;
};

export const LIBELLE_TYPE_TUTORIEL: Record<TypeTutoriel, string> = {
  tutoriel_rapide: "Tuto rapide",
  formation: "Formation",
  formation_vente: "Formation de vente (commerciaux)",
};

// Aperçu client-side pendant la saisie (avant enregistrement, donc avant que
// l'API ne renvoie id_video_youtube) : même règle que le backend.
export function extraireIdYoutube(url: string): string | null {
  const correspondance = url.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/
  );
  return correspondance?.[1] ?? null;
}

// --- Réponses rapides (écran "Réponse rapide", app Commercial) -----------

/** `est_favori` : mis en avant par l'Admin (pas un favori personnel par commercial). `nombre_copies` : compteur réel, alimente "Plus utilisés" côté app. */
export type ReponseRapide = {
  id: number;
  titre: string;
  contenu: string;
  est_favori: boolean;
  nombre_copies: number;
  created_at: string;
};

// --- Privilèges -----------------------------------------------------------

export type TypePrivilege = "remise_pourcentage" | "remise_montant" | "livraison_gratuite" | "parrainage";

export type Privilege = {
  id: number;
  titre: string;
  sous_titre: string | null;
  description: string | null;
  type_privilege: TypePrivilege;
  valeur: string | null;
  code_promo: string | null;
  limite_utilisation_par_client: number | null;
  date_debut: string | null;
  date_fin: string | null;
  actif: boolean;
  ordre_affichage: number | null;
  couleur_debut: string;
  couleur_fin: string;
};

export const LIBELLE_TYPE_PRIVILEGE: Record<TypePrivilege, string> = {
  remise_pourcentage: "Remise en %",
  remise_montant: "Remise en montant fixe (Cashback)",
  livraison_gratuite: "Livraison gratuite",
  parrainage: "Parrainage",
};

// --- Utilisateurs (admin/utilisateurs) -----------------------------------

export type StatutCompte = "actif" | "suspendu" | "desactive" | "supprime";

export const LIBELLE_STATUT_COMPTE: Record<StatutCompte, string> = {
  actif: "Actif",
  suspendu: "Suspendu",
  desactive: "Désactivé",
  supprime: "Supprimé",
};

export const STYLE_STATUT_COMPTE: Record<StatutCompte, string> = {
  actif: "bg-emerald-100 text-emerald-600",
  suspendu: "bg-amber-100 text-amber-600",
  desactive: "bg-rose-100 text-rose-600",
  supprime: "bg-slate-200 text-slate-600",
};

export type UtilisateurAdmin = {
  id: number;
  nom: string;
  prenom: string | null;
  email: string | null;
  telephone: string | null;
  type_utilisateur: string;
  statut_compte: StatutCompte;
  created_at: string;
};

// --- Gestion clients (admin/clients) -------------------------------------

export type SegmentClient = "nouveau" | "gros_acheteur" | "vip";

export const LIBELLE_SEGMENT_CLIENT: Record<SegmentClient, string> = {
  nouveau: "Nouveau Client",
  gros_acheteur: "Gros Acheteur",
  vip: "VIP",
};

export const STYLE_SEGMENT_CLIENT: Record<SegmentClient, string> = {
  nouveau: "bg-blue-100 text-[color:var(--brand-blue-end)]",
  gros_acheteur: "bg-orange-100 text-orange-600",
  vip: "bg-violet-100 text-violet-600",
};

export type ClientAdmin = {
  id: number;
  date_inscription: string;
  nom: string;
  prenom: string | null;
  email: string | null;
  telephone: string | null;
  statut_compte: StatutCompte;
  derniere_connexion: string | null;
  created_at: string;
  produits_achetes: number;
  total_depense: number;
  nombre_interventions: number;
  nombre_commandes: number;
  segment: SegmentClient | null;
  en_ligne: boolean;
};

// --- Fidélité (admin/fidelite) — vue sur le portefeuille + parrainage réels --

export type ClientFidelite = {
  id: number;
  code_parrainage: string;
  solde_portefeuille: number;
  nom: string;
  prenom: string | null;
  email: string | null;
  telephone: string | null;
  nombre_filleuls: number;
  derniere_transaction: string | null;
};

export type StatsFidelite = {
  solde_total: number;
  total_credite: number;
  clients_avec_filleuls: number;
};

// --- Réclamations (reclamations) ------------------------------------------

// "annulee" = l'auteur a lui-même retiré sa réclamation (bouton "Annuler"
// côté client), distinct de "rejetee" qui est une décision du staff.
export type StatutReclamation = "nouvelle" | "en_cours" | "resolue" | "rejetee" | "annulee";

export const LIBELLE_STATUT_RECLAMATION: Record<StatutReclamation, string> = {
  nouvelle: "Nouvelle",
  en_cours: "En cours",
  resolue: "Résolue",
  rejetee: "Rejetée",
  annulee: "Annulée",
};

export const STYLE_STATUT_RECLAMATION: Record<StatutReclamation, string> = {
  nouvelle: "bg-rose-100 text-rose-600",
  en_cours: "bg-amber-100 text-amber-600",
  resolue: "bg-emerald-100 text-emerald-600",
  rejetee: "bg-brand-line text-brand-muted",
  annulee: "bg-slate-200 text-slate-600",
};

export type ReclamationAdmin = {
  id: number;
  client_id: number;
  commande_id: number | null;
  sujet: string;
  description: string;
  statut: StatutReclamation;
  reponse_admin: string | null;
  date_reclamation: string;
  date_traitement: string | null;
  client: { user_id: number; user: PersonneCommande & { email: string | null; telephone: string | null } };
  commande: { id: number } | null;
};

// --- Tableau de bord Gestion Clients (admin/clients/tableau-de-bord) -----

export type TableauDeBordClients = {
  clients: {
    total: number;
    actifs: number;
    suspendus: number;
    desactives: number;
    en_ligne: number;
    nouveaux_7j: number;
    nouveaux_30j: number;
  };
  segments: { nouveau: number; gros_acheteur: number; vip: number; aucun: number };
  inscriptions_par_semaine: { semaine: string; total: number }[];
  commandes: {
    total: number;
    chiffre_affaires: number;
    par_statut: Partial<Record<StatutCommande, number>>;
  };
  fidelite: { solde_total: number; total_credite: number; clients_avec_filleuls: number };
  reclamations: { total: number; par_statut: Partial<Record<StatutReclamation, number>> };
  garanties_actives: number;
};

export type StatsClients = {
  total: number;
  nouveaux_semaine: number;
  en_ligne: number;
  acheteurs?: number;
};

// --- Tableau de bord Livreurs (admin/livreurs/tableau-de-bord) -----------

export type TableauDeBordLivreurs = {
  livreurs: {
    total: number;
    actifs: number;
    suspendus: number;
    desactives: number;
    en_ligne: number;
    disponibles_maintenant: number;
    nouveaux_7j: number;
    nouveaux_30j: number;
  };
  types_vehicule: { moto: number; voiture: number; tricycle: number; velo: number; non_defini: number };
  inscriptions_par_semaine: { semaine: string; total: number }[];
  missions: {
    vivier: number;
    en_cours: number;
    livrees: number;
    par_statut: Partial<Record<string, number>>;
  };
  retours: { total: number; par_statut: Partial<Record<"en_cours" | "effectue", number>> };
  paiements_cod: { total_encaisse: number; non_depose: number; en_retard: number };
};

export const LIBELLE_STATUT_RETOUR: Record<string, string> = {
  en_cours: "Retour en cours",
  effectue: "Retour effectué",
};

/** GET /admin/commerciaux/tableau-de-bord (Admin\CommercialController::tableauDeBord()). */
export type TableauDeBordCommerciaux = {
  commerciaux: {
    total: number;
    actifs: number;
    suspendus: number;
    desactives: number;
    nouveaux_7j: number;
    nouveaux_30j: number;
  };
  inscriptions_par_semaine: { semaine: string; total: number }[];
  commandes: { total: number; validees: number; livrees: number; annulees: number };
  commissions: { total_credite: number; total_repris: number; total_retire: number; solde_total_portefeuilles: number };
  retraits: { par_statut: Record<StatutRetraitAdmin, { nombre: number; montant: number }> };
  top_commerciaux: { user_id: number; nom: string; prenom: string | null; commission_totale: number }[];
  presence?: {
    en_ligne: number;
    actifs_aujourdhui: number;
    actifs_7j: number;
    seuil_secondes: number;
    recents: {
      user_id: number;
      nom: string;
      prenom: string | null;
      photo: string | null;
      categorie_commercial: CategorieCommercial | null;
      en_ligne: boolean;
      derniere_activite: string;
    }[];
  };
};

export type LigneCommissionCommercial = {
  user_id: number;
  nom: string;
  prenom: string | null;
  photo: string | null;
  categorie_commercial: CategorieCommercial;
  taux_reference: number;
  ventes: number;
  produits_vendus: number;
  chiffre_affaires: number;
  commission_generee: number;
  commission_par_produit: number;
  commission_par_vente: number;
  commission_creditee: number;
  commission_reprise: number;
  commission_retiree: number;
  solde: number;
};

export type CommissionsCategorie = {
  commerciaux: number;
  commerciaux_ayant_vendu: number;
  taux_reference: number;
  ventes: number;
  produits_vendus: number;
  chiffre_affaires: number;
  commission_generee: number;
  commission_par_produit: number;
  commission_par_vente: number;
  commission_moyenne_par_commercial: number;
  part_du_ca: number;
  commission_creditee: number;
  commission_retiree: number;
  solde: number;
};

/** GET /admin/commerciaux/commissions?periode=… */
export type RapportCommissionsCommerciaux = {
  periode: { cle: string; debut: string | null; fin: string };
  totaux: {
    commission_generee: number;
    produits_vendus: number;
    ventes: number;
    commission_creditee: number;
    commission_retiree: number;
    commission_reprise: number;
    solde: number;
  };
  par_categorie: Record<CategorieCommercial, CommissionsCategorie>;
  par_commercial: LigneCommissionCommercial[];
};

export function clientDepuisLibelle(dateInscriptionIso: string): string {
  const debut = new Date(dateInscriptionIso).getTime();
  const joursEcoules = Math.floor((Date.now() - debut) / (1000 * 60 * 60 * 24));

  if (joursEcoules < 30) return joursEcoules <= 1 ? "1 jour" : `${joursEcoules} jours`;
  if (joursEcoules < 365) {
    const mois = Math.floor(joursEcoules / 30);
    return mois <= 1 ? "1 mois" : `${mois} mois`;
  }
  const ans = Math.floor(joursEcoules / 365);
  return ans <= 1 ? "1 an" : `${ans} ans`;
}

// Retourne null si la garantie est déjà expirée (aucun badge à afficher).
export function dureeRestanteLibelle(dateFinIso: string): string | null {
  const joursRestants = Math.ceil((new Date(dateFinIso).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  if (joursRestants <= 0) return null;
  if (joursRestants < 14) return joursRestants <= 1 ? "1 jour" : `${joursRestants} jours`;
  if (joursRestants < 60) {
    const semaines = Math.round(joursRestants / 7);
    return semaines <= 1 ? "1 semaine" : `${semaines} semaines`;
  }
  const mois = Math.round(joursRestants / 30);
  return mois <= 1 ? "1 mois" : `${mois} mois`;
}

// --- SAV : déclarations de panne / rendez-vous / interventions -----------

export type StatutDemandeSav = "en_attente" | "planifiee" | "en_cours" | "resolue" | "cloturee";
export type StatutIntervention = "planifiee" | "en_cours" | "terminee" | "annulee";

export const LIBELLE_STATUT_DEMANDE_SAV: Record<StatutDemandeSav, string> = {
  en_attente: "En attente",
  planifiee: "Planifiée",
  en_cours: "En cours",
  resolue: "Résolue",
  cloturee: "Clôturée",
};

export const STYLE_STATUT_DEMANDE_SAV: Record<StatutDemandeSav, string> = {
  en_attente: "bg-amber-100 text-amber-600",
  planifiee: "bg-sky-100 text-sky-600",
  en_cours: "bg-blue-100 text-blue-600",
  resolue: "bg-emerald-100 text-emerald-600",
  cloturee: "bg-brand-line text-brand-muted",
};

export const LIBELLE_STATUT_INTERVENTION: Record<StatutIntervention, string> = {
  planifiee: "Planifiée",
  en_cours: "En cours",
  terminee: "Terminée",
  annulee: "Annulée",
};

export type ClientResume = {
  user_id: number;
  user: { id: number; nom: string; prenom: string | null; email: string | null; telephone: string | null };
};

export type TechnicienResume = {
  user_id: number;
  specialite: string | null;
  user: { id: number; nom: string; prenom: string | null; email: string; telephone: string | null };
};

export type ProduitResume = { id: number; nom_produit: string };

export type GarantieAvecProduit = {
  id: number;
  date_debut: string;
  date_fin: string;
  type_garantie: string;
  ligne_commande?: { produit?: ProduitResume | null } | null;
};

export type Intervention = {
  id: number;
  rendez_vous_id: number;
  technicien_id: number;
  diagnostic: string | null;
  reparation_effectuee: string | null;
  statut_intervention: StatutIntervention;
  cout: string | null;
  date_intervention: string | null;
};

export type RendezVous = {
  id: number;
  demande_sav_id: number;
  technicien_id: number | null;
  date_rdv: string;
  lieu: string | null;
  technicien: TechnicienResume | null;
  demande_sav?: DemandeSav;
  intervention: Intervention | null;
};

export type DemandeSav = {
  id: number;
  client_id: number;
  garantie_id: number | null;
  description_probleme: string;
  statut_demande: StatutDemandeSav;
  date_demande: string;
  client: ClientResume;
  garantie: GarantieAvecProduit | null;
  rendez_vous: RendezVous[];
};

// --- Assistance : FAQ + audio --------------------------------------------

export type StatutQuestion = "brouillon" | "publie";

export type QuestionFrequente = {
  id: number;
  question: string;
  reponse: string | null;
  fichier_audio: string | null;
  statut: StatutQuestion;
  ordre_affichage: number;
};

// --- Fiche client (admin/clients/{id}) -----------------------------------

export type AdresseClient = { id: number; libelle: string | null; rue: string; ville: string; pays: string };

/** GET /localites — pour créer une adresse à la volée (ex. "Enregistrer un achat" sans adresse existante). */
export type Localite = { id: number; nom: string; type: string };

export type LignePanierAdmin = { id: number; quantite: number; produit: Produit; created_at: string };

export type ProfilClientDetail = {
  user_id: number;
  date_inscription: string;
  code_parrainage: string;
  solde_portefeuille: string;
  /** Lien de l'app client envoyé automatiquement par WhatsApp à la création (null = pas envoyé). */
  bienvenue_whatsapp_envoye_le?: string | null;
  user: {
    id: number;
    nom: string;
    prenom: string | null;
    email: string | null;
    telephone: string | null;
    statut_compte: StatutCompte;
    derniere_connexion: string | null;
  };
  adresses: AdresseClient[];
  panier: { id: number; lignes: LignePanierAdmin[] } | null;
};

export type StatsClientDetail = {
  total_depense: number;
  commandes: number;
  produits_achetes: number;
  garanties_actives: number;
  interventions: number;
};

export type BadgesClientDetail = { garantie_active: boolean; segment: SegmentClient | null; en_ligne: boolean };

export type ActiviteClient = { categorie: string; description: string; date: string };

export type StatutCommande =
  | "en_attente"
  | "validee"
  | "en_preparation"
  | "en_livraison"
  | "livree"
  | "annulee"
  | "reportee"
  | "client_injoignable"
  | "numero_incorrect";

export const LIBELLE_STATUT_COMMANDE: Record<StatutCommande, string> = {
  en_attente: "En attente",
  validee: "Confirmée",
  en_preparation: "En préparation",
  en_livraison: "En livraison",
  livree: "Livrée et payée",
  annulee: "Annulée",
  reportee: "Reportée",
  client_injoignable: "Client injoignable",
  numero_incorrect: "Numéro incorrect",
};

export const STYLE_STATUT_COMMANDE: Record<StatutCommande, string> = {
  en_attente: "bg-orange-500 text-white",
  validee: "bg-[color:var(--brand-blue-end)] text-white",
  en_preparation: "bg-[color:var(--brand-blue-end)] text-white",
  en_livraison: "bg-[color:var(--brand-blue-end)] text-white",
  livree: "bg-emerald-500 text-white",
  annulee: "bg-rose-500 text-white",
  reportee: "bg-violet-500 text-white",
  client_injoignable: "bg-amber-500 text-white",
  numero_incorrect: "bg-rose-400 text-white",
};

export type LigneCommandeAdmin = {
  id: number;
  quantite: number;
  prix_unitaire: string;
  produit: Produit;
  garantie: { id: number; date_fin: string } | null;
};

export type CommandeClientDetail = {
  id: number;
  statut_commande: StatutCommande;
  montant_total: string;
  montant_remise: string;
  date_commande: string;
  lignes: LigneCommandeAdmin[];
};

// --- Détail commande (admin/commandes/{id}) ------------------------------

export type PersonneCommande = { id: number; nom: string; prenom: string | null; telephone?: string | null; email?: string | null };

export type LigneCommandeDetail = {
  id: number;
  quantite: number;
  prix_unitaire: string;
  produit: Omit<Produit, "fournisseur"> & {
    fournisseur: { user_id: number; nom_entreprise: string; user: PersonneCommande } | null;
  };
  garantie: { id: number; date_fin: string } | null;
};

export type LivraisonDetail = {
  id: number;
  statut_livraison: string;
  date_prise_en_charge: string | null;
  date_livraison_effective: string | null;
  date_livraison_prevue?: string | null;
  colis_recupere_le?: string | null;
  livraison_demarree_le?: string | null;
  arrivee_le?: string | null;
  retour_necessaire?: boolean;
  statut_retour?: string | null;
  livreur: { user_id: number; user: PersonneCommande } | null;
  adresse: {
    libelle: string | null;
    rue: string;
    ville: string;
    pays: string;
    precision_lieu?: string | null;
    lien_maps?: string | null;
    localite?: { id: number; nom: string } | null;
  } | null;
};

export type PaiementDetail = {
  id: number;
  montant: string;
  mode_paiement: string;
  statut_paiement: string;
  reference_transaction: string | null;
  date_paiement: string | null;
};

/** Commission du commercial sur une commande, vue Admin (voir Commande::etatCommissionCommercial()). */
export type CommissionCommandeAdmin = {
  applicable: boolean;
  montant: number;
  calculee: number;
  manuelle: boolean;
  creditee: boolean;
  reprise: boolean;
  categorie_commercial: string | null;
  solde_portefeuille: number | null;
  modifiable: boolean;
  raison: string | null;
};

export type CommandeDetailAdmin = {
  id: number;
  /** Qui a saisi la commande — un coordinateur qui vend depuis son application. */
  cree_par?: (PersonneCommande & { id: number; type_utilisateur: string }) | null;
  client_id: number;
  statut_commande: StatutCommande;
  /** Motif saisi lors du suivi du client (injoignable, numéro incorrect, report). */
  motif_statut?: string | null;
  /** Nouvelle date de livraison convenue lors d'un report. */
  date_report?: string | null;
  montant_total: string;
  montant_remise: string;
  frais_livraison: string;
  date_commande: string;
  date_validation: string | null;
  commercial: { user_id: number; type_commercial: string; user: PersonneCommande } | null;
  coordinateur: { user_id: number; user: PersonneCommande } | null;
  lignes: LigneCommandeDetail[];
  livraison: LivraisonDetail | null;
  paiement: PaiementDetail | null;
  privilege: { id: number; titre: string; type_privilege: string; code_promo: string | null } | null;
  parrain: { user_id: number; user: PersonneCommande } | null;
  /** Paiement de confirmation réglé en ligne (page acheteur) : non remboursable, déduit du reliquat. */
  acompte: { id: number; montant: number; statut: string; date_paiement: string | null } | null;
  /** Ce que le client doit encore à la livraison : le total moins la confirmation payée. */
  reliquat: number;
  /** Total à payer : produits - remise + frais de livraison. */
  montant_net?: number;
  client?: { user_id: number; code_parrainage: string | null; user: PersonneCommande } | null;
  canal_vente?: { id: number; nom_canal: string } | null;
  notes?: string | null;
  bonus_offerts?: string | null;
  /** Commande programmée : moment où elle a été transmise à la coordination. */
  date_transmission?: string | null;
  commission_commercial?: string | null;
  /** État de la commission du commercial (détail Admin, modifiable). */
  commission?: CommissionCommandeAdmin;
  /** Lieu lisible : ville, localité — précision. */
  zone_livraison?: string | null;
  preuve_livraison_url?: string | null;
  historique?: {
    id: number;
    action: string;
    details: string | null;
    date_heure: string;
    acteur: { id: number; nom: string; prenom: string | null; type_utilisateur: string } | null;
  }[];
};

export const LIBELLE_STATUT_LIVRAISON: Record<string, string> = {
  en_preparation: "En préparation",
  en_attente_livreur: "En attente d'un livreur",
  assignee: "Assignée",
  en_cours: "En cours de livraison",
  livree: "Livrée",
  echouee: "Échouée",
};

export const LIBELLE_MODE_PAIEMENT: Record<string, string> = {
  mobile_money: "Mobile Money",
  especes: "Espèces",
};

export const LIBELLE_STATUT_PAIEMENT: Record<string, string> = {
  en_attente: "En attente",
  confirme: "Confirmé",
  echoue: "Échoué",
};

export const STYLE_STATUT_PAIEMENT: Record<string, string> = {
  en_attente: "bg-amber-100 text-amber-600",
  confirme: "bg-emerald-100 text-emerald-600",
  echoue: "bg-rose-100 text-rose-600",
};

export type UtilisationPrivilegeDetail = {
  id: number;
  montant_remise: string;
  date_utilisation: string;
  privilege: Privilege;
  commande: { id: number } | null;
};

export type GarantieDetail = {
  id: number;
  date_debut: string;
  date_fin: string;
  type_garantie: string;
  ligne_commande: { produit: Produit } | null;
};

export type AbonnementGarantixDetail = {
  id: number;
  date_debut: string;
  date_fin: string;
  statut: string;
  statut_paiement: "en_attente" | "confirme" | "echoue";
  mode_paiement: "mobile_money" | "especes";
  interventions_utilisees: number;
  formule: FormuleGarantix;
  ligne_commande: { produit: Produit } | null;
};

export type ProgressionTutorielDetail = { id: number; statut: string; date_vue: string; tutoriel: Tutoriel };

export type FicheClient = {
  profil: ProfilClientDetail;
  stats: StatsClientDetail;
  badges: BadgesClientDetail;
  activites: ActiviteClient[];
  commandes: CommandeClientDetail[];
  maintenance: { demandes: DemandeSav[] };
  privileges: { utilisations: UtilisationPrivilegeDetail[] };
  garanties: { garanties: GarantieDetail[]; abonnements_garantix: AbonnementGarantixDetail[] };
  formations: { progressions: ProgressionTutorielDetail[] };
};

// --- Conversations agent IA "Ellah" (admin/clients/aide-rapide) ----------

export type ClientConversationIa = {
  id: number;
  nom: string;
  prenom: string | null;
  email: string | null;
  nombre_messages: number;
  dernier_message_date: string;
  dernier_message_contenu: string;
};

export type RoleMessageIa = "client" | "assistant";

export type MessageAssistantIaAdmin = {
  id: number;
  role: RoleMessageIa;
  contenu: string;
  date_envoi: string;
};

// --- Espace Coordinateur (miroir admin, GET /coordinateur/espace/statistiques) ----------

export type StatistiquesEspaceCoordinateur = {
  periode: { debut: string | null; fin: string | null };
  commandes_recues: number;
  commandes_validees: number;
  commandes_en_attente: number;
  commandes_en_cours: number;
  commandes_en_livraison: number;
  commandes_livrees: number;
  commandes_annulees: number;
  commandes_reportees: number;
  commandes_client_injoignable: number;
  commandes_numero_incorrect: number;
  commission_generee: number;
  commission_distribuee: number;
};

export type PeriodeEspaceCoordinateur = "aujourd_hui" | "semaine" | "semaine_derniere" | "mois" | "tout";

export type ProduitActifCoordinateur = {
  produit_id: number;
  nom_produit: string;
  photo: string | null;
  statistiques: { recues: number; livrees: number; annulees: number; en_cours: number };
  derniere_activite: string | null;
  nouvelles_activites: number;
};

// --- Espace Coordinateur — Activité (GET /admin/coordinateurs/{id}/activites) ----------

export type ActiviteCoordinateur = {
  id: number;
  action: string;
  entite_concernee: string | null;
  details: string | null;
  date_heure: string;
  acteur_id: number;
};

// --- Espace Coordinateur — Fournisseurs (miroir GET /fournisseurs*) ----------

export type FournisseurAdmin = {
  user_id: number;
  nom_entreprise: string;
  user: PersonneCommande & { email?: string; telephone: string | null };
  produits_count: number;
  commandes_en_attente_count: number;
  commandes_total_count: number;
  derniere_commande_le: string | null;
  adresse_entreprise: string | null;
  contact_pro: string | null;
  nom_gerant: string | null;
  telephone_gerant: string | null;
  horaires_ouverture: string | null;
  zone_couverte: string | null;
  created_at: string;
  montant_en_attente: number;
};

export type ProduitPlusVenduAdmin = {
  produit_id: number;
  nom_produit: string | null;
  photo: string | null;
  quantite_vendue: number;
  montant: number;
};

export type FournisseurDetailAdmin = {
  fournisseur: FournisseurAdmin;
  statistiques: {
    produits_total: number;
    commandes_recues: number;
    commandes_livrees: number;
    commandes_annulees: number;
  };
};

export type StatistiquesFournisseurAdmin = {
  chiffre_affaires: number;
  croissance_pourcentage: number | null;
  produits_vendus: number;
  produits_distincts_vendus: number;
  commandes_recues: number;
  commandes_livrees: number;
  commandes_annulees: number;
  commission_ordispace: number;
  produits_plus_vendus: ProduitPlusVenduAdmin[];
};

export type TransactionPortefeuilleAdmin = {
  id: number;
  montant: number;
  statut: "en_attente" | "paye" | null;
  date_transaction: string;
  nom_produit: string | null;
  photo: string | null;
};

export type PortefeuilleFournisseurAdmin = {
  solde: number;
  taux_commission: number;
  total_en_attente: number;
  transactions: { data: TransactionPortefeuilleAdmin[] };
};

/**
 * Ligne fusionnée d'un achat externe (commission due PAR le fournisseur) ou
 * d'un crédit portefeuille (versement Ordi'Space AU fournisseur) — miroir de
 * GET /fournisseur/moi/paiements, ici consulté sur GET
 * /fournisseurs/{id}/paiements pour un fournisseur précis.
 */
export type PaiementFournisseurAdmin = {
  type: "achat_externe" | "transaction";
  id: number;
  produit_id: number | null;
  commande_id: number | null;
  nom_produit: string | null;
  photo: string | null;
  montant: number;
  statut: string;
  date_heure: string;
};

export type PaiementsGlobalFournisseurAdmin = {
  solde: number;
  total_a_payer: number;
  total_paye: number;
  total_a_recevoir: number;
  items: PaiementFournisseurAdmin[];
};

// --- Espace Coordinateur — Livreurs (miroir GET /coordinateur/livreurs*) ----------

export type LivreurAdmin = {
  user_id: number;
  nom: string;
  prenom: string | null;
  telephone: string | null;
  type_vehicule: string | null;
  zone_couverture: string | null;
  disponible: boolean;
};

export type StatistiquesLivreurAdmin = {
  commandes_total: number;
  commandes_livrees: number;
  commandes_retournees: number;
  gains_total_recu: number;
  gains_non_deposes: number;
};

export type LivreurDetailAdmin = {
  user_id: number;
  nom: string;
  prenom: string | null;
  email: string | null;
  telephone: string | null;
  disponible: boolean;
  type_vehicule: string | null;
  zone_couverture: string | null;
  statistiques: StatistiquesLivreurAdmin;
};

export type PaiementMissionAdmin = {
  mode_paiement: "mobile_money" | "especes";
  date_limite_depot: string | null;
  date_depot: string | null;
};

export type MissionLivreurAdmin = {
  commande_id: number;
  nom_produit: string | null;
  nom_client: string;
  nom_fournisseur: string | null;
  zone_destination: string | null;
  statut_commande: string;
  statut_livraison: "en_preparation" | "en_attente_livreur" | "assignee" | "en_cours" | "livree" | "echouee";
  retour_necessaire: boolean;
  statut_retour: "en_cours" | "effectue" | null;
  frais_livraison: number;
  date_livraison_prevue: string | null;
  date_livraison_effective: string | null;
  paiement: PaiementMissionAdmin | null;
};

// --- Espace Coordinateur — Commerciaux (miroir GET /coordinateur/commerciaux*) ----------

/** Fixé par l'Admin à la création : interne (salarié, 1 000 F par produit vendu) ou indépendant (recruté). */
export type CategorieCommercial = "interne" | "independant";

export const LIBELLE_CATEGORIE_COMMERCIAL: Record<CategorieCommercial, string> = {
  interne: "Commercial interne",
  independant: "Commercial indépendant",
};

export const COMMISSION_COMMERCIAL_INTERNE = 1000;
export const COMMISSION_COMMERCIAL_INDEPENDANT_DEFAUT = 2500;

export type CommercialAdmin = {
  user_id: number;
  nom: string;
  prenom: string | null;
  categorie_commercial: CategorieCommercial;
  actif: boolean;
  /** Présence : app ouverte (activité récente) — distincte du statut du compte. */
  en_ligne?: boolean;
  derniere_activite?: string | null;
  membre_depuis: string;
  commandes_total: number;
  commandes_validees: number;
  commandes_annulees: number;
  commission_totale: number;
};

export type CommercialDetailAdmin = {
  user_id: number;
  nom: string;
  prenom: string | null;
  telephone: string | null;
  actif: boolean;
  en_ligne?: boolean;
  derniere_activite?: string | null;
  derniere_connexion?: string | null;
  nom_entreprise: string | null;
  localisation: string | null;
  categorie_commercial: CategorieCommercial;
  statistiques: { commandes_total: number; commandes_validees: number; commandes_annulees: number; commission_totale: number };
};

/** Ligne de GET /coordinateur/commerciaux/{id}/commandes (CommercialController::commandes()). */
export type CommandeCommercialAdmin = {
  commande_id: number;
  nom_produit: string | null;
  nom_client: string;
  statut: StatutCommande;
  montant_total: number;
  date_commande: string;
};

// --- Espace Coordinateur — Réclamations (miroir GET /reclamations, 5 entités) ----------

export type AuteurReclamationAdmin = {
  id: number;
  nom: string;
  prenom: string | null;
  type_utilisateur: string;
  telephone?: string | null;
};

export type ReclamationCoordinateurAdmin = {
  id: number;
  sujet: string;
  titre: string;
  description: string;
  statut: "nouvelle" | "en_cours" | "resolue" | "rejetee" | "annulee";
  date_reclamation: string;
  auteur: AuteurReclamationAdmin;
};

export type ProduitConcerneAdmin = { id: number; nom_produit: string; prix: number; photo: string | null; disponible: boolean };
export type FournisseurConcerneAdmin = { user_id: number; nom_entreprise: string; nom: string; prenom: string | null; telephone: string | null };
export type PreuveReclamationAdmin = { id: number; fichier: string };

export type ReclamationDetailAdmin = ReclamationCoordinateurAdmin & {
  reponse_admin: string | null;
  date_traitement: string | null;
  commande: { id: number; produit: ProduitConcerneAdmin | null; fournisseur: FournisseurConcerneAdmin | null } | null;
  preuves: PreuveReclamationAdmin[];
};

// --- Espace Coordinateur — Paiements (miroir GET /coordinateur/portefeuille) ----------

export type TransactionPortefeuilleGlobaleAdmin = TransactionPortefeuilleAdmin & { nom_fournisseur: string | null };

export type PortefeuilleGlobalAdmin = {
  solde_general: number;
  total_general: number;
  total_en_attente: number;
  total_paye: number;
  transactions: { data: TransactionPortefeuilleGlobaleAdmin[] };
};

// --- Livreurs — Boutique : retraits de commissions et commandes -------------------------

export type StatutRetraitAdmin = "en_attente" | "valide" | "refuse" | "annule";

/** Ligne de GET /admin/retraits (Admin\RetraitController::index()). */
export type RetraitAdmin = {
  id: number;
  livreur: string;
  livreur_telephone: string | null;
  montant: number;
  operateur: string;
  telephone: string;
  statut: StatutRetraitAdmin;
  /** Référence du transfert, posée à la validation. */
  reference: string | null;
  /** Motif du refus. */
  remarque: string | null;
  created_at: string;
  traite_le: string | null;
  /** Commercial : solde actuel de son portefeuille (le retrait payé en sera déduit) ; null pour les autres rôles. */
  solde_portefeuille?: number | null;
};

export type ReponseRetraitsAdmin = {
  stats: Record<StatutRetraitAdmin, { nombre: number; montant: number }>;
  retraits: Pagination<RetraitAdmin>;
};

export type StatutVenteBoutiqueAdmin = "en_attente" | "en_cours" | "livree" | "annulee";
export type SourceVenteBoutiqueAdmin = "manuelle" | "whatsapp" | "qr";

/** Ligne de GET /admin/boutique/commandes (Admin\BoutiqueController::commandes()). */
export type CommandeBoutiqueAdmin = {
  id: number;
  commande_id: number;
  livreur_id: number;
  livreur: string;
  livreur_telephone: string | null;
  client: string;
  client_telephone: string | null;
  nom_produit: string | null;
  prix_vente: number;
  commission: number;
  source: SourceVenteBoutiqueAdmin;
  statut: StatutVenteBoutiqueAdmin;
  statut_commande: StatutCommande;
  date: string;
};

export type ReponseCommandesBoutiqueAdmin = {
  stats: {
    par_statut: Record<StatutVenteBoutiqueAdmin, number>;
    /** Commission que la validation des commandes en attente rendra acquise aux livreurs. */
    commission_a_valider: number;
    commission_acquise: number;
  };
  commandes: Pagination<CommandeBoutiqueAdmin>;
};

// --- Commandes — onglet central (GET /admin/commandes) -----------------------------------

export type StatutCommandeCentrale =
  | "en_attente"
  | "validee"
  | "en_preparation"
  | "en_livraison"
  | "livree"
  | "annulee"
  | "reportee"
  | "client_injoignable"
  | "numero_incorrect";

/** Ligne de GET /admin/commandes (Admin\CommandeController::index()). */
export type CommandeCentrale = {
  id: number;
  date: string;
  statut_commande: StatutCommandeCentrale;
  motif_statut?: string | null;
  date_report?: string | null;
  client: string;
  client_telephone: string | null;
  nom_produit: string | null;
  /** Photo du premier produit de la commande. */
  photo: string | null;
  /** Quantité totale commandée (toutes lignes). */
  quantite: number;
  nombre_lignes: number;
  /** Commercial (ou agent IA) qui a enregistré la commande. */
  commercial: string | null;
  /** Vendue par un coordinateur (ou un admin) depuis son application. */
  vendue_par?: { nom: string; role: string } | null;
  montant_total: number;
  total_a_payer: number;
  canal: string | null;
  /** "boutique" : apportée par un livreur (commande manuelle, lien, vitrine ou QR) ; "directe" : toutes les autres. */
  origine: "boutique" | "directe";
  vendeur: string | null;
  vendeur_id: number | null;
  source: "manuelle" | "whatsapp" | "qr" | null;
  livreur: string | null;
  /** Date et lieu de livraison (null pour une commande 100 % numérique). */
  livraison?: {
    date_prevue: string | null;
    date_effective: string | null;
    localite: string | null;
    precision: string | null;
  } | null;
  statut_paiement: string | null;
  /** Confirmation payée en ligne (page acheteur), s'il y en a une. */
  confirmation: { montant: number; statut: string; date: string | null } | null;
  /** Ce que le client doit encore à la livraison. */
  reliquat: number;
};

export type ReponseCommandesCentrales = {
  stats: { par_statut: Record<StatutCommandeCentrale, number>; total: number };
  commandes: Pagination<CommandeCentrale>;
};

/** Une ligne de GET /admin/confirmations : un paiement de confirmation (page acheteur), avec ou sans commande. */
export type ConfirmationSuivi = {
  id: number;
  date: string;
  /** en_attente : Wave n'a pas encore confirmé ; confirme : payée ; echoue : non abouti. */
  statut: "en_attente" | "confirme" | "echoue";
  montant: number;
  date_paiement: string | null;
  /** Payée, mais la commande n'a pas pu être créée (stock épuisé entre-temps) : à traiter à la main. */
  anomalie: boolean;
  erreur: string | null;
  commande_id: number | null;
  client: string;
  client_telephone: string;
  nom_produit: string | null;
  quantite: number;
  localite: string | null;
  vendeur: string | null;
  source: "whatsapp" | "qr";
};

export type ReponseConfirmations = {
  stats: { en_attente: number; confirme: number; echoue: number; anomalie: number; encaisse: number };
  confirmations: Pagination<ConfirmationSuivi>;
};

// --- Discussion produit (GET /produits/{id}/conversation) — miroir Fournisseur/Coordinateur ----------

export function formaterMontant(valeur: number): string {
  return `${Math.round(valeur).toLocaleString("fr-FR")} CFA`;
}

/** Résumé de suivi le plus récent (journal d'audit) affiché sous une carte commande du fil. */
export type DernierSuivi = { texte: string; acteur: string; date: string };

export type CommandeCarte = {
  commande_id: number;
  photo: string | null;
  nom_produit: string;
  description: string | null;
  nom_client: string;
  zone_localite: string | null;
  telephone: string | null;
  derniere_action: string;
  statut: string;
  nouvelles_activites: number;
  dernier_suivi: DernierSuivi | null;
};

export type MessageAuteur = {
  id: number;
  nom: string;
  prenom: string | null;
  type_utilisateur: string;
  telephone?: string | null;
};

export type TypeMessage = "texte" | "image" | "video" | "audio" | "note_vocale" | "document" | "rapport" | "commande_creee" | "proposition_prix";

export type DonneesCommandeCreee = {
  nom_produit: string;
  photo: string | null;
  prix_produit: number;
  nom_client: string;
  telephone: string | null;
  zone_livraison: string | null;
  date_livraison_prevue: string | null;
  frais_livraison: number;
  remise: number;
  total: number;
  bonus_offerts: string | null;
  notes?: string | null;
};

export type DonneesRapport = {
  date: string;
  envoyees: number;
  validees: number;
  reportees: number;
  non_livre: number;
  annulees: number;
};

export type DonneesPropositionPrix = { prix_liste: number; prix_propose: number };

export type MessageConversation = {
  id: number;
  produit_id: number | null;
  commande_id: number | null;
  auteur_id: number;
  auteur: MessageAuteur;
  type: TypeMessage;
  contenu: string | null;
  fichier: string | null;
  donnees: DonneesCommandeCreee | DonneesRapport | DonneesPropositionPrix | null;
  date_envoi: string;
};

export type ItemFil =
  | { type: "message"; date: string; donnee: MessageConversation }
  | { type: "commande"; date: string; donnee: CommandeCarte };

export type EnTeteConversation = { recues: number; livrees: number; annulees: number; en_cours: number };

export type ConversationProduit = { items: ItemFil[]; en_tete: EnTeteConversation };

// --- Notifications (GET/PATCH /moi/notifications — générique à tout rôle, voir MoiController) ----------

export type NotificationAdmin = {
  id: number;
  type_notification: string;
  titre: string;
  contenu: string;
  lu: boolean;
  date_envoi: string;
};

/** Où renvoyer l'admin selon le type de notification (NotificationAdminService côté backend). */
export const LIEN_TYPE_NOTIFICATION: Record<string, string> = {
  produit_a_valider: "/operations/produits?statut=en_attente",
  reclamation: "/clients/reclamations",
  panne_declaree: "/maintenance",
  retrait_demande: "/livreurs/retraits",
};

// --- Coordinateurs (CRUD admin, GET/PATCH /admin/coordinateurs* — Admin\CoordinateurController) ----------

export type CoordinateurAdmin = {
  user_id: number;
  nom: string;
  prenom: string | null;
  email: string | null;
  telephone: string | null;
  statut_compte: StatutCompte;
  zone_couverte: string | null;
  membre_depuis: string;
};

export type CoordinateurDetailAdmin = CoordinateurAdmin & {
  adresse: string | null;
  horaires: string | null;
  statistiques: { commandes_validees: number; produits_valides: number; activites: number };
};

// --- Techniciens de maintenance (création admin, GET /sav/techniciens — RendezVousController) ----------

export type TechnicienAdmin = {
  user_id: number;
  nom: string;
  prenom: string | null;
  telephone: string | null;
  specialite: string | null;
  statut_compte: StatutCompte;
};

// --- Dashboard général (GET /admin/statistiques/tableau-de-bord) ----------

export type TableauDeBordGeneral = {
  utilisateurs: {
    total: number;
    clients: number;
    fournisseurs: number;
    livreurs: number;
    coordinateurs: number;
    commerciaux: number;
    nouveaux_7j: number;
  };
  commandes: {
    total: number;
    aujourd_hui: number;
    en_attente: number;
    en_cours: number;
    livrees: number;
    annulees: number;
  };
  finance: {
    chiffre_affaires_total: number;
    chiffre_affaires_mois: number;
    fournisseurs_solde_du: number;
    retraits_en_attente_montant: number;
  };
  a_traiter: {
    produits_a_valider: number;
    reclamations_nouvelles: number;
    pannes_en_attente: number;
    retraits_en_attente: number;
  };
  catalogue: {
    total: number;
    valides: number;
    stock_faible: number;
    indisponibles: number;
    categories: number;
  };
  inscriptions_7j: { jour: string; total: number }[];
};

// --- Settings > Administrateurs (GET/POST/PATCH /admin/administrateurs) ---

export type AdministrateurAdmin = {
  id: number;
  nom: string;
  prenom: string | null;
  email: string;
  telephone: string | null;
  statut_compte: StatutCompte;
  created_at: string;
  administrateur: {
    est_super_admin: boolean;
    espaces_autorises: string[] | null;
  };
};

/** GET /coordinateur/commerciaux/{id}/produits — produits affichés en cartes sur l'accueil du commercial. */
export type ProduitAssigne = {
  produit_id: number;
  nom_produit: string;
  photo: string | null;
  prix_vente: number;
  statut_produit: string;
  quantite_stock: number;
  fournisseur: string | null;
  assigne_le: string | null;
  assigne_par: string | null;
};

export type ProduitsAssignesCommercial = {
  produits: ProduitAssigne[];
};

// --- Recherche globale (GET /admin/recherche?q=) ------------------------------

export type ResultatRecherche = {
  id: number;
  titre: string;
  sous_titre: string | null;
  statut: string | null;
  montant: number | null;
  lien: string;
};

export type GroupeRecherche =
  | "commandes" | "clients" | "produits" | "commerciaux" | "fournisseurs"
  | "livreurs" | "coordinateurs" | "revendeurs" | "recruteurs";

export type ReponseRecherche = {
  terme: string;
  total: number;
  groupes: Partial<Record<GroupeRecherche, ResultatRecherche[]>>;
};

export const LIBELLES_GROUPES_RECHERCHE: Record<GroupeRecherche, string> = {
  commandes: "Commandes",
  clients: "Clients",
  produits: "Produits",
  commerciaux: "Commerciaux",
  fournisseurs: "Fournisseurs",
  livreurs: "Livreurs",
  coordinateurs: "Coordinateurs",
  revendeurs: "Revendeurs",
  recruteurs: "Recruteurs",
};

/** Libellé lisible d'un statut technique (commande, produit, compte). */
export const LIBELLES_STATUTS: Record<string, string> = {
  en_attente: "En attente",
  validee: "Confirmée",
  en_preparation: "En préparation",
  en_livraison: "En livraison",
  livree: "Livrée et payée",
  annulee: "Annulée",
  reportee: "Reportée",
  client_injoignable: "Client injoignable",
  numero_incorrect: "Numéro incorrect",
  valide: "Validé",
  rejete: "Rejeté",
  corrige: "Corrigé",
  actif: "Actif",
  suspendu: "Suspendu",
  inactif: "Inactif",
  supprime: "Supprimé",
};

export function libelleStatut(statut: string | null | undefined): string {
  if (!statut) return "";
  return LIBELLES_STATUTS[statut] ?? statut.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
}

// --- Rapports (GET /admin/rapports) --------------------------------------------

export type IndicateursRapport = {
  commandes: number;
  livrees: number;
  annulees: number;
  montant_commande: number;
  montant_livre: number;
  montant_encaisse: number;
  panier_moyen: number;
  taux_annulation: number;
  taux_livraison: number;
  nouveaux_clients: number;
  produits_vendus?: number;
  commission_commerciaux?: number;
  clients_acheteurs?: number;
};

export type RapportAdmin = {
  periode: { debut: string; fin: string; jours: number };
  periode_precedente: { debut: string; fin: string };
  indicateurs: IndicateursRapport;
  precedent: IndicateursRapport;
  par_statut: Record<string, number>;
  evolution: {
    granularite: "jour" | "mois";
    points: { date: string; commandes: number; montant_commande: number; montant_livre: number }[];
  };
  top_produits: { produit_id: number; nom: string; quantite: number; montant: number }[];
  par_categorie: { nom: string; quantite: number; montant: number }[];
  par_ville: { nom: string; commandes: number; montant: number }[];
  par_commercial: {
    commercial_id: number | null;
    nom: string;
    est_ia: boolean;
    commandes: number;
    livrees: number;
    annulees: number;
    montant_livre: number;
    commission: number;
  }[];
  par_origine: { nom: string; commandes: number; montant: number }[];
};

// --- Journal d'audit (GET /admin/journal-audit) --------------------------------

export type EntreeJournalAudit = {
  id: number;
  date: string;
  action: string;
  entite: string | null;
  details: string | null;
  commande_id: number | null;
  adresse_ip: string | null;
  acteur: { id: number; nom: string; role: string } | null;
  concerne: { id: number; nom: string; role: string } | null;
};

export type ReponseJournalAudit = {
  actions: string[];
  entrees: Pagination<EntreeJournalAudit>;
};

import type { ComponentType, SVGProps } from "react";
import type { EspaceAdmin } from "@/context/AuthContext";
import {
  BagIcon,
  ClientsIcon,
  CommerciauxIcon,
  CoordinateursIcon,
  DashboardIcon,
  FinanceIcon,
  FournisseursIcon,
  LivreursIcon,
  MaintenanceServiceIcon,
  OperationsIcon,
  RecruteursIcon,
  RevendeursIcon,
  ReportsIcon,
  StockIcon,
} from "@/components/icons";

/** Groupes de la barre latérale, dans l'ordre d'affichage (le tableau de bord reste seul en tête). */
export const GROUPES_NAV = ["Ventes", "Réseau", "Services", "Gestion"] as const;
export type GroupeNav = (typeof GROUPES_NAV)[number];

export type NavItem = {
  href: string;
  label: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  // Absent = toujours visible (le Dashboard général) ; sinon doit figurer
  // dans les espaces_autorises d'un admin restreint pour apparaître.
  espace?: EspaceAdmin;
  /** Absent = en tête, hors groupe. */
  groupe?: GroupeNav;
  /** Une ligne pour l'accès rapide du tableau de bord et la recherche de module. */
  description: string;
  /** Dégradé de l'icône (accès rapide, module actif). */
  couleur: string;
};

// Ajouter un module = une ligne ici : il apparaît dans la barre latérale (dans son
// groupe), dans la recherche de module et dans l'accès rapide du tableau de bord.
export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Tableau de bord", icon: DashboardIcon, description: "Vue d’ensemble de la plateforme", couleur: "from-blue-500 to-[color:var(--brand-blue-end)]" },
  { href: "/commandes", label: "Commandes", icon: BagIcon, espace: "commandes", groupe: "Ventes", description: "À confirmer, en cours, livrées", couleur: "from-emerald-400 to-emerald-600" },
  { href: "/clients", label: "Clients", icon: ClientsIcon, espace: "clients", groupe: "Ventes", description: "Comptes, fidélité, réclamations", couleur: "from-sky-400 to-sky-600" },
  { href: "/commerciaux", label: "Commerciaux", icon: CommerciauxIcon, espace: "commerciaux", groupe: "Ventes", description: "Équipe, performances, retraits", couleur: "from-pink-400 to-pink-600" },
  { href: "/operations", label: "Opérations", icon: OperationsIcon, espace: "operations", groupe: "Ventes", description: "Produits, catégories, validations", couleur: "from-blue-500 to-indigo-600" },
  { href: "/fournisseurs", label: "Fournisseurs", icon: FournisseursIcon, espace: "fournisseurs", groupe: "Réseau", description: "Partenaires, portefeuilles, paiements", couleur: "from-violet-400 to-violet-600" },
  { href: "/livreurs", label: "Livreurs", icon: LivreursIcon, espace: "livreurs", groupe: "Réseau", description: "Missions, boutique, retraits", couleur: "from-orange-400 to-orange-600" },
  { href: "/revendeurs", label: "Revendeurs", icon: RevendeursIcon, espace: "revendeurs", groupe: "Réseau", description: "Comptes et retraits revendeurs", couleur: "from-fuchsia-400 to-fuchsia-600" },
  { href: "/recruteurs", label: "Recruteurs", icon: RecruteursIcon, espace: "recruteurs", groupe: "Réseau", description: "Terrain, commerces, affiches QR", couleur: "from-lime-500 to-green-600" },
  { href: "/coordinateurs", label: "Coordinateurs", icon: CoordinateursIcon, espace: "coordinateurs", groupe: "Réseau", description: "Équipe de coordination", couleur: "from-teal-400 to-teal-600" },
  { href: "/maintenance", label: "Maintenance", icon: MaintenanceServiceIcon, espace: "maintenance", groupe: "Services", description: "Pannes, techniciens, SAV", couleur: "from-rose-400 to-rose-600" },
  { href: "/stock", label: "Stock", icon: StockIcon, espace: "stock", groupe: "Gestion", description: "Entrées, transferts, inventaires", couleur: "from-cyan-500 to-blue-600" },
  { href: "/finance", label: "Comptabilité", icon: FinanceIcon, espace: "finance", groupe: "Gestion", description: "Bénéfice, trésorerie, dépenses", couleur: "from-amber-400 to-orange-500" },
  { href: "/reports", label: "Rapports", icon: ReportsIcon, espace: "reports", groupe: "Gestion", description: "Exports et rapports d’activité", couleur: "from-slate-500 to-slate-700" },
];

export type SousElementSecondaire = {
  label: string;
  href: string;
};

export type GroupeSecondaire = {
  label: string;
  elements: SousElementSecondaire[];
};

export type SectionSecondaire = {
  titre: string;
  rechercheLabel: string;
  // Élément unique hors groupe, affiché en premier (ex. "Tableau de bord").
  racine: SousElementSecondaire;
  groupes: GroupeSecondaire[];
};

// Décision produit : tout ce qui relève de la relation Admin → Client
// (avantages, contenu, support) vit dans "Clients". Le catalogue produits
// vit dans "Operations" (décision PDG — hors du périmètre "Clients").
export const SECTIONS_SECONDAIRES: Record<string, SectionSecondaire> = {
  "/clients": {
    titre: "Centre clients",
    rechercheLabel: "Recherche centre clients",
    racine: { label: "Tableau de bord", href: "/clients" },
    groupes: [
      {
        label: "Gestion clients",
        elements: [
          { label: "Liste des clients", href: "/clients/liste" },
          { label: "Importer des clients", href: "/clients/import" },
          { label: "Consultation", href: "/clients/consultation" },
          { label: "Fidélité", href: "/clients/fidelite" },
          { label: "Réclamations", href: "/clients/reclamations" },
        ],
      },
      {
        label: "Fonctionnalités clients",
        elements: [
          { label: "Privilèges", href: "/clients/privileges" },
          { label: "GarantiX", href: "/clients/garantix" },
          { label: "Tutos & Formations", href: "/clients/contenu" },
          { label: "Déclarations de panne", href: "/clients/declarations-panne" },
          { label: "Maintenance", href: "/clients/maintenance" },
          { label: "Techniciens", href: "/clients/techniciens" },
          { label: "Assistance", href: "/clients/assistance" },
          { label: "Aide rapide (messagerie)", href: "/clients/aide-rapide" },
        ],
      },
    ],
  },
  "/operations": {
    titre: "Opérations",
    rechercheLabel: "Recherche opérations",
    racine: { label: "Tableau de bord", href: "/operations" },
    groupes: [
      {
        label: "Catalogue",
        elements: [
          { label: "Produits", href: "/operations/produits" },
          { label: "Catégories", href: "/operations/categories" },
        ],
      },
    ],
  },
  // Miroir opérationnel de l'app Coordinateur — construit sous-espace par
  // sous-espace (fournisseurs, livreurs, commerciaux, catalogue déjà faits ;
  // réclamations vit ici puisqu'elle couvre 5 entités, pas que les clients).
  // Module Stock (cahier des écrans du 21/12/2026) : chaque page est filtrée selon le rôle
  // de stock (DG, gestionnaire, coordinateur, responsable de point relais) par StockSecondaire.
  "/stock": {
    titre: "Stock",
    rechercheLabel: "Recherche stock",
    racine: { label: "Accueil", href: "/stock" },
    groupes: [
      {
        label: "Mouvements",
        elements: [
          { label: "Notre stock", href: "/stock/notre-stock" },
          { label: "Produits", href: "/stock/produits" },
          { label: "Entrées", href: "/stock/entrees" },
          { label: "Transferts", href: "/stock/transferts" },
          { label: "Sorties et retours", href: "/stock/sorties" },
          { label: "Sous-traitance", href: "/stock/sous-traitance" },
          { label: "Déclarations et inventaire", href: "/stock/declarations" },
        ],
      },
      {
        label: "Pilotage",
        elements: [
          { label: "Tableau de bord détaillé", href: "/stock/tableau-de-bord" },
          { label: "Marge par produit", href: "/stock/marges" },
          { label: "Statistiques", href: "/stock/statistiques" },
          { label: "Journal", href: "/stock/journal" },
          { label: "Paramètres", href: "/stock/parametres" },
        ],
      },
    ],
  },
  "/coordinateurs": {
    titre: "Espace Coordinateur",
    rechercheLabel: "Recherche espace coordinateur",
    racine: { label: "Tableau de bord", href: "/coordinateurs" },
    groupes: [
      {
        label: "Gestion coordinateurs",
        elements: [{ label: "Liste des coordinateurs", href: "/coordinateurs/liste" }],
      },
      {
        label: "Suivi du Coordinateur",
        elements: [{ label: "Réclamations", href: "/coordinateurs/reclamations" }],
      },
    ],
  },
  "/fournisseurs": {
    titre: "Fournisseurs",
    rechercheLabel: "Recherche fournisseurs",
    racine: { label: "Liste des fournisseurs", href: "/fournisseurs" },
    groupes: [
      {
        label: "Outils",
        elements: [{ label: "Contact du service", href: "/fournisseurs/contact" }],
      },
    ],
  },
  "/livreurs": {
    titre: "Livreurs",
    rechercheLabel: "Recherche livreurs",
    racine: { label: "Tableau de bord", href: "/livreurs" },
    groupes: [
      {
        label: "Gestion livreurs",
        elements: [{ label: "Liste des livreurs", href: "/livreurs/liste" }],
      },
      {
        label: "Boutique des livreurs",
        elements: [
          { label: "Commandes boutique", href: "/livreurs/commandes" },
          { label: "Retraits", href: "/livreurs/retraits" },
        ],
      },
    ],
  },
  "/revendeurs": {
    titre: "Revendeurs",
    rechercheLabel: "Recherche revendeurs",
    racine: { label: "Comptes revendeurs", href: "/revendeurs" },
    groupes: [
      {
        label: "Paiements",
        elements: [{ label: "Retraits", href: "/revendeurs/retraits" }],
      },
    ],
  },
  // Recruteurs & QR Commerces (espace qr-commerces repris de l'admin Daymond).
  "/recruteurs": {
    titre: "Recruteurs & QR",
    rechercheLabel: "Recherche recruteurs",
    racine: { label: "Tableau de bord", href: "/recruteurs" },
    groupes: [
      {
        label: "Terrain",
        elements: [
          { label: "Comptes recruteurs", href: "/recruteurs/comptes" },
          { label: "Activité & retraits", href: "/recruteurs/agents" },
          { label: "Commerces", href: "/recruteurs/commerces" },
        ],
      },
      {
        label: "Affiches QR",
        elements: [
          { label: "QR codes", href: "/recruteurs/codes" },
          { label: "Lots d'affiches", href: "/recruteurs/lots" },
          { label: "Templates", href: "/recruteurs/templates" },
        ],
      },
    ],
  },
  "/commerciaux": {
    titre: "Commerciaux",
    rechercheLabel: "Recherche commerciaux",
    racine: { label: "Tableau de bord", href: "/commerciaux" },
    groupes: [
      {
        label: "Gestion commerciaux",
        elements: [
          { label: "Liste des commerciaux", href: "/commerciaux/liste" },
          { label: "Performance & classements", href: "/commerciaux/performance" },
        ],
      },
      {
        label: "Paiements",
        elements: [{ label: "Retraits", href: "/commerciaux/retraits" }],
      },
      {
        label: "Outils",
        elements: [
          { label: "Réponses rapides", href: "/commerciaux/reponses-rapides" },
          { label: "Formations de vente", href: "/commerciaux/formations" },
          { label: "Contact du service", href: "/commerciaux/contact" },
        ],
      },
    ],
  },
  "/finance": {
    titre: "Comptabilité",
    rechercheLabel: "Recherche comptabilité",
    racine: { label: "Accueil", href: "/finance" },
    groupes: [
      {
        label: "Gestion",
        elements: [
          { label: "Investissements", href: "/finance/investissements" },
          { label: "Dépenses", href: "/finance/depenses" },
          { label: "À payer", href: "/finance/a-payer" },
          { label: "Objectifs", href: "/finance/objectifs" },
        ],
      },
      {
        label: "Résultat",
        elements: [
          { label: "Graphiques sur 12 mois", href: "/finance/analyse" },
          { label: "Compte de résultat", href: "/finance/resultat" },
          { label: "Bénéfice par vente", href: "/finance/ventes" },
        ],
      },
      {
        label: "Argent",
        elements: [
          { label: "Trésorerie", href: "/finance/tresorerie" },
          { label: "Dettes et créances", href: "/finance/engagements" },
          { label: "Commissions et retraits", href: "/finance/commissions" },
          { label: "Paiements fournisseurs", href: "/finance/fournisseurs" },
          { label: "Dettes fournisseurs du stock", href: "/finance/dettes-stock" },
        ],
      },
      {
        label: "Registres",
        elements: [{ label: "Journal des opérations", href: "/finance/journal" }],
      },
    ],
  },
};

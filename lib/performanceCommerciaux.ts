/**
 * Performance des commerciaux (GET /admin/commerciaux/performance) : types,
 * libellés et petits calculs d'affichage partagés par la page « Performance
 * & classements » et le tableau de bord Commerciaux.
 */

export type PeriodePerformance = "semaine" | "mois" | "mois_dernier" | "30j" | "trimestre" | "annee" | "tout";

export type StatutPerformance = "objectif_atteint" | "en_bonne_voie" | "performant" | "a_surveiller" | "sous_performance" | "inactif";

export type CategorieCommercialPerf = "interne" | "independant";

export type PointSerie = { label: string; valeur: number };

export type LignePerformance = {
  rang: number;
  user_id: number;
  nom: string;
  prenom: string | null;
  telephone: string | null;
  photo: string | null;
  statut_compte: string;
  en_ligne?: boolean;
  categorie_commercial: CategorieCommercialPerf | null;
  commandes_envoyees: number;
  ventes: number;
  livrees: number;
  annulees: number;
  en_attente: number;
  chiffre_affaires: number;
  panier_moyen: number;
  taux_conversion: number;
  taux_annulation: number;
  taux_livraison: number;
  produits_vendus: number;
  clients_servis: number;
  nouveaux_clients: number;
  commission: number;
  jours_actifs: number;
  derniere_activite: string | null;
  ventes_precedentes: number;
  ca_precedent: number;
  evolution_ca: number | null;
  score: number;
  statut_performance: StatutPerformance;
  objectif: {
    ventes: number | null;
    ca: number | null;
    ventes_mensuel: number | null;
    ca_mensuel: number | null;
    personnalise: boolean;
    progression: number | null;
    attendu_a_date: number;
  };
  tendance: PointSerie[];
};

export type ObjectifsCategorie = Record<CategorieCommercialPerf, { ventes: number; ca: number }>;

export type PerformanceCommerciaux = {
  periode: {
    cle: PeriodePerformance;
    debut: string;
    fin: string;
    precedent: [string, string] | null;
    jours: number;
    fraction_ecoulee: number;
    avec_objectifs: boolean;
  };
  equipe: {
    commerciaux: number;
    actifs: number;
    inactifs: number;
    ventes: number;
    commandes_envoyees: number;
    chiffre_affaires: number;
    ca_precedent: number;
    evolution_ca: number | null;
    ventes_precedentes: number;
    panier_moyen: number;
    taux_conversion: number;
    taux_annulation: number;
    commission: number;
    nouveaux_clients: number;
    produits_vendus: number;
    objectifs_atteints: number;
    avec_objectif: number;
    score_moyen: number;
  };
  series: { granularite: "jour" | "semaine" | "mois"; ca: PointSerie[]; ventes: PointSerie[] };
  objectifs_defaut: ObjectifsCategorie;
  classement: LignePerformance[];
};

export const PERIODES_PERFORMANCE: { id: PeriodePerformance; label: string }[] = [
  { id: "semaine", label: "Cette semaine" },
  { id: "mois", label: "Ce mois" },
  { id: "mois_dernier", label: "Mois dernier" },
  { id: "30j", label: "30 jours" },
  { id: "trimestre", label: "3 mois" },
  { id: "annee", label: "Cette année" },
  { id: "tout", label: "Depuis le début" },
];

export const STATUTS_PERFORMANCE: Record<StatutPerformance, { libelle: string; classe: string; point: string }> = {
  objectif_atteint: { libelle: "Objectif atteint", classe: "bg-emerald-100 text-emerald-700", point: "#10B981" },
  en_bonne_voie: { libelle: "En bonne voie", classe: "bg-sky-100 text-sky-700", point: "#0EA5E9" },
  performant: { libelle: "Performant", classe: "bg-emerald-100 text-emerald-700", point: "#10B981" },
  a_surveiller: { libelle: "À surveiller", classe: "bg-amber-100 text-amber-700", point: "#F59E0B" },
  sous_performance: { libelle: "Sous la performance", classe: "bg-rose-100 text-rose-700", point: "#F43F5E" },
  inactif: { libelle: "Inactif", classe: "bg-slate-200 text-slate-600", point: "#94A3B8" },
};

export const LIBELLE_CATEGORIE_PERF: Record<CategorieCommercialPerf, string> = { interne: "Interne", independant: "Indépendant" };

export function nomCommercial(l: Pick<LignePerformance, "prenom" | "nom">): string {
  return `${l.prenom ? `${l.prenom} ` : ""}${l.nom}`;
}

export function initiales(l: Pick<LignePerformance, "prenom" | "nom">): string {
  return `${(l.prenom ?? "").charAt(0)}${l.nom.charAt(0)}`.toUpperCase() || "?";
}

export function pourcentage(v: number, decimales = 0): string {
  return `${(v * 100).toLocaleString("fr-FR", { maximumFractionDigits: decimales, minimumFractionDigits: decimales })} %`;
}

/** 15 000 000 → « 15 M » ; 335 800 → « 335,8 k ». */
export function montantCompact(v: number): string {
  if (Math.abs(v) >= 1_000_000) return `${(v / 1_000_000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} M`;
  if (Math.abs(v) >= 1_000) return `${(v / 1_000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} k`;
  return v.toLocaleString("fr-FR");
}

/** « il y a 3 j », « aujourd'hui »… */
export function depuis(iso: string | null): string {
  if (!iso) return "Jamais";
  const jours = Math.floor((Date.now() - new Date(iso.replace(" ", "T")).getTime()) / 86_400_000);
  if (jours <= 0) return "Aujourd'hui";
  if (jours === 1) return "Hier";
  if (jours < 30) return `Il y a ${jours} j`;
  if (jours < 365) return `Il y a ${Math.floor(jours / 30)} mois`;
  return `Il y a ${Math.floor(jours / 365)} an(s)`;
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ComponentType, type SVGProps } from "react";
import { SECTIONS_SECONDAIRES, type GroupeSecondaire } from "@/lib/nav";
import { useAuth } from "@/context/AuthContext";
import { useDroitsStock, type DroitsStock, type PageStock } from "@/lib/stock";
import {
  BagIcon,
  ClockIcon,
  ReportsIcon,
  SendIcon,
  SettingsIcon,
  TransfertIcon,
  CashIcon,
  ChatIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ClientsIcon,
  DownloadIcon,
  FinanceIcon,
  FournisseursIcon,
  GiftIconOutline,
  GraduationCapIcon,
  HelpCircleIcon,
  HomeIcon,
  ImagePlaceholderIcon,
  MaintenanceServiceIcon,
  OperationsIcon,
  PhoneIcon,
  RecruteursIcon,
  SearchIcon,
  ShieldCheckIcon,
  TicketIcon,
  TrendUpIcon,
  TriangleAlerteIcon,
  UserAvatarIcon,
} from "./icons";

type Icone = ComponentType<SVGProps<SVGSVGElement>>;

// Une icône par type d'écran, d'après le dernier segment de l'adresse — la
// racine de chaque section (tableau de bord) garde la maison.
const ICONES_PAR_SEGMENT: Record<string, Icone> = {
  liste: ClientsIcon,
  import: DownloadIcon,
  consultation: SearchIcon,
  fidelite: GiftIconOutline,
  reclamations: TriangleAlerteIcon,
  privileges: TicketIcon,
  garantix: ShieldCheckIcon,
  contenu: GraduationCapIcon,
  formations: GraduationCapIcon,
  "declarations-panne": MaintenanceServiceIcon,
  maintenance: MaintenanceServiceIcon,
  techniciens: UserAvatarIcon,
  assistance: HelpCircleIcon,
  "aide-rapide": ChatIcon,
  "reponses-rapides": ChatIcon,
  produits: BagIcon,
  categories: OperationsIcon,
  performance: TrendUpIcon,
  retraits: CashIcon,
  contact: PhoneIcon,
  commandes: BagIcon,
  comptes: UserAvatarIcon,
  agents: TrendUpIcon,
  commerces: FournisseursIcon,
  codes: RecruteursIcon,
  lots: DownloadIcon,
  templates: ImagePlaceholderIcon,
  finance: FinanceIcon,
  resultat: TrendUpIcon,
  ventes: BagIcon,
  tresorerie: CashIcon,
  engagements: TriangleAlerteIcon,
  commissions: CashIcon,
  fournisseurs: FournisseursIcon,
  entrees: DownloadIcon,
  transferts: TransfertIcon,
  sorties: SendIcon,
  "sous-traitance": FournisseursIcon,
  declarations: TriangleAlerteIcon,
  marges: CashIcon,
  statistiques: ReportsIcon,
  journal: ClockIcon,
  parametres: SettingsIcon,
};

/** Clé d'icône : dernier segment de l'adresse, ou « racine » pour le tableau de bord d'une section. */
function segmentIcone(href: string): string {
  const segments = href.split("/").filter(Boolean);
  if (segments.length <= 1) return segments[0] === "finance" ? "finance" : "racine";
  if (segments[0] === "stock" && segments[1] === "produits") return "produits";
  return segments[segments.length - 1];
}

function IconeLien({ href, className }: { href: string; className: string }) {
  const segment = segmentIcone(href);
  if (segment in ICONES_PAR_SEGMENT) {
    const Composant = ICONES_PAR_SEGMENT[segment];
    return <Composant className={className} />;
  }
  return <HomeIcon className={className} />;
}

function trouverSection(pathname: string) {
  const racine = "/" + (pathname.split("/")[1] ?? "");
  return SECTIONS_SECONDAIRES[racine];
}

function estActif(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(href + "/");
}

function groupeContientPageActive(groupe: GroupeSecondaire, pathname: string) {
  return groupe.elements.some((element) => estActif(pathname, element.href));
}

// Module Stock : chaque lien n'apparaît que pour les rôles qui y ont droit ; compteur rouge des éléments en attente.
const PAGES_STOCK: Record<string, PageStock> = {
  "/stock": "tableau_de_bord",
  "/stock/notre-stock": "tableau_de_bord",
  "/stock/tableau-de-bord": "tableau_de_bord",
  "/stock/produits": "produits",
  "/stock/entrees": "entrees",
  "/stock/transferts": "transferts",
  "/stock/sorties": "sorties",
  "/stock/sous-traitance": "sous_traitance",
  "/stock/declarations": "declarations",
  "/stock/marges": "marges",
  "/stock/statistiques": "statistiques",
  "/stock/journal": "journal",
  "/stock/parametres": "parametres",
};

function compteurStock(href: string, droits: DroitsStock | null): number | undefined {
  if (!droits) return undefined;
  if (href === "/stock/entrees") return droits.compteurs.entrees;
  if (href === "/stock/transferts") return droits.compteurs.transferts;
  if (href === "/stock/declarations") return droits.compteurs.declarations;
  return undefined;
}

function LienSecondaire({ href, label, actif, badge }: { href: string; label: string; actif: boolean; badge?: number }) {
  return (
    <Link
      href={href}
      style={actif ? { clipPath: "polygon(0% 0%, 88% 0%, 100% 50%, 88% 100%, 0% 100%)" } : undefined}
      className={`flex items-center gap-3 rounded-l-full px-3 py-2.5 text-sm font-medium transition-colors ${
        actif ? "bg-gradient-brand-blue rounded-r-full pr-6 text-white shadow-sm" : "rounded-r-full text-brand-ink hover:bg-brand-line/50"
      }`}
    >
      <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${actif ? "bg-white/25" : "bg-blue-50"}`}>
        <IconeLien href={href} className={`h-4 w-4 ${actif ? "text-white" : "text-[color:var(--brand-blue-end)]"}`} />
      </span>
      <span className="flex-1">{label}</span>
      {badge ? <span className="rounded-full bg-red-500 px-2 py-0.5 text-[11px] font-bold text-white">{badge}</span> : null}
    </Link>
  );
}

export function SecondarySidebar() {
  const pathname = usePathname();
  const sectionBrute = trouverSection(pathname);
  const { token } = useAuth();
  const estStock = pathname === "/stock" || pathname.startsWith("/stock/");
  const droitsStock = useDroitsStock(estStock ? token : null);
  const section =
    estStock && sectionBrute
      ? {
          ...sectionBrute,
          groupes: sectionBrute.groupes
            .map((g) => ({ ...g, elements: g.elements.filter((e) => !droitsStock || droitsStock.pages.includes(PAGES_STOCK[e.href])) }))
            .filter((g) => g.elements.length > 0),
        }
      : sectionBrute;
  const [visible, setVisible] = useState(true);
  const [groupesOuverts, setGroupesOuverts] = useState<string[]>([]);

  // Réaffiche le panneau et ouvre le groupe de la page courante à chaque
  // changement de route (ajustement pendant le rendu, sans effet).
  const [routeVue, setRouteVue] = useState<string | null>(null);
  if (routeVue !== pathname) {
    setRouteVue(pathname);
    setVisible(true);
    if (section) {
      const groupeActif = section.groupes.find((g) => groupeContientPageActive(g, pathname));
      setGroupesOuverts(estStock ? section.groupes.map((g) => g.label) : groupeActif ? [groupeActif.label] : []);
    }
  }

  if (!section) return null;

  if (!visible) {
    return (
      <button
        type="button"
        onClick={() => setVisible(true)}
        aria-label="Afficher le panneau"
        className="flex h-10 w-6 shrink-0 items-center justify-center self-center rounded-r-full border border-l-0 border-brand-line bg-white text-brand-muted"
      >
        <ChevronLeftIcon className="h-4 w-4 rotate-180" />
      </button>
    );
  }

  function basculerGroupe(label: string) {
    setGroupesOuverts((precedent) => (precedent.includes(label) ? precedent.filter((g) => g !== label) : [...precedent, label]));
  }

  return (
    <div className="relative flex h-full w-[280px] shrink-0 flex-col border-r border-brand-line bg-white pb-14">
      <div className="relative">
        <div className="bg-gradient-brand-blue rounded-b-[1.75rem] px-6 py-6">
          <p className="text-lg font-extrabold text-white">{section.titre}</p>
        </div>
        <span
          className="absolute left-1/2 top-full h-0 w-0 -translate-x-1/2 border-x-[14px] border-x-transparent border-t-[14px]"
          style={{ borderTopColor: "var(--brand-blue-end)" }}
        />
      </div>

      <nav className="flex-1 overflow-y-auto px-4 pt-6">
        <LienSecondaire href={section.racine.href} label={section.racine.label} actif={pathname === section.racine.href} />

        <div className="mt-4 flex flex-col gap-3">
          {section.groupes.map((groupe) => {
            const ouvert = groupesOuverts.includes(groupe.label);

            return (
              <div key={groupe.label}>
                <button
                  type="button"
                  onClick={() => basculerGroupe(groupe.label)}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-bold uppercase tracking-wide text-brand-muted"
                >
                  {groupe.label}
                  <ChevronDownIcon className={`h-3.5 w-3.5 transition-transform ${ouvert ? "rotate-180" : ""}`} />
                </button>

                {ouvert ? (
                  <ul className="mt-1 flex flex-col gap-1">
                    {groupe.elements.map((element) => (
                      <li key={element.href}>
                        <LienSecondaire
                          href={element.href}
                          label={element.label}
                          actif={estActif(pathname, element.href)}
                          badge={estStock ? compteurStock(element.href, droitsStock) : undefined}
                        />
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            );
          })}
        </div>
      </nav>

      <button
        type="button"
        onClick={() => setVisible(false)}
        aria-label="Réduire le panneau"
        className="absolute bottom-4 left-1/2 flex h-9 w-9 -translate-x-1/2 items-center justify-center rounded-full bg-brand-ink text-white shadow-md"
      >
        <ChevronLeftIcon className="h-4 w-4" />
      </button>
    </div>
  );
}

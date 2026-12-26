"use client";

import "../comptabilite/cpt.css";
import "./stk.css";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { F, I as IC, Panneau, Trait } from "@/components/comptabilite/cpt";
import { ETIQUETTES, jourCourt, MOUVEMENTS, n, telLien, type Compteurs, type Evenement, type UniteLigne } from "@/lib/stock-gestion";

export { F, Trait };

const P = (d: ReactNode) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {d}
  </svg>
);

export const I = {
  ...IC,
  introduits: P(<path d="M12 4v10M8 10l4 4 4-4M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />),
  depot: P(<path d="M3 10l9-6 9 6v10H3zM8 20v-7h8v7" />),
  relais: P(<><path d="M12 21s7-6 7-11a7 7 0 0 0-14 0c0 5 7 11 7 11z" /><circle cx="12" cy="10" r="2.5" /></>),
  web: P(<><circle cx="12" cy="12" r="8.5" /><path d="M3.5 12h17M12 3.5c5 5 5 12 0 17M12 3.5c-5 5-5 12 0 17" /></>),
  vendu: P(<path d="M5 12l5 5 9-10" />),
  defaut: P(<path d="M12 4l9 16H3zM12 10v4M12 17v.1" />),
  echange: P(<path d="M4 9h14l-4-4M20 15H6l4 4" />),
  perte: P(<path d="M6 6l12 12M18 6L6 18" />),
  argent: P(<><rect x="3" y="6" width="18" height="13" rx="3" /><path d="M3 10h18M15 15h2" /></>),
  sac: P(<path d="M5 8h14l-1 12H6zM9 8V7a3 3 0 0 1 6 0v1" />),
  cube: P(<path d="M12 3l8 4v10l-8 4-8-4V7zM4 7l8 4 8-4M12 11v10" />),
  ecran: P(<><rect x="5" y="5" width="14" height="10" rx="2" /><path d="M3 19h18" /></>),
  scan: P(<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M8 9v6M12 9v6M16 9v6" />),
  fleche: P(<path d="M5 12h14M13 6l6 6-6 6" />),
};

export const ONGLETS_STOCK = [
  { href: "/stock", label: "Accueil", icone: I.maison },
  { href: "/stock/notre-stock", label: "Notre stock", icone: I.ecran },
];

/** Pages du module Stock déjà existantes, reliées depuis le menu « Plus ». */
const PAGES_MODULE = [
  { href: "/stock/entrees/nouvelle", label: "Ajouter du stock", aide: "Arrivage : fournisseur, prix, numéros de série" },
  { href: "/stock/produits/nouveau", label: "Créer un produit", aide: "Nouvelle fiche de produit" },
  { href: "/stock/entrees", label: "Entrées", aide: "Arrivages à valider et validés" },
  { href: "/stock/transferts", label: "Transferts", aide: "Envois vers les points relais" },
  { href: "/stock/sorties", label: "Sorties et retours", aide: "Commandes à préparer, livraisons, retours" },
  { href: "/stock/declarations", label: "Déclarations et inventaire", aide: "Casse, perte, vol, comptage" },
  { href: "/stock/tableau-de-bord", label: "Tableau de bord détaillé", aide: "Lieux, circuits et alertes" },
];

export function StkShell({ children, actions }: { children: ReactNode; actions?: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [menu, setMenu] = useState(false);
  const actif = (href: string) => (href === "/stock" ? pathname === "/stock" : pathname.startsWith(href) || (href === "/stock/notre-stock" && pathname.startsWith("/stock/produits/")));
  return (
    <div className="cpt stk">
      <div className="tete">
        <h1>
          Ordi&apos;Space <span>Stock</span>
        </h1>
        <nav className="seg" aria-label="Rubriques du stock">
          {ONGLETS_STOCK.map((o) => (
            <Link key={o.href} href={o.href} aria-current={actif(o.href) ? "page" : undefined}>
              {o.label}
            </Link>
          ))}
        </nav>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {actions}
          <button type="button" className="btn pri" onClick={() => setMenu(true)}>
            {I.plus} Ajouter
          </button>
        </div>
      </div>
      {children}

      <nav className="atab" aria-label="Menu du stock">
        <Link href="/stock" aria-current={actif("/stock") ? "page" : undefined}>
          {I.maison}
          Accueil
        </Link>
        <button type="button" onClick={() => setMenu(true)} aria-label="Ajouter">
          <span className="plusc">{I.plus}</span>
        </button>
        <Link href="/stock/notre-stock" aria-current={actif("/stock/notre-stock") ? "page" : undefined}>
          {I.ecran}
          Notre stock
        </Link>
      </nav>

      {menu ? (
        <Panneau titre="Ajouter ou aller à" onFermer={() => setMenu(false)}>
          <div className="menu">
            {PAGES_MODULE.map((a) => (
              <button key={a.href} type="button" onClick={() => { setMenu(false); router.push(a.href); }}>
                <span style={{ width: 22, color: "#1769e6" }}>{a.href.endsWith("nouvelle") || a.href.endsWith("nouveau") ? I.plus : I.droite}</span>
                <span>
                  {a.label}
                  <small>{a.aide}</small>
                </span>
              </button>
            ))}
          </div>
        </Panneau>
      ) : null}
    </div>
  );
}

// ------------------------------------------------------------- illustrations

/** Dessin d'appareil quand le produit n'a pas de photo (selon la catégorie). */
export function Dessin({ categorie }: { categorie?: string | null }) {
  const c = (categorie ?? "").toLowerCase();
  if (/souris/.test(c))
    return (
      <svg viewBox="0 0 320 220" aria-hidden="true">
        <ellipse cx="160" cy="200" rx="84" ry="12" fill="#041a3d" opacity=".2" />
        <rect x="106" y="20" width="108" height="178" rx="54" fill="#fff" stroke="#a9c8ee" strokeWidth="3" />
        <path d="M160 20v76M106 96h108" stroke="#7fa6dc" strokeWidth="3" />
        <rect x="151" y="46" width="18" height="36" rx="9" fill="#1769e6" />
      </svg>
    );
  if (/portable|ordinateur|laptop|pc|tablette/.test(c) || !c)
    return (
      <svg viewBox="0 0 320 220" aria-hidden="true">
        <ellipse cx="160" cy="200" rx="140" ry="13" fill="#041a3d" opacity=".2" />
        <rect x="52" y="16" width="216" height="144" rx="14" fill="#fff" stroke="#a9c8ee" strokeWidth="3" />
        <rect x="60" y="24" width="200" height="128" rx="8" fill="url(#stkEc)" />
        <path d="M60 118C104 78 136 140 178 100s58-34 82-46v90a8 8 0 0 1-8 8H68a8 8 0 0 1-8-8z" fill="#7ff3ff" opacity=".3" />
        <path d="M20 164h280c0 18-10 28-28 28H48c-18 0-28-10-28-28z" fill="#c7d8ef" />
        <path d="M128 164h64c0 7-4 10-10 10h-44c-6 0-10-3-10-10z" fill="#6f96cf" />
        <defs>
          <linearGradient id="stkEc" x1="0" y1="0" x2="1" y2="1">
            <stop stopColor="#0b2a8f" />
            <stop offset=".55" stopColor="#0a7be0" />
            <stop offset="1" stopColor="#5ff0ff" />
          </linearGradient>
        </defs>
      </svg>
    );
  return (
    <svg viewBox="0 0 320 220" aria-hidden="true">
      <ellipse cx="160" cy="202" rx="104" ry="12" fill="#041a3d" opacity=".2" />
      <path d="M160 22l92 42-92 44-92-44z" fill="#fff" />
      <path d="M68 64l92 44v92l-92-44z" fill="#1769e6" />
      <path d="M252 64l-92 44v92l92-44z" fill="#a9c8ee" />
      <path d="M112 43l92 43v30l18-9V77l-92-42z" fill="#5fd8ff" />
    </svg>
  );
}

export function Photo({ url, categorie, className = "ph" }: { url?: string | null; categorie?: string | null; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return url ? <img className={className} src={url} alt="" /> : <span className={className}><Dessin categorie={categorie} /></span>;
}

/** Illustration du héro « Stock général ». */
export function ArtStock() {
  const carte = (x: number, y: number, c: string) => (
    <g key={`${x}-${y}`}>
      <rect x={x} y={y} width="64" height="52" rx="8" fill="#fff" />
      <rect x={x + 8} y={y + 8} width="16" height="16" rx="5" fill={c} />
      <rect x={x + 8} y={y + 36} width="32" height="6" rx="3" fill="#b9cdea" />
    </g>
  );
  return (
    <svg viewBox="0 0 560 430" aria-hidden="true">
      <path d="M50 326v44c0 30 103 52 230 52s230-22 230-52v-44z" fill="#cfe4ff" opacity=".8" />
      <ellipse cx="280" cy="326" rx="230" ry="50" fill="#f4f9ff" stroke="#fff" strokeWidth="3" />
      <path d="M96 236C-6 262 20 330 190 322M470 190c92 12 84 78-22 104" fill="none" stroke="#ffae1a" strokeWidth="4" strokeLinecap="round" />
      <g transform="translate(150 44) skewY(-5)">
        <rect x="6" y="8" width="312" height="216" rx="20" fill="#6f7f9f" />
        <rect width="312" height="216" rx="20" fill="#0c1730" />
        <rect x="10" y="10" width="292" height="196" rx="12" fill="#f4f9ff" />
        <rect x="10" y="10" width="54" height="196" rx="12" fill="#1769e6" />
        <rect x="78" y="24" width="86" height="11" rx="5" fill="#0b2a6b" />
        {carte(78, 48, "#2b8df5")}
        {carte(152, 48, "#17b890")}
        {carte(226, 48, "#ffb020")}
        <rect x="78" y="112" width="212" height="80" rx="10" fill="#fff" />
        {["#2b8df5", "#7c5cf5", "#ffb020"].map((c, i) => (
          <g key={c}>
            <rect x="90" y={123 + i * 22} width="14" height="14" rx="4" fill={c} />
            <rect x="114" y={127 + i * 22} width="90" height="6" rx="3" fill="#b9cdea" />
            <rect x="250" y={127 + i * 22} width="28" height="6" rx="3" fill="#0b3fd4" />
          </g>
        ))}
      </g>
      <g transform="translate(104 88) rotate(-7)">
        <rect width="126" height="250" rx="27" fill="#c7d3e8" />
        <rect x="4" y="4" width="118" height="242" rx="24" fill="#0c1730" />
        <rect x="9" y="9" width="108" height="232" rx="20" fill="#f4f9ff" />
        <rect x="18" y="58" width="90" height="56" rx="12" fill="#1769e6" />
        <rect x="28" y="70" width="34" height="14" rx="5" fill="#fff" />
        <rect x="18" y="122" width="41" height="40" rx="8" fill="#fff" />
        <rect x="67" y="122" width="41" height="40" rx="8" fill="#fff" />
        <rect x="18" y="168" width="41" height="40" rx="8" fill="#fff" />
        <rect x="67" y="168" width="41" height="40" rx="8" fill="#fff" />
      </g>
      <g transform="translate(468 44) rotate(9)">
        <rect width="66" height="66" rx="19" fill="#1769e6" stroke="#fff" strokeWidth="2" />
        <path d="M18 35l10 10 20-23" fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  );
}

// --------------------------------------------------------------- chiffres

const TUILES: [string, keyof Compteurs, string, ReactNode][] = [
  ["Introduits", "introduits", "#1769e6", I.introduits],
  ["Au dépôt", "depot", "#0b84c9", I.depot],
  ["Chez les points relais", "relais", "#078a9c", I.relais],
  ["Au catalogue en ligne", "catalogue", "#6246ea", I.web],
  ["Vendus", "vendus", "#0a8a5f", I.vendu],
  ["Défectueux", "defectueux", "#d06a00", I.defaut],
  ["Échangés", "echanges", "#b23ac9", I.echange],
  ["Pertes", "pertes", "#d6284a", I.perte],
];

/** Les 8 quantités, la règle « Introduits = … » et les 4 cartes de l'argent. */
export function Bord({ c, voitArgent }: { c: Compteurs; voitArgent: boolean }) {
  const prixInconnu = voitArgent && c.prix_fournisseur === null;
  const M = (v: number | null | undefined) => (voitArgent ? F(v) : "Réservé");
  return (
    <>
      <div className="tu">
        {TUILES.map(([l, k, coul, ic]) => (
          <div key={k}>
            <i className="p" style={{ "--c": coul } as React.CSSProperties}>
              {ic}
            </i>
            <b className="num">{n(c[k] as number)}</b>
            <span>{l}</span>
          </div>
        ))}
      </div>
      <p className="regle">
        <span>
          <b>{n(c.introduits)}</b> introduits =
        </span>
        <span>{n(c.depot)} au dépôt</span>+<span>{n(c.relais)} chez les relais</span>+<span>{n(c.reserves)} réservés</span>
        {c.en_route ? <>+<span>{n(c.en_route)} en route</span></> : null}+<span>{n(c.vendus)} vendus</span>+<span>{n(c.defectueux)} défectueux</span>+
        <span>{n(c.pertes)} pertes</span>
        {c.restitues ? <>+<span>{n(c.restitues)} restitués</span></> : null}
        <span className={c.juste ? "ok" : "ko"}>{c.juste ? "✓ Le total tombe juste" : "✗ Écart à vérifier"}</span>
      </p>
      <p className="mut petit" style={{ marginTop: 6 }}>
        « Au catalogue en ligne » compte des unités du dépôt : elles sont déjà dans « Au dépôt », il ne faut pas additionner les deux.
        {c.chez_fournisseur ? ` En sous-traitance, ${n(c.chez_fournisseur)} article(s) restent chez le fournisseur et ne sont pas comptés.` : ""}
      </p>
      <div className="arg">
        {[
          ["Bénéfice généré", M(c.benefice), voitArgent ? `${F((c.benefice ?? 0) - (c.valeur_pertes ?? 0))} après pertes` : "Prix fournisseur réservé", "#0a8a5f", I.argent],
          ["Total des ventes", F(c.total_ventes), `${n(c.vendus)} vendus`, "#1769e6", I.sac],
          ["Coût du stock actuel", prixInconnu ? "À compléter" : M(c.cout_stock), voitArgent ? `${F(c.achete_total)} achetés au total` : "Prix fournisseur réservé", "#6246ea", I.cube],
          ["Valeur des pertes", c.pertes ? M(c.valeur_pertes) : F(0), `${n(c.pertes)} perdus`, "#d06a00", I.defaut],
        ].map(([l, v, d, coul, ic]) => (
          <div key={l as string} style={{ "--c": coul } as React.CSSProperties}>
            <i className="p">{ic}</i>
            <span className="t">{l}</span>
            <b>{v}</b>
            <span className="mut">{d}</span>
          </div>
        ))}
      </div>
      {voitArgent && c.ventes_sans_marge ? (
        <p className="note" style={{ marginTop: -14, marginBottom: 20 }}>
          {n(c.ventes_sans_marge)} vente(s) reprise(s) de l&apos;ancien circuit n&apos;ont pas de prix fournisseur connu : leur bénéfice n&apos;est pas compté.
        </p>
      ) : null}
    </>
  );
}

// ------------------------------------------------------------- historique

function Paire({ l, v }: { l: string; v: ReactNode }) {
  return v === null || v === undefined || v === "" ? null : (
    <div>
      <span>{l}</span>
      <b>{v}</b>
    </div>
  );
}

function LigneEvenement({ e, avecNom }: { e: Evenement; avecNom: boolean }) {
  const nom = e.produit ? (
    <Link className="np" href={`/stock/produits/${e.produit.id}`}>
      {e.produit.nom}
    </Link>
  ) : null;
  const mini = (
    <span className="mi">
      <Photo url={e.produit?.photo_url} className="" />
    </span>
  );
  if (e.genre === "mouvement") {
    const m = MOUVEMENTS[e.type] ?? { label: e.type };
    const lieu = e.de && e.vers ? `${e.de} → ${e.vers}` : e.de ?? e.vers;
    return (
      <article className="mv">
        {mini}
        <div className="mq">
          {avecNom ? nom : <b>{m.label}</b>}
          {e.motif ? <span className="mut petit">{e.motif}</span> : null}
        </div>
        <div className="mp">
          <Paire l="Date" v={jourCourt(e.date)} />
          <Paire l="Numéro de série" v={e.numero} />
          <Paire l="Lieu" v={lieu} />
          <Paire l="Par" v={e.fait_par} />
          <Paire l="Commande" v={e.commande_id ? <Link href={`/clients/commandes/${e.commande_id}`}>#{e.commande_id}</Link> : null} />
        </div>
        <div className="fin">{avecNom ? <span className={`tag ${m.ton ?? ""}`}>{m.label}</span> : null}</div>
      </article>
    );
  }
  return (
    <article className="mv">
      {mini}
      <div className="mq">
        {avecNom ? nom : null}
        <b>{e.client ?? (e.commande_id ? `Commande #${e.commande_id}` : "Client non renseigné")}</b>
        {e.telephone ? (
          <a className="tel" href={telLien(e.telephone)}>
            {e.telephone}
          </a>
        ) : null}
      </div>
      <div className="mp">
        <Paire l="Montant payé" v={e.montant !== null ? F(e.montant) : null} />
        <Paire l="Lieu de livraison" v={e.lieu} />
        <Paire l="Livré le" v={jourCourt(e.livre_le)} />
        {e.quantite > 1 ? <Paire l="Quantité" v={n(e.quantite)} /> : null}
        {!avecNom ? <Paire l="Vendu par" v={e.vendeur} /> : null}
        {!avecNom ? <Paire l="Numéro de série" v={e.numeros.join(", ")} /> : null}
        <Paire l="Commande" v={e.commande_id ? <Link href={`/clients/commandes/${e.commande_id}`}>#{e.commande_id}</Link> : null} />
      </div>
      <div className="fin">
        <span className="tag v">Vendu</span>
      </div>
    </article>
  );
}

export function Historique({ liste, avecNom, pas = 8 }: { liste: Evenement[]; avecNom: boolean; pas?: number }) {
  const [tout, setTout] = useState(false);
  return (
    <section className="carte">
      <header>
        <h3>Historique</h3>
      </header>
      {liste.length ? (tout ? liste : liste.slice(0, pas)).map((e, i) => <LigneEvenement key={`${e.genre}-${i}-${e.date}`} e={e} avecNom={avecNom} />) : <p className="mut">Aucun mouvement</p>}
      {liste.length > pas ? (
        <button type="button" className="btn mini" style={{ marginTop: 10 }} onClick={() => setTout(!tout)}>
          {tout ? "Réduire" : `Tout afficher (${n(liste.length)})`}
        </button>
      ) : null}
    </section>
  );
}

// ---------------------------------------------------------- numéros de série

export function LigneUnite({ u, photo, categorie, action }: { u: UniteLigne; photo?: string | null; categorie?: string | null; action?: ReactNode }) {
  const e = ETIQUETTES[u.etiquette] ?? ETIQUETTES.stock;
  return (
    <article className="mv">
      <span className="mi">
        <Photo url={photo} categorie={categorie} className="" />
      </span>
      <div className="mq">
        <span className="mut petit">Numéro de série</span>
        {u.numero ? <b>{u.numero}</b> : <b className="nr">À renseigner{u.nombre && u.nombre > 1 ? ` (${n(u.nombre)})` : ""}</b>}
      </div>
      <div className="mp">
        {u.etiquette === "vendu" ? (
          <>
            <Paire l="Client" v={u.client ?? (u.commande_id ? `Commande #${u.commande_id}` : "Non renseigné")} />
            <Paire l="Téléphone" v={u.telephone ? <a href={telLien(u.telephone)}>{u.telephone}</a> : null} />
            <Paire l="Vendu le" v={jourCourt(u.vendu_le)} />
          </>
        ) : (
          <>
            <Paire l="Enregistré le" v={jourCourt(u.enregistre_le)} />
            <Paire l={u.etiquette === "relais" ? "Point relais" : "Lieu"} v={u.lieu} />
            {u.etiquette === "stock" ? <Paire l="Catalogue" v={u.publie ? "En ligne" : "Hors ligne"} /> : null}
          </>
        )}
      </div>
      <div className="fin">
        <span className={`tag ${e.ton}`}>{e.label}</span>
        {action}
      </div>
    </article>
  );
}

"use client";

import "./cpt.css";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { fcfa } from "@/lib/stock";
import { ECHELLES, decaler, libelle, type PeriodeSaisie } from "@/lib/compta-saisies";


export const F = (v: number | null | undefined) => fcfa(Math.round(v ?? 0) || 0) ?? "0 FCFA";
export const signe = (v: number) => (v < 0 ? `− ${F(-v)}` : F(v));

// ------------------------------------------------------------------ icônes
const P = (d: ReactNode) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {d}
  </svg>
);
export const I = {
  maison: P(<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />),
  wal: P(<><rect x="3" y="6" width="18" height="14" rx="3" /><path d="M16 13h2M3 10h18M7 6V4h10v2" /></>),
  rec: P(<><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" /><path d="M9 8h6M9 12h6" /></>),
  cal: P(<><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M3 10h18M8 3v4M16 3v4" /></>),
  cible: P(<><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /></>),
  box: P(<><path d="M3 7l9-4 9 4-9 4z" /><path d="M3 7v10l9 4 9-4V7M12 11v10" /></>),
  cad: P(<><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></>),
  ok: P(<><circle cx="12" cy="12" r="9" /><path d="M8 12l3 3 5-6" /></>),
  hist: P(<><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5M12 7v5l3 2" /></>),
  plus: P(<path d="M12 5v14M5 12h14" />),
  points: P(<><circle cx="5" cy="12" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="19" cy="12" r="1.5" /></>),
  graph: P(<path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />),
  gauche: P(<path d="M15 6l-6 6 6 6" />),
  droite: P(<path d="M9 6l6 6-6 6" />),
  main: P(<><path d="M7 11V5a2 2 0 0 1 4 0v5" /><path d="M11 10V4a2 2 0 0 1 4 0v6M15 10V6a2 2 0 0 1 4 0v8a7 7 0 0 1-7 7h-1a7 7 0 0 1-6-3.4L3 14a2 2 0 0 1 3.4-2" /></>),
};

export const ONGLETS = [
  { href: "/finance", label: "Accueil", icone: I.maison },
  { href: "/finance/investissements", label: "Investissements", icone: I.box },
  { href: "/finance/depenses", label: "Dépenses", icone: I.rec },
  { href: "/finance/a-payer", label: "À payer", icone: I.wal },
  { href: "/finance/objectifs", label: "Objectifs", icone: I.cible },
];

export const AJOUTS = [
  { cle: "depense", href: "/finance/depenses?ajout=depense", label: "Noter une dépense", aide: "Type, auteur, date et montant ; reçu facultatif", icone: I.rec },
  { cle: "charge", href: "/finance/depenses?vue=fixes&ajout=charge", label: "Ajouter une charge fixe", aide: "Salaire, loyer, abonnement… payée chaque mois", icone: I.cal },
  { cle: "dette", href: "/finance/a-payer?ajout=dette", label: "Ajouter une somme à payer", aide: "Une somme qu'on doit encore payer", icone: I.wal },
  { cle: "investissement", href: "/finance/investissements?ajout=investissement", label: "Ajouter un investissement", aide: "Produits, sacs, cartons ou autre chose", icone: I.box },
  { cle: "objectif", href: "/finance/objectifs?ajout=objectif", label: "Ajouter un objectif", aide: "Vendre ou gagner, découpé en semaines", icone: I.cible },
  { cle: "verifier", href: "/finance?vue=comptes&ajout=verifier", label: "Vérifier mon argent", aide: "Écrire l'argent compté sur chaque compte", icone: I.ok },
  { cle: "securiser", href: "/finance?ajout=securiser", label: "Sécuriser un montant", aide: "De l'argent auquel on ne touche pas", icone: I.cad },
];

/** Paramètre ?ajout= : ouvre directement un formulaire (menu Ajouter, bouton +). */
export function useAjout(cle: string): [boolean, (v: boolean) => void] {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const demande = params.get("ajout") === cle;
  const [ouvert, setOuvert] = useState(false);
  return [
    ouvert || demande,
    (v: boolean) => {
      setOuvert(v);
      if (!v && demande) {
        const p = new URLSearchParams(params.toString());
        p.delete("ajout");
        router.replace(`${pathname}${p.size ? `?${p}` : ""}`, { scroll: false });
      }
    },
  ];
}

export function CptShell({ titre, sous, actions, children }: { titre: ReactNode; sous?: ReactNode; actions?: ReactNode; children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [menu, setMenu] = useState(false);
  const actif = (href: string) => (href === "/finance" ? pathname === "/finance" : pathname.startsWith(href));
  return (
    <div className="cpt">
      <div className="tete">
        <div>
          <h1>
            Ordi&apos;Space <span>Comptabilité</span>
          </h1>
          {sous ? <p className="mut petit">{sous}</p> : null}
        </div>
        <nav className="seg" aria-label="Comptabilité">
          {ONGLETS.map((o) => (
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
      {titre ? <h2 style={{ marginBottom: 6 }}>{titre}</h2> : null}
      {children}

      <nav className="atab" aria-label="Menu de la comptabilité">
        {[ONGLETS[0], ONGLETS[2]].map((o) => (
          <Link key={o.href} href={o.href} aria-current={actif(o.href) ? "page" : undefined}>
            {o.icone}
            {o.label}
          </Link>
        ))}
        <button type="button" onClick={() => setMenu(true)} aria-label="Ajouter">
          <span className="plusc">{I.plus}</span>
        </button>
        <Link href={ONGLETS[3].href} aria-current={actif(ONGLETS[3].href) ? "page" : undefined}>
          {ONGLETS[3].icone}
          {ONGLETS[3].label}
        </Link>
        <button type="button" onClick={() => setMenu(true)}>
          {I.points}
          Plus
        </button>
      </nav>

      {menu ? (
        <Panneau titre="Ajouter" onFermer={() => setMenu(false)}>
          <div className="menu">
            {AJOUTS.map((a) => (
              <button
                key={a.cle}
                type="button"
                onClick={() => {
                  setMenu(false);
                  router.push(a.href);
                }}
              >
                <span style={{ width: 22, color: "#1769e6" }}>{a.icone}</span>
                <span>
                  {a.label}
                  <small>{a.aide}</small>
                </span>
              </button>
            ))}
            {[ONGLETS[1], ONGLETS[4]].map((o) => (
              <button key={o.href} type="button" onClick={() => { setMenu(false); router.push(o.href); }}>
                <span style={{ width: 22, color: "#4a6286" }}>{o.icone}</span>
                <span>
                  Aller à : {o.label}
                </span>
              </button>
            ))}
          </div>
        </Panneau>
      ) : null}
    </div>
  );
}

/** Formulaire ou menu : fenêtre au centre (web), panneau qui monte du bas (téléphone). */
export function Panneau({ titre, aide, onFermer, children }: { titre: string; aide?: ReactNode; onFermer: () => void; children: ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onFermer();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onFermer]);
  return (
    <div className="cpt-fond" onMouseDown={(e) => e.target === e.currentTarget && onFermer()}>
      <div className="cpt-dlg" role="dialog" aria-modal="true" aria-label={titre}>
        <div className="poignee" />
        <h3>{titre}</h3>
        {aide ? <p className="mut">{aide}</p> : null}
        {children}
      </div>
    </div>
  );
}

/** Formulaire standard d'un panneau : gère l'envoi, l'erreur et le bouton. */
export function Formulaire({ onEnvoyer, libelleOk = "Enregistrer", onAnnuler, children }: { onEnvoyer: () => Promise<void>; libelleOk?: string; onAnnuler: () => void; children: ReactNode }) {
  const [envoi, setEnvoi] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function soumettre(e: FormEvent) {
    e.preventDefault();
    setEnvoi(true);
    setErr(null);
    try {
      await onEnvoyer();
    } catch (x) {
      setErr(x instanceof Error ? x.message : "L'enregistrement a échoué.");
    } finally {
      setEnvoi(false);
    }
  }
  return (
    <form onSubmit={soumettre}>
      {children}
      {err ? <p className="err">{err}</p> : null}
      <div className="pied">
        <button type="button" className="btn" onClick={onAnnuler}>
          Annuler
        </button>
        <button type="submit" className="btn pri" disabled={envoi}>
          {envoi ? "Enregistrement…" : libelleOk}
        </button>
      </div>
    </form>
  );
}

export function BarrePeriode({ p, onChange, echelles = ECHELLES.map((e) => e.id) }: { p: PeriodeSaisie; onChange: (p: PeriodeSaisie) => void; echelles?: string[] }) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", margin: "14px 0 4px" }}>
      <div className="seg" role="group" aria-label="Période">
        {ECHELLES.filter((e) => echelles.includes(e.id)).map((e) => (
          <button key={e.id} type="button" aria-pressed={p.echelle === e.id} onClick={() => onChange({ ...p, echelle: e.id })}>
            {e.label}
          </button>
        ))}
      </div>
      {p.echelle !== "tout" ? (
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <button type="button" className="btn mini" aria-label="Période précédente" onClick={() => onChange(decaler(p, -1))}>
            <span style={{ width: 16, display: "grid" }}>{I.gauche}</span>
          </button>
          <b style={{ fontFamily: "var(--f-sora)", fontSize: 14, textTransform: "capitalize" }}>{libelle(p)}</b>
          <button type="button" className="btn mini" aria-label="Période suivante" onClick={() => onChange(decaler(p, 1))}>
            <span style={{ width: 16, display: "grid" }}>{I.droite}</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}

export function Tuile({ icone, couleur, label, valeur, aide, href, plein }: { icone: ReactNode; couleur?: string; label: string; valeur: ReactNode; aide?: ReactNode; href?: string; plein?: string }) {
  const style = { "--c": couleur, ...(plein ? { "--g": plein } : {}) } as React.CSSProperties;
  const corps = (
    <>
      <i className="ico" style={plein ? { background: "rgb(255 255 255 / .2)", color: "#fff" } : undefined}>
        {icone}
      </i>
      <span>{label}</span>
      <b>{valeur}</b>
      {aide ? <small>{aide}</small> : null}
    </>
  );
  return href ? (
    <Link href={href} className={`tuile${plein ? " plein" : ""}`} style={style}>
      {corps}
    </Link>
  ) : (
    <div className={`tuile${plein ? " plein" : ""}`} style={style}>
      {corps}
    </div>
  );
}

export function Chargement({ erreur }: { erreur?: string | null }) {
  return erreur ? <p className="erreur" style={{ marginTop: 18 }}>{erreur}</p> : <p className="mut" style={{ marginTop: 18 }}>Chargement…</p>;
}

/** Illustration du portefeuille (héro de l'accueil). */
export function ArtPortefeuille() {
  return (
    <svg viewBox="0 0 360 240" aria-hidden="true">
      <ellipse cx="180" cy="200" rx="140" ry="26" fill="#cfe4ff" />
      <ellipse cx="180" cy="196" rx="150" ry="34" fill="none" stroke="#ffae1a" strokeWidth="3" strokeDasharray="2 10" strokeLinecap="round" />
      <rect x="120" y="46" width="120" height="70" rx="12" fill="#0a8a5f" transform="rotate(-8 180 80)" />
      <rect x="138" y="40" width="120" height="70" rx="12" fill="#1769e6" transform="rotate(6 200 76)" />
      <rect x="92" y="78" width="176" height="116" rx="26" fill="url(#cptg)" />
      <rect x="92" y="78" width="176" height="116" rx="26" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="2" strokeDasharray="5 6" />
      <rect x="214" y="118" width="70" height="38" rx="19" fill="#fff" />
      <circle cx="236" cy="137" r="8" fill="#ffae1a" />
      <g fill="#ffc53d" stroke="#e59a00" strokeWidth="2">
        <ellipse cx="300" cy="186" rx="22" ry="8" />
        <ellipse cx="300" cy="176" rx="22" ry="8" />
        <ellipse cx="300" cy="166" rx="22" ry="8" />
        <ellipse cx="66" cy="190" rx="20" ry="7" />
        <ellipse cx="66" cy="181" rx="20" ry="7" />
      </g>
      <rect x="290" y="34" width="38" height="38" rx="11" fill="#1769e6" />
      <path d="M300 53l6 6 12-13" stroke="#fff" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="34" y="70" width="34" height="34" rx="10" fill="#fff" stroke="#cfe4ff" />
      <path d="M43 82l8-4 8 4-8 4zM43 82v9l8 4 8-4v-9" stroke="#1769e6" strokeWidth="2" fill="none" />
      <defs>
        <linearGradient id="cptg" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#2b8df5" />
          <stop offset="1" stopColor="#0b3fd4" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export function Trait() {
  return (
    <svg className="trait" viewBox="0 0 150 10" aria-hidden="true">
      <path d="M2 7 Q 75 1 148 5" stroke="#ffae1a" strokeWidth="3.5" fill="none" strokeLinecap="round" />
    </svg>
  );
}

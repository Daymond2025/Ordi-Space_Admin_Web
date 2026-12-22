"use client";

import { useState, type ReactNode } from "react";
import { fcfa } from "@/lib/stock";
import { PERIODES, libellePeriode, type FiltresCompta } from "@/lib/compta";

// Deux teintes validées (contraste ≥ 3:1, séparation daltonisme ΔE > 27) :
// bleu = entrées / gains, orange = sorties / pertes.
export const BLEU = "#257de0";
export const ORANGE = "#d0631c";
const GRILLE = "#e8eaee";
const TEXTE_SEC = "#6b7280";

const court = (v: number) =>
  Math.abs(v) >= 1e6 ? `${(v / 1e6).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} M` : Math.abs(v) >= 1e3 ? `${Math.round(v / 1e3)} k` : String(Math.round(v));

function graduations(min: number, max: number): number[] {
  const etendue = Math.max(max, 0) - Math.min(min, 0);
  if (etendue <= 0) return [0];
  const brut = etendue / 4;
  const p = 10 ** Math.floor(Math.log10(brut));
  const pas = [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= brut) ?? brut;
  const bas = Math.floor(Math.min(min, 0) / pas) * pas;
  const haut = Math.ceil(Math.max(max, 0) / pas) * pas;
  const t: number[] = [];
  for (let v = bas; v <= haut + pas / 2; v += pas) t.push(Math.round(v));
  return t;
}

/** Montant signé : « + 12 000 FCFA » / « − 5 000 FCFA ». */
export function MontantSigne({ v, signe, className = "" }: { v: number; signe?: "+" | "−"; className?: string }) {
  const s = signe ?? (v < 0 ? "−" : "");
  return <span className={`whitespace-nowrap ${className}`}>{s ? `${s} ` : ""}{fcfa(Math.abs(v))}</span>;
}

/** Évolution par rapport à la période précédente. */
export function Variation({ v, inverse = false }: { v: number | null; inverse?: boolean }) {
  if (v === null) return <span className="text-brand-muted">pas de comparaison</span>;
  const bon = inverse ? v <= 0 : v >= 0;
  return (
    <span className={bon ? "font-semibold text-emerald-700" : "font-semibold text-red-600"}>
      {v > 0 ? "▲" : v < 0 ? "▼" : "="} {Math.abs(v).toLocaleString("fr-FR")} %
    </span>
  );
}

export function Note({ ton = "bleu", children }: { ton?: "bleu" | "orange"; children: ReactNode }) {
  const c = ton === "orange" ? "border-amber-200 bg-amber-50 text-amber-800" : "border-blue-200 bg-blue-50 text-blue-800";
  return <div className={`rounded-xl border px-4 py-3 text-sm ${c}`}>{children}</div>;
}

/** Choix de la période (mémorisé pour toutes les pages de la comptabilité). */
export function BarrePeriode({ filtres, onChange, children }: { filtres: FiltresCompta; onChange: (f: Partial<FiltresCompta>) => void; children?: ReactNode }) {
  const sel = "rounded-xl border border-brand-line bg-white px-3 py-2 text-sm text-brand-ink";
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-brand-line bg-white p-3 print:hidden">
      <select className={sel} value={filtres.periode} onChange={(e) => onChange({ periode: e.target.value })} aria-label="Période">
        {PERIODES.map((p) => (
          <option key={p.id} value={p.id}>{p.label}</option>
        ))}
      </select>
      {filtres.periode === "perso" ? (
        <>
          <input type="date" className={sel} value={filtres.date_debut} onChange={(e) => onChange({ date_debut: e.target.value })} aria-label="Du" />
          <input type="date" className={sel} value={filtres.date_fin} onChange={(e) => onChange({ date_fin: e.target.value })} aria-label="Au" />
        </>
      ) : (
        <span className="text-xs text-brand-muted">{libellePeriode(filtres.date_debut, filtres.date_fin)}</span>
      )}
      {children}
    </div>
  );
}

function InfoBulle({ gauche, children }: { gauche: number; children: ReactNode }) {
  return (
    <div
      className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 whitespace-nowrap rounded-lg border border-brand-line bg-white px-2.5 py-1.5 text-xs text-brand-ink shadow-md"
      style={{ left: `${Math.min(85, Math.max(15, gauche))}%` }}
    >
      {children}
    </div>
  );
}

/** Chemin d'une barre ancrée sur la ligne de base, extrémité arrondie (4px) côté donnée. */
function barre(x: number, larg: number, base: number, sommet: number): string {
  const h = Math.abs(base - sommet);
  if (h < 0.5) return "";
  const r = Math.min(4, larg / 2, h);
  if (sommet < base) {
    return `M${x},${base} V${sommet + r} Q${x},${sommet} ${x + r},${sommet} H${x + larg - r} Q${x + larg},${sommet} ${x + larg},${sommet + r} V${base} Z`;
  }
  return `M${x},${base} V${sommet - r} Q${x},${sommet} ${x + r},${sommet} H${x + larg - r} Q${x + larg},${sommet} ${x + larg},${sommet - r} V${base} Z`;
}

type PointSigne = { x: string; y: number; info?: ReactNode };

/** Barres pouvant être négatives (bénéfice) : gain en bleu au-dessus de zéro, perte en orange en dessous. */
export function BarresSignees({ points, hauteur = 230, libelle }: { points: PointSigne[]; hauteur?: number; libelle: string }) {
  const [actif, setActif] = useState<number | null>(null);
  if (points.length === 0) return <p className="py-8 text-center text-sm text-brand-muted">Aucune donnée sur la période.</p>;
  const L = 640, H = hauteur, mg = 48, mb = 24, mh = 12;
  const ticks = graduations(Math.min(...points.map((p) => p.y)), Math.max(...points.map((p) => p.y)));
  const min = ticks[0], max = ticks[ticks.length - 1] || 1;
  const y = (v: number) => mh + ((max - v) / (max - min || 1)) * (H - mh - mb);
  const pas = (L - mg - 8) / points.length;
  const larg = Math.max(3, Math.min(30, pas - 6));
  const zero = y(0);
  const pasEtiquette = Math.ceil(points.length / 12);
  const aPerte = points.some((p) => p.y < 0);

  return (
    <div>
      <div className="relative" onMouseLeave={() => setActif(null)}>
        <svg viewBox={`0 0 ${L} ${H}`} className="w-full" role="img" aria-label={libelle}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={mg} x2={L - 8} y1={y(t)} y2={y(t)} stroke={t === 0 ? "#9ca3af" : GRILLE} />
              <text x={mg - 6} y={y(t) + 4} textAnchor="end" fontSize="11" fill={TEXTE_SEC}>{court(t)}</text>
            </g>
          ))}
          {points.map((p, i) => {
            const x = mg + pas * i + (pas - larg) / 2;
            return (
              <g key={p.x}>
                <path d={barre(x, larg, zero, y(p.y))} fill={p.y < 0 ? ORANGE : BLEU} opacity={actif === null || actif === i ? 1 : 0.45} />
                {i % pasEtiquette === 0 ? <text x={x + larg / 2} y={H - 6} textAnchor="middle" fontSize="11" fill={TEXTE_SEC}>{p.x}</text> : null}
                <rect x={mg + pas * i} y={0} width={pas} height={H} fill="transparent" onMouseEnter={() => setActif(i)} />
              </g>
            );
          })}
        </svg>
        {actif !== null ? (
          <InfoBulle gauche={((mg + pas * actif + pas / 2) / L) * 100}>
            <span className="block text-brand-muted">{points[actif].x}</span>
            <span className="font-bold">{points[actif].y < 0 ? "Perte : " : ""}<MontantSigne v={points[actif].y} /></span>
            {points[actif].info}
          </InfoBulle>
        ) : null}
      </div>
      <div className="mt-2 flex flex-wrap gap-4 text-xs text-brand-muted">
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: BLEU }} /> Bénéfice</span>
        {aPerte ? <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: ORANGE }} /> Perte</span> : null}
      </div>
    </div>
  );
}

/** Deux séries côte à côte : entrées (bleu) et sorties (orange) d'argent. */
export function BarresEntreesSorties({ points, hauteur = 230 }: { points: { x: string; entrees: number; sorties: number }[]; hauteur?: number }) {
  const [actif, setActif] = useState<number | null>(null);
  if (points.length === 0) return <p className="py-8 text-center text-sm text-brand-muted">Aucun mouvement sur la période.</p>;
  const L = 640, H = hauteur, mg = 48, mb = 24, mh = 12;
  const ticks = graduations(0, Math.max(...points.flatMap((p) => [p.entrees, p.sorties])));
  const max = ticks[ticks.length - 1] || 1;
  const y = (v: number) => mh + (1 - v / max) * (H - mh - mb);
  const pas = (L - mg - 8) / points.length;
  const larg = Math.max(2, Math.min(16, (pas - 6) / 2));
  const pasEtiquette = Math.ceil(points.length / 12);

  return (
    <div>
      <div className="mb-2 flex flex-wrap gap-4 text-xs text-brand-muted">
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: BLEU }} /> Entrées d’argent</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: ORANGE }} /> Sorties d’argent</span>
      </div>
      <div className="relative" onMouseLeave={() => setActif(null)}>
        <svg viewBox={`0 0 ${L} ${H}`} className="w-full" role="img" aria-label="Entrées et sorties d’argent">
          {ticks.map((t) => (
            <g key={t}>
              <line x1={mg} x2={L - 8} y1={y(t)} y2={y(t)} stroke={GRILLE} />
              <text x={mg - 6} y={y(t) + 4} textAnchor="end" fontSize="11" fill={TEXTE_SEC}>{court(t)}</text>
            </g>
          ))}
          {points.map((p, i) => {
            const centre = mg + pas * i + pas / 2;
            const op = actif === null || actif === i ? 1 : 0.45;
            return (
              <g key={p.x}>
                {/* 2px d'espace entre les deux barres d'un même groupe. */}
                <path d={barre(centre - larg - 1, larg, y(0), y(p.entrees))} fill={BLEU} opacity={op} />
                <path d={barre(centre + 1, larg, y(0), y(p.sorties))} fill={ORANGE} opacity={op} />
                {i % pasEtiquette === 0 ? <text x={centre} y={H - 6} textAnchor="middle" fontSize="11" fill={TEXTE_SEC}>{p.x}</text> : null}
                <rect x={mg + pas * i} y={0} width={pas} height={H} fill="transparent" onMouseEnter={() => setActif(i)} />
              </g>
            );
          })}
        </svg>
        {actif !== null ? (
          <InfoBulle gauche={((mg + pas * actif + pas / 2) / L) * 100}>
            <span className="block text-brand-muted">{points[actif].x}</span>
            <span className="block">Entrées : <b>{fcfa(points[actif].entrees)}</b></span>
            <span className="block">Sorties : <b>{fcfa(points[actif].sorties)}</b></span>
            <span className="block">Solde : <b><MontantSigne v={points[actif].entrees - points[actif].sorties} /></b></span>
          </InfoBulle>
        ) : null}
      </div>
    </div>
  );
}

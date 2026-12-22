"use client";

import { useState, type ReactNode } from "react";

/**
 * Graphiques du module stock, en SVG sans dépendance.
 * Une seule série par graphique → une seule teinte (bleu), pas de légende ;
 * axes et grille discrets ; info-bulle au survol (zones de survol plus larges que les marques).
 */
const SERIE = "#257de0";
const GRILLE = "#e8eaee";
const TEXTE_SEC = "#6b7280";

function graduations(max: number): number[] {
  if (max <= 0) return [0];
  const brut = max / 4;
  const p = 10 ** Math.floor(Math.log10(brut));
  const pas = [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= brut) ?? brut;
  return Array.from({ length: Math.ceil(max / pas) + 1 }, (_, i) => i * pas);
}

const court = (v: number) => (Math.abs(v) >= 1e6 ? `${(v / 1e6).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} M` : Math.abs(v) >= 1e3 ? `${Math.round(v / 1e3)} k` : String(Math.round(v)));

type Point = { x: string; y: number; info?: ReactNode };

function InfoBulle({ gauche, children }: { gauche: number; children: ReactNode }) {
  return (
    <div
      className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 whitespace-nowrap rounded-lg border border-brand-line bg-white px-2.5 py-1.5 text-xs text-brand-ink shadow-md"
      style={{ left: `${Math.min(88, Math.max(12, gauche))}%` }}
    >
      {children}
    </div>
  );
}

/** Courbe (évolution dans le temps). */
export function Courbe({ points, hauteur = 220, format }: { points: Point[]; hauteur?: number; format: (v: number) => string }) {
  const [actif, setActif] = useState<number | null>(null);
  if (points.length < 2) return <p className="py-8 text-center text-sm text-brand-muted">Pas assez de données pour tracer la courbe.</p>;
  const L = 640, H = hauteur, mg = 44, mb = 24, mh = 12;
  const ticks = graduations(Math.max(...points.map((p) => p.y)));
  const max = ticks[ticks.length - 1] || 1;
  const x = (i: number) => mg + (i / (points.length - 1)) * (L - mg - 8);
  const y = (v: number) => mh + (1 - v / max) * (H - mh - mb);
  const chemin = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.y).toFixed(1)}`).join(" ");
  const pasEtiquette = Math.ceil(points.length / 6);

  return (
    <div className="relative" onMouseLeave={() => setActif(null)}>
      <svg viewBox={`0 0 ${L} ${H}`} className="w-full" role="img" aria-label="Courbe">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={mg} x2={L - 8} y1={y(t)} y2={y(t)} stroke={GRILLE} />
            <text x={mg - 6} y={y(t) + 4} textAnchor="end" fontSize="11" fill={TEXTE_SEC}>{court(t)}</text>
          </g>
        ))}
        {points.map((p, i) => (i % pasEtiquette === 0 ? <text key={p.x} x={x(i)} y={H - 6} textAnchor="middle" fontSize="11" fill={TEXTE_SEC}>{p.x}</text> : null))}
        <path d={chemin} fill="none" stroke={SERIE} strokeWidth={2} strokeLinejoin="round" />
        {actif !== null ? (
          <>
            <line x1={x(actif)} x2={x(actif)} y1={mh} y2={H - mb} stroke={TEXTE_SEC} strokeDasharray="3 3" />
            <circle cx={x(actif)} cy={y(points[actif].y)} r={5} fill={SERIE} stroke="#fff" strokeWidth={2} />
          </>
        ) : null}
        {points.map((p, i) => (
          <rect key={p.x} x={x(i) - (L - mg) / points.length / 2} y={0} width={(L - mg) / points.length} height={H} fill="transparent" onMouseEnter={() => setActif(i)} />
        ))}
      </svg>
      {actif !== null ? (
        <InfoBulle gauche={(x(actif) / L) * 100}>
          <span className="block text-brand-muted">{points[actif].x}</span>
          <span className="font-bold">{format(points[actif].y)}</span>
          {points[actif].info}
        </InfoBulle>
      ) : null}
    </div>
  );
}

/** Barres verticales (quantités par jour / semaine). */
export function Barres({ points, hauteur = 220, format }: { points: Point[]; hauteur?: number; format: (v: number) => string }) {
  const [actif, setActif] = useState<number | null>(null);
  if (points.length === 0) return <p className="py-8 text-center text-sm text-brand-muted">Aucune vente sur la période.</p>;
  const L = 640, H = hauteur, mg = 36, mb = 24, mh = 12;
  const ticks = graduations(Math.max(...points.map((p) => p.y)));
  const max = ticks[ticks.length - 1] || 1;
  const pas = (L - mg - 8) / points.length;
  const larg = Math.max(2, Math.min(28, pas - 2));
  const y = (v: number) => mh + (1 - v / max) * (H - mh - mb);
  const pasEtiquette = Math.ceil(points.length / 8);

  return (
    <div className="relative" onMouseLeave={() => setActif(null)}>
      <svg viewBox={`0 0 ${L} ${H}`} className="w-full" role="img" aria-label="Diagramme en barres">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={mg} x2={L - 8} y1={y(t)} y2={y(t)} stroke={GRILLE} />
            <text x={mg - 6} y={y(t) + 4} textAnchor="end" fontSize="11" fill={TEXTE_SEC}>{court(t)}</text>
          </g>
        ))}
        {points.map((p, i) => {
          const cx = mg + pas * i + pas / 2;
          const h = Math.max(0, H - mb - y(p.y));
          const r = Math.min(4, larg / 2, h);
          // Barre ancrée sur la ligne de base, extrémité de donnée arrondie (4px).
          const d = `M${cx - larg / 2},${H - mb} V${H - mb - h + r} Q${cx - larg / 2},${H - mb - h} ${cx - larg / 2 + r},${H - mb - h} H${cx + larg / 2 - r} Q${cx + larg / 2},${H - mb - h} ${cx + larg / 2},${H - mb - h + r} V${H - mb} Z`;
          return (
            <g key={p.x}>
              {h > 0 ? <path d={d} fill={SERIE} opacity={actif === null || actif === i ? 1 : 0.45} /> : null}
              {i % pasEtiquette === 0 ? <text x={cx} y={H - 6} textAnchor="middle" fontSize="11" fill={TEXTE_SEC}>{p.x}</text> : null}
              <rect x={mg + pas * i} y={0} width={pas} height={H} fill="transparent" onMouseEnter={() => setActif(i)} />
            </g>
          );
        })}
      </svg>
      {actif !== null ? (
        <InfoBulle gauche={((mg + pas * actif + pas / 2) / L) * 100}>
          <span className="block text-brand-muted">{points[actif].x}</span>
          <span className="font-bold">{format(points[actif].y)}</span>
          {points[actif].info}
        </InfoBulle>
      ) : null}
    </div>
  );
}

/** Barres horizontales étiquetées (comparaison de catégories). Valeur null → « Non disponible ». */
export function BarresH({ lignes, format }: { lignes: { label: string; v: number | null; sous?: string; alerte?: boolean }[]; format: (v: number) => string }) {
  const max = Math.max(1, ...lignes.map((l) => Math.abs(l.v ?? 0)));
  return (
    <ul className="flex flex-col gap-3">
      {lignes.map((l) => (
        <li key={l.label} title={l.v === null ? "Non disponible" : format(l.v)}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
            <span className="text-brand-ink">{l.label}</span>
            <span className="font-semibold text-brand-ink">
              {l.v === null ? <span className="text-xs font-normal italic text-brand-muted">Non disponible</span> : format(l.v)}
              {l.sous ? <span className="ml-1 text-xs font-normal text-brand-muted">{l.sous}</span> : null}
            </span>
          </div>
          <div className="h-2 rounded-full bg-gray-100">
            {l.v !== null && l.v !== 0 ? (
              <div className="h-2 rounded-full" style={{ width: `${(Math.abs(l.v) / max) * 100}%`, background: l.alerte || l.v < 0 ? "#ec4647" : SERIE }} />
            ) : null}
          </div>
        </li>
      ))}
    </ul>
  );
}

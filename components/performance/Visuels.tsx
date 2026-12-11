"use client";

import { useState } from "react";
import {
  initiales,
  montantCompact,
  pourcentage,
  STATUTS_PERFORMANCE,
  type LignePerformance,
  type PointSerie,
  type StatutPerformance,
} from "@/lib/performanceCommerciaux";

/** Couleur du score : vert ≥ 70, ambre ≥ 40, rose en dessous. */
export function couleurScore(score: number): string {
  if (score >= 70) return "#10B981";
  if (score >= 40) return "#F59E0B";
  return "#F43F5E";
}

/** Anneau de score 0–100. */
export function AnneauScore({ score, taille = 44, epaisseur = 5 }: { score: number; taille?: number; epaisseur?: number }) {
  const r = (taille - epaisseur) / 2;
  const c = 2 * Math.PI * r;
  const couleur = couleurScore(score);
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center" style={{ width: taille, height: taille }} title={`Score ${score}/100`}>
      <svg width={taille} height={taille} className="-rotate-90">
        <circle cx={taille / 2} cy={taille / 2} r={r} fill="none" stroke="#EEF1F6" strokeWidth={epaisseur} />
        <circle
          cx={taille / 2}
          cy={taille / 2}
          r={r}
          fill="none"
          stroke={couleur}
          strokeWidth={epaisseur}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - Math.min(100, score) / 100)}
          style={{ transition: "stroke-dashoffset 0.8s ease" }}
        />
      </svg>
      <span className="absolute text-[11px] font-extrabold text-brand-ink" style={{ fontSize: taille * 0.27 }}>
        {score}
      </span>
    </span>
  );
}

export function Avatar({ ligne, taille = 36 }: { ligne: Pick<LignePerformance, "photo" | "prenom" | "nom">; taille?: number }) {
  return (
    <span
      className="flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-[#4fa6fe] to-[#1d63e0] font-bold text-white"
      style={{ width: taille, height: taille, fontSize: taille * 0.36 }}
    >
      {ligne.photo ? (
        // eslint-disable-next-line @next/next/no-img-element -- domaine backend dynamique
        <img src={ligne.photo} alt="" className="h-full w-full object-cover" />
      ) : (
        initiales(ligne)
      )}
    </span>
  );
}

export function BadgeStatut({ statut }: { statut: StatutPerformance }) {
  const s = STATUTS_PERFORMANCE[statut];
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-bold ${s.classe}`}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: s.point }} />
      {s.libelle}
    </span>
  );
}

/** Évolution vs période précédente : ▲ +12 % / ▼ −8 %. */
export function Evolution({ valeur, petit = false }: { valeur: number | null; petit?: boolean }) {
  if (valeur === null) return <span className={`${petit ? "text-[10px]" : "text-xs"} text-brand-muted`}>—</span>;
  const hausse = valeur >= 0;
  return (
    <span className={`inline-flex items-center gap-0.5 whitespace-nowrap font-bold ${petit ? "text-[10px]" : "text-xs"} ${hausse ? "text-emerald-600" : "text-rose-600"}`}>
      {hausse ? "▲" : "▼"} {hausse ? "+" : ""}
      {pourcentage(valeur)}
    </span>
  );
}

/** Progression vers l'objectif, avec repère « attendu à date ». */
export function BarreObjectif({ progression, attendu, large = false }: { progression: number | null; attendu: number; large?: boolean }) {
  if (progression === null) return <span className="text-xs text-brand-muted" title="Pas d'objectif sur cette période">—</span>;
  const p = Math.min(1, progression);
  const couleur = progression >= 1 ? "#10B981" : progression >= attendu * 0.9 ? "#0EA5E9" : progression >= attendu * 0.5 ? "#F59E0B" : "#F43F5E";
  return (
    <div className={large ? "w-full" : "w-32"}>
      <div className="relative h-2 overflow-visible rounded-full bg-[#EEF1F6]">
        <div className="h-2 rounded-full transition-all duration-700" style={{ width: `${p * 100}%`, background: couleur }} />
        {attendu < 1 ? (
          <span className="absolute -top-1 h-4 w-0.5 rounded bg-brand-ink/40" style={{ left: `${attendu * 100}%` }} title={`Attendu à date : ${pourcentage(attendu)}`} />
        ) : null}
      </div>
      <p className="mt-1 text-[10px] font-bold" style={{ color: couleur }}>
        {pourcentage(progression)}
      </p>
    </div>
  );
}

/** Mini-courbe des ventes sur la période. */
export function Sparkline({ points, couleur = "#1d63e0", largeur = 84, hauteur = 26 }: { points: PointSerie[]; couleur?: string; largeur?: number; hauteur?: number }) {
  if (points.length < 2) return null;
  const max = Math.max(1, ...points.map((p) => p.valeur));
  const pas = largeur / (points.length - 1);
  const coords = points.map((p, i) => [i * pas, hauteur - 2 - (p.valeur / max) * (hauteur - 4)] as const);
  const ligne = coords.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  return (
    <svg width={largeur} height={hauteur} className="overflow-visible" aria-hidden>
      <path d={`${ligne} L${largeur},${hauteur} L0,${hauteur} Z`} fill={couleur} opacity={0.1} />
      <path d={ligne} fill="none" stroke={couleur} strokeWidth={1.6} strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

/** Histogramme interactif (survol = valeur exacte). */
export function GraphiqueColonnes({
  points,
  couleur = "#1d63e0",
  format = (v: number) => v.toLocaleString("fr-FR"),
  hauteur = 190,
}: {
  points: PointSerie[];
  couleur?: string;
  format?: (v: number) => string;
  hauteur?: number;
}) {
  const [survol, setSurvol] = useState<number | null>(null);
  const max = Math.max(1, ...points.map((p) => p.valeur));
  const pasEtiquette = Math.ceil(points.length / 12);

  return (
    <div>
      <div className="relative flex items-end gap-[3px]" style={{ height: hauteur }}>
        {[0.25, 0.5, 0.75, 1].map((g) => (
          <div key={g} className="pointer-events-none absolute inset-x-0 border-t border-dashed border-brand-line" style={{ bottom: `${g * 100}%` }}>
            <span className="absolute -top-2 left-0 bg-white pr-1 text-[9px] text-brand-muted">{montantCompact(max * g)}</span>
          </div>
        ))}
        {points.map((p, i) => (
          <div
            key={`${p.label}-${i}`}
            className="relative flex h-full flex-1 items-end"
            onMouseEnter={() => setSurvol(i)}
            onMouseLeave={() => setSurvol(null)}
          >
            {survol === i ? (
              <span className="absolute -top-1 left-1/2 z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg bg-brand-ink px-2 py-1 text-[10px] font-semibold text-white shadow">
                {p.label} · {format(p.valeur)}
              </span>
            ) : null}
            <div
              className="w-full rounded-t-[4px] transition-all duration-500"
              style={{
                height: `${p.valeur > 0 ? Math.max(3, (p.valeur / max) * 100) : 0}%`,
                background: survol === i ? couleur : `${couleur}B3`,
              }}
            />
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-[3px]">
        {points.map((p, i) => (
          <span key={`${p.label}-l-${i}`} className="flex-1 truncate text-center text-[9px] text-brand-muted">
            {i % pasEtiquette === 0 ? p.label : ""}
          </span>
        ))}
      </div>
    </div>
  );
}

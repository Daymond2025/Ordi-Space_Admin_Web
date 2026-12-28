"use client";

import type { CommandeDetailAdmin } from "@/lib/types";

type Ton = { fond: string; pastille: string; libelle: string };

const TONS: Record<"retard" | "aujourdhui" | "demain" | "avenir" | "livree" | "sansDate" | "annulee", Ton> = {
  retard: { fond: "linear-gradient(120deg, #E11D48 0%, #FB7185 100%)", pastille: "bg-white text-rose-600", libelle: "En retard" },
  aujourdhui: { fond: "linear-gradient(120deg, #EA580C 0%, #FB923C 100%)", pastille: "bg-white text-orange-600", libelle: "Aujourd'hui" },
  demain: { fond: "linear-gradient(120deg, #7C3AED 0%, #A78BFA 100%)", pastille: "bg-white text-violet-600", libelle: "Demain" },
  avenir: { fond: "linear-gradient(120deg, #0062FF 0%, #00B2FF 100%)", pastille: "bg-white text-[#0062FF]", libelle: "À venir" },
  livree: { fond: "linear-gradient(120deg, #059669 0%, #34D399 100%)", pastille: "bg-white text-emerald-600", libelle: "Livrée et payée" },
  sansDate: { fond: "linear-gradient(120deg, #475569 0%, #94A3B8 100%)", pastille: "bg-white text-slate-600", libelle: "À planifier" },
  annulee: { fond: "linear-gradient(120deg, #64748B 0%, #CBD5E1 100%)", pastille: "bg-white text-slate-500", libelle: "Annulée" },
};

const JOUR_MS = 86_400_000;

/** Majuscule au premier mot seulement (« Samedi 19 décembre »). */
function majuscule(texte: string): string {
  return texte.charAt(0).toUpperCase() + texte.slice(1);
}

/** Écart en jours calendaires entre aujourd'hui et la date (négatif = passé). */
function ecartJours(date: Date): number {
  const aujourdhui = new Date();
  aujourdhui.setHours(0, 0, 0, 0);
  const jour = new Date(date);
  jour.setHours(0, 0, 0, 0);
  return Math.round((jour.getTime() - aujourdhui.getTime()) / JOUR_MS);
}

function relatif(ecart: number): string {
  if (ecart === 0) return "Aujourd'hui";
  if (ecart === 1) return "Demain";
  if (ecart === -1) return "Hier";
  return ecart > 0 ? `Dans ${ecart} jours` : `Il y a ${-ecart} jours`;
}

/**
 * Date de livraison mise en avant en tête du détail commande : c'est
 * l'information que l'admin doit voir en premier. Couleur selon l'urgence
 * (en retard, aujourd'hui, demain, à venir, livrée, non planifiée).
 */
export function CarteDateLivraison({ commande }: { commande: CommandeDetailAdmin }) {
  const livraison = commande.livraison;
  if (!livraison) return null;

  const livree = commande.statut_commande === "livree" && livraison.date_livraison_effective;
  const iso = livree ? livraison.date_livraison_effective : livraison.date_livraison_prevue;
  const date = iso ? new Date(iso) : null;
  const ecart = date ? ecartJours(date) : null;

  const cle: keyof typeof TONS =
    commande.statut_commande === "annulee"
      ? "annulee"
      : livree
        ? "livree"
        : !date || ecart === null
          ? "sansDate"
          : ecart < 0
            ? "retard"
            : ecart === 0
              ? "aujourdhui"
              : ecart === 1
                ? "demain"
                : "avenir";
  const ton = TONS[cle];
  const reportee = commande.statut_commande === "reportee";

  const pastille =
    cle === "retard" && ecart !== null ? `En retard de ${-ecart} jour${-ecart > 1 ? "s" : ""}` : cle === "avenir" && ecart !== null ? relatif(ecart) : ton.libelle;

  return (
    <div className="relative overflow-hidden rounded-3xl p-5 text-white shadow-lg sm:p-6" style={{ background: ton.fond }}>
      <span className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10" />
      <span className="pointer-events-none absolute -bottom-14 right-24 h-32 w-32 rounded-full bg-white/10" />

      <div className="relative flex flex-wrap items-center gap-5">
        {date ? (
          <div className="flex w-24 shrink-0 flex-col overflow-hidden rounded-2xl bg-white text-center shadow-md">
            <span className="bg-black/80 py-1 text-[11px] font-bold uppercase tracking-widest text-white">
              {date.toLocaleDateString("fr-FR", { month: "short" }).replace(".", "")}
            </span>
            <span className="pt-1 text-4xl font-black leading-tight text-brand-ink">{date.getDate()}</span>
            <span className="pb-1.5 text-[11px] font-semibold capitalize text-brand-muted">
              {date.toLocaleDateString("fr-FR", { weekday: "long" })}
            </span>
          </div>
        ) : (
          <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl bg-white/20 text-4xl font-black">?</div>
        )}

        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold uppercase tracking-widest text-white/80">
            {livree ? "Livrée le" : reportee ? "Livraison reportée au" : "Date de livraison prévue"}
          </p>
          {date ? (
            <>
              <p className="mt-1 text-2xl font-black leading-tight sm:text-3xl">
                {majuscule(date.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }))}
              </p>
              <p className="mt-1 flex items-center gap-2 text-lg font-bold">
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 7v5l3 2" strokeLinecap="round" />
                </svg>
                {date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }).replace(":", "h")}
              </p>
            </>
          ) : (
            <p className="mt-1 text-2xl font-black leading-tight sm:text-3xl">Dès que possible</p>
          )}
          {reportee && commande.motif_statut ? (
            <p className="mt-2 line-clamp-2 text-sm text-white/90">Motif : {commande.motif_statut}</p>
          ) : null}
        </div>

        <span className={`shrink-0 rounded-full px-4 py-2 text-sm font-extrabold shadow ${ton.pastille}`}>{pastille}</span>
      </div>
    </div>
  );
}

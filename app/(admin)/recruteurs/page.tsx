"use client";

import Link from "next/link";
import { useEffect, useState, type ComponentType, type SVGProps } from "react";
import { qrCommercesService, type AgentStats, type CommerceStats, type QrCodeStats } from "@/lib/qrCommerces";
import { PageHero } from "@/components/PageHero";
import {
  CashIcon,
  DownloadIcon,
  FournisseursIcon,
  ImagePlaceholderIcon,
  RecruteursIcon,
  TrendUpIcon,
  UserAvatarIcon,
} from "@/components/icons";

type Stats = { qrCodes?: QrCodeStats | null; agents?: AgentStats | null; commerces?: CommerceStats | null };

function CarteModule({
  href,
  titre,
  description,
  badge,
  icone: Icone,
  couleur,
}: {
  href: string;
  titre: string;
  description: string;
  badge?: string | null;
  icone: ComponentType<SVGProps<SVGSVGElement>>;
  couleur: string;
}) {
  return (
    <Link href={href} className="group flex items-start gap-3 rounded-2xl border border-brand-line bg-white p-4 transition-colors hover:border-[color:var(--brand-blue-end)]/40">
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${couleur}`}>
        <Icone className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex items-center justify-between gap-2 text-sm font-bold text-brand-ink">
          {titre}
          {badge ? <span className="rounded-full bg-brand-line/60 px-2 py-0.5 text-[11px] font-semibold text-brand-muted">{badge}</span> : null}
        </p>
        <p className="mt-0.5 text-xs leading-relaxed text-brand-muted">{description}</p>
      </div>
    </Link>
  );
}

/** Tableau de bord Recruteurs & QR Commerces — même charte que les autres espaces de l'admin. */
export default function QrCommercesPage() {
  // undefined = en cours de chargement ; null = échec. Chaque bloc s'affiche dès que sa réponse arrive.
  const [stats, setStats] = useState<Stats>({});

  useEffect(() => {
    let annule = false;
    const charger = <K extends keyof Stats>(cle: K, appel: Promise<{ data: NonNullable<Stats[K]> }>) =>
      appel
        .then((r) => !annule && setStats((s) => ({ ...s, [cle]: r.data })))
        .catch(() => !annule && setStats((s) => ({ ...s, [cle]: null })));
    charger("qrCodes", qrCommercesService.getCodeStats());
    charger("agents", qrCommercesService.getAgentStats());
    charger("commerces", qrCommercesService.getCommerceStats());
    return () => {
      annule = true;
    };
  }, []);

  const valeur = (bloc: unknown, n: number | undefined) => (bloc === undefined ? "—" : (n ?? 0).toLocaleString("fr-FR"));

  return (
    <div className="flex flex-col gap-6">
      <PageHero
        titre="Recruteurs & QR Commerces"
        description="Réseau d'acquisition physique : affiches QR posées chez les commerçants par les recruteurs terrain."
        icone={RecruteursIcon}
        stats={[
          { valeur: valeur(stats.qrCodes, stats.qrCodes?.actif), label: `QR actifs sur ${valeur(stats.qrCodes, stats.qrCodes?.total)}` },
          { valeur: valeur(stats.agents, stats.agents?.active), label: `Recruteurs actifs sur ${valeur(stats.agents, stats.agents?.total)}` },
          { valeur: valeur(stats.commerces, stats.commerces?.actif), label: `Commerces actifs sur ${valeur(stats.commerces, stats.commerces?.total)}` },
          { valeur: valeur(stats.qrCodes, stats.qrCodes?.total_scans), label: "Scans depuis le début" },
        ]}
      />

      <section>
        <h2 className="mb-3 text-sm font-bold text-brand-ink">Terrain</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <CarteModule href="/recruteurs/comptes" titre="Comptes recruteurs" description="Créer, modifier, suspendre les comptes des recruteurs." icone={UserAvatarIcon} couleur="bg-blue-50 text-[color:var(--brand-blue-end)]" badge={stats.agents ? `${stats.agents.total}` : null} />
          <CarteModule href="/recruteurs/agents" titre="Activité & retraits" description="Performances, portefeuilles et demandes de retrait des recruteurs." icone={TrendUpIcon} couleur="bg-emerald-50 text-emerald-600" />
          <CarteModule href="/recruteurs/commerces" titre="Commerces recrutés" description="Liste et carte des commerces équipés d'un QR Ordi'Space." icone={FournisseursIcon} couleur="bg-rose-50 text-rose-600" badge={stats.commerces ? `${stats.commerces.total}` : null} />
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-sm font-bold text-brand-ink">Affiches QR</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <CarteModule href="/recruteurs/templates" titre="Templates d'affiches" description="L'affiche à imprimer et l'emplacement du QR code." icone={ImagePlaceholderIcon} couleur="bg-violet-50 text-violet-600" />
          <CarteModule href="/recruteurs/lots" titre="Lots de génération" description="Générer des affiches en masse (fichier ZIP prêt à imprimer)." icone={DownloadIcon} couleur="bg-blue-50 text-[color:var(--brand-blue-end)]" />
          <CarteModule href="/recruteurs/codes" titre="QR codes" description="État de chaque QR (non configuré, actif, désactivé) et ses scans." icone={RecruteursIcon} couleur="bg-emerald-50 text-emerald-600" badge={stats.qrCodes ? `${stats.qrCodes.total}` : null} />
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <section className="rounded-2xl border border-brand-line bg-white p-5">
          <h2 className="mb-4 text-sm font-bold text-brand-ink">Comment fonctionne le système</h2>
          <ol className="flex flex-col gap-3">
            {[
              ["Créer un template", "Téléverser une affiche et placer la zone du QR code."],
              ["Générer un lot", "Produire les affiches personnalisées et télécharger le ZIP."],
              ["Déploiement terrain", "Le recruteur configure chaque QR chez un commerçant (double scan)."],
              ["Acquisition clients", "Le client scanne l'affiche, ouvre Ordi'Space ; le commerçant est rémunéré."],
            ].map(([titre, texte], i) => (
              <li key={titre} className="flex gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-50 text-xs font-bold text-[color:var(--brand-blue-end)]">{i + 1}</span>
                <div>
                  <p className="text-sm font-semibold text-brand-ink">{titre}</p>
                  <p className="text-xs text-brand-muted">{texte}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="rounded-2xl border border-brand-line bg-white p-5">
          <h2 className="mb-4 flex items-center gap-2 text-sm font-bold text-brand-ink">
            <CashIcon className="h-4 w-4 text-amber-500" /> Rémunération des recruteurs
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[
              ["100 F", "Commission instantanée", "Par commerce validé, créditée immédiatement."],
              ["2 500 F", "Bonus journalier", "Par tranche de 15 commerces dans la semaine."],
              ["15 000 F", "Bonus hebdo maximum", "Payé chaque samedi à 15 h, puis remise à zéro."],
            ].map(([montant, titre, texte]) => (
              <div key={titre} className="rounded-xl bg-amber-50/60 p-3">
                <p className="text-lg font-extrabold text-amber-700">{montant}</p>
                <p className="text-xs font-semibold text-brand-ink">{titre}</p>
                <p className="mt-0.5 text-[11px] text-brand-muted">{texte}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

"use client";

import Image from "next/image";
import { useEffect, useState, useSyncExternalStore } from "react";

/**
 * Invitation à installer l'application sur le téléphone (PWA).
 *
 * - Android (Chrome, Edge, Samsung Internet…) : le navigateur n'affiche plus
 *   de lui-même de bandeau d'installation ; on capte `beforeinstallprompt`
 *   et le bouton « Installer » ouvre la vraie fenêtre d'installation.
 * - iPhone / iPad : Safari ne propose jamais l'installation tout seul ; la
 *   carte montre les deux gestes à faire (Partager → « Sur l'écran d'accueil »).
 * - Autres navigateurs mobiles : indication du menu du navigateur.
 *
 * Rien ne s'affiche si l'app tourne déjà installée. « Plus tard » la masque
 * 3 jours ; une installation réussie la masque définitivement.
 */

type EvenementInstallation = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const CLE_PLUS_TARD = "ordispace.installation.plus-tard";
const CLE_INSTALLEE = "ordispace.installation.installee";
const DELAI_PLUS_TARD_MS = 3 * 24 * 60 * 60 * 1000;
const DELAI_AFFICHAGE_MS = 2500;
const DELAI_SECOURS_ANDROID_MS = 7000;

/**
 * Script exécuté dès la lecture du HTML (avant le chargement de React) :
 * Chrome peut émettre `beforeinstallprompt` très tôt sur un téléphone lent —
 * sans ça, l'événement serait perdu et le bouton « Installer » n'apparaîtrait jamais.
 */
const SCRIPT_CAPTURE_PRECOCE =
  "window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__ordispaceInstallation=e;});" +
  "window.addEventListener('appinstalled',function(){window.__ordispaceInstallation=null;});";

type FenetreAvecInstallation = Window & { __ordispaceInstallation?: EvenementInstallation | null };

// Événement capté avant le montage (script précoce) ou après (écouteur du module).
let evenementCapte: EvenementInstallation | null =
  typeof window !== "undefined" ? ((window as FenetreAvecInstallation).__ordispaceInstallation ?? null) : null;
const abonnes = new Set<() => void>();
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    evenementCapte = e as EvenementInstallation;
    abonnes.forEach((f) => f());
  });
  window.addEventListener("appinstalled", () => {
    evenementCapte = null;
    try {
      localStorage.setItem(CLE_INSTALLEE, "1");
    } catch {
      // Stockage indisponible : sans conséquence.
    }
    abonnes.forEach((f) => f());
  });
}

function sAbonner(f: () => void) {
  abonnes.add(f);
  return () => abonnes.delete(f);
}

function lireStockage(cle: string): string | null {
  try {
    return localStorage.getItem(cle);
  } catch {
    return null;
  }
}

type Plateforme = "ios" | "android" | "autre-mobile" | "ordinateur";

function plateforme(): Plateforme {
  const ua = navigator.userAgent;
  const ios = /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
  if (ios) return "ios";
  if (/android/i.test(ua)) return "android";
  if (/mobile/i.test(ua)) return "autre-mobile";
  return "ordinateur";
}

function dejaInstallee(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.matchMedia("(display-mode: fullscreen)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true ||
    lireStockage(CLE_INSTALLEE) === "1"
  );
}

/** Navigateur intégré (Facebook, Instagram…) : il faut ouvrir le lien dans le vrai navigateur. */
function navigateurIntegre(): boolean {
  return /FBAN|FBAV|Instagram|Line\/|Snapchat|TikTok/i.test(navigator.userAgent);
}

function IconePartager({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 15V3M7 8l5-5 5 5" />
      <path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
    </svg>
  );
}

function IconeAjouter({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden>
      <rect x="3" y="3" width="18" height="18" rx="4" />
      <path d="M12 8v8M8 12h8" />
    </svg>
  );
}

export function InviteInstallation({ nom, icone, couleur }: { nom: string; icone: string; couleur: string }) {
  const evenement = useSyncExternalStore(sAbonner, () => evenementCapte, () => null);
  const [pret, setPret] = useState(false);
  const [secours, setSecours] = useState(false);
  const [masquee, setMasquee] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [infos, setInfos] = useState<{ plateforme: Plateforme; installee: boolean; integre: boolean; plusTard: boolean } | null>(null);

  useEffect(() => {
    const plusTard = Number(lireStockage(CLE_PLUS_TARD) ?? 0);
    const t = setTimeout(() => {
      setInfos({
        plateforme: plateforme(),
        installee: dejaInstallee(),
        integre: navigateurIntegre(),
        plusTard: plusTard > 0 && Date.now() - plusTard < DELAI_PLUS_TARD_MS,
      });
      setPret(true);
    }, DELAI_AFFICHAGE_MS);
    // Android sans événement d'installation (navigateur non Chromium, ou délai du navigateur) : indication manuelle.
    const s = setTimeout(() => setSecours(true), DELAI_SECOURS_ANDROID_MS);
    return () => {
      clearTimeout(t);
      clearTimeout(s);
    };
  }, []);

  // Le script de capture est toujours rendu (dans le HTML serveur, il s'exécute avant React).
  const capture = <script dangerouslySetInnerHTML={{ __html: SCRIPT_CAPTURE_PRECOCE }} />;

  if (!pret || !infos || masquee || infos.installee || infos.plusTard) return capture;

  const mode: "natif" | "ios" | "manuel" | "integre" | null = infos.integre
    ? "integre"
    : evenement
      ? "natif"
      : infos.plateforme === "ios"
        ? "ios"
        : (infos.plateforme === "android" || infos.plateforme === "autre-mobile") && secours
          ? "manuel"
          : null;
  if (!mode) return capture;

  function plusTard() {
    try {
      localStorage.setItem(CLE_PLUS_TARD, String(Date.now()));
    } catch {
      // Navigation privée : masquée pour cette visite seulement.
    }
    setMasquee(true);
  }

  async function installer() {
    if (!evenement) return;
    setEnCours(true);
    try {
      await evenement.prompt();
      const { outcome } = await evenement.userChoice;
      evenementCapte = null;
      if (outcome === "accepted") {
        try {
          localStorage.setItem(CLE_INSTALLEE, "1");
        } catch {
          // Sans conséquence.
        }
        setMasquee(true);
      } else {
        plusTard();
      }
    } finally {
      setEnCours(false);
    }
  }

  return (
    <>
    {capture}
    <div
      className="fixed inset-x-0 top-0 z-[70] flex justify-center px-3"
      style={{ paddingTop: "max(10px, env(safe-area-inset-top))", animation: "ordispace-installation-entree 0.45s cubic-bezier(0.2,0.8,0.2,1) both" }}
      role="dialog"
      aria-label={`Installer ${nom}`}
    >
      <style>{`@keyframes ordispace-installation-entree{from{opacity:0;transform:translateY(-24px)}to{opacity:1;transform:translateY(0)}}`}</style>
      <div className="w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-[0_18px_50px_-12px_rgba(15,23,42,0.45)] ring-1 ring-black/5">
        <div className="h-1 w-full" style={{ background: couleur }} />
        <div className="p-4">
          <div className="flex items-start gap-3">
            <Image src={icone} alt="" width={52} height={52} className="h-[52px] w-[52px] shrink-0 rounded-2xl object-cover shadow-md" />
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-extrabold leading-tight text-slate-900">Installer {nom}</p>
              <p className="mt-0.5 text-[12.5px] leading-snug text-slate-500">
                {mode === "integre"
                  ? "Ouvrez ce lien dans Chrome ou Safari pour pouvoir installer l'application."
                  : "Ajoutez l'application à votre écran d'accueil : ouverture en un toucher, plein écran et notifications."}
              </p>
            </div>
            <button type="button" onClick={plusTard} aria-label="Fermer" className="-mr-1 -mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" aria-hidden>
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
          </div>

          {mode === "ios" ? (
            <ol className="mt-3 flex flex-col gap-2 rounded-2xl bg-slate-50 p-3 text-[13px] text-slate-700">
              <li className="flex items-center gap-2.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white" style={{ background: couleur }}>1</span>
                <span>
                  Touchez <IconePartager className="mx-0.5 inline h-4 w-4 -translate-y-0.5" /> <strong>Partager</strong> dans la barre du navigateur
                </span>
              </li>
              <li className="flex items-center gap-2.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white" style={{ background: couleur }}>2</span>
                <span>
                  Choisissez <IconeAjouter className="mx-0.5 inline h-4 w-4 -translate-y-0.5" /> <strong>Sur l&apos;écran d&apos;accueil</strong>, puis <strong>Ajouter</strong>
                </span>
              </li>
            </ol>
          ) : null}

          {mode === "manuel" ? (
            <p className="mt-3 rounded-2xl bg-slate-50 p-3 text-[13px] text-slate-700">
              Ouvrez le menu <strong>⋮</strong> du navigateur, puis touchez <strong>Installer l&apos;application</strong> ou <strong>Ajouter à l&apos;écran d&apos;accueil</strong>.
            </p>
          ) : null}

          <div className="mt-3 flex gap-2">
            <button type="button" onClick={plusTard} className="h-11 flex-1 rounded-full border border-slate-200 text-sm font-semibold text-slate-600">
              Plus tard
            </button>
            {mode === "natif" ? (
              <button
                type="button"
                onClick={installer}
                disabled={enCours}
                className="h-11 flex-[1.4] rounded-full text-sm font-bold text-white shadow-md disabled:opacity-60"
                style={{ background: couleur }}
              >
                {enCours ? "Installation…" : "Installer"}
              </button>
            ) : (
              <button type="button" onClick={plusTard} className="h-11 flex-[1.4] rounded-full text-sm font-bold text-white shadow-md" style={{ background: couleur }}>
                J&apos;ai compris
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
    </>
  );
}

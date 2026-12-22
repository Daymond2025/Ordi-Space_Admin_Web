"use client";

import { useEffect, useRef, useState } from "react";
import { ScanIcon } from "@/components/icons";
import { Bouton, Modale } from "./ui";

/* BarcodeDetector : lecteur natif des navigateurs (Chrome / Android). Pas encore typé par TypeScript. */
type Detecteur = { detect: (source: CanvasImageSource) => Promise<{ rawValue: string }[]> };
type ConstructeurDetecteur = new (o?: { formats?: string[] }) => Detecteur;

const FORMATS = ["code_128", "code_39", "code_93", "ean_13", "ean_8", "upc_a", "upc_e", "itf", "codabar", "qr_code", "data_matrix"];

function detecteurDisponible(): ConstructeurDetecteur | null {
  if (typeof window === "undefined") return null;
  return ((window as unknown as { BarcodeDetector?: ConstructeurDetecteur }).BarcodeDetector) ?? null;
}

/**
 * Fenêtre caméra : lit les codes-barres classiques et les QR codes des étiquettes
 * (n° de série fabricant, n° revendeur). Chaque code lu fait vibrer le téléphone.
 * Sans lecteur natif (ex. iPhone), on tape le numéro ou on utilise une douchette USB.
 */
function FenetreCamera({ onCode, onFermer, continu }: { onCode: (code: string) => void; onFermer: () => void; continu?: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [dernier, setDernier] = useState<string | null>(null);
  const [saisie, setSaisie] = useState("");
  const onCodeRef = useRef(onCode);
  const onFermerRef = useRef(onFermer);
  useEffect(() => {
    onCodeRef.current = onCode;
    onFermerRef.current = onFermer;
  });

  useEffect(() => {
    const Constructeur = detecteurDisponible();
    let flux: MediaStream | null = null;
    let actif = true;
    let dernierCode = "";
    let dernierInstant = 0;

    async function demarrer() {
      if (!Constructeur || !navigator.mediaDevices?.getUserMedia) {
        setMessage("Ce navigateur ne lit pas les codes-barres avec la caméra : saisissez le numéro ci-dessous (ou utilisez une douchette).");
        return;
      }
      try {
        flux = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
        if (!video.current) return;
        video.current.srcObject = flux;
        await video.current.play();
        const detecteur = new Constructeur({ formats: FORMATS });
        const boucle = async () => {
          if (!actif || !video.current) return;
          try {
            const codes = await detecteur.detect(video.current);
            const code = codes[0]?.rawValue?.trim();
            const maintenant = Date.now();
            if (code && (code !== dernierCode || maintenant - dernierInstant > 2500)) {
              dernierCode = code;
              dernierInstant = maintenant;
              navigator.vibrate?.(120);
              setDernier(code);
              onCodeRef.current(code);
              if (!continu) {
                onFermerRef.current();
                return;
              }
            }
          } catch {
            /* image illisible : on réessaie */
          }
          setTimeout(boucle, 250);
        };
        void boucle();
      } catch {
        setMessage("Caméra inaccessible : autorisez la caméra, ou saisissez le numéro ci-dessous.");
      }
    }
    void demarrer();
    return () => {
      actif = false;
      flux?.getTracks().forEach((t) => t.stop());
    };
  }, [continu]);

  function valider() {
    const code = saisie.trim();
    if (!code) return;
    onCodeRef.current(code);
    setDernier(code);
    setSaisie("");
    if (!continu) onFermer();
  }

  return (
    <Modale titre="Scanner une étiquette" onFermer={onFermer}>
      <div className="overflow-hidden rounded-2xl bg-black">
        <video ref={video} className="aspect-[4/3] w-full object-cover" muted playsInline />
      </div>
      <p className="mt-3 text-xs text-brand-muted">Visez le code-barres sous l’appareil (n° de série fabricant, puis n° revendeur). Ne jamais allumer l’appareil pour lire le BIOS.</p>
      {message ? <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">{message}</p> : null}
      {dernier ? <p className="mt-2 text-sm font-semibold text-emerald-700">Lu : {dernier}</p> : null}
      <div className="mt-4 flex gap-2">
        <input
          value={saisie}
          onChange={(e) => setSaisie(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), valider())}
          placeholder="Ou saisir le numéro"
          className="flex-1 rounded-xl border border-brand-line px-3 py-2 text-sm"
          autoFocus
        />
        <Bouton onClick={valider}>Valider</Bouton>
      </div>
      {continu ? (
        <div className="mt-4 flex justify-end">
          <Bouton ton="neutre" onClick={onFermer}>Terminer</Bouton>
        </div>
      ) : null}
    </Modale>
  );
}

/** Bouton « Scanner » + champ de saisie (douchette USB = clavier + Entrée). */
export function ChampScan({
  onCode,
  placeholder = "Scanner ou saisir un numéro de série",
  continu = false,
  libelle = "Scanner",
  grand = false,
}: {
  onCode: (code: string) => void;
  placeholder?: string;
  continu?: boolean;
  libelle?: string;
  grand?: boolean;
}) {
  const [ouvert, setOuvert] = useState(false);
  const [texte, setTexte] = useState("");

  function envoyer() {
    const c = texte.trim();
    if (!c) return;
    onCode(c);
    setTexte("");
  }

  return (
    <div className={`flex gap-2 ${grand ? "flex-col sm:flex-row" : ""}`}>
      <Bouton onClick={() => setOuvert(true)} className={grand ? "py-4 text-base" : ""}>
        <ScanIcon className="h-5 w-5" /> {libelle}
      </Bouton>
      <input
        value={texte}
        onChange={(e) => setTexte(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), envoyer())}
        placeholder={placeholder}
        className="min-w-0 flex-1 rounded-xl border border-brand-line px-3 py-2 text-sm"
      />
      <Bouton ton="neutre" onClick={envoyer} disabled={!texte.trim()}>Ajouter</Bouton>
      {ouvert ? <FenetreCamera onCode={onCode} onFermer={() => setOuvert(false)} continu={continu} /> : null}
    </div>
  );
}

/** Petit bouton caméra qui remplit un seul champ (formulaire d'entrée). */
export function BoutonScanChamp({ onCode }: { onCode: (code: string) => void }) {
  const [ouvert, setOuvert] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOuvert(true)}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-brand-line bg-white text-[color:var(--brand-blue-end)] hover:bg-blue-50"
        aria-label="Scanner l’étiquette"
        title="Scanner l’étiquette"
      >
        <ScanIcon className="h-5 w-5" />
      </button>
      {ouvert ? <FenetreCamera onCode={onCode} onFermer={() => setOuvert(false)} /> : null}
    </>
  );
}

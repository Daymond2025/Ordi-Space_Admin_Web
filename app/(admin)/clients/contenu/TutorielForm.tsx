"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { useAuth } from "@/context/AuthContext";
import { apiFetch, ApiRequestError } from "@/lib/api";
import { extraireIdYoutube, LIBELLE_TYPE_TUTORIEL, type StatutTutoriel, type Tutoriel, type TypeTutoriel } from "@/lib/types";
import { ChevronLeftIcon, GraduationCapIcon, ImagePlaceholderIcon, PlayIcon } from "@/components/icons";
import { Listbox } from "@/components/Listbox";
import { useRetour } from "@/lib/navigation";
import { EXTENSIONS_VIDEO, televerserVideo, VIDEO_MAX_OCTETS } from "@/lib/televersementVideo";

type SourceVideo = "youtube" | "fichier";

function formaterTaille(octets: number): string {
  return octets >= 1024 * 1024 * 1024
    ? `${(octets / 1024 / 1024 / 1024).toFixed(1)} Go`
    : `${Math.max(0.1, octets / 1024 / 1024).toFixed(1)} Mo`;
}

const OPTIONS_TYPE = Object.entries(LIBELLE_TYPE_TUTORIEL).map(([valeur, libelle]) => ({
  value: valeur,
  label: libelle,
  icon: valeur === "tutoriel_rapide" ? PlayIcon : GraduationCapIcon,
}));

const OPTIONS_STATUT = [
  { value: "brouillon", label: "Brouillon" },
  { value: "publie", label: "Publié" },
];

/** Page de retour après enregistrement : les formations de vente vivent dans l'espace Commerciaux. */
function pageListe(type: TypeTutoriel): string {
  return type === "formation_vente" ? "/commerciaux/formations" : "/clients/contenu";
}

export function TutorielForm({ existant, typeParDefaut }: { existant?: Tutoriel; typeParDefaut?: TypeTutoriel }) {
  const router = useRouter();
  // Retour fiable même si la page a été ouverte directement (notification, lien, appli rouverte) — voir lib/navigation.ts.
  const retour = useRetour("/clients/contenu");
  const { token } = useAuth();

  const [titre, setTitre] = useState(existant?.titre ?? "");
  const [type, setType] = useState<TypeTutoriel>(existant?.type ?? typeParDefaut ?? "tutoriel_rapide");
  const [statut, setStatut] = useState<StatutTutoriel>(existant?.statut ?? "brouillon");
  const [urlVideo, setUrlVideo] = useState(existant?.url_video ?? "");
  // Vidéo : lien YouTube OU fichier téléversé depuis l'ordinateur / le téléphone.
  const [source, setSource] = useState<SourceVideo>(existant?.fichier_video ? "fichier" : "youtube");
  // `chemin` présent = nouvelle vidéo à enregistrer ; absent = vidéo déjà en place.
  const [video, setVideo] = useState<{ url: string; chemin?: string; nom?: string } | null>(
    existant?.fichier_video ? { url: existant.fichier_video } : null
  );
  const [progression, setProgression] = useState<number | null>(null);
  const [envoi, setEnvoi] = useState<{ nom: string; taille: number } | null>(null);
  const annulation = useRef<AbortController | null>(null);
  const champFichier = useRef<HTMLInputElement | null>(null);
  const [contenu, setContenu] = useState(existant?.contenu ?? "");
  const [image, setImage] = useState<File | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [chargement, setChargement] = useState(false);
  const [suppression, setSuppression] = useState(false);

  const aUneVideo = source === "youtube" ? Boolean(urlVideo) : Boolean(video);
  const envoiEnCours = progression !== null;

  async function choisirVideo(fichier: File | undefined) {
    if (!fichier || !token) return;
    const extension = fichier.name.split(".").pop()?.toLowerCase() ?? "";
    if (!EXTENSIONS_VIDEO.includes(extension)) {
      setErreur("Format non pris en charge : choisissez une vidéo MP4, MOV, WEBM ou M4V.");
      return;
    }
    if (fichier.size > VIDEO_MAX_OCTETS) {
      setErreur(`Vidéo trop lourde (${formaterTaille(fichier.size)}) : 500 Mo maximum.`);
      return;
    }

    setErreur(null);
    setEnvoi({ nom: fichier.name, taille: fichier.size });
    setProgression(0);
    const controleur = new AbortController();
    annulation.current = controleur;
    try {
      const resultat = await televerserVideo(fichier, token, setProgression, controleur.signal);
      setVideo({ url: resultat.url, chemin: resultat.chemin, nom: fichier.name });
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) {
        setErreur(e instanceof Error ? e.message : "Impossible d'envoyer la vidéo.");
      }
    } finally {
      setProgression(null);
      setEnvoi(null);
      annulation.current = null;
      if (champFichier.current) champFichier.current.value = "";
    }
  }

  async function soumettre(e: FormEvent) {
    e.preventDefault();
    if (!token || envoiEnCours) return;

    setErreur(null);
    setChargement(true);

    const donnees = new FormData();
    donnees.append("titre", titre);
    donnees.append("type", type);
    // Une seule source de vidéo à la fois : l'autre est vidée.
    donnees.append("url_video", source === "youtube" ? urlVideo : "");
    if (source === "fichier" && video?.chemin) {
      donnees.append("fichier_video", video.chemin);
    } else if (existant?.fichier_video && (source === "youtube" || !video)) {
      donnees.append("retirer_video", "1");
    }
    if (contenu) donnees.append("contenu", contenu);
    donnees.append("statut", statut);
    if (image) donnees.append("image", image);

    try {
      if (existant) {
        await apiFetch(`/tutoriels/${existant.id}`, { method: "PUT", token, body: donnees });
      } else {
        await apiFetch("/tutoriels", { method: "POST", token, body: donnees });
      }
      router.push(pageListe(type));
    } catch (e) {
      setErreur(e instanceof ApiRequestError ? e.message : "Impossible d'enregistrer ce contenu.");
    } finally {
      setChargement(false);
    }
  }

  async function supprimer() {
    if (!token || !existant) return;
    if (!confirm(`Supprimer "${existant.titre}" ?`)) return;

    setErreur(null);
    setSuppression(true);

    try {
      await apiFetch(`/tutoriels/${existant.id}`, { method: "DELETE", token });
      router.push(pageListe(type));
    } catch (e) {
      setErreur(e instanceof ApiRequestError ? e.message : "Impossible de supprimer ce contenu.");
      setSuppression(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center gap-3">
        <button type="button" onClick={retour} className="flex h-9 w-9 items-center justify-center rounded-full bg-white border border-brand-line">
          <ChevronLeftIcon className="h-5 w-5" />
        </button>
        <h1 className="text-2xl font-bold text-brand-ink">{existant ? "Modifier le contenu" : "Nouveau contenu"}</h1>
      </div>

      <form onSubmit={soumettre} className="flex max-w-2xl flex-col gap-4 rounded-2xl border border-brand-line bg-white p-6">
        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-brand-muted">Type</label>
            <Listbox value={type} onChange={(v) => setType(v as TypeTutoriel)} options={OPTIONS_TYPE} />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-brand-muted">Statut</label>
            <Listbox value={statut} onChange={(v) => setStatut(v as StatutTutoriel)} options={OPTIONS_STATUT} />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-brand-muted">Titre</label>
          <input required value={titre} onChange={(e) => setTitre(e.target.value)} className="h-11 rounded-xl border border-brand-line px-3 text-sm" />
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-brand-muted">Vidéo</label>
          <div className="flex w-fit gap-1 rounded-full bg-[#EEF1F6] p-1">
            {(
              [
                { id: "youtube", label: "Lien YouTube" },
                { id: "fichier", label: "Vidéo depuis l'appareil" },
              ] as const
            ).map((option) => (
              <button
                key={option.id}
                type="button"
                disabled={envoiEnCours}
                onClick={() => setSource(option.id)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                  source === option.id ? "bg-white text-brand-ink shadow-sm" : "text-brand-muted"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        {source === "fichier" ? (
          <div className="flex flex-col gap-2">
            {envoi ? (
              <div className="flex flex-col gap-2 rounded-xl border border-brand-line p-4">
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="truncate font-semibold text-brand-ink">{envoi.nom}</span>
                  <span className="shrink-0 text-xs text-brand-muted">
                    {Math.round((progression ?? 0) * 100)} % · {formaterTaille(envoi.taille)}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-[#EEF1F6]">
                  <div className="bg-gradient-brand-blue h-full rounded-full transition-all" style={{ width: `${Math.round((progression ?? 0) * 100)}%` }} />
                </div>
                <div className="flex items-center justify-between">
                  <p className="text-xs text-brand-muted">Envoi en cours, gardez cette page ouverte…</p>
                  <button type="button" onClick={() => annulation.current?.abort()} className="text-xs font-semibold text-rose-600">
                    Annuler
                  </button>
                </div>
              </div>
            ) : video ? (
              <div className="flex flex-col gap-2">
                <video src={video.url} controls preload="metadata" playsInline className="aspect-video w-full max-w-md rounded-xl bg-black" />
                <div className="flex items-center gap-3">
                  {video.nom ? <span className="truncate text-xs text-brand-muted">{video.nom}</span> : null}
                  <button type="button" onClick={() => champFichier.current?.click()} className="text-xs font-semibold text-[color:var(--brand-blue-end)]">
                    Remplacer
                  </button>
                  <button type="button" onClick={() => setVideo(null)} className="text-xs font-semibold text-rose-600">
                    Retirer
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => champFichier.current?.click()}
                className="flex flex-col items-center gap-2 rounded-xl border-2 border-dashed border-brand-line px-4 py-8 text-center hover:border-[color:var(--brand-blue-end)]"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#EEF1F6] text-brand-ink">
                  <PlayIcon className="h-5 w-5" />
                </span>
                <span className="text-sm font-semibold text-brand-ink">Choisir une vidéo</span>
                <span className="text-xs text-brand-muted">Depuis l&apos;ordinateur ou le téléphone · MP4, MOV, WEBM · 500 Mo maximum</span>
              </button>
            )}
            <input
              ref={champFichier}
              type="file"
              accept="video/mp4,video/quicktime,video/webm,video/x-m4v,.mp4,.mov,.webm,.m4v"
              className="hidden"
              onChange={(e) => choisirVideo(e.target.files?.[0])}
            />
          </div>
        ) : (
        <div className="flex flex-col gap-1.5">
          <input
            type="url"
            placeholder="https://www.youtube.com/watch?v=…"
            value={urlVideo}
            onChange={(e) => setUrlVideo(e.target.value)}
            className="h-11 rounded-xl border border-brand-line px-3 text-sm"
          />
          {extraireIdYoutube(urlVideo) ? (
            <div className="relative mt-1 aspect-video w-64 overflow-hidden rounded-xl bg-[#EEF1F6]">
              <Image src={`https://i.ytimg.com/vi/${extraireIdYoutube(urlVideo)}/hqdefault.jpg`} alt="" fill sizes="256px" className="object-cover" />
              <span className="absolute inset-0 flex items-center justify-center bg-black/20">
                <PlayIcon className="h-9 w-9 text-white" />
              </span>
            </div>
          ) : urlVideo ? (
            <p className="text-xs text-rose-600">Lien YouTube non reconnu.</p>
          ) : null}
        </div>
        )}

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-brand-muted">Contenu {aUneVideo ? "(description, optionnel)" : ""}</label>
          <textarea
            required={!aUneVideo}
            value={contenu}
            onChange={(e) => setContenu(e.target.value)}
            rows={aUneVideo ? 4 : 8}
            className="rounded-xl border border-brand-line px-3 py-2 text-sm"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-brand-muted">Image de couverture</label>
          {existant?.image_couverture && !image ? (
            <div className="relative h-32 w-32 overflow-hidden rounded-xl bg-[#EEF1F6]">
              <Image src={existant.image_couverture} alt="" fill sizes="128px" className="object-cover" />
            </div>
          ) : !image ? (
            <div className="flex h-32 w-32 items-center justify-center rounded-xl bg-[#EEF1F6] text-brand-muted">
              <ImagePlaceholderIcon className="h-8 w-8" />
            </div>
          ) : null}
          <input type="file" accept="image/*" onChange={(e) => setImage(e.target.files?.[0] ?? null)} className="text-sm" />
        </div>

        {erreur ? <p className="text-sm text-rose-600">{erreur}</p> : null}

        <div className="mt-2 flex gap-3">
          <button type="submit" disabled={chargement || suppression || envoiEnCours} className="bg-gradient-brand-blue flex h-11 flex-1 items-center justify-center rounded-xl text-sm font-semibold text-white disabled:opacity-60">
            {envoiEnCours ? "Envoi de la vidéo…" : chargement ? "Enregistrement…" : existant ? "Enregistrer" : "Créer"}
          </button>

          {existant ? (
            <button
              type="button"
              onClick={supprimer}
              disabled={chargement || suppression}
              className="flex h-11 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 px-5 text-sm font-semibold text-rose-600 disabled:opacity-60"
            >
              {suppression ? "Suppression…" : "Supprimer"}
            </button>
          ) : null}
        </div>
      </form>
    </div>
  );
}

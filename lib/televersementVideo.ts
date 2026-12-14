const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000/api/v1";

/** 4 Mo : sous la limite backend de 5 Mo par morceau (TELEVERSEMENT_MORCEAU_MAX_KO). */
const TAILLE_MORCEAU = 4 * 1024 * 1024;
export const VIDEO_MAX_OCTETS = 500 * 1024 * 1024;
export const EXTENSIONS_VIDEO = ["mp4", "mov", "webm", "m4v"];
const DELAI_MORCEAU_MS = 180_000;
const ESSAIS_PAR_MORCEAU = 3;

export type VideoTeleversee = { chemin: string; url: string };

type Reponse = { success: boolean; data?: { termine: boolean; chemin?: string; url?: string }; error?: { message?: string; fields?: Record<string, string[]> } };

/** Envoie un morceau avec XMLHttpRequest — seul moyen d'avoir la progression octet par octet. */
function envoyerMorceau(donnees: FormData, token: string, signal: AbortSignal, surProgression: (octets: number) => void): Promise<Reponse> {
  return new Promise((resoudre, rejeter) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${BASE_URL}/tutoriels/videos`);
    xhr.setRequestHeader("Accept", "application/json");
    xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.timeout = DELAI_MORCEAU_MS;
    xhr.upload.onprogress = (e) => surProgression(e.loaded);
    xhr.onload = () => {
      let json: Reponse | null = null;
      try {
        json = JSON.parse(xhr.responseText);
      } catch {
        json = null;
      }
      if (xhr.status >= 200 && xhr.status < 300 && json?.success) return resoudre(json);
      // 4xx : erreur définitive (format, taille…) — pas de nouvel essai.
      const details = json?.error?.fields ? Object.values(json.error.fields).flat().join(" ") : "";
      const erreur = new Error(details || json?.error?.message || "Envoi de la vidéo refusé.");
      (erreur as Error & { definitive?: boolean }).definitive = xhr.status >= 400 && xhr.status < 500 && xhr.status !== 429;
      rejeter(erreur);
    };
    xhr.onerror = () => rejeter(new Error("Connexion interrompue pendant l'envoi de la vidéo."));
    xhr.ontimeout = () => rejeter(new Error("L'envoi de la vidéo a pris trop de temps."));
    signal.addEventListener("abort", () => xhr.abort());
    xhr.onabort = () => rejeter(new DOMException("Envoi annulé", "AbortError"));
    xhr.send(donnees);
  });
}

/**
 * Téléverse une vidéo de formation par morceaux de 4 Mo (contourne les
 * limites d'upload de l'hébergement) avec reprise automatique d'un morceau
 * en échec. `surProgression` reçoit une valeur entre 0 et 1.
 */
export async function televerserVideo(
  fichier: File,
  token: string,
  surProgression: (progression: number) => void,
  signal: AbortSignal
): Promise<VideoTeleversee> {
  const identifiant = crypto.randomUUID();
  const total = Math.max(1, Math.ceil(fichier.size / TAILLE_MORCEAU));

  for (let index = 0; index < total; index++) {
    const debut = index * TAILLE_MORCEAU;
    const morceau = fichier.slice(debut, Math.min(debut + TAILLE_MORCEAU, fichier.size));

    for (let essai = 1; ; essai++) {
      const donnees = new FormData();
      donnees.append("identifiant", identifiant);
      donnees.append("index", String(index));
      donnees.append("total", String(total));
      donnees.append("nom", fichier.name);
      donnees.append("morceau", morceau, "morceau");

      try {
        const reponse = await envoyerMorceau(donnees, token, signal, (octets) =>
          surProgression(Math.min(1, (debut + octets) / fichier.size))
        );
        if (index === total - 1) {
          if (!reponse.data?.termine || !reponse.data.chemin || !reponse.data.url) throw new Error("La vidéo n'a pas pu être assemblée sur le serveur.");
          surProgression(1);
          return { chemin: reponse.data.chemin, url: reponse.data.url };
        }
        break;
      } catch (e) {
        const definitive = e instanceof DOMException || (e as { definitive?: boolean }).definitive;
        if (definitive || essai >= ESSAIS_PAR_MORCEAU) throw e;
        await new Promise((r) => setTimeout(r, 1500 * essai));
      }
    }
  }

  throw new Error("Envoi de la vidéo incomplet.");
}

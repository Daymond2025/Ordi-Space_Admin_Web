import { apiFetch } from "@/lib/api";

/** Le navigateur supporte-t-il les notifications push ? (iPhone : seulement l'app installée sur l'écran d'accueil.) */
export function verifierSupportPush(): boolean {
  return typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

export function permissionNotifications(): NotificationPermission | "non-supporte" {
  return verifierSupportPush() ? Notification.permission : "non-supporte";
}

// Clé VAPID transmise en base64 URL-safe, attendue en Uint8Array par l'API Push.
function urlBase64VersUint8Array(base64: string): Uint8Array {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const base64Normalise = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const brut = window.atob(base64Normalise);
  return Uint8Array.from([...brut].map((c) => c.charCodeAt(0)));
}

/**
 * Abonne ce navigateur aux notifications push pour l'utilisateur connecté.
 * `demander` : affiche la demande d'autorisation du navigateur (uniquement
 * après un geste de l'utilisateur) ; sinon, n'abonne que si l'autorisation
 * est déjà accordée. Échec silencieux : jamais bloquant pour l'app.
 */
export async function sAbonnerAuxPush(token: string, demander = false): Promise<NotificationPermission | "non-supporte"> {
  if (!verifierSupportPush()) return "non-supporte";

  try {
    const permission = demander ? await Notification.requestPermission() : Notification.permission;
    if (permission !== "granted") return permission;

    const registration = await navigator.serviceWorker.ready;
    const { cle_publique } = await apiFetch<{ cle_publique: string }>("/push/cle-publique", { token });
    if (!cle_publique) return permission;

    const cle = urlBase64VersUint8Array(cle_publique);
    let abonnement = await registration.pushManager.getSubscription();
    // Abonnement créé avec d'anciennes clés VAPID (clés du serveur changées) :
    // il ne recevrait plus rien — on le remplace.
    if (abonnement && !memeCle(abonnement.options.applicationServerKey, cle)) {
      await abonnement.unsubscribe().catch(() => {});
      abonnement = null;
    }
    if (!abonnement) {
      abonnement = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: cle as BufferSource,
      });
    }

    const donnees = abonnement.toJSON();
    await apiFetch("/moi/push-subscriptions", {
      method: "POST",
      token,
      body: { endpoint: donnees.endpoint, keys: donnees.keys },
    });
    return permission;
  } catch {
    return permissionNotifications();
  }
}

function memeCle(actuelle: ArrayBuffer | null, attendue: Uint8Array): boolean {
  if (!actuelle) return false;
  const octets = new Uint8Array(actuelle);
  return octets.length === attendue.length && octets.every((o, i) => o === attendue[i]);
}

/**
 * iPhone/iPad dans Safari, app pas installée sur l'écran d'accueil : Apple
 * n'y autorise AUCUNE notification push (ni appel) — il faut l'installer.
 */
export function estIphoneNonInstalle(): boolean {
  if (typeof window === "undefined") return false;
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const installe = window.matchMedia?.("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return ios && !installe;
}

export type ResultatTestPush = { serveur_configure: boolean; abonnements: number; envoyes: number };

/** Envoie une notification de test à ce compte (POST /moi/push/test) après avoir (ré)abonné ce téléphone. */
export async function testerNotifications(token: string): Promise<ResultatTestPush> {
  await sAbonnerAuxPush(token);
  return apiFetch<ResultatTestPush>("/moi/push/test", { method: "POST", token });
}

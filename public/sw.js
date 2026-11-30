// Service worker : installabilité PWA + notifications push (voir
// App\Services\NotificationService et PushNotificationService côté backend).
// Il tourne même quand l'app est fermée : c'est lui qui affiche les
// notifications et les appels entrants sur le téléphone. Aucun cache, aucune
// donnée hors ligne : pas de fetch handler, chaque requête part au réseau.
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

const TITRE_PAR_DEFAUT = "Ordi'Space";
const ICONE = "/icon.png";

// Vibration longue et répétée pour un appel (le backend renvoie la
// notification toutes les ~8 s tant que ça sonne), plus courte sinon.
const VIBRATION_APPEL = [1000, 500, 1000, 500, 1000, 500, 1000];
const VIBRATION_URGENTE = [400, 150, 400, 150, 400, 150, 800];
const VIBRATION_NORMALE = [300, 150, 300];

self.addEventListener("push", (event) => {
  let donnees = { titre: TITRE_PAR_DEFAUT, corps: "Nouvelle notification.", donnees: {} };
  try {
    if (event.data) donnees = { ...donnees, ...event.data.json() };
  } catch {
    // Payload non-JSON : on garde le texte par défaut.
  }
  const extra = donnees.donnees || {};
  const estAppel = extra.type === "appel_entrant";

  event.waitUntil(
    (async () => {
      const fenetres = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const visible = fenetres.find((c) => c.visibilityState === "visible");

      // App ouverte à l'écran : elle sonne et affiche son propre bandeau (ou
      // son écran d'appel) — on la prévient au lieu de doubler avec une notif système.
      if (visible) {
        visible.postMessage({ type: "notification-push", donnees: extra });
        return;
      }

      const tag = extra.tag || (extra.id ? `ordispace-${extra.id}` : undefined);
      await self.registration.showNotification(donnees.titre || TITRE_PAR_DEFAUT, {
        body: donnees.corps || "",
        icon: ICONE,
        badge: ICONE,
        tag,
        // Même étiquette (relance d'un appel, appel manqué) : le téléphone
        // sonne et vibre de nouveau au lieu de remplacer en silence.
        renotify: Boolean(tag),
        // Reste affichée tant qu'on ne l'a pas touchée.
        requireInteraction: true,
        silent: false,
        vibrate: estAppel ? VIBRATION_APPEL : extra.urgente ? VIBRATION_URGENTE : VIBRATION_NORMALE,
        actions: estAppel ? [{ action: "repondre", title: "📞 Répondre" }] : [],
        data: extra,
      });
    })()
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  // « Répondre » ou toucher la notification : l'app s'ouvre sur la
  // discussion, l'écran d'appel s'affiche tout de suite (?appel=).
  const lien = (event.notification.data && event.notification.data.lien) || "/";

  event.waitUntil(
    (async () => {
      const fenetres = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const fenetre = fenetres[0];
      if (fenetre) {
        await fenetre.focus();
        if ("navigate" in fenetre) {
          try {
            await fenetre.navigate(lien);
            return;
          } catch {
            // Fenêtre non contrôlée par ce worker : on en ouvre une nouvelle.
          }
        }
      }
      await self.clients.openWindow(lien);
    })()
  );
});

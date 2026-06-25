// Handler personnalisé AVANT OneSignal — garantit l'ouverture de l'app
const APP_URL = 'https://seme-et-tisse.fr/volley-joueur/';

self.addEventListener('notificationclick', (event) => {
  event.stopImmediatePropagation(); // Empêche le handler OneSignal de doubler
  event.notification.close();

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        // Si l'app est déjà ouverte → on la met au premier plan
        for (const client of clientList) {
          if (client.url.startsWith(APP_URL) && 'focus' in client) {
            return client.focus();
          }
        }
        // Sinon on ouvre un nouvel onglet sur l'app
        return self.clients.openWindow(APP_URL);
      })
  );
});

importScripts('https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.sw.js');

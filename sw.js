// Legacy root-scope worker. It removes the previous Sanaluola cache
// and unregisters itself after the game has moved to /games/sanaluola/.
const LEGACY_CACHE = "sanakko-v1";
self.addEventListener("install", event => self.skipWaiting());
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    await caches.delete(LEGACY_CACHE);
    await self.registration.unregister();
    await self.clients.claim();
  })());
});

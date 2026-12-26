const CACHE = "sanaluola-v2";
const FILES = [
  "./", "./index.html", "./manifest.json", "./data/sanat.txt",
  "./assets/images/papyrus.jpg",
  "./assets/audio/blip.mp3", "./assets/audio/moka.mp3",
  "./assets/audio/longword.mp3", "./assets/audio/sanatausta.mp3",
  "../../assets/audio/bip.mp3", "../../assets/audio/voitto.wav",
  "./assets/icons/icon-192.png", "./assets/icons/icon-512.png"
];
self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES)));
  self.skipWaiting();
});
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith("sanaluola-") && k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;
  event.respondWith(caches.match(event.request).then(hit => hit || fetch(event.request)));
});

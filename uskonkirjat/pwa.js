(function(){
  "use strict";
  const button = document.getElementById("installAppBtn");
  if (!button) return;

  let installPrompt = null;
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isStandalone = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;

  if (isStandalone) {
    button.hidden = true;
  } else {
    button.hidden = false;
  }

  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    installPrompt = event;
    button.textContent = "⬇ Asenna";
    button.title = "Asenna Uskonkirjat laitteeseen";
  });

  window.addEventListener("appinstalled", () => {
    installPrompt = null;
    button.hidden = true;
  });

  button.addEventListener("click", async () => {
    if (installPrompt) {
      installPrompt.prompt();
      await installPrompt.userChoice;
      installPrompt = null;
      return;
    }

    if (isIOS) {
      alert("Asenna Uskonkirjat näin:\n\n1. Avaa tämä sivu Safarissa.\n2. Paina Jaa-painiketta (neliö ja nuoli).\n3. Valitse Lisää Koti-valikkoon.\n4. Hyväksy valinta.");
    } else {
      alert("Jos selaimesi tarjoaa asennuksen, avaa selaimen valikko ja valitse Asenna Uskonkirjat tai Lisää aloitusnäyttöön. Chromessa asennuskuvake voi näkyä myös osoiterivillä.");
    }
  });

  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" }).then(registration => registration.update()).catch(error => {
        console.warn("Uskonkirjojen offline-tuen käyttöönotto epäonnistui:", error);
      });
    });
  }
})();
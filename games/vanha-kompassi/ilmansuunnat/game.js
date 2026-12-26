(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const views = ["module-menu", "compass-view", "simon-view", "adventure-complete"];
  const directions = [
    { key: "N", label: "Pohjoinen", cell: "n", position: 2 },
    { key: "NE", label: "Koillinen", cell: "ne", position: 3 },
    { key: "E", label: "Itä", cell: "e", position: 6 },
    { key: "SE", label: "Kaakko", cell: "se", position: 9 },
    { key: "S", label: "Etelä", cell: "s", position: 8 },
    { key: "SW", label: "Lounas", cell: "sw", position: 7 },
    { key: "W", label: "Länsi", cell: "w", position: 4 },
    { key: "NW", label: "Luode", cell: "nw", position: 1 }
  ];
  const byKey = Object.fromEntries(directions.map((direction) => [direction.key, direction]));
  const stages = [
    {
      title: "Pääilmansuunnat",
      active: ["N", "E", "S", "W"],
      fixed: []
    },
    {
      title: "Väli-ilmansuunnat",
      active: ["NE", "SE", "SW", "NW"],
      fixed: ["N", "E", "S", "W"]
    },
    {
      title: "Koko kompassi",
      active: ["N", "NE", "E", "SE", "S", "SW", "W", "NW"],
      fixed: []
    }
  ];
  const allKeys = directions.map((direction) => direction.key);
  const isAdventure = new URLSearchParams(window.location.search).get("seikkailu") === "1";
const backgroundMusic = $("background-music");
  const musicPartPaths = Array.from({ length: 10 }, (_, index) =>
    "audio/parts/part-" + String(index + 1).padStart(2, "0") + ".bin"
  );
  let musicEnabled = true;
  let musicReady = false;
  let musicLoadPromise = null;

  function updateMusicButton() {
    const button = $("music-toggle");
    const label = $("music-label");
    if (!button || !label) return;
    if (!musicReady) {
      button.disabled = true;
      button.setAttribute("aria-pressed", "false");
      label.textContent = "Ladataan…";
      button.title = "Taustamusiikkia ladataan";
      return;
    }
    button.disabled = false;
    const playing = !backgroundMusic.paused;
    button.setAttribute("aria-pressed", String(playing));
    label.textContent = playing ? "Musiikki pois" : "Musiikki päälle";
    button.title = playing ? "Sammuta taustamusiikki" : "Käynnistä taustamusiikki";
    button.setAttribute("aria-label", button.title);
  }

  function prepareBackgroundMusic() {
    if (musicReady) return Promise.resolve(true);
    if (musicLoadPromise) return musicLoadPromise;
    musicLoadPromise = (async () => {
      try {
        const parts = await Promise.all(musicPartPaths.map(async (path) => {
          const response = await fetch(path);
          if (!response.ok) throw new Error("Taustamusiikin osaa ei voitu ladata: " + path);
          return response.arrayBuffer();
        }));
        backgroundMusic.src = URL.createObjectURL(new Blob(parts, { type: "audio/mpeg" }));
        backgroundMusic.volume = 0.22;
        backgroundMusic.load();
        musicReady = true;
        updateMusicButton();
        return true;
      } catch (error) {
        musicLoadPromise = null;
        const label = $("music-label");
        if (label) label.textContent = "Musiikki ei latautunut";
        const button = $("music-toggle");
        if (button) {
          button.disabled = false;
          button.title = "Yritä ladata taustamusiikki uudelleen";
        }
        return false;
      }
    })();
    return musicLoadPromise;
  }

  function startBackgroundMusic() {
    if (!musicEnabled) return;
    if (!musicReady) {
      prepareBackgroundMusic().then((ready) => {
        if (ready && musicEnabled) {
          const attempt = backgroundMusic.play();
          if (attempt && typeof attempt.then === "function") {
            attempt.then(updateMusicButton).catch(updateMusicButton);
          }
        }
      });
      return;
    }
    try {
      const attempt = backgroundMusic.play();
      if (attempt && typeof attempt.then === "function") {
        attempt.then(updateMusicButton).catch(updateMusicButton);
      }
    } catch (error) {
      updateMusicButton();
    }
  }

  function toggleBackgroundMusic() {
    if (!musicReady) {
      prepareBackgroundMusic().then((ready) => { if (ready) startBackgroundMusic(); });
      return;
    }
    if (backgroundMusic.paused) {
      musicEnabled = true;
      startBackgroundMusic();
    } else {
      musicEnabled = false;
      backgroundMusic.pause();
      updateMusicButton();
    }
  }



  let voiceEnabled = true;
  let compassStage = 0;
  let placed = new Set();
  let selectedTile = null;
  let compassScore = 0;
  let wrongAttempts = 0;
  let isAdventureRun = false;
  let simonSequence = [];
  let simonInputIndex = 0;
  let simonRound = 0;
  let simonScore = 0;
  let simonPhase = "idle";
  let simonAdventure = false;
  let lastWrongDirection = null;
  let runToken = 0;
  let simonAudioContext = null;
  const directionTones = {
    N: 261.63,   // C1
    NE: 293.66,  // D1
    E: 329.63,   // E1
    SE: 349.23,  // F1
    S: 392.00,   // G1
    SW: 440.00,  // A1
    W: 493.88,   // H1
    NW: 523.25   // C2
  };

  function showView(id) {
    views.forEach((viewId) => { $(viewId).hidden = viewId !== id; });
    document.body.classList.toggle("is-module-menu-view", id === "module-menu");
    document.body.classList.toggle("is-compass-view", id === "compass-view");
    document.body.classList.toggle("is-simon-view", id === "simon-view");
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function unlockSimonAudio() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    try {
      if (!simonAudioContext || simonAudioContext.state === "closed") {
        simonAudioContext = new AudioContextClass();
      }
      if (simonAudioContext.state === "suspended") {
        const resume = simonAudioContext.resume();
        if (resume && typeof resume.catch === "function") resume.catch(() => {});
      }
    } catch (error) {
      // If Web Audio is unavailable, the visual Simon game still works.
    }
  }

  function playDirectionTone(key, durationMs = 140) {
    if (!simonAudioContext || !directionTones[key]) return;
    try {
      const context = simonAudioContext;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const now = context.currentTime;
      const duration = Math.max(0.07, durationMs / 1000);

      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(directionTones[key], now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.14, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.onended = () => {
        oscillator.disconnect();
        gain.disconnect();
      };
      oscillator.start(now);
      oscillator.stop(now + duration + 0.025);
    } catch (error) {
      // Sound is an enhancement; color and light feedback remain available.
    }
  }

  function enterPlayMode() {
    document.body.classList.add("is-playing");
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
      try {
        const request = document.documentElement.requestFullscreen();
        if (request && typeof request.catch === "function") request.catch(() => {});
      } catch (error) {
        // The layout still fills the viewport when browser fullscreen is unavailable.
      }
    }
  }

  function leavePlayMode(keepFullscreen = false) {
    document.body.classList.remove("is-playing");
    if (!keepFullscreen && document.fullscreenElement && document.exitFullscreen) {
      try {
        const exit = document.exitFullscreen();
        if (exit && typeof exit.catch === "function") exit.catch(() => {});
      } catch (error) {
        // A browser may already have left fullscreen.
      }
    }
  }

  function delay(ms) {
    return new Promise((resolve) => window.setTimeout(resolve, ms));
  }

  function say(text) {
    if (!voiceEnabled || !("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "fi-FI";
      utterance.rate = 0.88;
      utterance.pitch = 1;
      utterance.volume = 1;
      window.speechSynthesis.speak(utterance);
    } catch (error) {
      // Puhe on lisäominaisuus; näkyvä teksti ja välähdys toimivat aina.
    }
  }

  function setVoiceButton() {
    $("voice-toggle").setAttribute("aria-pressed", String(voiceEnabled));
    $("voice-label").textContent = voiceEnabled ? "Puhe päällä" : "Puhe pois";
    $("voice-toggle").title = voiceEnabled ? "Puhe päällä" : "Puhe pois";
    if (!voiceEnabled && "speechSynthesis" in window) window.speechSynthesis.cancel();
  }

  function setCompassScore() {
    $("compass-score").textContent = String(compassScore);
  }

  function shuffle(items) {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function startAdventure() {
    startBackgroundMusic();
    enterPlayMode();
    isAdventureRun = true;
    compassScore = 0;
    simonAdventure = true;
    $("adventure-intro").hidden = false;
    $("standalone-options").hidden = true;
    startCompass();
  }

  function openCompass() {
    startBackgroundMusic();
    enterPlayMode();
    isAdventureRun = false;
    compassScore = 0;
    startCompass();
  }

  function startCompass() {
    compassStage = 0;
    placed = new Set();
    selectedTile = null;
    wrongAttempts = 0;
    setCompassScore();
    $("compass-success").hidden = true;
    $("puzzle-layout").hidden = false;
    showView("compass-view");
    renderCompassStage();
  }

  function updateProgress() {
    stages.forEach((stage, index) => {
      const el = $("compass-progress-" + (index + 1));
      el.classList.toggle("active", index === compassStage);
      el.classList.toggle("done", index < compassStage);
    });
  }

  function slotMarkup(key) {
    if (placed.has(key)) {
      return '<div class="direction-placed" aria-label="' + byKey[key].label + '">' + byKey[key].label + '</div>';
    }
    return '<button class="direction-slot" type="button" data-target="' + key + '" aria-label="Aseta tähän kohtaan ilmansuunta"></button>';
  }

  function renderCompassStage() {
    const stage = stages[compassStage];
    $("compass-stage-title").textContent = stage.title;
    $("compass-feedback").textContent = "Valitse laatta ja paina kompassista oikeaa kohtaa. Voit myös raahata laatan paikalleen.";
    $("next-compass-stage").hidden = true;
    $("placed-count").textContent = placed.size + " / " + (stage.active.length + stage.fixed.length) + " oikein";
    updateProgress();

    const slotKeys = ["NW", "N", "NE", "W", "CENTER", "E", "SW", "S", "SE"];
    $("compass-board").innerHTML = slotKeys.map((key) => {
      if (key === "CENTER") {
        return '<div class="compass-face" aria-hidden="true"><img src="images/kompassi-antiikki.svg" alt=""></div>';
      }
      const direction = byKey[key];
      if (!direction) return '<div class="board-empty" aria-hidden="true"></div>';
      if (stage.fixed.includes(key)) {
        return '<div class="direction-fixed" aria-label="' + direction.label + '">' + direction.label + '</div>';
      }
      if (!stage.active.includes(key)) return '<div class="board-empty" aria-hidden="true"></div>';
      return slotMarkup(key);
    }).join("");

    const remaining = shuffle(stage.active.filter((key) => !placed.has(key)));
    $("tile-tray").innerHTML = remaining.map((key) => {
      const direction = byKey[key];
      return '<button class="direction-tile" type="button" draggable="true" data-direction="' + key + '">' + direction.label + '</button>';
    }).join("");

    $("tile-tray").querySelectorAll(".direction-tile").forEach((tile) => {
      tile.addEventListener("click", () => selectTile(tile.dataset.direction));
      tile.addEventListener("dragstart", (event) => {
        selectedTile = tile.dataset.direction;
        event.dataTransfer.setData("text/plain", tile.dataset.direction);
        event.dataTransfer.effectAllowed = "move";
        tile.classList.add("dragging");
      });
      tile.addEventListener("dragend", () => tile.classList.remove("dragging"));
    });
    $("compass-board").querySelectorAll(".direction-slot").forEach((slot) => {
      slot.addEventListener("click", () => {
        if (selectedTile) placeDirection(selectedTile, slot.dataset.target, slot);
        else $("compass-feedback").textContent = "Valitse ensin suuntalaatta oikealta.";
      });
      slot.addEventListener("dragover", (event) => event.preventDefault());
      slot.addEventListener("drop", (event) => {
        event.preventDefault();
        const key = event.dataTransfer.getData("text/plain") || selectedTile;
        if (key) placeDirection(key, slot.dataset.target, slot);
      });
    });
    updateSelectedTile();
  }

  function selectTile(key) {
    selectedTile = key;
    $("compass-feedback").textContent = byKey[key].label + ": mieti, missä suunnassa se on kompassiin nähden.";
    say(byKey[key].label);
    updateSelectedTile();
  }

  function updateSelectedTile() {
    $("tile-tray").querySelectorAll(".direction-tile").forEach((tile) => {
      tile.classList.toggle("selected", tile.dataset.direction === selectedTile);
    });
    $("compass-board").querySelectorAll(".direction-slot").forEach((slot) => {
      slot.classList.toggle("is-target", Boolean(selectedTile));
    });
  }

  function placeDirection(key, target, slot) {
    if (!byKey[key] || placed.has(key)) return;
    if (key !== target) {
      wrongAttempts += 1;
      slot.classList.remove("wrong");
      void slot.offsetWidth;
      slot.classList.add("wrong");
      $("compass-feedback").textContent = "Ei ihan. Katso kompassin keskellä olevaa ruusua ja kokeile uudelleen.";
      return;
    }

    placed.add(key);
    compassScore += wrongAttempts === 0 ? 15 : 10;
    wrongAttempts = 0;
    selectedTile = null;
    say(byKey[key].label);
    $("compass-feedback").textContent = "Oikein! " + byKey[key].label + " on paikallaan.";
    setCompassScore();
    const stage = stages[compassStage];
    const total = stage.active.length + stage.fixed.length;
    $("placed-count").textContent = placed.size + " / " + total + " oikein";
    renderCompassStage();

    if (stage.active.every((directionKey) => placed.has(directionKey))) {
      $("compass-feedback").textContent = "Hienoa! Kaikki tämän vaiheen suunnat ovat oikeilla paikoillaan.";
      if (compassStage < stages.length - 1) {
        $("next-compass-stage").textContent = compassStage === 0 ? "Lisää väli-ilmansuunnat →" : "Kokoa koko kompassi →";
      } else {
        $("next-compass-stage").textContent = isAdventureRun ? "Jatka suuntamuistiin →" : "Katso tulos →";
      }
      $("next-compass-stage").hidden = false;
    }
  }

  function nextCompassStage() {
    if (compassStage < stages.length - 1) {
      compassStage += 1;
      placed = new Set(stages[compassStage].fixed);
      wrongAttempts = 0;
      renderCompassStage();
    } else {
      $("puzzle-layout").hidden = true;
      $("compass-success").hidden = false;
      $("compass-success-copy").textContent = isAdventureRun
        ? "Kompassi on koottu. Seuraavaksi testataan, pysyykö suuntien järjestys mielessä."
        : "Hienosti tehty! Voit kokeilla suuntamuistia tai palata harjoitusvalikkoon.";
      $("compass-to-simon").textContent = isAdventureRun ? "Jatka seikkailua →" : "Kokeile suuntamuistia →";
      $("compass-back-menu").hidden = isAdventureRun;
    }
  }

  function openSimonSetup() {
    startBackgroundMusic();
    enterPlayMode();
    startSimon(false);
  }

  function getBest() {
    try {
      return Number(window.localStorage.getItem("oppiluola-kompassi-simon-best-8") || 0);
    } catch (error) {
      return 0;
    }
  }

  function saveBest(score) {
    try {
      const key = "oppiluola-kompassi-simon-best-8";
      const best = Math.max(getBest(), score);
      window.localStorage.setItem(key, String(best));
      return best;
    } catch (error) {
      return score;
    }
  }

  function startSimon(adventure = false) {
    showView("simon-view");
    unlockSimonAudio();
    simonAdventure = adventure;
    simonSequence = [];
    simonInputIndex = 0;
    simonRound = 0;
    simonScore = 0;
    simonPhase = "showing";
    lastWrongDirection = null;
    runToken += 1;
    const token = runToken;
    $("simon-score").textContent = "0";
    $("simon-best").textContent = String(getBest());
    $("simon-end-panel").hidden = true;
    $("simon-setup").hidden = true;
    $("simon-stage").hidden = false;
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    document.querySelectorAll(".simon-pad").forEach((pad) => {
      pad.classList.remove("inactive", "is-lit", "is-wrong");
      pad.disabled = false;
    });
    nextSimonRound(token);
  }

  async function flashDirection(key, token) {
    if (token !== runToken) return;
    const pad = document.querySelector('.simon-pad[data-direction="' + key + '"]');
    if (!pad) return;
    pad.classList.add("is-lit");
    playDirectionTone(key, 140);
    $("simon-prompt").textContent = "Katso värit ja kuuntele sävelet...";
    await delay(175);
    if (token !== runToken) return;
    pad.classList.remove("is-lit");
    await delay(85);
  }

  async function nextSimonRound(token) {
    if (token !== runToken) return;
    if (simonAdventure && simonRound >= 5) {
      finishAdventure();
      return;
    }
    const available = allKeys;
    const nextKey = available[Math.floor(Math.random() * available.length)];
    simonSequence.push(nextKey);
    simonRound = simonSequence.length;
    simonInputIndex = 0;
    simonPhase = "showing";
    $("simon-round").textContent = String(simonRound);
    $("simon-prompt").textContent = "Katso ja kuuntele...";
    $("simon-feedback").textContent = "Sarja alkaa kohta.";
    await delay(380);
    for (const key of simonSequence) {
      if (token !== runToken) return;
      await flashDirection(key, token);
    }
    if (token !== runToken) return;
    simonPhase = "input";
    $("simon-prompt").textContent = "Sinun vuorosi!";
    $("simon-feedback").textContent = "Toista sarja samassa järjestyksessä.";
  }

  async function handleSimonPress(key) {
    if (simonPhase !== "input") return;
    if (key !== simonSequence[simonInputIndex]) {
      playDirectionTone(key, 125);
      lastWrongDirection = key;
      simonPhase = "over";
      const token = ++runToken;
      const best = saveBest(simonScore);
      $("simon-best").textContent = String(best);
      $("simon-end-eyebrow").textContent = "SARJA KATKESI";
      $("simon-end-title").textContent = "Hyvä yritys!";
      const expected = byKey[simonSequence[simonInputIndex]].label;
      $("simon-end-copy").textContent = "Pääsit kierrokseen " + simonRound + ". Seuraavaksi olisi ollut " + expected.toLowerCase() + ". Kerää pisteitä ja yritä uudelleen.";
      $("simon-stage").hidden = true;
      $("simon-end-panel").hidden = false;
      document.querySelectorAll(".simon-pad").forEach((pad) => { pad.disabled = true; });
      $("simon-retry").focus({ preventScroll: true });
      return;
    }

    const pad = document.querySelector('.simon-pad[data-direction="' + key + '"]');
    pad.classList.add("is-lit");
    playDirectionTone(key, 125);
    $("simon-prompt").textContent = byKey[key].label;
    await delay(145);
    pad.classList.remove("is-lit");
    simonInputIndex += 1;

    if (simonInputIndex === simonSequence.length) {
      simonPhase = "success";
      simonScore += 10;
      $("simon-score").textContent = String(simonScore);
      const best = saveBest(simonScore);
      $("simon-best").textContent = String(best);
      $("simon-prompt").textContent = "Oikein! Hienosti muistettu.";
      $("simon-feedback").textContent = "Seuraavalla kierroksella sarjaan tulee yksi suunta lisää.";
      const token = runToken;
      await delay(950);
      if (token !== runToken) return;
      nextSimonRound(token);
    } else {
      $("simon-prompt").textContent = "Hyvä! Jatka sarjaa.";
      $("simon-feedback").textContent = "Oikein. Muista vielä seuraavat suunnat.";
    }
  }

  function finishAdventure() {
    simonPhase = "finished";
    runToken += 1;
    showView("adventure-complete");
  }

  function returnToModuleMenu() {
    runToken += 1;
    simonPhase = "idle";
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    leavePlayMode(true);
    $("puzzle-layout").hidden = false;
    $("compass-success").hidden = true;
    $("simon-setup").hidden = false;
    $("simon-stage").hidden = true;
    $("simon-end-panel").hidden = true;
    $("adventure-intro").hidden = !isAdventure;
    $("standalone-options").hidden = isAdventure;
    showView("module-menu");
  }

  $("music-toggle").addEventListener("click", toggleBackgroundMusic);
  backgroundMusic.addEventListener("play", updateMusicButton);
  backgroundMusic.addEventListener("pause", updateMusicButton);

  $("voice-toggle").addEventListener("click", () => {
    voiceEnabled = !voiceEnabled;
    setVoiceButton();
  });
  $("open-compass").addEventListener("click", openCompass);
  $("open-simon").addEventListener("click", openSimonSetup);
  $("start-adventure").addEventListener("click", startAdventure);
  $("next-compass-stage").addEventListener("click", nextCompassStage);
  $("compass-to-simon").addEventListener("click", () => {
    startSimon(isAdventureRun);
  });
  $("compass-back-menu").addEventListener("click", returnToModuleMenu);
  $("simon-back-menu").addEventListener("click", returnToModuleMenu);
  $("start-simon").addEventListener("click", () => startSimon(false));
  $("simon-retry").addEventListener("click", () => startSimon(simonAdventure));
  $("restart-simon").addEventListener("click", () => startSimon(simonAdventure));
  document.querySelectorAll(".simon-pad").forEach((pad) => {
    pad.addEventListener("click", () => handleSimonPress(pad.dataset.direction));
  });

  if (isAdventure) {
    $("adventure-intro").hidden = false;
    $("standalone-options").hidden = true;
  } else {
    $("adventure-intro").hidden = true;
    $("standalone-options").hidden = false;
  }
  showView("module-menu");
  setVoiceButton();
  updateMusicButton();
  prepareBackgroundMusic().then((ready) => {
    if (ready) startBackgroundMusic();
  });
  $("simon-best").textContent = String(getBest());
})();
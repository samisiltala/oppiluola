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

  function showView(id) {
    views.forEach((viewId) => { $(viewId).hidden = viewId !== id; });
    window.scrollTo({ top: 0, behavior: "instant" });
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

  function leavePlayMode() {
    document.body.classList.remove("is-playing");
    if (document.fullscreenElement && document.exitFullscreen) {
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
    enterPlayMode();
    isAdventureRun = true;
    compassScore = 0;
    simonAdventure = true;
    $("adventure-intro").hidden = false;
    $("standalone-options").hidden = true;
    startCompass();
  }

  function openCompass() {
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
    enterPlayMode();
    simonAdventure = false;
    showView("simon-view");
    $("simon-setup").hidden = false;
    $("simon-stage").hidden = true;
    $("simon-end-panel").hidden = true;
    $("simon-score").textContent = "0";
    $("simon-prompt").textContent = "Kaikki kahdeksan ilmansuuntaa ovat mukana.";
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

  async function speakDirectionAndWait(text, token) {
    if (token !== runToken) return;
    if (!voiceEnabled || !("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) {
      await delay(720);
      return;
    }
    await new Promise((resolve) => {
      let finished = false;
      let fallbackTimer;
      const finish = () => {
        if (finished) return;
        finished = true;
        window.clearTimeout(fallbackTimer);
        resolve();
      };
      try {
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = "fi-FI";
        utterance.rate = 0.82;
        utterance.pitch = 1;
        utterance.volume = 1;
        utterance.onend = finish;
        utterance.onerror = finish;
        fallbackTimer = window.setTimeout(finish, Math.max(2600, text.length * 280 + 900));
        window.speechSynthesis.cancel();
        if (token !== runToken || !voiceEnabled) {
          finish();
          return;
        }
        window.speechSynthesis.speak(utterance);
      } catch (error) {
        finish();
      }
    });
  }

  async function flashDirection(key, token) {
    if (token !== runToken) return;
    const pad = document.querySelector('.simon-pad[data-direction="' + key + '"]');
    if (!pad) return;
    pad.classList.add("is-lit");
    $("simon-prompt").textContent = byKey[key].label;
    await speakDirectionAndWait(byKey[key].label, token);
    if (token !== runToken) return;
    pad.classList.remove("is-lit");
    await delay(180);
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
    $("simon-feedback").textContent = "Sarja näytetään kohta.";
    await delay(650);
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
      lastWrongDirection = key;
      simonPhase = "over";
      const token = ++runToken;
      const best = saveBest(simonScore);
      $("simon-best").textContent = String(best);
      $("simon-end-eyebrow").textContent = "SARJA KATKESI";
      $("simon-end-title").textContent = "Hyvä yritys!";
      const expected = byKey[simonSequence[simonInputIndex]].label;
      $("simon-end-copy").textContent = "Pääsit kierrokseen " + simonRound + ". Seuraavaksi olisi ollut " + expected.toLowerCase() + ". Kerää pisteitä ja yritä uudelleen.";
      $("simon-end-panel").hidden = false;
      $("simon-feedback").textContent = "Sarja katkesi. Yritetäänkö uudelleen?";
      say("Yritä uudelleen");
      document.querySelectorAll(".simon-pad").forEach((pad) => { pad.disabled = true; });
      return;
    }

    const pad = document.querySelector('.simon-pad[data-direction="' + key + '"]');
    pad.classList.add("is-lit");
    $("simon-prompt").textContent = byKey[key].label;
    await delay(230);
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
      say("Oikein!");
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
    say("Seikkailun ensimmäinen etappi on valmis.");
  }

  function returnToModuleMenu() {
    runToken += 1;
    simonPhase = "idle";
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    leavePlayMode();
    $("puzzle-layout").hidden = false;
    $("compass-success").hidden = true;
    $("simon-setup").hidden = false;
    $("simon-stage").hidden = true;
    $("simon-end-panel").hidden = true;
    $("adventure-intro").hidden = !isAdventure;
    $("standalone-options").hidden = isAdventure;
    showView("module-menu");
  }

  $("voice-toggle").addEventListener("click", () => {
    voiceEnabled = !voiceEnabled;
    setVoiceButton();
  });
  $("open-compass").addEventListener("click", openCompass);
  $("open-simon").addEventListener("click", openSimonSetup);
  $("start-adventure").addEventListener("click", startAdventure);
  $("next-compass-stage").addEventListener("click", nextCompassStage);
  $("compass-to-simon").addEventListener("click", () => {
    if (isAdventureRun) startSimon(true);
    else openSimonSetup();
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
  setVoiceButton();
  $("simon-best").textContent = String(getBest());
})();
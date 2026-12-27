(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const screens = ["loading-view", "mode-view", "game-view", "result-view"];
  const GAME_SECONDS = 60;
  const BEST_PREFIX = "oppiluola-orienteering-minute-best-";
  const SOUND_KEY = "oppiluola-orienteering-sound";
  const isAdventure = new URLSearchParams(window.location.search).get("seikkailu") === "1";
  const ADVENTURE_TASKS = ["karttamerkit-image-to-text", "karttamerkit-text-to-image"];
  const MODE_NAMES = {
    "image-to-text": "Kuvasta nimeen",
    "text-to-image": "Nimestä kuvaan"
  };

  let database = null;
  let mode = null;
  let queue = [];
  let previousMarkId = null;
  let currentMark = null;
  let attempts = 0;
  let score = 0;
  let correctCount = 0;
  let answeredCount = 0;
  let streak = 0;
  let secondsLeft = GAME_SECONDS;
  let timerHandle = null;
  let advanceHandle = null;
  let locked = false;
  let bestScore = 0;
  let soundEnabled = true;
  let audioContext = null;
  let backgroundMusic = null;

  function showScreen(id) {
    screens.forEach((screenId) => { $(screenId).hidden = screenId !== id; });
    document.body.classList.toggle("game-active", id === "game-view" || id === "result-view");
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function requestGameFullscreen() {
    if (document.fullscreenElement || !document.documentElement.requestFullscreen) return;
    try {
      const request = document.documentElement.requestFullscreen({ navigationUI: "hide" });
      if (request && typeof request.catch === "function") request.catch(() => {});
    } catch (error) {
      // The game still fills the browser viewport when fullscreen is unavailable.
    }
  }

  function exitGameFullscreen() {
    if (!document.fullscreenElement || !document.exitFullscreen) return;
    try {
      const request = document.exitFullscreen();
      if (request && typeof request.catch === "function") request.catch(() => {});
    } catch (error) {
      // Ignore fullscreen exit errors; viewport layout remains usable.
    }
  }

  function shuffle(items) {
    const result = items.slice();
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  function makeSymbol(mark, className) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 160 90");
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", mark.name);
    svg.setAttribute("focusable", "false");
    if (className) svg.setAttribute("class", className);

    const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
    use.setAttribute("href", database.symbolSheet + "#" + mark.symbolId);
    svg.append(use);
    return svg;
  }

  function getAudioContext() {
    if (!soundEnabled) return null;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;

    try {
      if (!audioContext || audioContext.state === "closed") {
        audioContext = new AudioContextClass();
      }
      if (audioContext.state === "suspended") {
        const resume = audioContext.resume();
        if (resume && typeof resume.catch === "function") resume.catch(() => {});
      }
      return audioContext;
    } catch (error) {
      return null;
    }
  }

  function tone(frequency, startAt, duration, volume, type) {
    const context = getAudioContext();
    if (!context) return;

    try {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const start = context.currentTime + startAt;
      oscillator.type = type || "sine";
      oscillator.frequency.setValueAtTime(frequency, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.onended = () => {
        oscillator.disconnect();
        gain.disconnect();
      };
      oscillator.start(start);
      oscillator.stop(start + duration + 0.025);
    } catch (error) {
      // The sound effect is optional; the game remains playable without it.
    }
  }

  function playSound(kind) {
    if (!soundEnabled) return;
    if (kind === "correct") {
      tone(523.25, 0, 0.16, 0.11, "sine");
      tone(659.25, 0.11, 0.19, 0.1, "sine");
      tone(783.99, 0.22, 0.24, 0.09, "sine");
    } else if (kind === "wrong") {
      tone(210, 0, 0.11, 0.075, "triangle");
      tone(155, 0.075, 0.13, 0.055, "triangle");
    } else if (kind === "bonus") {
      tone(659.25, 0, 0.14, 0.1, "sine");
      tone(783.99, 0.1, 0.14, 0.1, "sine");
      tone(987.77, 0.2, 0.26, 0.12, "sine");
    } else if (kind === "finish") {
      tone(523.25, 0, 0.22, 0.08, "sine");
      tone(659.25, 0.18, 0.22, 0.08, "sine");
      tone(783.99, 0.36, 0.35, 0.09, "sine");
    }
  }

  function loadSoundPreference() {
    try {
      soundEnabled = window.localStorage.getItem(SOUND_KEY) !== "off";
    } catch (error) {
      soundEnabled = true;
    }
    updateSoundButton();
  }

  function startBackgroundMusic() {
    if (!soundEnabled || !backgroundMusic) return;
    try {
      backgroundMusic.volume = 0.24;
      const playback = backgroundMusic.play();
      if (playback && typeof playback.catch === "function") playback.catch(() => {});
    } catch (error) {
      // Browser autoplay rules may block music; the game still works normally.
    }
  }

  function stopBackgroundMusic() {
    if (!backgroundMusic) return;
    try { backgroundMusic.pause(); } catch (error) {}
  }

  function updateSoundButton() {
    $("sound-toggle").setAttribute("aria-pressed", String(soundEnabled));
    $("sound-toggle").setAttribute("aria-label", soundEnabled ? "Musiikki ja äänitehosteet päällä" : "Musiikki ja äänitehosteet pois");
    $("sound-icon").textContent = soundEnabled ? "♫" : "♪";
    $("sound-label").textContent = soundEnabled ? "MUSIIKKI ON" : "MUSIIKKI OFF";
  }

  function toggleSound() {
    soundEnabled = !soundEnabled;
    try {
      window.localStorage.setItem(SOUND_KEY, soundEnabled ? "on" : "off");
    } catch (error) {
      // Preferences simply remain temporary if browser storage is unavailable.
    }
    updateSoundButton();
    if (soundEnabled) {
      if (!$("mode-view").hidden) return;
      startBackgroundMusic();
      playSound("correct");
    } else {
      stopBackgroundMusic();
    }
  }

  function renderScoreboard() {
    $("score").textContent = String(score);
    $("correct-count").textContent = String(correctCount);
    $("streak").textContent = String(streak) + " / 3";
    const streakMeter = $("streak-meter");
    streakMeter.setAttribute("aria-label", "Putki " + streak + " / 3");
    streakMeter.classList.toggle("is-bonus", streak === 3);
    streakMeter.querySelectorAll(".streak-pip").forEach((pip, index) => {
      pip.classList.toggle("is-lit", index < streak);
    });
    $("best-score").textContent = String(bestScore);
  }

  function formatTime(value) {
    const minutes = Math.floor(value / 60);
    const seconds = value % 60;
    return String(minutes).padStart(2, "0") + ":" + String(seconds).padStart(2, "0");
  }

  function renderTimer() {
    $("timer").textContent = formatTime(secondsLeft);
    $("timer-bar").style.width = (secondsLeft / GAME_SECONDS * 100) + "%";
    $("timer-wrap").classList.toggle("urgent", secondsLeft <= 10);
  }

  function readBestScore() {
    try {
      return Number(window.localStorage.getItem(BEST_PREFIX + mode) || 0);
    } catch (error) {
      return 0;
    }
  }

  function writeBestScore(value) {
    try {
      window.localStorage.setItem(BEST_PREFIX + mode, String(value));
    } catch (error) {
      // The game remains playable when browser storage is unavailable.
    }
  }

  function startGame(selectedMode) {
    clearInterval(timerHandle);
    clearTimeout(advanceHandle);

    mode = selectedMode;
    queue = shuffle(database.marks);
    previousMarkId = null;
    score = 0;
    correctCount = 0;
    answeredCount = 0;
    streak = 0;
    secondsLeft = GAME_SECONDS;
    locked = false;
    bestScore = readBestScore();

    $("active-mode-name").textContent = MODE_NAMES[mode];
    $("game-view").dataset.mode = mode;
    $("timer-wrap").classList.remove("urgent");
    renderScoreboard();
    renderTimer();
    showScreen("game-view");

    // The mode button is a user gesture, so it can start music and request fullscreen.
    requestGameFullscreen();
    getAudioContext();
    startBackgroundMusic();
    timerHandle = window.setInterval(() => {
      secondsLeft = Math.max(0, secondsLeft - 1);
      renderTimer();
      if (secondsLeft <= 0) finishGame();
    }, 1000);

    nextQuestion();
  }

  function nextMark() {
    if (queue.length === 0) {
      queue = shuffle(database.marks);
      if (queue.length > 1 && queue[0].id === previousMarkId) {
        const swap = queue.findIndex((mark) => mark.id !== previousMarkId);
        if (swap > 0) [queue[0], queue[swap]] = [queue[swap], queue[0]];
      }
    }
    const mark = queue.shift();
    previousMarkId = mark.id;
    return mark;
  }

  function nextQuestion() {
    if (secondsLeft <= 0) {
      finishGame();
      return;
    }

    // Keep the full 3/3 streak visible until the bonus message has been shown.
    if (streak >= 3) streak = 0;
    renderScoreboard();

    currentMark = nextMark();
    attempts = 0;
    locked = false;

    const target = $("target-card");
    target.replaceChildren();
    if (mode === "image-to-text") {
      $("question-kicker").textContent = "TUNNISTA KARTTAMERKKI";
      $("question-title").textContent = "Mikä karttamerkki tämä on?";
      $("question-hint").textContent = "Katso merkkiä tarkasti ja valitse oikea nimi.";
      $("answer-heading").textContent = "Valitse oikea selitys";
      target.append(makeSymbol(currentMark, "target-symbol"));
    } else {
      $("question-kicker").textContent = "TUNNISTA KARTTAMERKIN KUVA";
      $("question-title").textContent = "Miltä tämä karttamerkki näyttää?";
      $("question-hint").textContent = "Lue nimi ja etsi sitä vastaava karttamerkki.";
      $("answer-heading").textContent = "Valitse oikea karttamerkki";
      const name = document.createElement("div");
      name.className = "target-name";
      name.textContent = currentMark.description || currentMark.name;
      target.append(name);
    }

    $("feedback").dataset.kind = "";
    $("feedback").textContent = "";
    $("question-counter").textContent = "MERKKI " + (answeredCount + 1);
    renderChoices();
  }

  function renderChoices() {
    const choices = $("choices");
    choices.replaceChildren();

    const distractors = shuffle(database.marks.filter((mark) => mark.id !== currentMark.id)).slice(0, 3);
    const options = shuffle([currentMark, ...distractors]);

    options.forEach((mark, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = mode === "image-to-text" ? "choice text-choice" : "choice image-choice";
      button.dataset.markId = mark.id;
      button.dataset.option = String(index + 1);

      if (mode === "image-to-text") {
        button.textContent = mark.description || mark.name;
      } else {
        button.setAttribute("aria-label", mark.description || mark.name);
        button.title = "Karttamerkki " + (index + 1);
        button.append(makeSymbol(mark));
      }

      button.addEventListener("click", () => selectAnswer(mark, button));
      choices.append(button);
    });
  }

  function disableChoices() {
    $("choices").querySelectorAll("button").forEach((button) => { button.disabled = true; });
  }

  function revealCorrectChoice() {
    const button = $("choices").querySelector('[data-mark-id="' + currentMark.id + '"]');
    if (button) button.classList.add("is-correct");
  }

  function selectAnswer(mark, button) {
    if (locked || secondsLeft <= 0 || button.disabled) return;

    attempts += 1;
    if (mark.id === currentMark.id) {
      const points = attempts === 1 ? 2 : (attempts === 2 ? 1 : -1);
      score += points;
      correctCount += 1;
      answeredCount += 1;
      streak += 1;

      let message = points > 0 ? "Oikein! +" + points + " pistettä." : "Oikein kolmannella yrityksellä. −1 piste.";
      let bonusEarned = false;
      button.classList.add("is-correct");
      playSound("correct");

      if (streak === 3) {
        score += 2;
        bonusEarned = true;
        message = "✦ BONUS +2 PISTETTÄ! ✦";
        playSound("bonus");
      }

      $("feedback").dataset.kind = bonusEarned ? "bonus" : "success";
      $("feedback").textContent = message;
      locked = true;
      disableChoices();
      renderScoreboard();
      scheduleNextQuestion(bonusEarned ? 1350 : 850);
      return;
    }

    button.disabled = true;
    button.classList.add("is-wrong");
    playSound("wrong");

    const remaining = 3 - attempts;
    if (remaining > 0) {
      $("feedback").dataset.kind = "error";
      $("feedback").textContent = "Ei aivan. Kokeile vielä – yrityksiä jäljellä " + remaining + ".";
      return;
    }

    score -= 1;
    answeredCount += 1;
    streak = 0;
    locked = true;
    revealCorrectChoice();
    disableChoices();
    $("feedback").dataset.kind = "info";
    $("feedback").textContent = "Kolme yritystä käytetty. Oikea vastaus: " +
      (currentMark.description || currentMark.name) + ". −1 piste.";
    renderScoreboard();
    scheduleNextQuestion(1200);
  }

  function scheduleNextQuestion(delayMs = 850) {
    advanceHandle = window.setTimeout(() => {
      if (secondsLeft > 0) nextQuestion();
      else finishGame();
    }, delayMs);
  }

  function getRank(value) {
    if (value >= 30) return "Suunnistusmestari";
    if (value >= 20) return "Karttataituri";
    if (value >= 10) return "Taitava kartanlukija";
    if (value >= 1) return "Retkeilijän alku";
    return "Harjoittelija";
  }

  function finishGame() {
    if ($("game-view").hidden) return;
    clearInterval(timerHandle);
    clearTimeout(advanceHandle);
    locked = true;

    const oldBest = bestScore;
    bestScore = Math.max(bestScore, score);
    if (bestScore > oldBest) writeBestScore(bestScore);

    $("result-mode").textContent = MODE_NAMES[mode];
    $("final-score").textContent = String(score);
    $("final-correct").textContent = String(correctCount);
    $("final-answered").textContent = String(answeredCount);
    $("final-best").textContent = String(bestScore);
    $("result-rank").textContent = getRank(score);
    $("result-title").textContent = score > oldBest ? "Uusi ennätys!" : "Hieno suoritus!";
    $("result-message").textContent = score > oldBest
      ? "Löysit uuden ennätystuloksen. Vieläkö pystyt parantamaan sitä?"
      : "Kokeile uudelleen ja ylitä oma ennätyksesi!";
    if (isAdventure && window.VanhaKompassiAdventure) {
      const task = mode === "image-to-text"
        ? "karttamerkit-image-to-text"
        : "karttamerkit-text-to-image";
      window.VanhaKompassiAdventure.complete(task);
    }

    const bothAdventureModesComplete = isAdventure &&
      window.VanhaKompassiAdventure &&
      ADVENTURE_TASKS.every((task) => window.VanhaKompassiAdventure.isComplete(task));

    $("choose-mode-button").textContent = bothAdventureModesComplete
      ? "JATKA SEIKKAILUA"
      : "VALITSE HARJOITUS";

    showScreen("result-view");
    playSound("finish");
  }

  function returnToModes() {
    clearInterval(timerHandle);
    clearTimeout(advanceHandle);
    locked = true;
    stopBackgroundMusic();
    exitGameFullscreen();
    showScreen("mode-view");
  }

  document.querySelectorAll("[data-mode]").forEach((button) => {
    button.addEventListener("click", () => startGame(button.dataset.mode));
  });
  $("sound-toggle").addEventListener("click", toggleSound);
  $("change-mode-button").addEventListener("click", returnToModes);
  $("choose-mode-button").addEventListener("click", () => {
    const bothAdventureModesComplete = isAdventure &&
      window.VanhaKompassiAdventure &&
      ADVENTURE_TASKS.every((task) => window.VanhaKompassiAdventure.isComplete(task));

    if (bothAdventureModesComplete) {
      window.VanhaKompassiAdventure.setStage("karttasalapoliisi");
      window.location.href = "../../../development/karttasalapoliisi/?seikkailu=1";
      return;
    }
    returnToModes();
  });
  $("replay-button").addEventListener("click", () => startGame(mode));

  async function loadDatabase() {
    try {
      backgroundMusic = $("background-music");
      if (backgroundMusic) {
        backgroundMusic.loop = true;
        backgroundMusic.volume = 0.24;
      }
      const response = await fetch("karttamerkit.json", { cache: "no-store" });
      if (!response.ok) throw new Error("HTTP " + response.status);
      database = await response.json();
      if (!Array.isArray(database.marks) || database.marks.length !== 35) {
        throw new Error("Karttamerkkien tietopankissa pitää olla 35 merkkiä.");
      }
      showScreen("mode-view");
    } catch (error) {
      console.error("Karttamerkkien lataus epäonnistui:", error);
      $("loading-view").hidden = true;
      $("load-error").hidden = false;
    }
  }

  loadSoundPreference();
  showScreen("loading-view");
  loadDatabase();
})();

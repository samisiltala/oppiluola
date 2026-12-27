(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const screens = ["loading-view", "mode-view", "game-view", "result-view"];
  const GAME_SECONDS = 60;
  const BEST_PREFIX = "oppiluola-orienteering-minute-best-";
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

  function showScreen(id) {
    screens.forEach((screenId) => { $(screenId).hidden = screenId !== id; });
    window.scrollTo({ top: 0, behavior: "instant" });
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

  function renderScoreboard() {
    $("score").textContent = String(score);
    $("correct-count").textContent = String(correctCount);
    $("streak").textContent = String(streak) + " / 3";
    $("answered-count").textContent = String(answeredCount);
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
    $("timer-wrap").classList.remove("urgent");
    renderScoreboard();
    renderTimer();
    showScreen("game-view");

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

    currentMark = nextMark();
    attempts = 0;
    locked = false;

    const target = $("target-card");
    target.replaceChildren();
    if (mode === "image-to-text") {
      $("question-kicker").textContent = "TUNNISTA KARTTAMERKKI";
      $("question-title").textContent = "Mikä karttamerkki tämä on?";
      $("answer-heading").textContent = "Valitse oikea selitys";
      target.append(makeSymbol(currentMark, "target-symbol"));
    } else {
      $("question-kicker").textContent = "TUNNISTA KARTTAMERKIN KUVA";
      $("question-title").textContent = "Miltä tämä karttamerkki näyttää?";
      $("answer-heading").textContent = "Valitse oikea karttamerkki";
      const name = document.createElement("div");
      name.className = "target-name";
      name.textContent = currentMark.description || currentMark.name;
      target.append(name);
    }

    $("feedback").dataset.kind = "";
    $("feedback").textContent = "Valitse oikea vaihtoehto.";
    renderChoices();
  }

  function renderChoices() {
    const choices = $("choices");
    choices.replaceChildren();
    choices.className = "choices " + (mode === "image-to-text" ? "text-choices" : "image-choices");
    choices.setAttribute("aria-label", mode === "image-to-text" ? "35 tekstivaihtoehtoa" : "35 karttamerkkikuvaa");

    const allMarks = shuffle(database.marks);
    allMarks.forEach((mark) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = mode === "image-to-text" ? "choice" : "choice image-choice";
      button.dataset.markId = mark.id;

      if (mode === "image-to-text") {
        button.textContent = mark.description || mark.name;
      } else {
        button.setAttribute("aria-label", mark.description || mark.name);
        button.title = "Karttamerkki";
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
      if (streak % 3 === 0) {
        score += 1;
        message += " Kolme oikein peräkkäin – bonus +1!";
      }

      button.classList.add("is-correct");
      $("feedback").dataset.kind = "success";
      $("feedback").textContent = message;
      locked = true;
      disableChoices();
      renderScoreboard();
      scheduleNextQuestion();
      return;
    }

    button.disabled = true;
    button.classList.add("is-wrong");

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
    scheduleNextQuestion();
  }

  function scheduleNextQuestion() {
    advanceHandle = window.setTimeout(() => {
      if (secondsLeft > 0) nextQuestion();
      else finishGame();
    }, 720);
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
    $("result-message").textContent = score > oldBest
      ? "Uusi ennätys! Hienosti tehty."
      : "Kokeile uudelleen ja ylitä oma ennätyksesi!";
    showScreen("result-view");
  }

  function returnToModes() {
    clearInterval(timerHandle);
    clearTimeout(advanceHandle);
    locked = true;
    showScreen("mode-view");
  }

  document.querySelectorAll("[data-mode]").forEach((button) => {
    button.addEventListener("click", () => startGame(button.dataset.mode));
  });
  $("change-mode-button").addEventListener("click", returnToModes);
  $("choose-mode-button").addEventListener("click", returnToModes);
  $("replay-button").addEventListener("click", () => startGame(mode));

  async function loadDatabase() {
    try {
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

  showScreen("loading-view");
  loadDatabase();
})();

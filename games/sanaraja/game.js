const TASKS_PER_LEVEL = 5;
const TRANSITION_BONUS = 5;

// Waypoints are percentages of the 16:9 parchment map. Intermediate points
// keep Kipinä close to the illustrated dotted trail between the six worlds.
const JOURNEY_ROUTES = {
  1: [[11.1,42.8],[14.0,48.5],[13.8,58.0],[17.0,64.0],[21.8,70.1]],
  2: [[21.8,70.1],[28.0,73.8],[33.5,73.0],[37.2,67.8],[35.7,59.0],[34.9,49.5],[36.7,42.2],[38.9,37.2]],
  3: [[38.9,37.2],[43.0,36.4],[45.4,40.5],[43.7,47.4],[46.2,52.0],[52.0,53.0],[56.7,51.0]],
  4: [[56.7,51.0],[61.0,52.0],[64.0,57.0],[64.3,63.0],[67.0,68.4],[69.5,71.2]],
  // From the valley, Kipinä follows the trail around the OUTSIDE of the
  // standing stones (south edge first, then the eastern bend) to the castle.
  5: [[69.5,71.2],[72.0,71.8],[75.0,72.5],[78.0,72.8],[81.0,72.7],
      [83.5,72.0],[85.5,70.8],[87.2,69.0],[88.3,66.8],[88.7,64.5],
      [88.4,62.2],[87.6,59.8],[86.4,57.4],[84.9,55.1],[83.7,52.8],
      [83.2,50.6],[83.5,48.6],[84.7,46.6],[86.5,44.5],[89.8,40.3]]
};
let journeyAnimation = null;
let journeyFallbackTimer = null;

const FINAL_STORY_TEXT = 'Viimeinen vihje johdatti Kipinän Lohikäärmeen linnaan. Korkeimman tornin ikkunassa välähti kultainen valo. ' +
  'Siellä oli Säihke! Kipinä lensi torniin niin nopeasti kuin pääsi. Ystävykset olivat viimein jälleen yhdessä. ' +
  'Kipinä huudahti: Etsin sinua kaikkialta! Säihke vastasi: Tiesin, että löydät minut! ' +
  'Yhdessä he lensivät takaisin Unohdettuun metsään. Metsä täyttyi iloisesta laulusta, ja ystävykset lupasivat pysyä aina lähellä toisiaan. ' +
  'Sinun avullasi Kipinä löysi Säihkeen. Ratkaisit kaikki tehtävät ja autoit kaksi ystävää jälleen yhteen. Hienosti tehty!';

// Additional world backgrounds are added here as each scene is completed.
const WORLD_SCENES = {
  2: {
    title: 'Sumun satama',
    description: 'Sumu peittää sataman. Lyhdyt näyttävät tietä laitureille.',
    image: 'images/sumun-satama.webp',
    alt: 'Sumun peittämä satama, laituri, purjelaiva ja majakka'
  },
  3: {
    title: 'Lohikäärmevuoret',
    description: 'Kapea kivipolku nousee korkealle vuorten yläpuolelle. Taivaalla liitää lohikäärme.',
    image: 'images/lohikaarmevuoret.webp',
    alt: 'Lumihuippuiset vuoret, sumuinen laakso ja kivinen polku'
  },
  4: {
    title: 'Salaisuuksien kirjasto',
    description: 'Vanhan kirjaston ikkunoista loistaa lämmin valo. Jokin kirja näyttää odottavan löytäjäänsä.',
    image: 'images/salaisuuksien-kirjasto.webp',
    alt: 'Suuri kynttilöin valaistu kirjasto, kirjahyllyt ja avoin taikakirja'
  },
  5: {
    title: 'Varjojen laakso',
    description: 'Kuu valaisee laakson kivipaasia. Niihin kaiverretut merkit alkavat hohtaa.',
    image: 'images/varjojen-laakso.webp',
    alt: 'Kuun valaisema sumuinen laakso ja hehkuvin merkein koristellut kivipaadet'
  },
  6: {
    title: 'Lohikäärmeen linna',
    description: 'Korkean kallion päällä kohoaa linna. Sen edustalla vartioi suuri lohikäärme.',
    image: 'images/lohikaarmeen-linna.webp',
    alt: 'Kallion päällä kohoava valaistu linna ja lohikäärme'
  }
};

const state = {
  allTasks: [],
  levels: [],
  transitionQuestions: [],
  levelIndex: 0,
  levelTasks: [],
  taskIndex: 0,
  solvedInLevel: 0,
  score: 0,
  attempts: 0,
  boundaries: new Set(),
  lockedBoundaries: new Set(),
  feedbackGroups: [],
  checked: false,
  completed: new Set(),
  activeTransitionQuestion: null,
  selectedTransitionOption: null,
  transitionQuestionAnswered: false,
  practiceMode: false,
  practicePool: [],
  practiceWordCount: 6,
  adventureSnapshot: null
};

const $ = (id) => document.getElementById(id);
const sentenceEl = $('sentence');
let scoreRewardTimeout = null;
let sfxAudioContext = null;

// Gentle synthesized sound effects keep the game self-contained (no extra assets).
function getSfxAudioContext() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return null;

  try {
    if (!sfxAudioContext) sfxAudioContext = new AudioContextClass();
    if (sfxAudioContext.state === 'suspended') {
      sfxAudioContext.resume().catch(() => {});
    }
    return sfxAudioContext;
  } catch (error) {
    return null;
  }
}

function playSoftTone(frequency, delay = 0, volume = 0.02, duration = 0.22, type = 'sine', endFrequency = null) {
  const context = getSfxAudioContext();
  if (!context) return;

  const start = context.currentTime + Math.max(0, delay);
  const oscillator = context.createOscillator();
  const envelope = context.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  if (endFrequency && endFrequency > 0) {
    oscillator.frequency.exponentialRampToValueAtTime(endFrequency, start + duration);
  }
  envelope.gain.setValueAtTime(0.0001, start);
  envelope.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), start + 0.012);
  envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(envelope);
  envelope.connect(context.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.025);
}

function playBell(frequency, delay = 0, intensity = 1, duration = 0.42) {
  // A clearer glass-like chime; the fundamental is about three times louder than v2.5.
  playSoftTone(frequency, delay, 0.066 * intensity, duration, 'sine');
  playSoftTone(frequency * 2.72, delay, 0.019 * intensity, duration * 0.68, 'sine');
}

function playScoreChime(hasBonus = false) {
  playBell(784, 0, 1.02, 0.44);
  playBell(1175, 0.075, 0.82, 0.4);
  if (hasBonus) {
    // The first-attempt reward gets a fuller, brighter flourish with a high sparkle.
    playBell(988, 0.16, 1.02, 0.46);
    playBell(1480, 0.28, 0.82, 0.5);
    playBell(1976, 0.42, 0.48, 0.44);
  }
}

function playJourneyStepSounds() {
  // Four quiet "tip, tip, tip, tip" sounds accompany Kipinä along the route.
  [0.32, 1.25, 2.18, 3.11].forEach((delay, index) => {
    playSoftTone(520 + index * 36, delay, 0.014, 0.13, 'sine', 390 + index * 30);
    playSoftTone(920 + index * 38, delay + 0.018, 0.0048, 0.16, 'sine');
  });
}

function playFanfareNote(frequency, delay, intensity = 1, duration = 0.42) {
  // A fuller triangle-wave tone gives the finale a warm, celebratory brass-like sound.
  playSoftTone(frequency, delay, 0.043 * intensity, duration, 'triangle');
  playSoftTone(frequency * 2, delay, 0.012 * intensity, duration * 0.68, 'sine');
}

function playFinaleFanfare() {
  // A longer ascending C-major fanfare, followed by a sustained triumphant chord.
  playFanfareNote(523, 0.02, 0.9, 0.48);
  playFanfareNote(659, 0.26, 0.98, 0.5);
  playFanfareNote(784, 0.52, 1.02, 0.52);
  playFanfareNote(1047, 0.8, 1.08, 0.68);
  playFanfareNote(1318, 1.12, 1.08, 0.82);
  playFanfareNote(1047, 1.52, 0.7, 0.66);
  playFanfareNote(1318, 1.52, 0.72, 0.74);
  playFanfareNote(1568, 1.52, 0.58, 0.88);
  playFanfareNote(523, 2.12, 0.74, 1.48);
  playFanfareNote(659, 2.12, 0.74, 1.48);
  playFanfareNote(784, 2.12, 0.78, 1.48);
  playFanfareNote(1047, 2.12, 0.9, 1.48);
  playFanfareNote(1318, 2.12, 0.5, 1.48);
}

function cleanSentence(text) {
  // Punctuation stays attached to its word; only whitespace is removed.
  return text.replace(/\s+/g, '');
}

function shuffle(items) {
  // Fisher–Yates: every sentence has an equal chance of appearing in the draw.
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function prepareLevel() {
  const level = state.levels[state.levelIndex];
  const pool = state.allTasks.filter(task => task.taso === level.taso);

  if (pool.length < TASKS_PER_LEVEL) {
    throw new Error(`Tasolla ${level.taso} täytyy olla vähintään ${TASKS_PER_LEVEL} lausetta.`);
  }

  // Pick five different sentences at random. No sentence repeats within this level.
  state.levelTasks = shuffle(pool).slice(0, TASKS_PER_LEVEL);
  state.taskIndex = 0;
  state.solvedInLevel = 0;
  state.activeTransitionQuestion = null;
  state.selectedTransitionOption = null;
  state.transitionQuestionAnswered = false;
  resetTaskState();
}

function resetTaskState() {
  state.boundaries = new Set();
  state.lockedBoundaries = new Set();
  state.feedbackGroups = [];
  state.checked = false;
  state.attempts = 0;
}

function currentTask() {
  return state.levelTasks[state.taskIndex];
}

function currentLevel() {
  return state.levels[state.levelIndex];
}

function applyWorldBackground() {
  const levelNumber = currentLevel()?.taso || 1;
  const scene = WORLD_SCENES[levelNumber];
  const imagePath = state.practiceMode ? 'images/harjoitteluareena.webp' :
    (scene ? scene.image : 'images/kipina-metsa.webp');
  const gameScreen = $('game-screen');

  // Harjoittelun taustakuva asetetaan sekä valintahuoneeseen että
  // varsinaiseen pelinäkymään: valintahuone piilotetaan harjoituksen alkaessa.
  if (state.practiceMode) {
    const practiceBackground =
      `linear-gradient(180deg, rgba(20, 12, 5, .08), rgba(20, 12, 5, .18)), url("${imagePath}?v=3")`;
    document.body.style.backgroundImage = 'none';
    gameScreen.style.backgroundImage = practiceBackground;
    gameScreen.style.backgroundSize = 'cover';
    gameScreen.style.backgroundPosition = 'center center';
    gameScreen.style.backgroundRepeat = 'no-repeat';
    $('practice-room').style.backgroundImage = practiceBackground;
    $('practice-room').style.backgroundSize = 'cover';
    $('practice-room').style.backgroundPosition = 'center center';
    $('practice-room').style.backgroundRepeat = 'no-repeat';
  } else {
    const backgroundLayers = `linear-gradient(180deg, rgba(3, 14, 17, .22), rgba(3, 14, 17, .34)), url("${imagePath}?v=2.1")`;
    [document.body, gameScreen].forEach(element => {
      element.style.backgroundImage = backgroundLayers;
      element.style.backgroundSize = 'cover';
      element.style.backgroundPosition = 'center center';
      element.style.backgroundRepeat = 'no-repeat';
      element.style.backgroundAttachment = 'fixed';
    });
    $('practice-room').style.backgroundImage = '';
  }

  document.body.dataset.worldLevel = String(levelNumber);
}

function expectedBounds() {
  let pos = 0;
  const result = [];
  currentTask().sanat.slice(0, -1).forEach(word => {
    pos += word.length;
    result.push(pos);
  });
  return result;
}

function allBounds() {
  return [...state.boundaries].sort((a, b) => a - b);
}

function fitSentenceToWidth() {
  if (!sentenceEl || !sentenceEl.isConnected) return;

  // Long strings wrap between individual character units. We keep the
  // intended reading size and never hide overflow or require horizontal scroll.
  sentenceEl.style.fontSize = '';
  sentenceEl.style.overflowX = 'visible';
}

function renderSentence() {
  const task = currentTask();
  sentenceEl.replaceChildren();
  sentenceEl.classList.remove('completed');
  sentenceEl.style.fontSize = '';

  if (state.completed.has(task.id)) {
    sentenceEl.classList.add('completed');
    sentenceEl.textContent = task.teksti;
    return;
  }

  const chars = cleanSentence(task.teksti).split('');
  const groups = state.feedbackGroups;

  chars.forEach((char, i) => {
    const unit = document.createElement('span');
    unit.className = 'sentence-unit';

    const group = groups.find(g => i >= g.start && i < g.end);
    const span = document.createElement('span');
    span.className = 'char' +
      (group?.status === 'good' ? ' good' : group?.status === 'bad' ? ' bad' : '');
    span.textContent = char;
    unit.appendChild(span);

    if (i < chars.length - 1) {
      const pos = i + 1;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'boundary';
      const locked = state.lockedBoundaries.has(pos);
      const selected = state.boundaries.has(pos);
      if (selected) button.classList.add('selected');
      if (locked) button.classList.add('locked');
      button.disabled = locked || state.completed.has(task.id);
      button.setAttribute(
        'aria-label',
        `Sanaraja kirjainten ${i + 1} ja ${i + 2} välissä${selected ? ', valittu' : ''}`
      );
      button.addEventListener('click', () => toggleBoundary(pos));
      unit.appendChild(button);
    }

    sentenceEl.appendChild(unit);
  });

  window.requestAnimationFrame(fitSentenceToWidth);
}

function toggleBoundary(pos) {
  if (state.checked || state.lockedBoundaries.has(pos)) return;
  if (state.boundaries.has(pos)) state.boundaries.delete(pos);
  else state.boundaries.add(pos);
  renderSentence();
}

function getFeedbackGroups() {
  const expected = expectedBounds();
  const chosen = allBounds();
  const sentenceLength = cleanSentence(currentTask().teksti).length;
  const common = [
    0,
    ...expected.filter(position => state.boundaries.has(position)),
    sentenceLength
  ];
  const groups = [];

  for (let i = 0; i < common.length - 1; i++) {
    const start = common[i];
    const end = common[i + 1];
    const expectedInside = expected.filter(p => p > start && p < end);
    const chosenInside = chosen.filter(p => p > start && p < end);
    const exact =
      expectedInside.length === chosenInside.length &&
      expectedInside.every((p, j) => p === chosenInside[j]);

    groups.push({ start, end, status: exact ? 'good' : 'bad' });
  }
  return groups;
}

let sentenceSpeechEnabled = true;

function getPlayerSentence() {
  const chars = cleanSentence(currentTask().teksti).split('');
  const boundaries = state.boundaries;
  return chars.map((char, index) => char + (boundaries.has(index + 1) ? ' ' : '')).join('').trim();
}

function speakPlayerSentence() {
  if (!sentenceSpeechEnabled || !('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) return;
  const text = getPlayerSentence();
  if (!text) return;
  const speech = window.speechSynthesis;
  speech.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'fi-FI';
  utterance.rate = 0.88;
  utterance.pitch = 1;
  const finnishVoice = speech.getVoices().find(voice => /^fi([-_]|$)/i.test(voice.lang));
  if (finnishVoice) utterance.voice = finnishVoice;
  speech.speak(utterance);
}

function checkAnswer() {
  if (state.checked || state.completed.has(currentTask().id)) return;

  state.attempts++;

  state.feedbackGroups = getFeedbackGroups();
  const allGood = state.feedbackGroups.every(group => group.status === 'good');

  const correctlyPlacedBounds = expectedBounds().filter(
    position => state.boundaries.has(position)
  );
  correctlyPlacedBounds.forEach(position => state.lockedBoundaries.add(position));

  if (allGood) {
    speakPlayerSentence();
    const firstAttemptBonus = state.attempts === 1;
    state.score += firstAttemptBonus ? 15 : 10;
    showScoreReward(10, firstAttemptBonus ? 5 : 0);
    playScoreChime(firstAttemptBonus);

    state.completed.add(currentTask().id);
    state.solvedInLevel++;

    if (state.practiceMode) {
      showFeedback(true, pickOne([
        'Hienosti tehty! Jatka samaan malliin!',
        'Mahtavaa! Löysit kaikki sanarajat!',
        'Juuri oikein! Olet taitava sanatutkija!',
        'Upea suoritus! Seuraava lause odottaa.'
      ]));
      $('check-button').hidden = true;
      $('next-button').hidden = false;
      $('next-button').textContent = 'Seuraava lause →';
      updateHeader();
      renderSentence();
      return;
    }

    const levelComplete = state.solvedInLevel === TASKS_PER_LEVEL;
    const finalLevel = state.levelIndex === state.levels.length - 1;
    const finalGame = levelComplete && finalLevel;

    let message;
    if (finalGame) {
      message = 'Seikkailu on pelastettu!';
    } else if (levelComplete) {
      message = 'Kaikki viisi löytyivät! Lue löytämäni vihje.';
    } else {
      message = pickOne([
        'Hienosti tehty!',
        'Juuri oikein!',
        'Mahtavaa!',
        'Hyvin löydetty!',
        'Jes! Jatka samaan tapaan!'
      ]);
    }

    showFeedback(true, message);
    $('check-button').hidden = true;

    if (levelComplete && !finalGame) {
      $('next-button').hidden = true;
      $('next-button').textContent = `Siirry tasolle ${currentLevel().taso + 1} →`;
      showTransitionQuestion();
    } else if (finalGame) {
      $('next-button').hidden = true;
    } else {
      $('next-button').hidden = false;
      $('next-button').textContent = 'Seuraava lause →';
    }
  } else {
    state.boundaries = new Set(state.lockedBoundaries);
    state.checked = true;
    showFeedback(
      false,
      pickOne([
        'Melkein! Kokeile vielä.',
        'Ei aivan – yritä uudelleen.',
        'Tutki vielä hetki!',
        'Hyvä yritys. Löydät kyllä!',
        'Kokeile toista jakoa.'
      ])
    );
    $('check-button').textContent = 'Tarkista uudelleen';
    $('check-button').disabled = true;
    window.setTimeout(() => {
      state.checked = false;
      $('check-button').disabled = false;
    }, 250);
  }

  updateHeader();
  renderSentence();
  if (finalGame) {
    window.setTimeout(showFinale, 1100);
  }
}

function pickOne(messages) {
  return messages[Math.floor(Math.random() * messages.length)];
}

function updateScoreDisplay() {
  $('score-total').textContent = state.score;
}

function showScoreReward(basePoints = 0, bonusPoints = 0) {
  updateScoreDisplay();

  const reward = $('score-reward');
  reward.replaceChildren();

  if (basePoints > 0) {
    const base = document.createElement('span');
    base.className = 'score-reward-main';
    base.textContent = `+${basePoints}`;
    reward.appendChild(base);
  }

  if (bonusPoints > 0) {
    const bonus = document.createElement('span');
    bonus.className = 'score-reward-bonus';
    bonus.textContent = `+${bonusPoints} BONUS`;
    reward.appendChild(bonus);
  }

  reward.classList.remove('show');
  // Force a reflow so the reward animation can replay on consecutive answers.
  void reward.offsetWidth;
  reward.classList.add('show');

  if (scoreRewardTimeout) window.clearTimeout(scoreRewardTimeout);
  scoreRewardTimeout = window.setTimeout(() => {
    reward.classList.remove('show');
  }, 1450);
}

function showFeedback(success, message) {
  const feedback = $('feedback');
  feedback.hidden = false;
  feedback.dataset.mood = success ? 'happy' : 'thinking';
  $('feedback-message').textContent = message;
}

function showTransitionQuestion() {
  const question = state.transitionQuestions.find(
    item => item.tasolta === currentLevel().taso
  );

  if (!question) {
    showFeedback(false, 'Tälle tasolle ei löytynyt siirtymäkysymystä. Tarkista lausepankin kysymystiedot.');
    return;
  }

  state.activeTransitionQuestion = question;
  state.selectedTransitionOption = null;
  state.transitionQuestionAnswered = false;

  $('feedback').hidden = true;
  $('transition-overlay').hidden = false;
  $('transition-question').hidden = false;
  $('next-level-button').hidden = true;
  $('transition-story').textContent = question.tarina;
  $('transition-prompt').textContent = question.kysymys;
  $('transition-result').hidden = true;
  $('transition-result').textContent = '';
  $('submit-transition-answer').hidden = false;
  $('submit-transition-answer').disabled = true;
  $('submit-transition-answer').textContent = 'Tarkista vastaus';
  $('next-button').hidden = true;

  const options = $('transition-options');
  options.replaceChildren();

  question.vaihtoehdot.forEach((option, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'transition-option';
    button.textContent = option;
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('click', () => selectTransitionOption(index));
    options.appendChild(button);
  });
}

function selectTransitionOption(index) {
  if (state.transitionQuestionAnswered) return;

  state.selectedTransitionOption = index;
  [...$('transition-options').children].forEach((button, buttonIndex) => {
    const selected = buttonIndex === index;
    button.classList.toggle('selected', selected);
    button.setAttribute('aria-pressed', String(selected));
  });
  $('submit-transition-answer').disabled = false;
}

function submitTransitionAnswer() {
  if (
    state.transitionQuestionAnswered ||
    state.selectedTransitionOption === null ||
    !state.activeTransitionQuestion
  ) return;

  const question = state.activeTransitionQuestion;
  const isCorrect = state.selectedTransitionOption === question.oikea;
  state.transitionQuestionAnswered = true;

  [...$('transition-options').children].forEach(button => {
    button.disabled = true;
  });

  const result = $('transition-result');
  result.hidden = false;

  if (isCorrect) {
    state.score += TRANSITION_BONUS;
    showScoreReward(0, TRANSITION_BONUS);
    result.className = 'transition-result correct';
    result.textContent = `Oikein! ${question.selitys}`;
  } else {
    const correctAnswer = question.vaihtoehdot[question.oikea];
    result.className = 'transition-result incorrect';
    result.textContent =
      `Oikea vastaus on: ${correctAnswer}. ${question.selitys}`;
  }

  $('submit-transition-answer').hidden = true;
  $('next-level-button').hidden = false;
  $('next-level-button').textContent =
    `Siirry tasolle ${question.seuraavalle_tasolle} →`;
}


function showJourneyMap(fromLevel, toLevel) {
  const overlay = $('journey-map-overlay');
  const dragon = $('journey-dragon-marker');
  const route = JOURNEY_ROUTES[fromLevel];
  const destination = WORLD_SCENES[toLevel] || {
    title: 'Unohdettu metsä'
  };

  if (!route || route.length < 2) {
    showWorldArrival();
    return;
  }

  if (journeyAnimation) {
    journeyAnimation.cancel();
    journeyAnimation = null;
  }
  if (journeyFallbackTimer) {
    window.clearTimeout(journeyFallbackTimer);
    journeyFallbackTimer = null;
  }

  $('journey-map-caption').textContent = `Kipinä kipittää kohti: ${destination.title}.`;
  document.querySelectorAll('.journey-stop').forEach(stop => {
    const level = Number(stop.dataset.level);
    stop.classList.toggle('visited', level < toLevel);
    stop.classList.toggle('active', level === toLevel);
    stop.classList.toggle('future', level > toLevel);
  });

  const start = route[0];
  const end = route[route.length - 1];
  dragon.style.left = `${start[0]}%`;
  dragon.style.top = `${start[1]}%`;
  dragon.style.transform = 'translate(-50%, -50%)';
  overlay.hidden = false;

  const reducedMotion = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finishJourney = () => {
    dragon.style.left = `${end[0]}%`;
    dragon.style.top = `${end[1]}%`;
    overlay.hidden = true;
    journeyAnimation = null;
    journeyFallbackTimer = null;
    showWorldArrival();
  };

  if (reducedMotion) {
    journeyFallbackTimer = window.setTimeout(finishJourney, 500);
    return;
  }

  const journeyDuration = 4100;
  playJourneyStepSounds();

  if (typeof dragon.animate !== 'function') {
    dragon.style.transition = `left ${journeyDuration}ms ease-in-out, top ${journeyDuration}ms ease-in-out`;
    window.requestAnimationFrame(() => {
      dragon.style.left = `${end[0]}%`;
      dragon.style.top = `${end[1]}%`;
    });
    journeyFallbackTimer = window.setTimeout(finishJourney, journeyDuration + 80);
    return;
  }

  const lengths = [0];
  for (let i = 1; i < route.length; i++) {
    const dx = route[i][0] - route[i - 1][0];
    const dy = route[i][1] - route[i - 1][1];
    lengths.push(lengths[lengths.length - 1] + Math.hypot(dx, dy));
  }
  const total = lengths[lengths.length - 1] || 1;
  const keyframes = route.map((point, index) => {
    const previous = route[Math.max(0, index - 1)];
    const next = route[Math.min(route.length - 1, index + 1)];
    const angle = Math.atan2(next[1] - previous[1], next[0] - previous[0]) * 7;
    return {
      left: `${point[0]}%`,
      top: `${point[1]}%`,
      transform: `translate(-50%, -50%) rotate(${Math.max(-12, Math.min(12, angle))}deg)`,
      offset: lengths[index] / total
    };
  });

  journeyAnimation = dragon.animate(keyframes, {
    duration: journeyDuration,
    easing: 'ease-in-out',
    fill: 'forwards'
  });
  journeyAnimation.onfinish = finishJourney;
}

function showWorldArrival() {
  const scene = WORLD_SCENES[currentLevel().taso];
  if (!scene) return;

  applyWorldBackground();
  const image = $('world-arrival-image');
  image.alt = scene.alt;
  image.src = `${scene.image}?v=2.1`;
  image.onerror = () => {
    $('world-arrival-description').textContent =
      'Maisema ei latautunut. Tarkista, että kuvatiedosto on mukana pelin images-kansiossa.';
  };
  $('world-arrival-title').textContent = scene.title;
  $('world-arrival-description').textContent = scene.description;
  $('world-arrival-overlay').hidden = false;
  $('enter-world-button').focus();
}

function showFinale() {
  applyWorldBackground();
  $('feedback').hidden = true;
  $('transition-overlay').hidden = true;
  $('world-arrival-overlay').hidden = true;
  $('journey-map-overlay').hidden = true;
  $('check-button').hidden = true;
  $('next-button').hidden = true;
  $('finale-score').textContent = String(state.score);
  $('finale-audio-note').textContent = '';
  $('finale-listen-button').textContent = '♫ Kuuntele lopputarina';
  $('finale-overlay').hidden = false;
  playFinaleFanfare();
  $('restart-adventure-button').focus();
}

function listenToFinale() {
  const button = $('finale-listen-button');
  const note = $('finale-audio-note');

  if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) {
    note.textContent = 'Tässä selaimessa ei ole käytettävissä puhetoimintoa.';
    return;
  }

  const speech = window.speechSynthesis;
  if (speech.speaking) {
    speech.cancel();
    button.textContent = '♫ Kuuntele lopputarina';
    return;
  }

  const utterance = new SpeechSynthesisUtterance(FINAL_STORY_TEXT);  utterance.lang = 'fi-FI';
  utterance.rate = 0.88;
  utterance.pitch = 0.96;
  const finnishVoice = speech.getVoices().find(voice => /^fi([-_]|$)/i.test(voice.lang));
  if (finnishVoice) utterance.voice = finnishVoice;

  utterance.onend = () => {
    button.textContent = '♫ Kuuntele lopputarina';
  };
  utterance.onerror = () => {
    button.textContent = '♫ Kuuntele lopputarina';
    note.textContent = 'Lopputarinan ääni ei käynnistynyt tällä laitteella.';
  };

  note.textContent = finnishVoice
    ? `Kerronta: ${finnishVoice.name}`
    : 'Kerronta käyttää laitteen suomenkielistä puheääntä, jos sellainen on saatavilla.';
  button.textContent = 'Pysäytä lopputarina';
  speech.speak(utterance);
}

function restartAdventure() {
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();

  state.levelIndex = 0;
  state.score = 0;
  state.completed = new Set();
  prepareLevel();

  $('finale-overlay').hidden = true;
  $('transition-overlay').hidden = true;
  $('world-arrival-overlay').hidden = true;
  $('journey-map-overlay').hidden = true;
  $('feedback').hidden = true;
  $('check-button').hidden = false;
  $('check-button').disabled = false;
  $('check-button').textContent = 'Tarkista';
  $('next-button').hidden = true;
  $('intro-screen').hidden = false;
  $('game-screen').hidden = true;
  document.body.classList.add('intro-active');

  updateHeader();
  updateScoreDisplay();
  renderSentence();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function developerSkipLevel() {
  if ($('game-screen').hidden || !$('finale-overlay').hidden) return;

  // On the last level, the same shortcut previews the complete ending.
  if (state.levelIndex >= state.levels.length - 1) {
    state.solvedInLevel = TASKS_PER_LEVEL;
    updateHeader();
    showFinale();
    return;
  }

  const previousLevel = currentLevel().taso;
  state.levelIndex++;
  try {
    prepareLevel();
  } catch (error) {
    showFeedback(false, error.message);
    return;
  }

  $('feedback').hidden = true;
  $('transition-overlay').hidden = true;
  $('world-arrival-overlay').hidden = true;
  $('check-button').hidden = false;
  $('check-button').disabled = false;
  $('check-button').textContent = 'Tarkista';
  $('next-button').hidden = true;
  $('next-button').textContent = 'Seuraava lause →';
  updateHeader();
  renderSentence();
  showJourneyMap(previousLevel, currentLevel().taso);
}

function handleDeveloperShortcut(event) {
  if (event.ctrlKey && event.altKey && event.shiftKey &&
      event.key === 'ArrowRight' && !event.repeat) {
    event.preventDefault();
    developerSkipLevel();
  }
}

function enterWorld() {
  applyWorldBackground();
  $('world-arrival-overlay').hidden = true;
  $('check-button').focus();
}

function nextTask() {
  if (state.practiceMode) {
    state.taskIndex++;
    if (state.taskIndex >= state.levelTasks.length) {
      state.levelTasks = shuffle(state.practicePool.map(task => ({
        ...task, id: `practice-${task.id}`
      })));
      state.completed = new Set();
      state.taskIndex = 0;
    }
    resetTaskState();
    $('feedback').hidden = true;
    $('check-button').hidden = false;
    $('check-button').disabled = false;
    $('check-button').textContent = 'Tarkista';
    $('next-button').hidden = true;
    updateHeader();
    renderSentence();
    return;
  }

  // The transition question must be answered before the next level opens.
  const levelComplete = state.solvedInLevel === TASKS_PER_LEVEL;
  const previousLevel = currentLevel().taso;
  let enteredNewLevel = false;

  if (levelComplete) {
    if (!state.transitionQuestionAnswered) return;
    if (state.levelIndex >= state.levels.length - 1) return;

    state.levelIndex++;
    enteredNewLevel = true;
    try {
      prepareLevel();
    } catch (error) {
      showFeedback(false, error.message);
      return;
    }
  } else {
    state.taskIndex++;
    resetTaskState();
  }

  $('feedback').hidden = true;
  $('transition-overlay').hidden = true;
  $('transition-question').hidden = false;
  $('next-level-button').hidden = true;
  $('check-button').hidden = false;
  $('check-button').disabled = false;
  $('check-button').textContent = 'Tarkista';
  $('next-button').hidden = true;
  $('next-button').textContent = 'Seuraava lause →';

  updateHeader();
  renderSentence();
  if (enteredNewLevel) showJourneyMap(previousLevel, currentLevel().taso);
}

function updateHeader() {
  applyWorldBackground();
  if (state.practiceMode) {
    $('progress-gems').hidden = true;
    $('task-title').textContent = 'Etsi sanojen väliset rajat';
    return;
  }
  $('progress-gems').hidden = false;
  const gems = [...$('progress-gems').children];
  gems.forEach((gem, index) => {
    const lit = index < state.solvedInLevel;
    gem.classList.toggle('lit', lit);
    gem.setAttribute('aria-hidden', 'true');
  });
  $('progress-gems').setAttribute(
    'aria-label',
    `Tason eteneminen: ${state.solvedInLevel} / ${TASKS_PER_LEVEL}`
  );
}

function startSanarajaPracticeMenu() {
  if (!state.practiceMode) {
    state.adventureSnapshot = {
      score: state.score,
      levelIndex: state.levelIndex,
      levelTasks: state.levelTasks,
      taskIndex: state.taskIndex,
      solvedInLevel: state.solvedInLevel,
      completed: state.completed,
      boundaries: state.boundaries,
      lockedBoundaries: state.lockedBoundaries,
      feedbackGroups: state.feedbackGroups,
      checked: state.checked,
      attempts: state.attempts,
      activeTransitionQuestion: state.activeTransitionQuestion,
      selectedTransitionOption: state.selectedTransitionOption,
      transitionQuestionAnswered: state.transitionQuestionAnswered,
      ui: {
        checkHidden: $('check-button').hidden,
        checkDisabled: $('check-button').disabled,
        checkText: $('check-button').textContent,
        nextHidden: $('next-button').hidden,
        nextText: $('next-button').textContent,
        feedbackHidden: $('feedback').hidden,
        feedbackText: $('feedback-message').textContent,
        feedbackMood: $('feedback').dataset.mood
      }
    };
  }
  state.practiceMode = true;
  $('game-screen').dataset.practice = 'true';
  state.practiceWordCount = Number($('practice-difficulty').value) + 3;
  state.practicePool = state.allTasks.filter(task =>
    state.practiceWordCount === 9 ? task.sanat.length >= 9 : task.sanat.length === state.practiceWordCount
  );
  if (!state.practicePool.length) {
    $('practice-level-description').textContent = 'Tälle vaikeustasolle ei löytynyt vielä tehtäviä.';
    return;
  }
  $('practice-room').hidden = false;
  $('game-stage').hidden = true;
  $('score-hud').hidden = true;
  $('practice-menu-button').hidden = true;
  $('feedback').hidden = true;
  $('transition-overlay').hidden = true;
  $('journey-map-overlay').hidden = true;
  $('world-arrival-overlay').hidden = true;
  $('finale-overlay').hidden = true;
  $('game-screen').hidden = false;
  $('intro-screen').hidden = true;
  document.body.classList.remove('intro-active');
  applyWorldBackground();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function updatePracticeDifficulty() {
  const value = Number($('practice-difficulty').value);
  const levels = [
    ['Lempeä', '4 sanaa', 'Lyhyt ja rauhallinen aloitus.'],
    ['Helppo', '5 sanaa', 'Harjoittele sanarajojen löytämistä.'],
    ['Reipas', '6 sanaa', 'Sopiva haaste harjoitteluun.'],
    ['Vaativa', '7 sanaa', 'Nyt tarvitaan jo tarkkaa silmää.'],
    ['Haastava', '8 sanaa', 'Tutki lausetta huolellisesti.'],
    ['Mestari', '9+ sanaa', 'Todellinen sanarajojen mestari!']
  ];
  const selected = levels[value - 1];
  $('practice-level-name').textContent = selected[0];
  $('practice-word-count').textContent = selected[1];
  $('practice-level-description').textContent = selected[2];
  state.practiceWordCount = value + 3;
}

function beginPractice() {
  const wordCount = state.practiceWordCount;
  const pool = state.allTasks.filter(task =>
    wordCount === 9 ? task.sanat.length >= 9 : task.sanat.length === wordCount
  );
  if (!pool.length) {
    $('practice-level-description').textContent = 'Tälle vaikeustasolle ei löytynyt vielä tehtäviä.';
    return;
  }

  state.practiceMode = true;
  $('game-screen').dataset.practice = 'true';
  state.practicePool = pool;
  state.levelTasks = shuffle(pool.map(task => ({ ...task, id: `practice-${task.id}` })));
  state.taskIndex = 0;
  state.solvedInLevel = 0;
  state.score = 0;
  state.completed = new Set();
  resetTaskState();

  $('practice-room').hidden = true;
  $('game-stage').hidden = false;
  $('score-hud').hidden = false;
  $('practice-menu-button').hidden = false;
  $('feedback').hidden = true;
  $('check-button').hidden = false;
  $('check-button').disabled = false;
  $('check-button').textContent = 'Tarkista';
  $('next-button').hidden = true;
  updateScoreDisplay();
  updateHeader();
  renderSentence();
  $('check-button').focus();
}

function returnToPracticeRoom() {
  if (!state.practiceMode) return;
  $('game-stage').hidden = true;
  $('practice-room').hidden = false;
  $('score-hud').hidden = true;
  $('feedback').hidden = true;
  applyWorldBackground();
}

function leavePracticeForIntro() {
  if (state.adventureSnapshot) {
    const snapshot = state.adventureSnapshot;
    Object.assign(state, snapshot);
    $('check-button').hidden = snapshot.ui.checkHidden;
    $('check-button').disabled = snapshot.ui.checkDisabled;
    $('check-button').textContent = snapshot.ui.checkText;
    $('next-button').hidden = snapshot.ui.nextHidden;
    $('next-button').textContent = snapshot.ui.nextText;
    $('feedback').hidden = snapshot.ui.feedbackHidden;
    $('feedback-message').textContent = snapshot.ui.feedbackText;
    if (snapshot.ui.feedbackMood) $('feedback').dataset.mood = snapshot.ui.feedbackMood;
    state.adventureSnapshot = null;
  }
  state.practiceMode = false;
  $('game-screen').removeAttribute('data-practice');
  $('progress-gems').hidden = false;
  updateScoreDisplay();
  updateHeader();
  renderSentence();
  $('practice-room').hidden = true;
  $('game-screen').hidden = true;
  $('intro-screen').hidden = false;
  document.body.classList.add('intro-active');
  document.body.removeAttribute('data-world-level');
}

async function init() {
  try {
    const response = await fetch('data/lausepankki.json');
    if (!response.ok) throw new Error('Lausepankkia ei voitu ladata.');
    const data = await response.json();

    if (!Array.isArray(data.tasot) || !Array.isArray(data.lauseet)) {
      throw new Error('Lausepankin rakenne ei ole oikea.');
    }
    if (!Array.isArray(data.siirtymakysymykset)) {
      throw new Error('Siirtymäkysymykset puuttuvat lausepankista.');
    }

    state.levels = [...data.tasot].sort((a, b) => a.taso - b.taso);
    state.allTasks = data.lauseet;
    state.transitionQuestions = data.siirtymakysymykset;

    if (!state.levels.length || !state.allTasks.length) {
      throw new Error('Lausepankki on tyhjä.');
    }

    state.allTasks.forEach(task => {
      if (!task.id || !task.teksti || !Array.isArray(task.sanat) ||
          task.sanat.join(' ') !== task.teksti) {
        throw new Error(`Lauseen ${task.id || '(tuntematon)'} tiedot eivät täsmää.`);
      }
      if (!state.levels.some(level => level.taso === task.taso)) {
        throw new Error(`Lauseelle ${task.id} ei löydy tasoa.`);
      }
    });

    state.levels.forEach(level => {
      const count = state.allTasks.filter(task => task.taso === level.taso).length;
      if (count < TASKS_PER_LEVEL) {
        throw new Error(`Tasolla ${level.taso} on vain ${count} lausetta; tarvitaan vähintään ${TASKS_PER_LEVEL}.`);
      }
    });

    // Every non-final level must have exactly one valid transition question.
    state.levels.slice(0, -1).forEach(level => {
      const q = state.transitionQuestions.filter(item => item.tasolta === level.taso);
      if (q.length !== 1 || !Array.isArray(q[0].vaihtoehdot) ||
          q[0].oikea < 0 || q[0].oikea >= q[0].vaihtoehdot.length) {
        throw new Error(`Tason ${level.taso} siirtymäkysymys ei ole oikein määritelty.`);
      }
    });

    prepareLevel();
    updateHeader();
    updateScoreDisplay();
    renderSentence();

    $('speech-toggle').addEventListener('click', () => {
      sentenceSpeechEnabled = !sentenceSpeechEnabled;
      const button = $('speech-toggle');
      button.setAttribute('aria-pressed', String(sentenceSpeechEnabled));
      button.setAttribute('aria-label', sentenceSpeechEnabled ? 'Puhe päällä' : 'Puhe pois');
      button.title = sentenceSpeechEnabled ? 'Puhe päällä' : 'Puhe pois';
      button.querySelector('.speech-label').textContent = sentenceSpeechEnabled ? 'Puhe päällä' : 'Puhe pois';
      button.querySelector('[aria-hidden="true"]').textContent = sentenceSpeechEnabled ? '🔊' : '🔇';
      if (!sentenceSpeechEnabled && 'speechSynthesis' in window) window.speechSynthesis.cancel();
    });
    $('check-button').addEventListener('click', checkAnswer);
    $('next-button').addEventListener('click', nextTask);
    $('submit-transition-answer').addEventListener('click', submitTransitionAnswer);
    $('next-level-button').addEventListener('click', nextTask);
    $('enter-world-button').addEventListener('click', enterWorld);
    $('finale-listen-button').addEventListener('click', listenToFinale);
    $('restart-adventure-button').addEventListener('click', restartAdventure);
    $('practice-difficulty').addEventListener('input', updatePracticeDifficulty);
    $('practice-start-button').addEventListener('click', beginPractice);
    $('practice-menu-button').addEventListener('click', leavePracticeForIntro);
    $('practice-back-intro').addEventListener('click', leavePracticeForIntro);
    updatePracticeDifficulty();
    window.addEventListener('keydown', handleDeveloperShortcut);
    window.addEventListener('resize', fitSentenceToWidth);
  } catch (error) {
    $('task-title').textContent = 'Lausepankin lataaminen epäonnistui';
    $('sentence').textContent = error.message;
  }
}

init();
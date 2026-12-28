(() => {
  const introScreen = document.getElementById('intro-screen');
  const gameScreen = document.getElementById('game-screen');
  const listenButton = document.getElementById('listen-story');
  const stopButton = document.getElementById('stop-story');
  const speechNote = document.getElementById('speech-note');
  const glossaryCard = document.getElementById('glossary-card');
  const glossaryWord = document.querySelector('[data-open-glossary="suomu"]');
  const startButton = document.getElementById('start-adventure');
  const practiceButton = document.getElementById('start-practice');
  const fullscreenButtons = [
    document.getElementById('fullscreen-toggle'),
    document.getElementById('game-fullscreen-toggle')
  ].filter(Boolean);
  const backgroundMusic = document.getElementById('background-music');
  const musicButtons = [
    document.getElementById('intro-music-toggle'),
    document.getElementById('game-music-toggle')
  ].filter(Boolean);
  let musicTurnedOffByUser = false;

  const storyForSpeech =
    'Unohdetun metsän reunassa asuivat kaksi pientä lohikäärmettä: sininen Kipinä ja kultainen Säihke. ' +
    'He olivat parhaat ystävät. He leikkivät, tutkivat metsää ja lensivät yhdessä korkealle. ' +
    'Eräänä aamuna Säihke ei tullut tapaamispaikalle. Häntä ei löytynyt mistään. ' +
    'Vain pieni kultainen suomu ja vanha kartta olivat jääneet jäljelle. ' +
    'Kartassa oli kuusi salaperäistä paikkaa. Kipinä päätti etsiä ystävänsä. ' +
    'Autatko Kipinää löytämään Säihkeen?';

  function updateMusicButtons() {
    const playing = backgroundMusic && !backgroundMusic.paused && !backgroundMusic.ended;
    musicButtons.forEach(button => {
      const label = button.querySelector('.music-label');
      const text = playing ? 'Musiikki pois' : 'Musiikki päälle';
      if (label) label.textContent = text;
      button.setAttribute('aria-label', text);
      button.setAttribute('aria-pressed', String(Boolean(playing)));
      button.title = playing ? 'Sammuta taustamusiikki' : 'Käynnistä taustamusiikki';
    });
  }

  async function startBackgroundMusic() {
    if (!backgroundMusic || musicTurnedOffByUser || !backgroundMusic.paused) return;
    try {
      await backgroundMusic.play();
    } catch (error) {
      // Browsers may block autoplay with sound. The first ordinary user
      // interaction below retries playback, and the visible button always
      // remains available as a manual fallback.
    }
    updateMusicButtons();
  }

  async function toggleBackgroundMusic() {
    if (!backgroundMusic) return;
    if (backgroundMusic.paused || backgroundMusic.ended) {
      musicTurnedOffByUser = false;
      try {
        await backgroundMusic.play();
      } catch (error) {
        // Leave the control in the "Musiikki päälle" state if playback is blocked.
      }
    } else {
      musicTurnedOffByUser = true;
      backgroundMusic.pause();
    }
    updateMusicButtons();
  }

  musicButtons.forEach(button => {
    button.addEventListener('click', toggleBackgroundMusic);
  });

  if (backgroundMusic) {
    backgroundMusic.addEventListener('play', updateMusicButtons);
    backgroundMusic.addEventListener('pause', updateMusicButtons);
    backgroundMusic.addEventListener('ended', updateMusicButtons);
    // Attempt autoplay. If the browser blocks it, the first non-music user
    // gesture starts it without restarting on the intro -> game transition.
    startBackgroundMusic();

    const tryOnFirstPointer = (event) => {
      if (musicButtons.some(button => button.contains(event.target))) return;
      startBackgroundMusic();
    };
    document.addEventListener('pointerdown', tryOnFirstPointer, { once: true });
    document.addEventListener('keydown', () => startBackgroundMusic(), { once: true });
  }
  updateMusicButtons();

  function hasSpeech() {
    return 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
  }

  function getFinnishVoice() {
    if (!hasSpeech()) return null;
    const voices = window.speechSynthesis.getVoices();
    return voices.find(voice => /^fi([-_]|$)/i.test(voice.lang)) || null;
  }

  function speak(text, rate = 0.88) {
    if (!hasSpeech()) {
      speechNote.textContent = 'Tässä selaimessa ei ole käytettävissä puhetoimintoa.';
      return false;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'fi-FI';
    utterance.rate = rate;
    utterance.pitch = 0.96;
    const voice = getFinnishVoice();
    if (voice) utterance.voice = voice;

    utterance.onstart = () => {
      listenButton.querySelector('span:last-child').textContent = 'Kerronta käynnissä';
      stopButton.hidden = false;
      speechNote.textContent = voice ? `Puheääni: ${voice.name}` : 'Käytössä on laitteen valitsema puheääni.';
    };
    utterance.onend = () => resetSpeechControls();
    utterance.onerror = () => {
      resetSpeechControls();
      speechNote.textContent = 'Puheäänen käynnistäminen ei onnistunut tällä laitteella.';
    };

    window.speechSynthesis.speak(utterance);
    return true;
  }

  function resetSpeechControls() {
    listenButton.querySelector('span:last-child').textContent = 'Kuuntele tarina';
    stopButton.hidden = true;
  }

  listenButton.addEventListener('click', () => speak(storyForSpeech, 0.86));
  stopButton.addEventListener('click', () => {
    if (hasSpeech()) window.speechSynthesis.cancel();
    resetSpeechControls();
  });

  // Opening the glossary is silent. The explanation is spoken only after
  // the learner explicitly presses the audio button inside the glossary.
  glossaryWord.addEventListener('click', () => {
    glossaryCard.hidden = !glossaryCard.hidden;
    glossaryWord.setAttribute('aria-expanded', String(!glossaryCard.hidden));
  });

  document.getElementById('close-glossary').addEventListener('click', () => {
    glossaryCard.hidden = true;
    glossaryWord.setAttribute('aria-expanded', 'false');
    glossaryWord.focus();
  });

  document.getElementById('speak-word').addEventListener('click', () => {
    speak('Suomu on pieni, kova levy, joka peittää esimerkiksi kalan ihoa. Lohikäärmeen suomut ovat kuin pieniä suojapanssareita.', 0.82);
  });

  function updateFullscreenButtons() {
    const active = Boolean(document.fullscreenElement);
    fullscreenButtons.forEach(button => {
      button.setAttribute('aria-pressed', String(active));
      const label = button.querySelector('.fullscreen-label');
      if (label) label.textContent = active ? 'Poistu koko näytöstä' : 'Koko näytölle';
      button.title = active ? 'Poistu koko näytöstä (Esc)' : 'Näytä koko näytöllä';
      button.setAttribute('aria-label', button.title);
    });
  }

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      } else {
        speechNote.textContent = 'Koko näytön tila ei ole tämän selaimen käytettävissä. Voit käyttää selaimen omaa koko näytön komentoa.';
      }
    } catch (error) {
      speechNote.textContent = 'Selain ei sallinut koko näytön tilaa. Kokeile selaimen omaa koko näytön komentoa.';
    }
    updateFullscreenButtons();
  }

  fullscreenButtons.forEach(button => {
    button.addEventListener('click', toggleFullscreen);
  });
  document.addEventListener('fullscreenchange', updateFullscreenButtons);
  updateFullscreenButtons();

  startButton.addEventListener('click', () => {
    if (hasSpeech()) window.speechSynthesis.cancel();
    introScreen.hidden = true;
    gameScreen.hidden = false;
    document.body.classList.remove('intro-active');
    window.scrollTo({ top: 0, behavior: 'instant' });
  });

  practiceButton.addEventListener('click', () => {
    if (hasSpeech()) window.speechSynthesis.cancel();
    if (typeof window.startSanarajaPracticeMenu === 'function') {
      window.startSanarajaPracticeMenu();
    }
  });

  document.body.classList.add('intro-active');

  if (!hasSpeech()) {
    listenButton.disabled = true;
    listenButton.title = 'Puhetoiminto ei ole käytettävissä tässä selaimessa.';
  }
})();
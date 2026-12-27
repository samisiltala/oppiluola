
    (() => {
      const viewport = document.getElementById('viewport');
      const image = document.getElementById('mapImage');
      const readout = document.getElementById('zoomReadout');

      let scale = 1;
      let minScale = 1;
      let maxScale = 6;
      let x = 0;
      let y = 0;
      let pointers = new Map();
      let dragStart = null;
      let pinchStart = null;
      let editorMode = false;
      let pendingPoint = null;
      let targets = [];
      let currentQuestion = null;
      let answered = false;
      let reverseMode = false;
      let currentChoices = [];
      let score = 0;
      let streak = 0;
      let lives = 3;
      let questionsDone = 0;
      let questionStartedAt = 0;
      let gameOver = false;
      let advanceTimer = null;
      let audioContext = null;
      const categories = [...document.getElementById('categorySelect').options].map(o => o.value);
      const targetLayer = document.getElementById('targetLayer');
      const taskPanel = document.getElementById('taskPanel');
      const panelText = document.getElementById('panelText');
      const targetCount = document.getElementById('targetCount');
      const editorControls = document.getElementById('editorControls');
      const playControls = document.getElementById('playControls');
      const saveTarget = document.getElementById('saveTarget');

      try { targets = JSON.parse(localStorage.getItem('karttasalapoliisiTargets') || '[]'); } catch { targets = []; }

      function renderTargets() {
        targetLayer.innerHTML = '';
        if (pendingPoint) {
          const preview = document.createElement('div');
          preview.className = 'pending-dot';
          preview.style.left = `${pendingPoint.x}px`;
          preview.style.top = `${pendingPoint.y}px`;
          targetLayer.appendChild(preview);
        }
        targets.forEach((point, index) => {
          const dot = document.createElement('div');
          dot.className = 'target-dot';
          dot.style.left = `${point.x}px`;
          dot.style.top = `${point.y}px`;
          dot.title = `Kohde ${index + 1}`;
          targetLayer.appendChild(dot);
        });
        targetCount.textContent = `Tallennettuja kohteita: ${targets.length} / 10`;
        apply();
      }
      function persistTargets() {
        localStorage.setItem('karttasalapoliisiTargets', JSON.stringify(targets));
        renderTargets();
      }
      function setMode(mode) {
        if (advanceTimer) { clearTimeout(advanceTimer); advanceTimer = null; }
        editorMode = mode === 'edit';
        document.getElementById('editorToggle').textContent = editorMode ? 'Sulje opettajan työkalut' : 'Opettajalle';
        document.getElementById('dashboard').hidden = mode !== 'home';
        document.getElementById('homeToggle').hidden = mode === 'home';
        document.getElementById('directionToggle').hidden = mode !== 'play';
        document.getElementById('directionToggle').textContent = reverseMode ? 'Vaihda: etsi selitys' : 'Vaihda: etsi karttamerkki';
        document.getElementById('gameHud').hidden = mode !== 'play';
        editorControls.hidden = !editorMode;
        playControls.hidden = mode !== 'play';
        panelText.textContent = editorMode
          ? 'Valitse karttamerkki ja napsauta kartalta juuri sen merkin kohdalle. Lisää enintään 10 kohdetta.'
          : mode === 'play'
            ? 'Tutki karttaa rauhassa. Voit zoomata hiiren rullalla tai +/−-painikkeilla ja liikuttaa karttaa vetämällä. Valitse sitten oikea vastaus.'
            : 'Valitse Pelaa ja lähde tutkimaan suunnistuskarttaa! Voit zoomata hiiren rullalla tai +/−-painikkeilla ja liikuttaa karttaa vetämällä.';
        document.getElementById('scoreLine').hidden = mode !== 'play';
        if (mode === 'play') { score = 0; streak = 0; lives = 3; questionsDone = 0; gameOver = false; updateHud(); document.getElementById('bonusBig').textContent = '—'; }
        pendingPoint = null;
        saveTarget.disabled = true;
        if (mode === 'play') askQuestion();
        else { document.getElementById('question').textContent = ''; document.getElementById('answers').innerHTML = ''; }
      }
      function askQuestion() {
        const q = document.getElementById('question');
        const answers = document.getElementById('answers');
        const feedback = document.getElementById('feedback');
        feedback.textContent = '';
        document.getElementById('nextQuestion').hidden = true;
        answered = false;
        if (gameOver) return;
        questionStartedAt = performance.now();
        document.getElementById('nextQuestion').textContent = 'Seuraava tehtävä';
        if (targets.length < 4) {
          q.textContent = 'Tarvitset vähintään neljä merkittyä kohdetta ennen pelaamista.';
          answers.innerHTML = '';
          document.getElementById('nextQuestion').disabled = true;
          return;
        }
        document.getElementById('nextQuestion').disabled = false;
        answers.innerHTML = '';
        targetLayer.innerHTML = '';
        if (!reverseMode) {
          currentQuestion = targets[Math.floor(Math.random() * targets.length)];
          q.textContent = 'Mikä karttamerkki on ympyröity?';
          const wrong = [...new Set(categories.filter(c => c !== currentQuestion.category))];
          const choices = [currentQuestion.category];
          while (choices.length < 4 && wrong.length) { const i = Math.floor(Math.random() * wrong.length); choices.push(wrong.splice(i, 1)[0]); }
          choices.sort(() => Math.random() - .5).forEach(choice => addAnswer(choice, choice === currentQuestion.category));
          addRing(currentQuestion, '');
        } else {
          const unique = [...new Map(targets.map(t => [t.category, t])).values()];
          if (unique.length < 4) { q.textContent = 'Tarvitset vähintään neljä erilaista karttamerkkiä.'; return; }
          currentQuestion = unique[Math.floor(Math.random() * unique.length)];
          currentChoices = [currentQuestion, ...unique.filter(t => t !== currentQuestion).sort(() => Math.random() - .5).slice(0,3)].sort(() => Math.random() - .5);
          q.textContent = `Etsi kartalta tämä karttamerkki: ${currentQuestion.category}`;
          currentChoices.forEach((point, i) => {
            const letter = String.fromCharCode(65+i);
            addRing(point, letter);
            addAnswer(letter, point === currentQuestion);
          });
        }
        apply();

        function addAnswer(label, correct) {
          const b = document.createElement('button'); b.type = 'button'; b.textContent = label;
          b.addEventListener('click', () => { if (answered) return; answered = true;
            questionsDone++;
            const seconds = (performance.now() - questionStartedAt) / 1000;
            if (correct) {
              let earned = 100;
              if (seconds < 5) { earned += 100; feedback.textContent = 'Salamannopea löytö! +200 pistettä!'; playDing(); playBonusDing(); }
              else if (seconds < 10) { earned += 50; feedback.textContent = 'Nopea löytö! +150 pistettä!'; playDing(); playBonusDing(); }
              else { feedback.textContent = 'Oikein! +100 pistettä!'; playDing(); }
              score += earned; streak++; document.getElementById('bonusBig').textContent = earned > 100 ? `+${earned-100}` : '—'; feedback.style.color = '#b9f0ad'; b.classList.add('answer-correct'); celebrate();
            } else {
              streak = 0; document.getElementById('bonusBig').textContent = '—'; lives--; feedback.textContent = `Ei aivan. Oikea vastaus: ${reverseMode ? String.fromCharCode(65 + currentChoices.indexOf(currentQuestion)) : currentQuestion.category}.`; feedback.style.color = '#ffd0a8'; b.classList.add('answer-wrong'); playWrongDing();
            }
            updateHud();
            // Näytä oikea vastaus hetken ajan ennen automaattista siirtymistä.
            if (reverseMode) {
              const idx = currentChoices.indexOf(currentQuestion);
              const rings = targetLayer.querySelectorAll('.choice-ring');
              if (rings[idx]) { rings[idx].classList.add('correct'); if (!correct) rings[idx].classList.add('reveal'); }
            } else if (!correct) {
              const correctButton = [...answers.querySelectorAll('button')].find(button => button.textContent === currentQuestion.category);
              if (correctButton) correctButton.classList.add('answer-correct', 'reveal');
            }
            const delay = correct ? 650 : 1650;
            advanceTimer = setTimeout(() => {
              advanceTimer = null;
              if (lives <= 0 || questionsDone >= 20) finishGame();
              else askQuestion();
            }, delay);
          });
          answers.appendChild(b);
        }
        function addRing(point, label) {
          const ring = document.createElement('div'); ring.className = label ? 'choice-ring' : 'target-dot'; ring.style.left = `${point.x}px`; ring.style.top = `${point.y}px`;
          targetLayer.appendChild(ring);
          if (label) { const tag = document.createElement('div'); tag.className = 'choice-label'; tag.style.left = `${point.x}px`; tag.style.top = `${point.y}px`; tag.textContent = label; targetLayer.appendChild(tag); }
        }
      }

      function updateHud() {
        document.getElementById('scoreLine').textContent = `✦ ${score} pistettä`;
        document.getElementById('scoreBig').textContent = score.toLocaleString('fi-FI');
        document.getElementById('hearts').textContent = '♥ '.repeat(Math.max(0,lives)).trim() || '♡ ♡ ♡';
        document.getElementById('roundLine').textContent = `Tehtävä ${Math.min(questionsDone + 1,20)} / 20`;
      }
      function finishGame() {
        gameOver = true;
        document.getElementById('question').textContent = lives <= 0 ? 'Elämät loppuivat!' : 'Kaikki 20 tehtävää suoritettu!';
        document.getElementById('answers').innerHTML = '';
        document.getElementById('feedback').textContent = `Kierroksen tulos: ${score} pistettä · Oikeita vastauksia ${questionsDone - (3-lives)} / ${questionsDone}`;
        document.getElementById('nextQuestion').textContent = 'Pelaa uudelleen';
        document.getElementById('nextQuestion').disabled = false;
        document.getElementById('nextQuestion').hidden = false;
        celebrate();
      }
      function playBonusDing() {
        try {
          const AudioCtx = window.AudioContext || window.webkitAudioContext;
          if (!AudioCtx) return;
          audioContext ||= new AudioCtx();
          if (audioContext.state === 'suspended') audioContext.resume();
          const now = audioContext.currentTime;
          [1046.5,1318.5,1568].forEach((freq,i)=>{const o=audioContext.createOscillator(),g=audioContext.createGain();o.type='triangle';o.frequency.value=freq;g.gain.setValueAtTime(.0001,now+i*.055);g.gain.exponentialRampToValueAtTime(.09,now+i*.055+.012);g.gain.exponentialRampToValueAtTime(.0001,now+i*.055+.18);o.connect(g);g.connect(audioContext.destination);o.start(now+i*.055);o.stop(now+i*.055+.2);});
        } catch (_) {}
      }
      function playWrongDing() {
        // Lyhyt, leikkisä kaksiosainen tööttäys väärälle vastaukselle.
        try {
          const AudioCtx = window.AudioContext || window.webkitAudioContext;
          if (!AudioCtx) return;
          audioContext ||= new AudioCtx();
          if (audioContext.state === 'suspended') audioContext.resume();
          const now = audioContext.currentTime;
          [0, 0.16].forEach((offset, index) => {
            const osc = audioContext.createOscillator();
            const gain = audioContext.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(index === 0 ? 245 : 195, now + offset);
            gain.gain.setValueAtTime(0.0001, now + offset);
            gain.gain.exponentialRampToValueAtTime(0.055, now + offset + 0.018);
            gain.gain.setValueAtTime(0.055, now + offset + 0.095);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.14);
            osc.connect(gain);
            gain.connect(audioContext.destination);
            osc.start(now + offset);
            osc.stop(now + offset + 0.15);
          });
        } catch (_) {}
      }

      function playDing() {
        try {
          const AudioCtx = window.AudioContext || window.webkitAudioContext;
          if (!AudioCtx) return;
          audioContext ||= new AudioCtx();
          if (audioContext.state === 'suspended') audioContext.resume();
          const now = audioContext.currentTime;
          [659.25, 880, 1046.5].forEach((freq, i) => {
            const osc = audioContext.createOscillator(); const gain = audioContext.createGain();
            osc.type = 'sine'; osc.frequency.value = freq;
            gain.gain.setValueAtTime(0.0001, now + i * 0.075);
            gain.gain.exponentialRampToValueAtTime(0.12, now + i * 0.075 + 0.015);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.075 + 0.22);
            osc.connect(gain); gain.connect(audioContext.destination);
            osc.start(now + i * 0.075); osc.stop(now + i * 0.075 + 0.24);
          });
        } catch (_) {}
      }
      function celebrate() {
        const rect = viewport.getBoundingClientRect();
        for (let i = 0; i < 9; i++) {
          const el = document.createElement('span'); el.className = 'spark'; el.textContent = i % 2 ? '✦' : '✧';
          el.style.left = `${rect.width * 0.52}px`; el.style.top = `${rect.height * 0.48}px`;
          el.style.setProperty('--dx', `${(Math.random() - .5) * 150}px`); el.style.setProperty('--dy', `${(Math.random() - .5) * 110}px`);
          viewport.appendChild(el); setTimeout(() => el.remove(), 900);
        }
      }

      function clamp(value, min, max) {
        return Math.min(max, Math.max(min, value));
      }

      function fitMap() {
        const vw = viewport.clientWidth;
        const vh = viewport.clientHeight;
        const iw = image.naturalWidth;
        const ih = image.naturalHeight;
        if (!iw || !ih || !vw || !vh) return;

        minScale = Math.min(vw / iw, vh / ih);
        scale = minScale;
        maxScale = minScale * 6;
        x = (vw - iw * scale) / 2;
        y = (vh - ih * scale) / 2;
        apply();
      }

      function keepMapInView() {
        const vw = viewport.clientWidth;
        const vh = viewport.clientHeight;
        const w = image.naturalWidth * scale;
        const h = image.naturalHeight * scale;

        if (w <= vw) x = (vw - w) / 2;
        else x = clamp(x, vw - w, 0);

        if (h <= vh) y = (vh - h) / 2;
        else y = clamp(y, vh - h, 0);
      }

      function apply() {
        keepMapInView();
        image.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
        targetLayer.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
        targetLayer.style.transformOrigin = '0 0';
        readout.textContent = `${Math.round(scale / minScale * 100)} %`;
      }

      function zoomAt(nextScale, clientX, clientY) {
        const rect = viewport.getBoundingClientRect();
        const px = clientX - rect.left;
        const py = clientY - rect.top;
        const ratio = nextScale / scale;
        x = px - (px - x) * ratio;
        y = py - (py - y) * ratio;
        scale = clamp(nextScale, minScale, maxScale);
        apply();
      }

      function zoomCenter(factor) {
        const rect = viewport.getBoundingClientRect();
        zoomAt(scale * factor, rect.left + rect.width / 2, rect.top + rect.height / 2);
      }

      image.addEventListener('load', fitMap);
      image.addEventListener('error', () => {
        document.querySelector('.hint').textContent =
          'Karttakuvaa ei löytynyt. Tarkista tiedosto: assets/kokonniemi.webp';
      });

      document.getElementById('zoomIn').addEventListener('click', () => zoomCenter(1.25));
      document.getElementById('zoomOut').addEventListener('click', () => zoomCenter(1 / 1.25));
      document.getElementById('resetView').addEventListener('click', fitMap);

      viewport.addEventListener('wheel', event => {
        event.preventDefault();
        const factor = event.deltaY < 0 ? 1.15 : 1 / 1.15;
        zoomAt(scale * factor, event.clientX, event.clientY);
      }, { passive: false });

      viewport.addEventListener('pointerdown', event => {
        // Käyttöliittymän painikkeet eivät saa käynnistää kartan raahausta
        // tai kaapata niiden klikkausta pointer capturella.
        if (event.target.closest('button, #dashboard, #taskPanel, select, input, a')) return;
        if (event.pointerType === 'mouse' && event.button !== 0) return;
        viewport.setPointerCapture(event.pointerId);
        pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

        if (pointers.size === 1) {
          dragStart = { pointerX: event.clientX, pointerY: event.clientY, x, y };
          pinchStart = null;
          viewport.classList.add('dragging');
        } else if (pointers.size === 2) {
          const pts = [...pointers.values()];
          const distance = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
          const centerX = (pts[0].x + pts[1].x) / 2;
          const centerY = (pts[0].y + pts[1].y) / 2;
          pinchStart = { distance, scale, centerX, centerY };
          dragStart = null;
        }
      });

      viewport.addEventListener('pointermove', event => {
        if (!pointers.has(event.pointerId)) return;
        pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

        if (pointers.size === 1 && dragStart) {
          x = dragStart.x + event.clientX - dragStart.pointerX;
          y = dragStart.y + event.clientY - dragStart.pointerY;
          apply();
        } else if (pointers.size === 2 && pinchStart) {
          const pts = [...pointers.values()];
          const distance = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
          const centerX = (pts[0].x + pts[1].x) / 2;
          const centerY = (pts[0].y + pts[1].y) / 2;
          const nextScale = clamp(
            pinchStart.scale * distance / pinchStart.distance,
            minScale,
            maxScale
          );
          zoomAt(nextScale, centerX, centerY);
        }
      });

      function endPointer(event) {
        if (editorMode && pointers.has(event.pointerId) && dragStart) {
          const moved = Math.hypot(event.clientX - dragStart.pointerX, event.clientY - dragStart.pointerY);
          if (moved < 6 && targets.length < 10) {
            const rect = viewport.getBoundingClientRect();
            const px = (event.clientX - rect.left - x) / scale;
            const py = (event.clientY - rect.top - y) / scale;
            if (px >= 0 && py >= 0 && px <= image.naturalWidth && py <= image.naturalHeight) {
              pendingPoint = { x: px, y: py };
              saveTarget.disabled = false;
              renderTargets();
              panelText.textContent = 'Keltainen rengas näyttää valitsemasi kohdan. Jos se on oikean merkin päällä, paina Tallenna kohta.';
            }
          }
        }
        pointers.delete(event.pointerId);
        if (pointers.size === 1) {
          const remaining = [...pointers.values()][0];
          dragStart = { pointerX: remaining.x, pointerY: remaining.y, x, y };
          pinchStart = null;
        } else {
          dragStart = null;
          pinchStart = null;
          if (!pointers.size) viewport.classList.remove('dragging');
        }
      }
      viewport.addEventListener('pointerup', endPointer);
      viewport.addEventListener('pointercancel', endPointer);
      document.getElementById('editorToggle').addEventListener('click', () => setMode(editorMode ? 'home' : 'edit'));
      document.getElementById('homeToggle').addEventListener('click', () => setMode('home'));
      // Fullscreen is requested directly from the player's click, as browsers require a user gesture.
      async function enterGameFullscreen() {
        const root = document.querySelector('.app');
        if (!document.fullscreenElement && root && root.requestFullscreen) {
          try { await root.requestFullscreen(); } catch (_) { /* Browser may block fullscreen; game still works normally. */ }
        }
      }
      document.getElementById('startNormal').addEventListener('click', () => { enterGameFullscreen(); reverseMode = false; setMode('play'); });
      document.getElementById('startReverse').addEventListener('click', () => { enterGameFullscreen(); reverseMode = true; setMode('play'); });
      saveTarget.addEventListener('click', (event) => {
        event.preventDefault();
        if (!pendingPoint) {
          panelText.textContent = 'Valitse ensin kohta kartalta napsauttamalla sitä.';
          return;
        }
        if (targets.length >= 10) {
          panelText.textContent = 'Tehtäväpankissa on jo 10 kohdetta. Poista ensin jokin kohde.';
          return;
        }
        const newTarget = { ...pendingPoint, category: document.getElementById('categorySelect').value };
        targets.push(newTarget);
        try {
          persistTargets();
          pendingPoint = null;
          saveTarget.disabled = true;
          panelText.textContent = `Kohde tallennettu (${targets.length}/10). Valitse seuraava karttamerkki.`;
        } catch (error) {
          targets.pop();
          panelText.textContent = `Tallennus epäonnistui: ${error.message}. Kokeile avata peli Live Serverillä.`;
          renderTargets();
        }
      });
      document.getElementById('undoTarget').addEventListener('click', () => { targets.pop(); persistTargets(); });
      document.getElementById('nextQuestion').addEventListener('click', () => { if (gameOver) { document.getElementById('nextQuestion').textContent='Seuraava tehtävä'; document.getElementById('nextQuestion').disabled=false; setMode('play'); } else askQuestion(); });
      document.getElementById('directionToggle').addEventListener('click', () => { reverseMode = !reverseMode; document.getElementById('directionToggle').textContent = reverseMode ? 'Vaihda: etsi selitys' : 'Vaihda: etsi karttamerkki'; askQuestion(); });
      renderTargets();
      // Avaa peli suoraan, jos tehtäväpankki on jo rakennettu. Muussa tapauksessa näytä aloitusnäkymä.
      setMode('home');
      window.addEventListener('resize', fitMap);
    })();
  
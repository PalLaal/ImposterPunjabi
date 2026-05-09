// ========================================
// Imposter – Game Logic
// ========================================

(function () {
  "use strict";

  // ---------- State ----------
  const state = {
    language: "punjabi", // "punjabi" | "deutsch"
    mode: null,        // "classic" | "undercover"
    playerCount: 4,
    category: "alle",
    playerNames: [],
    imposterIndex: -1,
    secretWord: null,   // word for majority
    imposterWord: null, // word for imposter (undercover mode)
    currentReveal: 0,
    wordRevealed: false,
    votes: {},          // { voterIndex: votedForIndex }
    currentVoter: 0,
    timerSeconds: 120,
    timerRunning: false,
    timerInterval: null,
  };

  // ---------- DOM Helpers ----------
  const $ = (id) => document.getElementById(id);
  const $$ = (sel) => document.querySelectorAll(sel);
  const screens = $$(".screen");

  function showScreen(id) {
    screens.forEach((s) => s.classList.remove("active"));
    const target = $(id);
    target.classList.add("active");
    target.style.animation = "none";
    target.offsetHeight;
    target.style.animation = "";
  }

  function vibrate(ms = 30) {
    if (navigator.vibrate) navigator.vibrate(ms);
  }

  function goHome() {
    vibrate();
    clearInterval(state.timerInterval);
    state.timerRunning = false;
    state.mode = null;
    $$(".mode-card[data-mode]").forEach((c) => c.classList.remove("selected"));
    $("btn-mode-next").disabled = true;
    showScreen("screen-home");
  }

  // ---------- HOME ----------
  $("btn-start").addEventListener("click", () => {
    vibrate();
    showScreen("screen-mode");
  });

  $("btn-howto").addEventListener("click", () => {
    vibrate();
    showScreen("screen-howto");
  });

  $("btn-howto-back").addEventListener("click", () => {
    vibrate();
    showScreen("screen-home");
  });

  // ---------- LANGUAGE SELECT ----------
  $$("#lang-cards .mode-card").forEach((card) => {
    card.addEventListener("click", () => {
      vibrate();
      $$("#lang-cards .mode-card").forEach((c) => c.classList.remove("selected"));
      card.classList.add("selected");
      state.language = card.dataset.lang;
      checkModeReady();
    });
  });

  // ---------- MODE SELECT ----------
  $$(".mode-card[data-mode]").forEach((card) => {
    card.addEventListener("click", () => {
      vibrate();
      $$(".mode-card[data-mode]").forEach((c) => c.classList.remove("selected"));
      card.classList.add("selected");
      state.mode = card.dataset.mode;
      checkModeReady();
    });
  });

  function checkModeReady() {
    $("btn-mode-next").disabled = !state.mode;
  }

  $("btn-mode-next").addEventListener("click", () => {
    if (!state.mode) return;
    vibrate();
    buildCategoryChips();
    showScreen("screen-players");
  });

  $("btn-mode-back").addEventListener("click", () => {
    vibrate();
    showScreen("screen-home");
  });

  // ---------- PLAYER COUNT & CATEGORY ----------
  function updateCountDisplay() {
    $("player-count").textContent = state.playerCount;
    $("btn-minus").disabled = state.playerCount <= 3;
    $("btn-plus").disabled = state.playerCount >= 10;
  }

  $("btn-minus").addEventListener("click", () => {
    if (state.playerCount > 3) { state.playerCount--; vibrate(); updateCountDisplay(); }
  });

  $("btn-plus").addEventListener("click", () => {
    if (state.playerCount < 10) { state.playerCount++; vibrate(); updateCountDisplay(); }
  });

  function buildCategoryChips() {
    const grid = $("category-grid");
    grid.innerHTML = '<div class="chip selected" data-cat="alle">🎲 Alle</div>';
    const cats = state.language === "deutsch" ? GERMAN_CATEGORIES : CATEGORIES;
    cats.forEach((cat) => {
      const chip = document.createElement("div");
      chip.className = "chip";
      chip.dataset.cat = cat.id;
      chip.textContent = cat.label;
      grid.appendChild(chip);
    });
    state.category = "alle";
    attachChipListeners();
  }

  function attachChipListeners() {
    $$("#category-grid .chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        vibrate();
        $$("#category-grid .chip").forEach((c) => c.classList.remove("selected"));
        chip.classList.add("selected");
        state.category = chip.dataset.cat;
      });
    });
  }

  $("btn-players-next").addEventListener("click", () => {
    vibrate();
    buildNameInputs();
    showScreen("screen-names");
  });

  $("btn-players-back").addEventListener("click", () => {
    vibrate();
    showScreen("screen-mode");
  });

  // ---------- NAMES ----------
  function buildNameInputs() {
    const container = $("name-inputs");
    container.innerHTML = "";
    for (let i = 0; i < state.playerCount; i++) {
      const row = document.createElement("div");
      row.className = "name-input-row";
      row.innerHTML = `
        <span>${i + 1}.</span>
        <input type="text" placeholder="Spieler ${i + 1}" data-index="${i}" maxlength="15" autocomplete="off">
      `;
      container.appendChild(row);
    }
  }

  $("btn-names-next").addEventListener("click", () => {
    vibrate();
    collectNames();
    startGame();
  });

  $("btn-names-back").addEventListener("click", () => {
    vibrate();
    showScreen("screen-players");
  });

  function collectNames() {
    state.playerNames = [];
    const inputs = $$("#name-inputs input");
    inputs.forEach((inp, i) => {
      state.playerNames.push(inp.value.trim() || `Spieler ${i + 1}`);
    });
  }

  // ---------- GAME START ----------
  function startGame() {
    state.imposterIndex = Math.floor(Math.random() * state.playerCount);
    state.currentReveal = 0;
    state.wordRevealed = false;
    state.votes = {};
    state.currentVoter = 0;

    if (state.language === "deutsch") {
      if (state.mode === "classic") {
        state.secretWord = pickGermanClassicWord();
        state.imposterWord = null;
      } else {
        const pair = pickGermanUndercoverPair();
        state.secretWord = pair.word1;
        state.imposterWord = pair.word2;
      }
    } else {
      if (state.mode === "classic") {
        state.secretWord = pickClassicWord();
        state.imposterWord = null;
      } else {
        const pair = pickUndercoverPair();
        state.secretWord = pair.word1;
        state.imposterWord = pair.word2;
      }
    }

    showRevealScreen();
  }

  function pickClassicWord() {
    let pool = [];
    if (state.category === "alle") {
      Object.values(CLASSIC_WORDS).forEach((arr) => pool.push(...arr));
    } else {
      pool = CLASSIC_WORDS[state.category] || [];
    }
    if (pool.length === 0) {
      Object.values(CLASSIC_WORDS).forEach((arr) => pool.push(...arr));
    }
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function pickGermanClassicWord() {
    let pool = [];
    if (state.category === "alle") {
      Object.values(GERMAN_WORDS).forEach((arr) => pool.push(...arr));
    } else {
      pool = GERMAN_WORDS[state.category] || [];
    }
    if (pool.length === 0) {
      Object.values(GERMAN_WORDS).forEach((arr) => pool.push(...arr));
    }
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function pickUndercoverPair() {
    let pool = UNDERCOVER_PAIRS;
    if (state.category !== "alle") {
      const filtered = pool.filter((p) => p.cat === state.category);
      if (filtered.length > 0) pool = filtered;
    }
    const pair = pool[Math.floor(Math.random() * pool.length)];
    if (Math.random() > 0.5) {
      return { word1: pair.word2, word2: pair.word1 };
    }
    return pair;
  }

  function pickGermanUndercoverPair() {
    let pool = GERMAN_UNDERCOVER_PAIRS;
    if (state.category !== "alle") {
      const filtered = pool.filter((p) => p.cat === state.category);
      if (filtered.length > 0) pool = filtered;
    }
    const pair = pool[Math.floor(Math.random() * pool.length)];
    if (Math.random() > 0.5) {
      return { word1: pair.word2, word2: pair.word1 };
    }
    return pair;
  }

  // ---------- REVEAL ----------
  function showRevealScreen() {
    showScreen("screen-reveal");
    updateRevealUI();
  }

  function updateRevealUI() {
    const i = state.currentReveal;
    const total = state.playerCount;
    const progress = ((i) / total) * 100;
    $("reveal-progress").style.width = progress + "%";
    $("reveal-player-name").textContent = state.playerNames[i];

    state.wordRevealed = false;
    const area = $("reveal-area");
    area.className = "reveal-area hidden-state";
    $("reveal-hidden-content").style.display = "flex";
    $("reveal-hidden-content").style.flexDirection = "column";
    $("reveal-hidden-content").style.alignItems = "center";
    $("reveal-shown-content").style.display = "none";
    $("btn-reveal-next").style.display = "none";
  }

  $("reveal-area").addEventListener("click", () => {
    if (state.wordRevealed) return;
    vibrate(50);
    state.wordRevealed = true;

    const isImposter = state.currentReveal === state.imposterIndex;
    const area = $("reveal-area");
    const shown = $("reveal-shown-content");
    const isDeutsch = state.language === "deutsch";

    $("reveal-hidden-content").style.display = "none";
    shown.style.display = "flex";
    shown.style.flexDirection = "column";
    shown.style.alignItems = "center";

    if (isImposter && state.mode === "classic") {
      area.className = "reveal-area imposter-state";
      shown.innerHTML = `
        <div class="imposter-emoji">🕵️</div>
        <div class="imposter-label">DU BIST DER IMPOSTER!</div>
        <div class="imposter-hint">Du kennst das Wort nicht.<br>Versuche nicht aufzufallen!</div>
      `;
    } else if (isImposter && state.mode === "undercover") {
      area.className = "reveal-area imposter-state";
      const w = state.imposterWord;
      if (isDeutsch) {
        shown.innerHTML = `
          <div class="imposter-emoji">🕶️</div>
          <div class="imposter-label">UNDERCOVER!</div>
          <div class="reveal-word-punjabi" style="color:var(--accent-red);font-family:var(--font-ui)">${w.word}</div>
          <div class="imposter-hint">Dein Wort ist anders als das der anderen!</div>
        `;
      } else {
        shown.innerHTML = `
          <div class="imposter-emoji">🕶️</div>
          <div class="imposter-label">UNDERCOVER!</div>
          <div class="reveal-word-punjabi" style="color:var(--accent-red)">${w.punjabi}</div>
          <div class="reveal-word-translit">${w.translit}</div>
          <div class="reveal-word-meaning">${w.meaning}</div>
          <div class="imposter-hint">Dein Wort ist anders als das der anderen!</div>
        `;
      }
    } else {
      area.className = "reveal-area shown-state";
      const w = state.secretWord;
      if (isDeutsch) {
        shown.innerHTML = `
          <div class="reveal-word-punjabi" style="font-family:var(--font-ui)">${w.word}</div>
        `;
      } else {
        shown.innerHTML = `
          <div class="reveal-word-punjabi">${w.punjabi}</div>
          <div class="reveal-word-translit">${w.translit}</div>
          <div class="reveal-word-meaning">${w.meaning}</div>
        `;
      }
    }

    $("btn-reveal-next").style.display = "flex";
  });

  $("btn-reveal-next").addEventListener("click", () => {
    vibrate();
    state.currentReveal++;
    if (state.currentReveal >= state.playerCount) {
      startDiscussion();
    } else {
      updateRevealUI();
    }
  });

  // ---------- DISCUSSION ----------
  function startDiscussion() {
    state.timerSeconds = 120;
    state.timerRunning = true;
    showScreen("screen-discussion");
    updateTimerDisplay();
    clearInterval(state.timerInterval);
    state.timerInterval = setInterval(timerTick, 1000);
    $("btn-timer-toggle").textContent = "⏸ Pause";
  }

  function timerTick() {
    if (!state.timerRunning) return;
    state.timerSeconds--;
    if (state.timerSeconds <= 0) {
      state.timerSeconds = 0;
      state.timerRunning = false;
      clearInterval(state.timerInterval);
      vibrate(200);
    }
    updateTimerDisplay();
  }

  function updateTimerDisplay() {
    const m = Math.floor(state.timerSeconds / 60);
    const s = state.timerSeconds % 60;
    $("timer-display").textContent = `${m}:${s.toString().padStart(2, "0")}`;
  }

  $("btn-timer-toggle").addEventListener("click", () => {
    vibrate();
    if (state.timerRunning) {
      state.timerRunning = false;
      $("btn-timer-toggle").textContent = "▶ Weiter";
    } else if (state.timerSeconds > 0) {
      state.timerRunning = true;
      $("btn-timer-toggle").textContent = "⏸ Pause";
    }
  });

  $("btn-timer-reset").addEventListener("click", () => {
    vibrate();
    state.timerSeconds = 120;
    state.timerRunning = true;
    clearInterval(state.timerInterval);
    state.timerInterval = setInterval(timerTick, 1000);
    updateTimerDisplay();
    $("btn-timer-toggle").textContent = "⏸ Pause";
  });

  $("btn-vote").addEventListener("click", () => {
    vibrate();
    clearInterval(state.timerInterval);
    state.timerRunning = false;
    state.currentVoter = 0;
    state.votes = {};
    showVoteScreen();
  });

  // ---------- VOTING ----------
  function showVoteScreen() {
    showScreen("screen-vote");
    updateVoteUI();
  }

  function updateVoteUI() {
    const voter = state.currentVoter;
    $("vote-instruction").textContent = `${state.playerNames[voter]} – wer ist der Imposter?`;

    const grid = $("vote-grid");
    grid.innerHTML = "";
    for (let i = 0; i < state.playerCount; i++) {
      if (i === voter) continue;
      const btn = document.createElement("button");
      btn.className = "vote-btn";
      const initials = state.playerNames[i].substring(0, 2).toUpperCase();
      btn.innerHTML = `<div class="vote-avatar">${initials}</div> ${state.playerNames[i]}`;
      btn.addEventListener("click", () => {
        vibrate();
        state.votes[voter] = i;
        state.currentVoter++;
        if (state.currentVoter >= state.playerCount) {
          showResults();
        } else {
          showScreen("screen-vote");
          updateVoteUI();
        }
      });
      grid.appendChild(btn);
    }
  }

  $("btn-skip-vote").addEventListener("click", () => {
    vibrate();
    showResults();
  });

  // ---------- RESULTS ----------
  function showResults() {
    showScreen("screen-results");
    const isDeutsch = state.language === "deutsch";

    const voteCounts = {};
    for (let i = 0; i < state.playerCount; i++) voteCounts[i] = 0;
    Object.values(state.votes).forEach((v) => { voteCounts[v] = (voteCounts[v] || 0) + 1; });

    let maxVotes = 0;
    let accused = -1;
    Object.entries(voteCounts).forEach(([idx, count]) => {
      if (count > maxVotes) { maxVotes = count; accused = parseInt(idx); }
    });

    const imposterCaught = accused === state.imposterIndex;
    const hasVotes = Object.keys(state.votes).length > 0;

    if (hasVotes && imposterCaught) {
      $("result-emoji").textContent = "🎉";
      $("result-title").textContent = "Imposter gefunden!";
    } else if (hasVotes && !imposterCaught) {
      $("result-emoji").textContent = "😈";
      $("result-title").textContent = "Imposter entkommen!";
    } else {
      $("result-emoji").textContent = "🕵️";
      $("result-title").textContent = "Auflösung";
    }

    $("result-imposter").textContent = `Der Imposter war: ${state.playerNames[state.imposterIndex]}`;

    // Secret word display
    const w = state.secretWord;
    if (isDeutsch) {
      $("result-word-punjabi").textContent = w.word;
      $("result-word-punjabi").style.fontFamily = "var(--font-ui)";
      $("result-word-detail").textContent = "";
    } else {
      $("result-word-punjabi").textContent = w.punjabi;
      $("result-word-punjabi").style.fontFamily = "";
      $("result-word-detail").textContent = `${w.translit} – ${w.meaning}`;
    }

    // Undercover word
    if (state.mode === "undercover" && state.imposterWord) {
      $("result-undercover-section").style.display = "block";
      const w2 = state.imposterWord;
      if (isDeutsch) {
        $("result-word2-punjabi").textContent = w2.word;
        $("result-word2-punjabi").style.fontFamily = "var(--font-ui)";
        $("result-word2-detail").textContent = "";
      } else {
        $("result-word2-punjabi").textContent = w2.punjabi;
        $("result-word2-punjabi").style.fontFamily = "";
        $("result-word2-detail").textContent = `${w2.translit} – ${w2.meaning}`;
      }
    } else {
      $("result-undercover-section").style.display = "none";
    }

    // Vote breakdown
    const vr = $("vote-results");
    if (hasVotes) {
      let html = '<div class="result-word-label" style="margin-top:12px">Stimmen</div>';
      for (let i = 0; i < state.playerCount; i++) {
        const count = voteCounts[i] || 0;
        const isImp = i === state.imposterIndex;
        html += `<div class="vote-result-row${isImp ? " is-imposter" : ""}">
          <span class="vote-result-name">${state.playerNames[i]}${isImp ? " 🕵️" : ""}</span>
          <span class="vote-result-count">${count} ${count === 1 ? "Stimme" : "Stimmen"}</span>
        </div>`;
      }
      vr.innerHTML = html;
    } else {
      vr.innerHTML = "";
    }
  }

  // ---------- PLAY AGAIN / HOME ----------
  $("btn-play-again").addEventListener("click", () => {
    vibrate();
    startGame();
  });

  $("btn-go-home").addEventListener("click", goHome);

  // ---------- ABORT BUTTONS ----------
  $("btn-abort-reveal").addEventListener("click", goHome);
  $("btn-abort-discuss").addEventListener("click", goHome);
  $("btn-abort-vote").addEventListener("click", goHome);

  // ---------- Init ----------
  updateCountDisplay();

})();

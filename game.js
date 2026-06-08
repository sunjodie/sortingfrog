const CSV_FILE = "word_forms.csv";

const ROUND_SECONDS = 60;
const SPRINT_CARDS_PER_ROUND = 10;
const PRACTICE_CARDS_PER_ROUND = 12;

const CATEGORIES = [
  { name: "Noun", icon: "â– ", clue: "person, place, thing, idea" },
  { name: "Verb", icon: "â†¯", clue: "action or state" },
  { name: "Adjective", icon: "âœ¦", clue: "describes a noun" },
  { name: "Adverb", icon: "âž¤", clue: "how, when, where, how much" }
];

const TRAP_RULES = {
  suffix: "Check whether the word names an idea, shows an action, describes a noun, or describes an action.",
  "ly-trap": "Do not trust -ly alone. Find the noun or verb it works with.",
  exam: "Use the sentence frame first, then the word-family pattern.",
  "word-family": "Related words can have different jobs. Check the exact form in the sentence.",
  "word job": "Ask what job the word is doing in this sentence."
};

const state = {
  phase: "menu",
  words: [],
  deck: [],
  active: [],
  sorted: [],
  missed: [],
  notReached: [],
  selectedId: null,
  draggingId: null,
  score: 0,
  streak: 0,
  bestStreak: 0,
  attempts: 0,
  correct: 0,
  firstTryCorrect: 0,
  repairedCount: 0,
  roundTotal: 0,
  roundCorrect: 0,
  round: 1,
  difficulty: 1,
  seconds: ROUND_SECONDS,
  endsAt: 0,
  timerId: null,
  lastUrgencySecond: -1,
  muted: false,
  practiceMode: false,
  bestScore: 0,
  frogState: "ready",
  frogLine: "One word. Four lily pads. Choose the right job.",
  feedbackKind: "",
  feedbackTitle: "Ready",
  feedbackText: "Drag a word into its best category. Tap a card first if dragging is awkward.",
  wordStatus: "Loading word pack..."
};

const els = {};

const FROG_SVG = `
  <svg class="frog-art" viewBox="0 0 160 132" role="img" aria-label="Syntax Frog study buddy">
    <circle class="frog-glow" cx="64" cy="68" r="52"></circle>
    <path class="frog-leg frog-leg-left" d="M18 83c-9 7-11 22-2 31 8 8 25 8 36-2L42 88c-8-3-17-2-24 5Z"></path>
    <path class="frog-leg frog-leg-right" d="M110 83c9 7 11 22 2 31-8 8-25 8-36-2l10-24c8-3 17-2 24 5Z"></path>
    <path class="frog-body" d="M16 76c0-14 5-26 14-35-3-14 7-26 21-25 11 1 19 8 24 21 7-2 15-2 22 0 5-13 13-20 24-21 14-1 24 11 21 25 9 9 14 21 14 35 0 32-25 48-78 48-37 0-62-16-62-48Z"></path>
    <path class="frog-belly" d="M38 80c0 23 19 36 66 30-9 13-27 20-40 20-32 0-51-15-51-42 0-12 4-23 12-31-1 5-2 11-2 18Z"></path>
    <circle class="frog-eye frog-eye-left" cx="46" cy="41" r="8"></circle>
    <circle class="frog-eye frog-eye-right" cx="88" cy="41" r="8"></circle>
    <path class="frog-eye-happy frog-eye-happy-left" d="M39 41c4 5 11 5 15 0"></path>
    <path class="frog-eye-happy frog-eye-happy-right" d="M81 41c4 5 11 5 15 0"></path>
    <path class="frog-brow frog-brow-left" d="M37 32c5-3 10-3 15 0"></path>
    <path class="frog-brow frog-brow-right" d="M80 32c5-3 10-3 15 0"></path>
    <circle class="frog-cheek frog-cheek-left" cx="40" cy="57" r="5"></circle>
    <circle class="frog-cheek frog-cheek-right" cx="92" cy="57" r="5"></circle>
    <path class="frog-mouth frog-mouth-ready" d="M55 54c5 7 17 7 22 0"></path>
    <path class="frog-mouth frog-mouth-correct" d="M51 53c7 12 24 12 31 0"></path>
    <path class="frog-mouth frog-mouth-wrong" d="M54 61c6-5 18-5 24 0"></path>
    <path class="frog-mouth frog-mouth-hint" d="M58 57c3 3 10 3 13 0"></path>
    <path class="frog-foot frog-foot-left" d="M41 104c2 11 8 17 18 17m-10-13 3 12m8-13-4 12"></path>
    <path class="frog-foot frog-foot-right" d="M87 104c-2 11-8 17-18 17m10-13-3 12m-8-13 4 12"></path>
    <path class="frog-sparkle" d="M99 20l3 7 7 3-7 3-3 7-3-7-7-3 7-3Z"></path>
  </svg>
`;

function $(id) { return document.getElementById(id); }
function html(value) {
  return String(value ?? "").replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
}
function splitCats(value) {
  return String(value || "").split(/[|;,]/).map((v) => normalizeCategory(v)).filter(Boolean);
}
function normalizeCategory(value) {
  const clean = String(value || "").trim().toLowerCase().replace(/\s+/g, " ");
  if (!clean) return "";
  if (clean.includes("noun")) return "Noun";
  if (clean.includes("verb") && !clean.includes("adverb")) return "Verb";
  if (clean.includes("adjective")) return "Adjective";
  if (clean.includes("adverb")) return "Adverb";
  return value.trim();
}
function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }
function shuffle(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let inQuotes = false;
  const src = String(text || "").replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    const next = src[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') { cell += '"'; i++; }
      else if (ch === '"') inQuotes = false;
      else cell += ch;
      continue;
    }
    if (ch === '"') inQuotes = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else if (ch !== "\r") cell += ch;
  }
  if (cell.length || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => String(c).trim()));
}

function csvToObjects(text) {
  const rows = parseCsv(text);
  if (!rows.length) return [];
  const headers = rows.shift().map((h) => String(h).trim().toLowerCase());
  return rows.map((cells) => {
    const obj = {};
    headers.forEach((header, index) => { obj[header] = String(cells[index] ?? "").trim(); });
    return obj;
  });
}

function normalizeRows(rows) {
  return rows.map((row, index) => {
    const word = String(row.word || "").trim();
    const correct = normalizeCategory(row.correct_category || row.correctCategory || row.category);
    const accepted = splitCats(row.accepted_categories || row.acceptedCategories || correct);
    const difficulty = clamp(Number(row.difficulty) || 1, 1, 3);
    if (!word || !correct) return null;
    return {
      id: String(row.id || `${word}-${index}`),
      word,
      correctCategory: correct,
      acceptedCategories: accepted.length ? accepted : [correct],
      sentence: String(row.sentence || "").trim(),
      sentence2: String(row.sentence2 || row.second_sentence || row.secondSentence || "").trim(),
      explanation: String(row.explanation || `${word} belongs in ${correct}.`).trim(),
      difficulty,
      family: String(row.word_family || row.family || "").trim(),
      trapType: String(row.trap_type || row.tags || "").trim(),
      hint: String(row.hint || "Ask what job the word is doing in the sentence.").trim(),
      targetPhrase: "",
      commonWrong: normalizeCategory(row.common_wrong || row.commonWrong || ""),
      whyWrong: String(row.why_wrong || row.whyWrong || "").trim(),
      repairTest: String(row.repair_test || row.repairTest || row.hint || "Ask what job the word is doing here.").trim(),
      tries: 0,
      usedHint: false
    };
  }).filter(Boolean);
}

function loadBestScore() {
  try {
    return Number(localStorage.getItem("sorting-frog-best-v1")) || 0;
  } catch {
    return 0;
  }
}

function saveBestScore() {
  try {
    localStorage.setItem("sorting-frog-best-v1", String(state.bestScore));
  } catch {
    // Ignore storage failures.
  }
}

async function loadCsv() {
  try {
    const response = await fetch(CSV_FILE, { cache: "no-store" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const rows = normalizeRows(csvToObjects(await response.text()));
    if (!rows.length) throw new Error("No valid rows");
    state.words = rows;
    state.wordStatus = `${rows.length} words loaded.`;
  } catch {
    console.warn(`Could not load ${CSV_FILE}.`);
    state.words = [];
    state.wordStatus = `Could not load ${CSV_FILE}. Check that it is uploaded beside index.html.`;
  }
  sync();
}

function renderShell() {
  return `
    <section class="game">
      <header class="topbar">
        <div class="brand">
          <p class="kicker">parts-of-speech sorter</p>
          <h1 class="title">The Sorting Frog</h1>
          <p class="subtitle">Help the frog place each word on the right lily pad: noun, verb, adjective, or adverb. Sort by its job in the sentence, not by spelling only.</p>
        </div>
        <div class="stats" aria-live="polite">
          <div class="stat"><span>Score</span><strong id="score">0</strong></div>
          <div class="stat"><span>Focus</span><strong id="streak">0</strong></div>
          <div class="stat"><span>Round</span><strong id="round">1</strong></div>
          <div class="stat"><span>Time</span><strong id="time">60</strong></div>
        </div>
      </header>

      <section id="menu" class="menu-grid">
        <div class="panel">
          <h2>Sorting Sprint</h2>
          <p class="rules">One word card appears at a time. Click a category or drag the card to the best category. On phones, tap a category.</p>
          <p class="rules">Each card shows one word in one sentence. Choose the category that applies in that sentence only.</p>
          <div class="button-row">
            <button id="startBtn" class="primary">Start Sprint</button>
            <button id="practiceBtn" class="secondary">Practice Mode</button>
            <button id="muteBtn" class="ghost">Sound: On</button>
          </div>
          <p id="bestLine" class="csv-status"></p>
          <p class="rules"><strong>Important:</strong> Some words can do many jobs, but this game asks what job the word is doing here.</p>
        </div>
        <div class="panel">
          <h2>Quick Tests</h2>
          <ul class="pill-list">
            <li>Noun: can name a thing or idea</li>
            <li>Verb: action or state</li>
            <li>Adjective: describes a noun</li>
            <li>Adverb: how, when, where, how much</li>
          </ul>
        </div>
      </section>

      <section id="play" class="play-area hidden">
        <div class="panel round-strip">
          <strong id="roundInfo">Round 1: clear forms</strong>
          <div class="meter" aria-label="time remaining"><div id="timeFill" class="meter-fill"></div></div>
          <div class="button-row" style="margin:0">
            <button id="speakBtn" class="secondary">Say</button>
            <button id="hintBtn" class="secondary">Hint</button>
            <button id="endBtn" class="ghost">End</button>
          </div>
        </div>
        <div id="corePanel" class="core-panel panel">
          <div class="core-main">
            <div class="core-readout">
              <div class="core-head"><strong>Lily Pad Meter</strong><span id="coreText">0 / 0 sorted</span></div>
              <div class="core-track"><div id="coreFill" class="core-fill"></div></div>
            </div>
            <aside id="frogMascot" class="frog-mascot" data-state="ready" aria-live="polite">
              ${FROG_SVG}
              <p id="frogLine" class="frog-line">One word. Four lily pads. Choose the right job.</p>
            </aside>
          </div>
        </div>
        <div id="tray" class="tray panel" aria-label="word cards"></div>
        <div id="dropGrid" class="drop-grid"></div>
        <div id="feedback" class="feedback" role="status" aria-live="polite"><strong>Ready</strong><span>Drag a word into a category.</span></div>
      </section>

      <section id="result" class="overlay hidden">
        <div class="overlay-card">
          <div id="resultFrog" class="result-frog frog-mascot" data-state="result">
            ${FROG_SVG}
            <p id="resultFrogLine" class="frog-line">Sorting complete. Let's review the tricky hops.</p>
          </div>
          <p class="kicker">session complete</p>
          <h2 id="resultTitle">Sorted</h2>
          <div id="resultStats" class="report-grid"></div>
          <h3>Review</h3>
          <ul id="reviewList" class="review-list"></ul>
          <div class="button-row">
            <button id="againBtn" class="primary">Play another short round</button>
            <button id="menuBtn" class="secondary">Finish for now</button>
          </div>
        </div>
      </section>
    </section>
  `;
}

function bindElements() {
  ["menu", "play", "result", "score", "streak", "round", "time", "startBtn", "practiceBtn", "muteBtn", "bestLine", "roundInfo", "timeFill", "corePanel", "coreText", "coreFill", "frogMascot", "frogLine", "speakBtn", "hintBtn", "endBtn", "tray", "dropGrid", "feedback", "resultFrog", "resultFrogLine", "resultTitle", "resultStats", "reviewList", "againBtn", "menuBtn"].forEach((id) => { els[id] = $(id); });
}

function bindEvents() {
  els.startBtn.addEventListener("click", () => startGame("sprint"));
  els.practiceBtn.addEventListener("click", () => startGame("practice"));
  els.muteBtn.addEventListener("click", () => { state.muted = !state.muted; sync(); });
  els.hintBtn.addEventListener("click", showHint);
  els.speakBtn.addEventListener("click", speakSelected);
  els.endBtn.addEventListener("click", () => {
    if (window.confirm("End this run now? Unfinished visible cards will go into review.")) endGame();
  });
  els.againBtn.addEventListener("click", () => startGame(state.practiceMode ? "practice" : "sprint"));
  els.menuBtn.addEventListener("click", returnToMenu);
}

function startGame(mode = "sprint") {
  if (!state.words.length) {
    window.alert(`Word pack is not ready. Make sure ${CSV_FILE} is uploaded beside index.html.`);
    return;
  }
  state.phase = "play";
  state.practiceMode = mode === "practice";
  state.score = 0;
  state.streak = 0;
  state.bestStreak = 0;
  state.frogState = "ready";
  state.frogLine = state.practiceMode ? "Read the whole sentence first." : "Let's find the right lily pad.";
  state.attempts = 0;
  state.correct = 0;
  state.firstTryCorrect = 0;
  state.repairedCount = 0;
  state.roundCorrect = 0;
  state.round = 1;
  state.difficulty = 1;
  state.sorted = [];
  state.missed = [];
  state.notReached = [];
  state.selectedId = null;
  state.lastUrgencySecond = -1;
  state.seconds = ROUND_SECONDS;
  buildDeck();
  dealCards();
  setFeedback("", state.practiceMode ? "Practice Mode" : "Sprint Mode", state.practiceMode ? "No timer. Learn the checks before racing." : "Sort by the word's job, not just its ending.");
  if (state.practiceMode) clearInterval(state.timerId);
  else startTimer();
  sync();
}

function buildDeck() {
  const exact = state.words.filter((w) => w.difficulty === state.difficulty);
  const pool = exact.length ? exact : state.words.filter((w) => w.difficulty <= state.difficulty);
  const limit = state.practiceMode ? PRACTICE_CARDS_PER_ROUND : SPRINT_CARDS_PER_ROUND;
  state.deck = shuffle(pool).slice(0, limit).map((item, index) => ({ ...item, playId: `${item.id}-${Date.now()}-${index}`, tries: 0, usedHint: false }));
  state.roundTotal = state.deck.length;
  state.roundCorrect = 0;
}

function dealCards() {
  if (!state.deck.length && !state.active.length) {
    if (state.round >= 3) return endGame();
    advanceRound();
  }
  while (state.active.length < activeLimit() && state.deck.length) {
    state.active.push(state.deck.shift());
  }
}

function advanceRound() {
  state.round += 1;
  state.difficulty = clamp(state.difficulty + 1, 1, 3);
  state.seconds = ROUND_SECONDS;
  buildDeck();
  setFeedback("", `Round ${state.round}`, `${roundLabel()}. New ${state.practiceMode ? "practice" : "60-second"} round starts now.`);
  if (!state.practiceMode) startTimer();
}

function activeLimit() {
  return 1;
}

function startTimer() {
  clearInterval(state.timerId);
  state.lastUrgencySecond = -1;
  state.endsAt = Date.now() + state.seconds * 1000;
  state.timerId = setInterval(() => {
    const left = Math.max(0, Math.ceil((state.endsAt - Date.now()) / 1000));
    state.seconds = left;
    if (!state.practiceMode && left > 0 && left <= 10 && left !== state.lastUrgencySecond) {
      state.lastUrgencySecond = left;
      playTone(left <= 5 ? "urgent" : "tick");
    }
    if (left <= 0) {
      clearInterval(state.timerId);
      markUnsorted(true);
      endRound();
    }
    syncHud();
  }, 250);
}

function endRound() {
  state.active = [];
  if (state.round >= 3) return endGame();
  advanceRound();
  dealCards();
  sync();
}

function returnToMenu() {
  clearInterval(state.timerId);
  state.phase = "menu";
  state.selectedId = null;
  sync();
}

function endGame() {
  clearInterval(state.timerId);
  if (state.phase === "play") markUnsorted(true);
  state.phase = "result";
  sync();
}

function markUnsorted(includeDeck) {
  state.active.forEach((card) => {
    state.attempts += 1;
    state.missed.push({ ...card, chosen: "Unsorted", repaired: false, finalMiss: true });
  });
  if (includeDeck) state.notReached.push(...state.deck.map((card) => ({ ...card, chosen: "Not reached" })));
  state.active = [];
  if (includeDeck) state.deck = [];
}

function roundLabel() {
  if (state.difficulty === 1) return "Round 1: clear forms";
  if (state.difficulty === 2) return "Round 2: suffix traps and sentence roles";
  return "Round 3: same word, different jobs";
}

function cleanPrompt(value) {
  return String(value || "").replace(/^Ask:\s*/i, "").replace(/[?.!\s]+$/g, "");
}

function setFeedback(kind, title, text) {
  state.feedbackKind = kind;
  state.feedbackTitle = title;
  state.feedbackText = text;
  if (kind === "good") {
    state.frogState = /^Repaired/i.test(title) ? "repair" : "correct";
    state.frogLine = /^Repaired/i.test(title) ? "Repaired! That mistake turned into learning." : focusChainLine() || "Nice catch! That form fits.";
  } else if (kind === "bad") {
    state.frogState = "wrong";
    state.frogLine = "No stress. Check its job.";
  } else if (/hint/i.test(title)) {
    state.frogState = "hint";
    state.frogLine = "What does this word do?";
  } else {
    state.frogState = "ready";
    state.frogLine = state.frogLine || "One word. Four paths. Choose cleanly.";
  }
}

function focusChainLine() {
  if (state.streak >= 8) return "Sharp thinking! You're spotting word jobs quickly.";
  if (state.streak >= 5) return "Great rhythm. Frog coach is impressed.";
  if (state.streak >= 3) return "Clean chain. Keep reading the sentence clues.";
  if (state.streak >= 2) return "Nice focus - two in a row.";
  return "";
}

function showHint() {
  const card = state.active.find((item) => item.playId === state.selectedId) || state.active[0];
  if (!card) {
    setFeedback("", "Choose a card first", "Tap or drag a word card before asking for a hint.");
    sync();
    return;
  }
  if (!card.usedHint && !state.practiceMode) state.score = Math.max(0, state.score - 2);
  card.usedHint = true;
  setFeedback("", `Hint for ${card.word}`, card.repairTest || card.hint || "Ask what job the word is doing in the sentence.");
  playTone("hint");
  sync();
}

function speakSelected() {
  const card = state.active.find((item) => item.playId === state.selectedId) || state.active[0];
  if (!card) {
    setFeedback("", "Choose a card first", "Tap or drag a word card before using Speak.");
    sync();
    return;
  }
  if (state.muted || !("speechSynthesis" in window)) {
    setFeedback("", "Speech unavailable", state.muted ? "Sound is off. Use the Sound button to turn it on." : "This browser does not support speech playback.");
    sync();
    return;
  }
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance([card.sentence, card.sentence2].filter(Boolean).join(" ") || `${card.word}. ${card.explanation}`);
  utterance.rate = 0.95;
  window.speechSynthesis.speak(utterance);
}

function isCorrect(card, category) {
  return category === card.correctCategory || card.acceptedCategories.includes(category);
}

function feedbackText(card, chosen, ok) {
  const testText = cleanPrompt(card.repairTest || card.hint);
  const test = testText ? `Test: ${testText}? ` : "";
  const trap = card.whyWrong && (!ok || chosen === card.commonWrong) ? `Trap: ${card.whyWrong}. ` : "";
  if (ok) return `${test}`;
  if (card.tries <= 1) return `${test}${trap || "Choose by sentence job, not sound."}`;
  return `Next move: choose ${card.correctCategory}. ${test}`;
}

function placeCard(playId, category) {
  const card = state.active.find((item) => item.playId === playId);
  if (!card) return;
  state.attempts += 1;
  card.tries += 1;
  const ok = isCorrect(card, category);
  const zone = document.querySelector(`[data-category="${CSS.escape(category)}"]`);
  if (zone) {
    zone.classList.add(ok ? "flash-good" : "flash-bad");
    setTimeout(() => zone.classList.remove("flash-good", "flash-bad"), 380);
  }
  if (ok) {
    const base = 10;
    const hintTax = card.usedHint && !state.practiceMode ? 5 : 0;
    const streakBonus = state.streak > 0 && (state.streak + 1) % 3 === 0 ? 5 : 0;
    state.score += Math.max(5, base - hintTax) + streakBonus;
    state.streak += 1;
    state.bestStreak = Math.max(state.bestStreak, state.streak);
    state.correct += 1;
    state.roundCorrect += 1;
    if (card.tries === 1) state.firstTryCorrect += 1;
    else state.repairedCount += 1;
    state.missed.forEach((item) => {
      if (item.playId === card.playId && !item.finalMiss) item.repaired = true;
    });
    state.sorted.push({ ...card, chosen: category });
    state.active = state.active.filter((item) => item.playId !== playId);
    state.selectedId = null;
    if (card.tries > 1) {
      state.frogState = "repair";
      state.frogLine = "Repaired! That mistake turned into learning.";
      setFeedback("good", `Repaired: ${card.word}`, `Nice repair - ${category}. ${feedbackText(card, category, true)}`);
    } else {
      setFeedback("good", state.streak >= 3 ? `Focus Chain x${state.streak}` : `Correct: ${card.word}`, `${category}. ${feedbackText(card, category, true)}`);
    }
    playTone("good");
    dealCards();
  } else {
    if (!state.practiceMode) state.score = Math.max(0, state.score - (card.tries > 1 ? 5 : 3));
    state.streak = 0;
    state.missed.push({ ...card, chosen: category, repaired: false, finalMiss: false });
    setFeedback("bad", card.tries <= 1 ? "Repair this one" : `Not ${category}`, `${feedbackText(card, category, false)} No problem - the chain resets, but your learning stays.`);
    playTone("bad");
  }
  sync();
}

function playTone(kind) {
  if (state.muted || !window.AudioContext && !window.webkitAudioContext) return;
  const Audio = window.AudioContext || window.webkitAudioContext;
  const ctx = new Audio();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const now = ctx.currentTime;
  osc.type = kind === "bad" ? "sawtooth" : kind === "tick" || kind === "urgent" ? "square" : "sine";
  osc.frequency.value = kind === "good" ? 720 : kind === "hint" ? 520 : kind === "tick" ? 620 : kind === "urgent" ? 900 : 180;
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.08, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.16);
  setTimeout(() => ctx.close(), 220);
}

function renderCard(card) {
  const sentenceParts = card.sentence2
    ? [`1. ${card.sentence}`, `2. ${card.sentence2}`]
    : splitSentenceEvidence(card.sentence);
  const clue = sentenceParts.length ? sentenceParts.join(" ") : (card.trapType || "Sort by job");
  return `
    <button class="word-card${state.selectedId === card.playId ? " selected" : ""}" draggable="true" data-card-id="${html(card.playId)}" aria-pressed="${state.selectedId === card.playId ? "true" : "false"}">
      <span class="card-label">Word to sort</span>
      <strong>${html(card.word)}</strong>
      <small>${html(clue)}</small>
    </button>
  `;
}

function splitSentenceEvidence(sentence) {
  const text = String(sentence || "").trim();
  if (!text) return [];
  if (text.includes(" / ")) return text.split(" / ").filter(Boolean).map((part, index) => `${index + 1}. ${part.trim()}`);
  return [text];
}

function renderDropZone(category) {
  return `
    <button class="drop-zone${state.active.length ? " tap-ready" : ""}" data-category="${html(category.name)}">
      <strong>${category.icon} ${html(category.name)}</strong>
      <span>${html(category.clue)}</span>
    </button>
  `;
}

function bindPlayInteractions() {
  document.querySelectorAll(".word-card").forEach((card) => {
    card.addEventListener("click", () => {
      const id = card.dataset.cardId;
      state.selectedId = state.selectedId === id ? null : id;
      sync();
    });
    card.addEventListener("dragstart", (event) => {
      state.draggingId = card.dataset.cardId;
      event.dataTransfer.setData("text/plain", state.draggingId);
      event.dataTransfer.effectAllowed = "move";
      card.classList.add("dragging");
    });
    card.addEventListener("dragend", () => {
      state.draggingId = null;
      card.classList.remove("dragging");
      document.querySelectorAll(".drop-zone").forEach((zone) => zone.classList.remove("drag-over"));
    });
  });
  document.querySelectorAll(".drop-zone").forEach((zone) => {
    zone.addEventListener("dragover", (event) => {
      event.preventDefault();
      zone.classList.add("drag-over");
    });
    zone.addEventListener("dragleave", () => zone.classList.remove("drag-over"));
    zone.addEventListener("drop", (event) => {
      event.preventDefault();
      zone.classList.remove("drag-over");
      const id = event.dataTransfer.getData("text/plain") || state.draggingId;
      placeCard(id, zone.dataset.category);
    });
    zone.addEventListener("click", () => {
      const activeId = state.selectedId || state.active[0]?.playId;
      if (!activeId) return;
      placeCard(activeId, zone.dataset.category);
    });
  });
}

function sync() {
  syncScreen();
  syncHud();
  syncMenu();
  syncPlay();
  syncFeedback();
  syncResult();
}

function syncScreen() {
  els.menu.classList.toggle("hidden", state.phase !== "menu");
  els.play.classList.toggle("hidden", state.phase !== "play");
  els.result.classList.toggle("hidden", state.phase !== "result");
  document.body.classList.toggle("is-playing", state.phase === "play");
}

function syncHud() {
  els.score.textContent = state.score;
  els.streak.textContent = state.streak ? `x${state.streak}` : "0";
  els.round.textContent = state.round;
  els.time.textContent = state.practiceMode ? "--" : state.seconds;
  els.timeFill.style.width = state.practiceMode ? "100%" : `${clamp((state.seconds / ROUND_SECONDS) * 100, 0, 100)}%`;
  els.timeFill.classList.toggle("warning", !state.practiceMode && state.seconds <= 10 && state.seconds > 5);
  els.timeFill.classList.toggle("urgent", !state.practiceMode && state.seconds <= 5);
  const corePct = state.roundTotal ? clamp((state.roundCorrect / state.roundTotal) * 100, 0, 100) : 0;
  els.coreFill.style.width = `${corePct}%`;
  els.coreText.textContent = `${state.roundCorrect} / ${state.roundTotal} sorted`;
  els.corePanel.classList.toggle("complete", state.roundTotal > 0 && state.roundCorrect >= state.roundTotal);
  els.frogMascot.dataset.state = state.frogState;
  els.frogLine.textContent = state.roundTotal > 0 && state.roundCorrect >= state.roundTotal ? "All lily pads sorted. Strong thinking." : state.frogLine;
  if (state.phase === "play") els.roundInfo.textContent = `${roundLabel()} Â· ${state.roundCorrect}/${state.roundTotal}`;
}

function syncMenu() {
  els.bestLine.textContent = `Best score: ${state.bestScore} · ${state.wordStatus}`;
  els.muteBtn.textContent = state.muted ? "Sound: Off" : "Sound: On";
}

function syncPlay() {
  if (state.phase !== "play") return;
  els.roundInfo.textContent = `${roundLabel()} Â· ${state.roundCorrect}/${state.roundTotal}`;
  els.tray.innerHTML = state.active.map(renderCard).join("");
  els.dropGrid.innerHTML = CATEGORIES.map(renderDropZone).join("");
  bindPlayInteractions();
}

function syncFeedback() {
  els.feedback.className = `feedback ${state.feedbackKind || ""}`.trim();
  els.feedback.innerHTML = `<strong>${html(state.feedbackTitle)}</strong><span>${html(state.feedbackText)}</span>`;
}

function syncResult() {
  if (state.phase !== "result") return;
  const accuracy = state.attempts ? Math.round((state.correct / state.attempts) * 100) : 0;
  const categoryReport = categorySummary();
  const visibleUnfinished = state.missed.filter((item) => item.finalMiss).length;
  const totalPlayed = state.correct + visibleUnfinished;
  const totalAvailable = totalPlayed + state.notReached.length;
  const completion = totalAvailable ? Math.round((totalPlayed / totalAvailable) * 100) : 100;
  if (!state.practiceMode && state.score > state.bestScore) {
    state.bestScore = state.score;
    saveBestScore();
  }
  els.resultTitle.textContent = "Sorting Frog Report";
  const badge = accuracy === 100 ? "Flawless Hop" : accuracy >= 95 ? "Lily Pads Cleared" : accuracy >= 85 ? "Sharp Sorter" : accuracy >= 70 ? "Clear Sorter" : "Practice Builder";
  const summary = accuracy >= 90 ? "You read the sentence clues carefully." : accuracy >= 70 ? "Solid round. A few forms need another look." : "Training round complete. Mistakes are clues.";
  state.frogState = "result";
  state.frogLine = accuracy >= 85 ? "Wah, clean run. Frog approved." : accuracy >= 60 ? "Good progress. Let's review the tricky ones." : "Still okay. Let's practise the tricky ones.";
  els.resultFrog.dataset.state = accuracy >= 60 ? "result" : "wrong";
  els.resultFrogLine.textContent = state.frogLine;
  els.resultStats.innerHTML = `
    <div class="badge-card"><span>Badge</span><strong>${html(badge)}</strong><small>${html(summary)}</small></div>
    <div><span>Accuracy</span><strong>${accuracy}%</strong></div>
    <div><span>Correct</span><strong>${state.correct}/${state.attempts}</strong></div>
    <div><span>First Try</span><strong>${state.firstTryCorrect}</strong></div>
    <div><span>Repairs</span><strong>${state.repairedCount}</strong></div>
    <div><span>Completion</span><strong>${completion}%</strong></div>
    <div><span>Best Focus</span><strong>x${state.bestStreak}</strong></div>
    <div><span>Strongest</span><strong>${html(categoryReport.strongest)}</strong></div>
    <div><span>Review</span><strong>${html(categoryReport.weakest)}</strong></div>
    <div><span>${state.practiceMode ? "Score Saved" : "Score"}</span><strong>${state.practiceMode ? "No" : state.score}</strong></div>
    <div><span>Not Reached</span><strong>${state.notReached.length}</strong></div>
    <div class="badge-card"><span>Frog Tip</span><strong>${html(categoryTip(categoryReport.weakest))}</strong><small>Good work. This is a natural stopping point.</small></div>
    ${state.practiceMode ? "" : `<div><span>Best Score</span><strong>${state.bestScore}</strong></div>`}
  `;
  const review = [...state.missed];
  els.reviewList.innerHTML = review.length
    ? renderReview(review) + renderNotReached()
    : `<li>No misses. Try a harder CSV pack next.</li>`;
}

function categorySummary() {
  const stats = CATEGORIES.reduce((map, category) => {
    map[category.name] = { correct: 0, missed: 0 };
    return map;
  }, {});
  state.sorted.forEach((item) => { if (stats[item.correctCategory]) stats[item.correctCategory].correct += 1; });
  state.missed.forEach((item) => { if (!item.repaired && stats[item.correctCategory]) stats[item.correctCategory].missed += 1; });
  const rankedStrong = Object.entries(stats).sort((a, b) => b[1].correct - a[1].correct || a[1].missed - b[1].missed);
  const rankedWeak = Object.entries(stats).sort((a, b) => b[1].missed - a[1].missed || a[1].correct - b[1].correct);
  return {
    strongest: rankedStrong[0]?.[1].correct ? rankedStrong[0][0] : "Building",
    weakest: rankedWeak[0]?.[1].missed ? rankedWeak[0][0] : "None"
  };
}

function categoryTip(category) {
  if (category === "Noun") return "Look for people, places, things, and ideas.";
  if (category === "Verb") return "Hunt for actions or states of being.";
  if (category === "Adjective") return "Check which words describe nouns.";
  if (category === "Adverb") return "Look for how, when, where, or how much.";
  return "Keep using the sentence clues before guessing.";
}

function renderNotReached() {
  if (!state.notReached.length) return "";
  const groups = state.notReached.reduce((map, item) => {
    const key = item.trapType || item.family || "not reached";
    if (!map[key]) map[key] = 0;
    map[key] += 1;
    return map;
  }, {});
  const rows = Object.entries(groups).map(([key, count]) => `${html(key)} (${count})`).join(", ");
  return `<li><strong>Not reached</strong>: ${state.notReached.length} cards you did not see yet. They are not counted as wrong. Groups: ${rows}</li>`;
}

function renderReview(review) {
  const groups = review.reduce((map, item) => {
    const key = item.trapType || "word job";
    if (!map[key]) map[key] = [];
    map[key].push(item);
    return map;
  }, {});
  return Object.entries(groups).map(([trap, items]) => {
    const rule = TRAP_RULES[trap] || TRAP_RULES["word job"];
    const rows = items.map((item) => {
      const status = item.repaired ? "repaired" : item.finalMiss ? "unfinished" : "review";
      return `<li><strong>${html(item.word)}</strong> (${html(status)}): you chose ${html(item.chosen)}. Correct: ${html(item.correctCategory)}. Next time: ${html(item.repairTest || item.explanation)}</li>`;
    }).join("");
    return `<li><strong>${html(trap)} pattern</strong>: ${html(rule)}<ul class="review-list">${rows}</ul></li>`;
  }).join("");
}

function init() {
  document.getElementById("app").innerHTML = renderShell();
  bindElements();
  bindEvents();
  state.bestScore = loadBestScore();
  sync();
  loadCsv();
}

document.addEventListener("DOMContentLoaded", init);

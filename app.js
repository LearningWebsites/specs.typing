/* ==========================================================================
   specs.typing — Core Engine, PWA Install Flow & Offline Audio
   ========================================================================== */

const STORAGE_KEY = "specs_typing_state_v2";
const IOS_BANNER_KEY = "specs_typing_ios_hint_dismissed";

const THEME_COLORS = {
  "warm-cream": "#f5f1e6",
  "cool-mist": "#eef2f5",
  "matte-charcoal": "#1c1e21",
  "neon-pulse": "#0c0d16"
};

const PASSAGES = {
  literary: [
    "In the quiet light of an unhurried afternoon, every keystroke finds its own natural cadence. Comfort comes before speed, allowing the mind to stay steady while the eyes rest on soft contrast and open margins.",
    "The fog drifted slowly down the narrow lane as streetlamps flickered to life. Inside the study, pages turned without haste, proving that clarity is born from calm attention rather than restless urgency."
  ],
  student: [
    "Mass communication theories examine how shared symbols shape public understanding across print, broadcast, and digital ecosystems. Clear structure, verified evidence, and steady pacing remain essential during timed written examinations.",
    "Effective public relations relies on transparent dialogue, ethical research, and long-term trust between institutions and the communities they serve. Consistency under deadline pressure distinguishes strong editorial work."
  ],
  code: [
    "const calibrateLens = (diopter) => {\n  const clamped = Math.min(15, Math.max(0, diopter));\n  return Number((1.25 + clamped * 0.095).toFixed(2));\n};",
    "function computeAccuracy(correct, total) {\n  if (total === 0) return 100;\n  return Math.round((correct / total) * 100);\n}"
  ],
  hindi: [
    "शांत मन और सहज दृष्टि के साथ लिखना एक सुंदर अभ्यास है। गति से पहले स्पष्टता और आराम सबसे महत्वपूर्ण है।",
    "हर दिन थोड़ा अभ्यास करने से लेखन में लय और आत्मविश्वास दोनों बढ़ते हैं। आँखों को थकान से बचाना ज़रूरी है।"
  ],
  bengali: [
    "শান্ত মন এবং আরামদায়ক দৃষ্টি নিয়ে টাইপ করা একটি সুন্দর অভ্যাস। গতির আগে স্পষ্টতা এবং চোখের আরাম সবচেয়ে গুরুত্বপূর্ণ।",
    "প্রতিদিন অল্প সময়ের অনুশীলন লেখার ছন্দ এবং নির্ভুলতা উভয়ই সুন্দরভাবে গড়ে তোলে।"
  ]
};

const state = {
  experience: "comfort", // "comfort" | "dynamic"
  theme: "warm-cream",
  mode: "literary",
  duration: 60,
  diopter: 2.0,
  frame: "free",
  persona: "minimalist",
  bestWpm: 0,
  passageIndex: 0,
  currentPassage: "",
  started: false,
  finished: false,
  startTime: null,
  elapsedSec: 0,
  remainingSec: 60,
  timerId: null,
  lastStats: { wpm: 0, acc: 100, typed: 0, elapsed: 0 }
};

// DOM References
const root = document.documentElement;
const themeColorMeta = document.querySelector('meta[name="theme-color"]');
const splashScreen = document.getElementById("splashScreen");
const expButtons = document.querySelectorAll("[data-set-experience]");
const modeSelect = document.getElementById("modeSelect");
const timerSelect = document.getElementById("timerSelect");
const themeSelect = document.getElementById("themeSelect");
const diopterRange = document.getElementById("diopterRange");
const diopterValue = document.getElementById("diopterValue");
const frameSelect = document.getElementById("frameSelect");

const typingSurface = document.getElementById("typingSurface");
const passageDisplay = document.getElementById("passageDisplay");
const typingInput = document.getElementById("typingInput");

const liveWpm = document.getElementById("liveWpm");
const liveAcc = document.getElementById("liveAcc");
const liveTime = document.getElementById("liveTime");
const bestWpmEl = document.getElementById("bestWpm");

const installAppBtn = document.getElementById("installAppBtn");
const iosInstallBanner = document.getElementById("iosInstallBanner");
const dismissIosBtn = document.getElementById("dismissIosBtn");
const stealthBtn = document.getElementById("stealthBtn");
const fullBtn = document.getElementById("fullBtn");
const exitFocusBtn = document.getElementById("exitFocusBtn");
const openStatsBtn = document.getElementById("openStatsBtn");
const restartBtn = document.getElementById("restartBtn");
const newPassageBtn = document.getElementById("newPassageBtn");
const finishBtn = document.getElementById("finishBtn");
const resetDataBtn = document.getElementById("resetDataBtn");

// Modal & Card Elements
const statModal = document.getElementById("statModal");
const closeModalBtn = document.getElementById("closeModalBtn");
const shareCard = document.getElementById("shareCard");
const personaButtons = document.querySelectorAll("[data-persona]");
const srStatSummary = document.getElementById("srStatSummary");
const cardModeBadge = document.getElementById("cardModeBadge");
const cardDate = document.getElementById("cardDate");
const cardWpm = document.getElementById("cardWpm");
const cardAcc = document.getElementById("cardAcc");
const cardExpMeta = document.getElementById("cardExpMeta");
const cardCharsMeta = document.getElementById("cardCharsMeta");
const cardTimeMeta = document.getElementById("cardTimeMeta");
const downloadCardBtn = document.getElementById("downloadCardBtn");
const copyCardTextBtn = document.getElementById("copyCardTextBtn");

// Audio Dock Elements
const audioChips = document.querySelectorAll("[data-sound]");
const keyClickCheck = document.getElementById("keyClickCheck");
const volumeSlider = document.getElementById("volumeSlider");

/* ==========================================================================
   PWA Install Flow (Android / Desktop + iOS Safari Fallback)
   ========================================================================== */
let deferredInstallPrompt = null;

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
  installAppBtn.hidden = false;
});

installAppBtn.addEventListener("click", async () => {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  installAppBtn.hidden = true;
});

window.addEventListener("appinstalled", () => {
  deferredInstallPrompt = null;
  installAppBtn.hidden = true;
  iosInstallBanner.hidden = true;
});

function checkIosInstallHint() {
  const ua = window.navigator.userAgent;
  const isIos = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isStandalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);

  let dismissed = false;
  try {
    dismissed = localStorage.getItem(IOS_BANNER_KEY) === "1";
  } catch {
    dismissed = false;
  }

  if (isIos && isSafari && !isStandalone && !dismissed) {
    iosInstallBanner.hidden = false;
  }
}

dismissIosBtn.addEventListener("click", () => {
  iosInstallBanner.hidden = true;
  try {
    localStorage.setItem(IOS_BANNER_KEY, "1");
  } catch {
    // Ignore storage errors
  }
});

/* ==========================================================================
   Persistence & PWA Shortcut Query Params
   ========================================================================== */
function loadSavedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      if (saved.experience) state.experience = saved.experience;
      if (saved.theme) state.theme = saved.theme;
      if (saved.mode && PASSAGES[saved.mode]) state.mode = saved.mode;
      if (typeof saved.duration === "number") state.duration = saved.duration;
      if (typeof saved.diopter === "number") state.diopter = saved.diopter;
      if (saved.frame) state.frame = saved.frame;
      if (saved.persona) state.persona = saved.persona;
      if (typeof saved.bestWpm === "number") state.bestWpm = saved.bestWpm;
    }
  } catch {
    // Ignore private browsing storage restrictions
  }

  // Handle PWA manifest shortcut URL parameters (?mode=student, ?mode=code, ?experience=dynamic)
  const params = new URLSearchParams(window.location.search);
  const reqMode = params.get("mode");
  const reqExp = params.get("experience");

  if (reqMode && PASSAGES[reqMode]) {
    state.mode = reqMode;
    if (reqMode === "student") state.duration = 300;
  }
  if (reqExp === "comfort" || reqExp === "dynamic") {
    state.experience = reqExp;
  }
}

function saveState() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        experience: state.experience,
        theme: state.theme,
        mode: state.mode,
        duration: state.duration,
        diopter: state.diopter,
        frame: state.frame,
        persona: state.persona,
        bestWpm: state.bestWpm
      })
    );
  } catch {
    // Ignore quota errors
  }
}

/* ==========================================================================
   Optical Calibration, Themes & Mode Sync
   ========================================================================== */
function applyVisualState() {
  root.setAttribute("data-experience", state.experience);

  // Prevent Neon Pulse from activating inside Optical Comfort mode
  const neonOption = themeSelect.querySelector('[data-dynamic-only="true"]');
  if (state.experience === "comfort") {
    neonOption.disabled = true;
    if (state.theme === "neon-pulse") state.theme = "warm-cream";
  } else {
    neonOption.disabled = false;
  }

  root.setAttribute("data-theme", state.theme);
  root.setAttribute("data-frame", state.frame);

  // Sync PWA window/status bar theme-color to active palette
  if (themeColorMeta && THEME_COLORS[state.theme]) {
    themeColorMeta.setAttribute("content", THEME_COLORS[state.theme]);
  }

  // Apply Diopter Scaling only in Optical Comfort Mode
  if (state.experience === "comfort") {
    const d = state.diopter;
    const fontSize = (1.25 + d * 0.095).toFixed(2);
    const lineHeight = (1.75 + d * 0.022).toFixed(2);
    const letterSpacing = (0.01 + d * 0.003).toFixed(3);
    root.style.setProperty("--type-size", `${fontSize}rem`);
    root.style.setProperty("--type-lh", lineHeight);
    root.style.setProperty("--type-ls", `${letterSpacing}em`);
  } else {
    root.style.removeProperty("--type-size");
    root.style.removeProperty("--type-lh");
    root.style.removeProperty("--type-ls");
  }

  diopterValue.textContent = `-${state.diopter.toFixed(2)}D`;
  diopterRange.value = state.diopter;
  modeSelect.value = state.mode;
  timerSelect.value = String(state.duration);
  themeSelect.value = state.theme;
  frameSelect.value = state.frame;
  bestWpmEl.textContent = String(state.bestWpm);

  expButtons.forEach((btn) => {
    const active = btn.dataset.setExperience === state.experience;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-pressed", String(active));
  });

  passageDisplay.classList.toggle("code-font", state.mode === "code");
  saveState();
}

/* ==========================================================================
   Typing Engine (Supports English, Code, Hindi & Bengali IME)
   ========================================================================== */
function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function loadPassage(advance = false) {
  stopTimer();
  const list = PASSAGES[state.mode] || PASSAGES.literary;
  if (advance) {
    state.passageIndex = (state.passageIndex + 1) % list.length;
  } else {
    state.passageIndex = state.passageIndex % list.length;
  }

  state.currentPassage = list[state.passageIndex];
  state.started = false;
  state.finished = false;
  state.startTime = null;
  state.elapsedSec = 0;
  state.remainingSec = state.duration;

  typingInput.value = "";
  liveWpm.textContent = "0";
  liveAcc.textContent = "100%";
  liveTime.textContent = state.duration > 0 ? formatTime(state.duration) : "00:00";

  renderPassage("");
}

function renderPassage(typed) {
  const target = state.currentPassage;
  const fragment = document.createDocumentFragment();

  for (let i = 0; i < target.length; i++) {
    const span = document.createElement("span");
    span.textContent = target[i];

    if (i < typed.length) {
      span.className = typed[i] === target[i] ? "char-correct" : "char-incorrect";
    } else if (i === typed.length) {
      span.className = "char-current";
    }
    fragment.appendChild(span);
  }

  passageDisplay.innerHTML = "";
  passageDisplay.appendChild(fragment);
}

function computeLiveMetrics(typed) {
  const target = state.currentPassage;
  let correct = 0;
  for (let i = 0; i < typed.length && i < target.length; i++) {
    if (typed[i] === target[i]) correct++;
  }

  const now = Date.now();
  const elapsedMs = state.startTime ? Math.max(1000, now - state.startTime) : 1000;
  const minutes = elapsedMs / 60000;
  const wpm = typed.length > 0 ? Math.max(0, Math.round((correct / 5) / minutes)) : 0;
  const acc = typed.length > 0 ? Math.round((correct / typed.length) * 100) : 100;

  liveWpm.textContent = String(wpm);
  liveAcc.textContent = `${acc}%`;

  state.lastStats = {
    wpm,
    acc,
    typed: typed.length,
    elapsed: Math.round(elapsedMs / 1000)
  };
}

function startTimer() {
  state.started = true;
  state.startTime = Date.now();
  state.timerId = setInterval(() => {
    state.elapsedSec++;
    if (state.duration > 0) {
      state.remainingSec = Math.max(0, state.duration - state.elapsedSec);
      liveTime.textContent = formatTime(state.remainingSec);
      computeLiveMetrics(typingInput.value);
      if (state.remainingSec <= 0) {
        finishSession();
      }
    } else {
      liveTime.textContent = formatTime(state.elapsedSec);
      computeLiveMetrics(typingInput.value);
    }
  }, 1000);
}

function stopTimer() {
  if (state.timerId) {
    clearInterval(state.timerId);
    state.timerId = null;
  }
}

function finishSession() {
  if (state.finished) return;
  stopTimer();
  state.finished = true;
  computeLiveMetrics(typingInput.value);

  if (state.lastStats.wpm > state.bestWpm) {
    state.bestWpm = state.lastStats.wpm;
    bestWpmEl.textContent = String(state.bestWpm);
    saveState();
  }

  openStatModal();
}

/* ==========================================================================
   Offline Ambient Audio Engine (Web Audio API — Zero External Audio Files)
   ========================================================================== */
let audioCtx = null;
let ambientSource = null;
let ambientGain = null;

function ensureAudioContext() {
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    audioCtx = new Ctx();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume();
  }
}

function stopAmbient() {
  if (ambientSource) {
    try { ambientSource.stop(); } catch {}
    ambientSource.disconnect();
    ambientSource = null;
  }
}

function playAmbient(type) {
  audioChips.forEach((chip) => {
    chip.setAttribute("aria-pressed", String(chip.dataset.sound === type));
  });

  stopAmbient();
  if (type === "off") return;

  ensureAudioContext();
  const bufferSize = audioCtx.sampleRate * 3;
  const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);

  let lastOut = 0;
  for (let i = 0; i < bufferSize; i++) {
    const white = Math.random() * 2 - 1;
    if (type === "brown") {
      data[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = data[i];
      data[i] *= 2.5;
    } else {
      data[i] = (lastOut + 0.08 * white) / 1.08;
      lastOut = data[i];
      data[i] *= 1.4;
    }
  }

  const src = audioCtx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;

  const filter = audioCtx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = type === "brown" ? 360 : 1200;

  ambientGain = audioCtx.createGain();
  ambientGain.gain.value = Number(volumeSlider.value) * 0.28;

  src.connect(filter);
  filter.connect(ambientGain);
  ambientGain.connect(audioCtx.destination);
  src.start();
  ambientSource = src;
}

function playSoftKeyClick() {
  if (!keyClickCheck.checked) return;
  ensureAudioContext();
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(320, audioCtx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(110, audioCtx.currentTime + 0.028);

  gain.gain.setValueAtTime(Number(volumeSlider.value) * 0.14, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.03);

  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + 0.032);
}

/* ==========================================================================
   Accessible Shareable Stat Card & PNG Exporter
   ========================================================================== */
function setCardPersona(persona) {
  state.persona = persona;
  shareCard.setAttribute("data-card-persona", persona);
  personaButtons.forEach((btn) => {
    const active = btn.dataset.persona === persona;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-pressed", String(active));
  });
  saveState();
}

function openStatModal() {
  const modeLabel = modeSelect.options[modeSelect.selectedIndex].text;
  const expText =
    state.experience === "comfort"
      ? `Optical Comfort (-${state.diopter.toFixed(2)}D)`
      : "Pure Focus (Dynamic)";

  const nowStr = new Date().toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric"
  });

  cardModeBadge.textContent = modeLabel;
  cardDate.textContent = nowStr;
  cardWpm.textContent = String(state.lastStats.wpm);
  cardAcc.textContent = `${state.lastStats.acc}%`;
  cardExpMeta.textContent = expText;
  cardCharsMeta.textContent = `${state.lastStats.typed} chars`;
  cardTimeMeta.textContent = `${state.lastStats.elapsed}s`;

  srStatSummary.textContent = `Session complete. Speed: ${state.lastStats.wpm} words per minute. Accuracy: ${state.lastStats.acc} percent. Mode: ${modeLabel}, ${expText}.`;

  setCardPersona(state.persona);
  statModal.hidden = false;
  closeModalBtn.focus();
}

function closeStatModal() {
  statModal.hidden = true;
  typingInput.focus();
}

function exportStatCardPNG() {
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext("2d");

  const styles = {
    minimalist: {
      bg1: "#f6f2e9",
      bg2: "#ece5d5",
      ink: "#1f1d19",
      muted: "#5c5447",
      border: "#cbbda3"
    },
    fairy: {
      bg1: "#f8e8f8",
      bg2: "#e4f2fb",
      ink: "#2d1e3e",
      muted: "#5b4475",
      border: "#c3aedf"
    },
    devil: {
      bg1: "#16090c",
      bg2: "#4d101d",
      ink: "#fdf2f4",
      muted: "#e6b8c1",
      border: "#b82942"
    }
  }[state.persona];

  const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  grad.addColorStop(0, styles.bg1);
  grad.addColorStop(1, styles.bg2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = styles.border;
  ctx.lineWidth = 6;
  ctx.strokeRect(56, 56, canvas.width - 112, canvas.height - 112);

  ctx.fillStyle = styles.muted;
  ctx.font = "700 32px sans-serif";
  ctx.fillText(cardModeBadge.textContent.toUpperCase(), 110, 155);
  ctx.textAlign = "right";
  ctx.fillText(cardDate.textContent, canvas.width - 110, 155);
  ctx.textAlign = "left";

  ctx.fillStyle = styles.ink;
  ctx.font = "700 200px Georgia, serif";
  ctx.fillText(String(state.lastStats.wpm), 110, 480);
  ctx.font = "700 36px sans-serif";
  ctx.fillStyle = styles.muted;
  ctx.fillText("WORDS PER MINUTE", 116, 540);

  ctx.fillStyle = styles.ink;
  ctx.font = "700 160px Georgia, serif";
  ctx.fillText(`${state.lastStats.acc}%`, 110, 770);
  ctx.font = "700 36px sans-serif";
  ctx.fillStyle = styles.muted;
  ctx.fillText("ACCURACY", 116, 825);

  ctx.fillStyle = styles.border;
  ctx.fillRect(110, 910, canvas.width - 220, 3);

  ctx.fillStyle = styles.ink;
  ctx.font = "600 34px sans-serif";
  ctx.fillText(`Mode: ${cardExpMeta.textContent}`, 110, 990);
  ctx.fillText(`Typed: ${cardCharsMeta.textContent}  •  Time: ${cardTimeMeta.textContent}`, 110, 1055);

  ctx.fillStyle = styles.border;
  ctx.fillRect(110, 1135, canvas.width - 220, 3);

  ctx.fillStyle = styles.ink;
  ctx.font = "700 48px Georgia, serif";
  ctx.fillText("specs.typing", 110, 1225);

  ctx.textAlign = "right";
  ctx.fillStyle = styles.muted;
  ctx.font = "600 30px sans-serif";
  ctx.fillText("@specs.typing", canvas.width - 110, 1222);

  const link = document.createElement("a");
  link.download = `specs-typing-${state.persona}-${state.lastStats.wpm}wpm.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}

/* ==========================================================================
   Stealth & Full Arena Modes
   ========================================================================== */
function setFocusView(mode) {
  document.body.classList.remove("stealth-mode", "full-mode");
  stealthBtn.setAttribute("aria-pressed", "false");
  fullBtn.setAttribute("aria-pressed", "false");

  if (mode === "stealth") {
    document.body.classList.add("stealth-mode");
    stealthBtn.setAttribute("aria-pressed", "true");
    exitFocusBtn.hidden = false;
  } else if (mode === "full") {
    document.body.classList.add("full-mode");
    fullBtn.setAttribute("aria-pressed", "true");
    exitFocusBtn.hidden = false;
    if (document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().catch(() => {});
    }
  } else {
    exitFocusBtn.hidden = true;
    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
  }
}

/* ==========================================================================
   Event Listeners & Boot Sequence
   ========================================================================== */
typingSurface.addEventListener("click", () => typingInput.focus());

typingInput.addEventListener("input", () => {
  if (state.finished) return;
  if (!state.started && typingInput.value.length > 0) {
    startTimer();
  }
  playSoftKeyClick();
  renderPassage(typingInput.value);
  computeLiveMetrics(typingInput.value);

  if (typingInput.value.length >= state.currentPassage.length) {
    finishSession();
  }
});

typingInput.addEventListener("keydown", (e) => {
  if (e.key === "Tab" && state.mode === "code") {
    e.preventDefault();
    const start = typingInput.selectionStart;
    typingInput.value =
      typingInput.value.substring(0, start) + "  " + typingInput.value.substring(typingInput.selectionEnd);
    typingInput.selectionStart = typingInput.selectionEnd = start + 2;
    typingInput.dispatchEvent(new Event("input"));
  }
});

expButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    state.experience = btn.dataset.setExperience;
    applyVisualState();
  });
});

modeSelect.addEventListener("change", () => {
  state.mode = modeSelect.value;
  applyVisualState();
  loadPassage(false);
});

timerSelect.addEventListener("change", () => {
  state.duration = Number(timerSelect.value);
  applyVisualState();
  loadPassage(false);
});

themeSelect.addEventListener("change", () => {
  state.theme = themeSelect.value;
  applyVisualState();
});

diopterRange.addEventListener("input", () => {
  state.diopter = Number(diopterRange.value);
  applyVisualState();
});

frameSelect.addEventListener("change", () => {
  state.frame = frameSelect.value;
  applyVisualState();
});

stealthBtn.addEventListener("click", () => {
  const isStealth = document.body.classList.contains("stealth-mode");
  setFocusView(isStealth ? "none" : "stealth");
});

fullBtn.addEventListener("click", () => {
  const isFull = document.body.classList.contains("full-mode");
  setFocusView(isFull ? "none" : "full");
});

exitFocusBtn.addEventListener("click", () => setFocusView("none"));

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (!statModal.hidden) closeStatModal();
    else setFocusView("none");
  }
});

restartBtn.addEventListener("click", () => {
  loadPassage(false);
  typingInput.focus();
});

newPassageBtn.addEventListener("click", () => {
  loadPassage(true);
  typingInput.focus();
});

finishBtn.addEventListener("click", finishSession);
openStatsBtn.addEventListener("click", openStatModal);
closeModalBtn.addEventListener("click", closeStatModal);

personaButtons.forEach((btn) => {
  btn.addEventListener("click", () => setCardPersona(btn.dataset.persona));
});

downloadCardBtn.addEventListener("click", exportStatCardPNG);

copyCardTextBtn.addEventListener("click", async () => {
  const text = `specs.typing Stat Report\nSpeed: ${state.lastStats.wpm} WPM | Accuracy: ${state.lastStats.acc}%\nMode: ${cardModeBadge.textContent} (${cardExpMeta.textContent})\nhttps://learningwebsites.github.io/specs.typing/ | @specs.typing`;
  try {
    await navigator.clipboard.writeText(text);
    copyCardTextBtn.textContent = "Copied!";
    setTimeout(() => (copyCardTextBtn.textContent = "Copy Text Summary"), 1800);
  } catch {
    copyCardTextBtn.textContent = "Copy Unavailable";
  }
});

audioChips.forEach((chip) => {
  chip.addEventListener("click", () => playAmbient(chip.dataset.sound));
});

volumeSlider.addEventListener("input", () => {
  if (ambientGain) {
    ambientGain.gain.value = Number(volumeSlider.value) * 0.28;
  }
});

resetDataBtn.addEventListener("click", () => {
  localStorage.removeItem(STORAGE_KEY);
  localStorage.removeItem(IOS_BANNER_KEY);
  location.reload();
});

window.addEventListener("DOMContentLoaded", () => {
  loadSavedState();
  applyVisualState();
  loadPassage(false);
  checkIosInstallHint();

  setTimeout(() => {
    splashScreen.classList.add("fade-out");
    splashScreen.setAttribute("aria-hidden", "true");
  }, 1100);

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
});

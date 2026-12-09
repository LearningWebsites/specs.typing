(function () {
  "use strict";

  const {
    CLASSICS,
    DYK,
    DAYS,
    AFFIRMATIONS,
    RADIO_MIRRORS,
    COMMENTS_API_URL,
    FONT_SCALES,
    PASTEL_PALETTES
  } = window.SPECS_CONTENT;

  // 1. STATE
  const state = {
    mode: "practice", // practice | free | student | code
    theme: "dark",    // dark | light | pastel
    pastelId: "warm-cream",
    canvasSurface: "default",
    genre: "none",
    aspectRatio: "fluid",
    deviceMode: "pc",
    displayMode: "progressive",
    zoom: 100,
    fontScaleIdx: 2, // LG
    fontPalette: "auto",

    // Eye Power (Viewport-Clamped Optical Comfort)
    eyePowerActive: false,
    eyePowerVal: 0,
    eyeFontPx: 22,
    eyeFocusLane: "full",   // full | 48ch | 38ch
    eyeSpacing: "standard", // standard | relaxed | wide
    eyeFont: "default",     // default | atkinson | lexend
    eyeTint: 0,             // 0 - 15 (%)
    eyeFocusWindow: false,
    uiBoost: false,
    isStealth: false,

    // Practice
    title: CLASSICS.poe.title,
    lang: "en",
    isAffirmation: false,
    affLang: "en",
    affDay: new Date().getDay(),
    affVariantIdx: 0,
    graphemes: [],
    statuses: [],
    typedIndex: 0,
    totalKeystrokes: 0,
    correctKeystrokes: 0,
    startTime: null,
    elapsed: 0,
    timer: null,
    wpmHistory: [],
    peakWpm: 0,
    isComposing: false,

    // Free Type
    freeStart: null,
    freeElapsed: 0,
    freeTimer: null,
    freeHistory: [],
    freePeak: 0,

    // Student
    stuSubMode: "normal", // normal | exam
    stuPinned: false,
    stuPreset: 0,
    stuElapsed: 0,
    stuRunning: false,
    stuFinished: false,
    stuWarned: false,
    stuTimer: null,
    stuHistory: [],
    stuPeak: 0,
    examItems: [{ question: "", answer: "" }],
    examActiveIdx: 0,

    // Code Writer
    codeStart: null,
    codeElapsed: 0,
    codeTimer: null,
    codeHistory: [],
    codePeak: 0,
    codeTabSpaces: 2,

    // Audio & Radio
    audioMasterOn: true,
    audioPlaying: false,
    hasCustomAudio: false,
    ambientCtx: null,
    ambientGain: null,
    radioResults: [],
    activeRadioIdx: -1,
    radioPlaying: false,

    // Report
    lastReportText: ""
  };

  // 2. UTILITIES
  const _esc = document.createElement("div");
  function esc(s) {
    _esc.textContent = s;
    return _esc.innerHTML;
  }

  function splitGraphemes(str, norm = false) {
    const t = norm ? str.replace(/\r\n/g, "\n").replace(/\s+/g, " ").trim() : str;
    if (typeof Intl !== "undefined" && Intl.Segmenter) {
      return Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(t), s => s.segment);
    }
    return Array.from(t);
  }

  function normKey(c) {
    return c.replace(/[—–]/g, "-").replace(/[‘’]/g, "'").replace(/[“”]/g, '"');
  }

  function detectScript(text) {
    if (/[\u0980-\u09FF]/.test(text)) return "bn";
    if (/[\u0900-\u097F]/.test(text)) return "hi";
    return "en";
  }

  function fmtTime(sec) {
    const safe = Math.max(0, Math.floor(sec));
    const h = Math.floor(safe / 3600);
    const m = Math.floor((safe % 3600) / 60);
    const s = safe % 60;
    return h > 0
      ? `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
      : `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  function showToast(msg) {
    const el = document.getElementById("toast-notification");
    el.textContent = msg;
    el.classList.remove("opacity-0");
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.add("opacity-0"), 2800);
  }

  function copySafe(text, msg) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      showToast(msg || "Copied to clipboard");
    } catch (e) {
      showToast("Press Ctrl+C to copy");
    } finally {
      document.body.removeChild(ta);
    }
  }

  function downloadTxt(filename, content) {
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function updateAudioDot() {
    document.getElementById("audio-live-dot").classList.toggle("hidden", !(state.audioPlaying || state.radioPlaying));
  }

  // 3. THEME & FIRST-VISIT COMFORT (Matte Gradient Dark | Light | Pastel Matte)
  const THEME_HEX = { dark: "#1f222a", light: "#f2efe9", pastel: "#f5eee1" };

  function applyPastelVars(id) {
    const p = PASTEL_PALETTES.find(x => x.id === id) || PASTEL_PALETTES[0];
    state.pastelId = p.id;
    const root = document.documentElement;
    if (state.theme === "pastel") {
      root.style.setProperty("--surface", p.bg);
      root.style.setProperty("--surface-lowest", p.card);
      root.style.setProperty("--surface-low", p.mid);
      root.style.setProperty("--surface-mid", p.mid);
      root.style.setProperty("--surface-high", p.high);
      root.style.setProperty("--surface-highest", p.high);
      root.style.setProperty("--primary", p.ink);
      root.style.setProperty("--on-primary", p.card);
      root.style.setProperty("--secondary", p.accent);
      root.style.setProperty("--on-surface", p.ink);
      root.style.setProperty("--on-surface-variant", p.ink);
      root.style.setProperty("--canvas-bg", p.card);
      root.style.setProperty("--canvas-ink", p.ink);
      root.style.setProperty("--input-bg", p.card);
      root.style.setProperty("--input-text", p.ink);
      root.style.setProperty("--input-border", "rgba(40, 35, 30, 0.28)");
      document.getElementById("meta-theme-color").setAttribute("content", p.bg);
    } else {
      [
        "--surface", "--surface-lowest", "--surface-low", "--surface-mid", "--surface-high", "--surface-highest",
        "--primary", "--on-primary", "--secondary", "--on-surface", "--on-surface-variant",
        "--canvas-bg", "--canvas-ink", "--input-bg", "--input-text", "--input-border"
      ].forEach(k => root.style.removeProperty(k));
    }
    const nameEl = document.getElementById("active-pastel-name");
    if (nameEl) nameEl.textContent = p.name;
    renderPastelSwatches();
  }

  function renderPastelSwatches() {
    const makeBtn = (p, sizeCls) => `
      <button onclick="selectPastelSwatch('${p.id}')" type="button" title="${p.name}" aria-label="${p.name}"
        class="${sizeCls} rounded-full border transition-transform hover:scale-110 ${state.theme === "pastel" && state.pastelId === p.id ? "ring-2 ring-offset-1 ring-primary scale-110" : "border-black/20"}"
        style="background:${p.bg};"></button>`;
    const hEl = document.getElementById("header-pastel-swatches");
    const dEl = document.getElementById("drawer-pastel-swatches");
    if (hEl) hEl.innerHTML = PASTEL_PALETTES.map(p => makeBtn(p, "w-5 h-5")).join("");
    if (dEl) dEl.innerHTML = PASTEL_PALETTES.map(p => makeBtn(p, "w-7 h-7 mx-auto")).join("");
  }

  window.selectPastelSwatch = function (id, silent) {
    state.pastelId = id;
    try { localStorage.setItem("specs_pastel_pref", id); } catch (e) {}
    if (state.theme !== "pastel") {
      window.setPageTheme("pastel", true);
    } else {
      applyPastelVars(id);
      applyAppearance();
    }
    const p = PASTEL_PALETTES.find(x => x.id === id);
    if (!silent && p) showToast(`Pastel Matte: ${p.name}`);
  };

  window.setPageTheme = function (theme, silent) {
    const cleanTheme = theme === "matte" ? "pastel" : theme;
    state.theme = cleanTheme;
    document.documentElement.setAttribute("data-theme", cleanTheme);
    document.documentElement.classList.toggle("dark", cleanTheme === "dark");
    document.getElementById("meta-theme-color").setAttribute("content", THEME_HEX[cleanTheme] || "#1f222a");
    ["dark", "light", "pastel"].forEach(t => {
      const b = document.getElementById("theme-btn-" + t);
      if (b) {
        b.className = t === cleanTheme
          ? "px-2.5 py-1 rounded-full bg-surface-container-highest text-primary text-[11px] font-semibold transition-all"
          : "px-2.5 py-1 rounded-full text-on-surface-variant hover:text-primary text-[11px] font-semibold transition-all";
      }
    });
    document.getElementById("pastel-swatch-bar").classList.toggle("hidden", cleanTheme !== "pastel");
    applyPastelVars(state.pastelId);
    try { localStorage.setItem("specs_theme_pref", cleanTheme); } catch (e) {}
    applyAppearance();
    if (!silent) {
      showToast(`Surface: ${cleanTheme === "pastel" ? "Pastel Matte" : cleanTheme.charAt(0).toUpperCase() + cleanTheme.slice(1)}`);
    }
  };

  window.chooseFirstVisitTheme = function (theme) {
    window.setPageTheme(theme, true);
    window.dismissFirstVisit();
  };

  window.dismissFirstVisit = function () {
    document.getElementById("first-visit-modal").classList.add("hidden");
    document.getElementById("first-visit-modal").classList.remove("flex");
    try { localStorage.setItem("specs_theme_chosen", "1"); } catch (e) {}
  };

  // 4. WORKSPACE MODE SWITCHER (Practice | Free Type | Student | Code Writer)
  window.switchWorkspaceMode = function (mode) {
    state.mode = mode;
    ["practice", "free", "student", "code"].forEach(m => {
      const tab = document.getElementById("mode-tab-" + m);
      const view = document.getElementById("view-" + m);
      const active = m === mode;
      tab.className = active
        ? "flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-full bg-surface-container-highest text-primary text-xs font-semibold transition-all"
        : "flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-full text-on-surface-variant hover:text-primary text-xs font-semibold transition-all";
      view.classList.toggle("hidden", !active);
      view.classList.toggle("flex", active);
    });

    const isP = mode === "practice";
    document.getElementById("practice-quick-controls").classList.toggle("hidden", !isP);
    document.getElementById("practice-hud-wrap").classList.toggle("hidden", !isP);
    document.getElementById("affirmation-bar").classList.toggle("hidden", !(isP && state.isAffirmation));
    document.getElementById("affirmation-bar").classList.toggle("flex", isP && state.isAffirmation);

    if (isP) window.focusTypingInput();
    else if (mode === "free") document.getElementById("free-type-input").focus();
    else if (mode === "code") document.getElementById("code-writer-input").focus();
  };

  // 5. PRACTICE ENGINE (ZERO-BOUNCE + FOCUS WINDOW + DUAL PC / MOBILE-TAB)
  function loadPassage(text, title, lang, isAff = false) {
    clearInterval(state.timer);
    state.title = title || "CUSTOM TEXT";
    state.lang = lang || detectScript(text);
    state.isAffirmation = isAff;
    state.graphemes = splitGraphemes(text, true);
    state.statuses = new Array(state.graphemes.length).fill("pending");
    state.typedIndex = 0;
    state.totalKeystrokes = 0;
    state.correctKeystrokes = 0;
    state.startTime = null;
    state.elapsed = 0;
    state.wpmHistory = [];
    state.peakWpm = 0;

    document.getElementById("manuscript-title-tag").textContent = state.title;
    document.getElementById("typing-status-dot").className = "w-2 h-2 rounded-full bg-outline shrink-0";
    document.getElementById("mobile-typing-input").value = "";
    document.getElementById("typing-scroll-container").scrollTop = 0;

    document.getElementById("affirmation-bar").classList.toggle("hidden", !(state.mode === "practice" && isAff));
    document.getElementById("affirmation-bar").classList.toggle("flex", state.mode === "practice" && isAff);

    applyAppearance();
    updatePracticeMetrics();
    renderStream();
  }

  function startPracticeTimer() {
    if (state.startTime !== null) return;
    state.startTime = Date.now();
    document.getElementById("typing-status-dot").className = "w-2 h-2 rounded-full bg-tertiary-container animate-pulse shrink-0";
    state.timer = setInterval(() => {
      state.elapsed = Math.floor((Date.now() - state.startTime) / 1000);
      const w = calcPracticeWpm();
      if (w > 0) {
        state.wpmHistory.push(w);
        if (w > state.peakWpm) state.peakWpm = w;
      }
      updatePracticeMetrics();
    }, 1000);
  }

  function calcPracticeWpm() {
    if (!state.startTime) return 0;
    const mins = Math.max((Date.now() - state.startTime) / 60000, 1 / 30);
    const ok = state.statuses.filter(s => s === "correct").length;
    return Math.round((ok / 5) / mins);
  }

  function calcPracticeAcc() {
    if (state.totalKeystrokes === 0) return 100;
    return Math.round((state.correctKeystrokes / state.totalKeystrokes) * 1000) / 10;
  }

  function updatePracticeMetrics() {
    const tot = state.graphemes.length || 1;
    const wpm = calcPracticeWpm();
    const acc = calcPracticeAcc();
    const pct = Math.min(100, Math.round((state.typedIndex / tot) * 100));
    document.getElementById("hud-wpm").textContent = `${wpm} WPM`;
    document.getElementById("hud-accuracy").textContent = `${acc}%`;
    document.getElementById("hud-timer").textContent = fmtTime(state.elapsed);
    document.getElementById("hud-progress").textContent = `${pct}%`;
    document.getElementById("hud-progress-bar").style.width = `${pct}%`;
    document.getElementById("char-index-counter").textContent = `${state.typedIndex} / ${state.graphemes.length} CH`;
    document.getElementById("wpm-gauge-circle").style.strokeDashoffset = 56.5 - (56.5 * (pct / 100));
  }

  function renderStream() {
    const container = document.getElementById("character-rendering-stream");
    const scrollBox = document.getElementById("typing-scroll-container");
    const tot = state.graphemes.length;
    const idx = state.typedIndex;
    const isFocusWin = state.eyePowerActive && state.eyeFocusWindow;
    const badge = document.getElementById("teleprompter-badge");
    if (badge) {
      badge.textContent = "Focus Window";
      badge.classList.toggle("hidden", !isFocusWin);
    }

    let html = "";
    for (let i = 0; i < idx; i++) {
      const ch = esc(state.graphemes[i]);
      const cls = state.statuses[i] === "error"
        ? "ch ch-err"
        : (state.displayMode === "progressive" ? "ch ch-done-prog" : "ch ch-done-op");
      html += `<span class="${cls}">${ch}</span>`;
    }

    if (idx < tot) {
      const ac = state.graphemes[idx] === " " ? "\u00A0" : esc(state.graphemes[idx]);
      html += `<span id="active-caret-char" class="ch ch-active">${ac}</span>`;
    }

    if (state.displayMode === "progressive") {
      for (let j = idx + 1; j < Math.min(tot, idx + 4); j++) {
        const nc = state.graphemes[j] === " " ? "\u00A0" : esc(state.graphemes[j]);
        html += `<span class="ch ch-next">${nc}</span>`;
      }
      if (tot - (idx + 4) > 0) html += `<span class="ch opacity-20"> •••</span>`;
    } else {
      html += `<span class="ch opacity-85">${state.graphemes.slice(idx + 1).map(esc).join("")}</span>`;
    }

    container.innerHTML = html;

    const ct = document.getElementById("active-caret-char");
    if (ct && scrollBox) {
      if (isFocusWin) {
        scrollBox.scrollTop = Math.max(0, ct.offsetTop - scrollBox.clientHeight * 0.36);
      } else {
        const ctTop = ct.offsetTop;
        const viewH = scrollBox.clientHeight;
        if (ctTop > scrollBox.scrollTop + viewH * 0.72) {
          scrollBox.scrollTop = ctTop - viewH * 0.3;
        } else if (ctTop < scrollBox.scrollTop) {
          scrollBox.scrollTop = Math.max(0, ctTop - 24);
        }
      }
    }
  }

  // PC Input
  const rawInput = document.getElementById("raw-typing-input");
  const mobileInput = document.getElementById("mobile-typing-input");

  function processPcInput(str) {
    if (!str || state.typedIndex >= state.graphemes.length) return;
    startPracticeTimer();
    for (const ch of splitGraphemes(str)) {
      if (state.typedIndex >= state.graphemes.length) break;
      state.totalKeystrokes++;
      if (normKey(ch) === normKey(state.graphemes[state.typedIndex])) {
        state.statuses[state.typedIndex] = "correct";
        state.correctKeystrokes++;
      } else {
        state.statuses[state.typedIndex] = "error";
      }
      state.typedIndex++;
    }
    updatePracticeMetrics();
    renderStream();
    if (state.typedIndex >= state.graphemes.length) {
      clearInterval(state.timer);
      window.openStatReport("practice");
    }
  }

  rawInput.addEventListener("compositionstart", () => { state.isComposing = true; });
  rawInput.addEventListener("compositionend", e => {
    state.isComposing = false;
    if (state.deviceMode !== "pc") return;
    processPcInput(e.target.value);
    e.target.value = "";
  });
  rawInput.addEventListener("input", e => {
    if (state.deviceMode !== "pc" || state.isComposing) return;
    processPcInput(e.target.value);
    e.target.value = "";
  });
  rawInput.addEventListener("keydown", e => {
    if (state.deviceMode !== "pc") return;
    if (e.key === "Backspace") {
      e.preventDefault();
      if (state.typedIndex > 0) {
        state.typedIndex--;
        state.statuses[state.typedIndex] = "pending";
        updatePracticeMetrics();
        renderStream();
      }
    } else if (e.key === "Tab") {
      e.preventDefault();
      window.resetPracticeSession();
    }
  });

  // Mobile / Tab Live Buffer Input (Never clears mid-word)
  function syncMobileBuffer() {
    let s = "";
    for (let i = 0; i < state.typedIndex; i++) s += state.graphemes[i];
    if (mobileInput.value !== s) mobileInput.value = s;
  }

  function processMobileBuffer() {
    if (state.deviceMode === "pc" || state.mode !== "practice") return;
    const typed = splitGraphemes(mobileInput.value.replace(/\r?\n/g, " "));
    const len = Math.min(typed.length, state.graphemes.length);
    if (len > 0) startPracticeTimer();
    if (len > state.typedIndex) {
      for (let i = state.typedIndex; i < len; i++) {
        state.totalKeystrokes++;
        if (normKey(typed[i]) === normKey(state.graphemes[i])) state.correctKeystrokes++;
      }
    }
    for (let i = 0; i < state.graphemes.length; i++) {
      state.statuses[i] = i < len ? (normKey(typed[i]) === normKey(state.graphemes[i]) ? "correct" : "error") : "pending";
    }
    state.typedIndex = len;
    updatePracticeMetrics();
    renderStream();
    if (state.typedIndex >= state.graphemes.length && state.graphemes.length > 0) {
      clearInterval(state.timer);
      window.openStatReport("practice");
    }
  }
  mobileInput.addEventListener("input", processMobileBuffer);
  mobileInput.addEventListener("compositionend", processMobileBuffer);

  window.setDeviceMode = function (dev, silent) {
    state.deviceMode = dev;
    ["pc", "tab", "mobile"].forEach(d => {
      document.getElementById("dev-" + d).className = d === dev
        ? "px-2 py-1 rounded-full text-[11px] font-semibold bg-surface-container-high text-primary"
        : "px-2 py-1 rounded-full text-[11px] font-semibold text-on-surface-variant hover:text-primary";
    });
    const touch = dev !== "pc";
    mobileInput.classList.toggle("hidden", !touch);
    if (touch) syncMobileBuffer();
    document.getElementById("focus-hint-text").textContent = touch ? "Tap here & type" : "Click here & start typing";
    if (!silent) showToast(`Device: ${dev.toUpperCase()}`);
  };

  window.focusTypingInput = function () {
    if (state.mode !== "practice") return;
    if (state.deviceMode !== "pc") {
      mobileInput.focus();
      try { mobileInput.setSelectionRange(mobileInput.value.length, mobileInput.value.length); } catch (e) {}
    } else {
      rawInput.focus({ preventScroll: true });
    }
  };

  window.handleCanvasTap = function (e) {
    if (state.mode !== "practice") return;
    if (e && e.target && e.target.closest("button, select, input, textarea") && e.target.id !== "mobile-typing-input") return;
    window.focusTypingInput();
  };

  window.switchDisplayMode = function (m) {
    state.displayMode = m;
    document.getElementById("btn-mode-a").className = m === "progressive"
      ? "px-2.5 py-1 rounded-full bg-surface-container-highest text-primary text-[11px] font-semibold transition-all"
      : "px-2.5 py-1 rounded-full text-on-surface-variant hover:text-primary text-[11px] font-semibold transition-all";
    document.getElementById("btn-mode-b").className = m === "opaque"
      ? "px-2.5 py-1 rounded-full bg-surface-container-highest text-primary text-[11px] font-semibold transition-all"
      : "px-2.5 py-1 rounded-full text-on-surface-variant hover:text-primary text-[11px] font-semibold transition-all";
    renderStream();
    window.focusTypingInput();
  };

  window.toggleFullHud = function (show) {
    document.getElementById("sticky-telemetry-hud").classList.toggle("hidden", !show);
    document.getElementById("show-stats-pill").classList.toggle("hidden", show);
    document.getElementById("show-stats-pill").classList.toggle("flex", !show);
  };

  window.resetPracticeSession = function () {
    loadPassage(state.graphemes.join(""), state.title, state.lang, state.isAffirmation);
    window.focusTypingInput();
  };

  // 6. DAILY AFFIRMATIONS (Local Weekday + 5-Week Rotation + 1 Bonus Switch/Day Cap)
  function getLocalDateKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function getWeekNumber() {
    return Math.floor(Date.now() / (7 * 24 * 60 * 60 * 1000));
  }

  function getUserOrder() {
    try {
      const saved = localStorage.getItem("specs_aff_order");
      if (saved) return JSON.parse(saved);
      const arr = [0, 1, 2, 3, 4].sort(() => Math.random() - 0.5);
      localStorage.setItem("specs_aff_order", JSON.stringify(arr));
      return arr;
    } catch (e) {
      return [0, 1, 2, 3, 4];
    }
  }

  window.openDailyAffirmation = function () {
    state.affDay = new Date().getDay();
    const order = getUserOrder();
    const baseIdx = order[(getWeekNumber() + state.affDay) % 5];
    const todayKey = getLocalDateKey();
    let bonusUsed = false;
    try { bonusUsed = localStorage.getItem("specs_aff_bonus_" + todayKey) === "1"; } catch (e) {}
    state.affVariantIdx = bonusUsed ? (baseIdx + 1) % 5 : baseIdx;
    if (state.mode !== "practice") window.switchWorkspaceMode("practice");
    loadCurrentAffirmation();
  };

  function loadCurrentAffirmation() {
    const list = AFFIRMATIONS[state.affLang][state.affDay] || AFFIRMATIONS.en[1];
    const text = list[state.affVariantIdx % list.length];
    const dayName = DAYS[state.affDay];
    document.getElementById("aff-weekday-badge").textContent = `${dayName} Affirmation`;
    document.getElementById("aff-variant-badge").textContent = `Variant ${(state.affVariantIdx % 5) + 1} of 5`;
    ["en", "hi", "bn"].forEach(l => {
      document.getElementById("aff-lang-" + l).className = l === state.affLang
        ? "px-2.5 py-1 rounded-full bg-surface-container-highest text-primary text-[11px] font-semibold"
        : "px-2.5 py-1 rounded-full text-on-surface-variant hover:text-primary text-[11px] font-semibold";
    });
    loadPassage(text, `${dayName.toUpperCase()} AFFIRMATION`, state.affLang, true);
    window.focusTypingInput();
  }

  window.setAffirmationLang = function (lang) {
    state.affLang = lang;
    loadCurrentAffirmation();
    if (lang !== "en") {
      showToast(lang === "hi" ? "Hindi Affirmation — switch keyboard to Hindi to type" : "Bengali Affirmation — switch keyboard to Bengali to type");
    }
  };

  window.nextAffirmationVariant = function () {
    const key = "specs_aff_bonus_" + getLocalDateKey();
    let used = false;
    try { used = localStorage.getItem(key) === "1"; } catch (e) {}
    if (used) {
      showToast("Today's bonus switch is already used — a fresh affirmation awaits tomorrow!");
      return;
    }
    try { localStorage.setItem(key, "1"); } catch (e) {}
    state.affVariantIdx = (state.affVariantIdx + 1) % 5;
    loadCurrentAffirmation();
    showToast("Loaded today's bonus affirmation variant");
  };

  // 7. FREE TYPE ENGINE
  const freeInput = document.getElementById("free-type-input");
  function updateFreeStats() {
    const v = freeInput.value;
    const words = v.trim() ? v.trim().split(/\s+/).length : 0;
    const lines = v ? v.split("\n").length : 1;
    const wpm = state.freeElapsed > 0 && words > 0 ? Math.round(words / (state.freeElapsed / 60)) : 0;
    document.getElementById("free-time").textContent = fmtTime(state.freeElapsed);
    document.getElementById("free-wpm").textContent = wpm;
    document.getElementById("free-words").textContent = words;
    document.getElementById("free-chars").textContent = v.length;
    document.getElementById("free-lines").textContent = lines;
  }
  freeInput.addEventListener("input", () => {
    if (!state.freeStart && freeInput.value.length > 0) {
      state.freeStart = Date.now();
      state.freeTimer = setInterval(() => {
        state.freeElapsed = Math.floor((Date.now() - state.freeStart) / 1000);
        const w = freeInput.value.trim() ? freeInput.value.trim().split(/\s+/).length : 0;
        const wpm = state.freeElapsed > 0 ? Math.round(w / (state.freeElapsed / 60)) : 0;
        if (wpm > 0) {
          state.freeHistory.push(wpm);
          if (wpm > state.freePeak) state.freePeak = wpm;
        }
        updateFreeStats();
      }, 1000);
    }
    updateFreeStats();
  });
  window.copyFreeText = () => (freeInput.value ? copySafe(freeInput.value, "Text copied") : showToast("Nothing to copy"));
  window.downloadFreeText = () => (freeInput.value ? downloadTxt("specs-free-type.txt", freeInput.value) : showToast("Nothing to download"));
  window.clearFreeText = () => {
    clearInterval(state.freeTimer);
    state.freeStart = null;
    state.freeElapsed = 0;
    state.freeHistory = [];
    state.freePeak = 0;
    freeInput.value = "";
    updateFreeStats();
  };

  // 8. STUDENT MODE (Normal Study + Exam Paper Mode + Full Timers)
  const stuAnswer = document.getElementById("student-answer-input");
  const stuExamQInput = document.getElementById("stu-exam-q-input");

  window.toggleStudentInfo = function (which) {
    const el = document.getElementById(which === "exam" ? "stu-exam-info" : "stu-normal-info");
    if (el) el.classList.toggle("hidden");
  };

  window.setStudentSubMode = function (sub) {
    state.stuSubMode = sub;
    const isEx = sub === "exam";
    document.getElementById("stu-sub-normal").className = !isEx
      ? "px-3 py-1 rounded-full bg-surface-container-highest text-primary text-xs font-semibold transition-all"
      : "px-3 py-1 rounded-full text-on-surface-variant hover:text-primary text-xs font-semibold transition-all";
    document.getElementById("stu-sub-exam").className = isEx
      ? "px-3 py-1 rounded-full bg-surface-container-highest text-primary text-xs font-semibold transition-all"
      : "px-3 py-1 rounded-full text-on-surface-variant hover:text-primary text-xs font-semibold transition-all";
    document.getElementById("stu-exam-actions").classList.toggle("hidden", !isEx);
    document.getElementById("stu-exam-actions").classList.toggle("flex", isEx);
    document.getElementById("stu-normal-qbox").classList.toggle("hidden", isEx);
    document.getElementById("stu-exam-nav").classList.toggle("hidden", !isEx);
    document.getElementById("stu-exam-nav").classList.toggle("flex", isEx);
    document.getElementById("stu-exam-qbox").classList.toggle("hidden", !isEx);
    document.getElementById("stu-exam-qbox").classList.toggle("flex", isEx);
    if (isEx) {
      if (!state.examItems.length) state.examItems = [{ question: "", answer: "" }];
      window.selectExamQuestion(Math.min(state.examActiveIdx, state.examItems.length - 1));
    }
  };

  window.pinStudentQuestion = function () {
    const q = document.getElementById("student-q-input").value.trim();
    if (!q) return showToast("Type a question first");
    state.stuPinned = true;
    document.getElementById("student-q-display").textContent = q;
    document.getElementById("student-q-edit").classList.add("hidden");
    document.getElementById("student-q-pinned").classList.remove("hidden");
    document.getElementById("student-q-pinned").classList.add("flex");
    stuAnswer.focus();
  };

  window.editStudentQuestion = function () {
    state.stuPinned = false;
    document.getElementById("student-q-pinned").classList.add("hidden");
    document.getElementById("student-q-pinned").classList.remove("flex");
    document.getElementById("student-q-edit").classList.remove("hidden");
    document.getElementById("student-q-input").focus();
  };

  function updateStuTimerDisplay() {
    const disp = document.getElementById("student-timer");
    if (!disp) return;
    if (state.stuPreset > 0) {
      const rem = Math.max(0, state.stuPreset - state.stuElapsed);
      disp.textContent = fmtTime(rem);
      disp.classList.toggle("text-error", rem <= 300 && rem > 0);
    } else {
      disp.textContent = fmtTime(state.stuElapsed);
      disp.classList.remove("text-error");
    }
  }

  window.setStudentTimerPreset = function (val) {
    const customWrap = document.getElementById("student-custom-wrap");
    if (val === "custom") {
      customWrap.classList.remove("hidden");
      customWrap.classList.add("flex");
      document.getElementById("student-custom-mins").focus();
      return;
    }
    customWrap.classList.add("hidden");
    customWrap.classList.remove("flex");
    state.stuPreset = (parseInt(val, 10) || 0) * 60;
    window.resetStuTimer(true);
    showToast(state.stuPreset > 0 ? `Exam timer set: ${val} min` : "Stopwatch mode active");
  };

  window.applyCustomStudentMinutes = function () {
    const mins = parseInt(document.getElementById("student-custom-mins").value, 10);
    if (!mins || mins < 1) return showToast("Enter valid minutes (1–360)");
    state.stuPreset = Math.min(360, mins) * 60;
    window.resetStuTimer(true);
    showToast(`Custom timer set: ${Math.min(360, mins)} min`);
  };

  function startStuTimer() {
    if (state.stuRunning) return;
    state.stuRunning = true;
    state.stuFinished = false;
    const btn = document.getElementById("stu-pause-btn");
    if (btn) btn.textContent = "Pause";
    state.stuTimer = setInterval(() => {
      state.stuElapsed++;
      const txt = stuAnswer.value.trim();
      const words = txt ? txt.split(/\s+/).length : 0;
      const wpm = state.stuElapsed > 0 ? Math.round(words / (state.stuElapsed / 60)) : 0;
      if (wpm > 0) {
        state.stuHistory.push(wpm);
        if (wpm > state.stuPeak) state.stuPeak = wpm;
      }
      if (state.stuPreset > 0) {
        const rem = state.stuPreset - state.stuElapsed;
        if (rem === 300 && !state.stuWarned) {
          state.stuWarned = true;
          showToast("5 minutes remaining");
        }
        if (rem <= 0) {
          clearInterval(state.stuTimer);
          state.stuRunning = false;
          state.stuFinished = true;
          if (btn) btn.textContent = "Start";
          const banner = document.getElementById("stu-timeup-banner");
          banner.classList.remove("hidden");
          banner.classList.add("flex");
        }
      }
      updateStuTimerDisplay();
    }, 1000);
  }

  window.toggleStuTimer = function () {
    const btn = document.getElementById("stu-pause-btn");
    if (state.stuRunning) {
      clearInterval(state.stuTimer);
      state.stuRunning = false;
      if (btn) btn.textContent = "Resume";
    } else {
      startStuTimer();
    }
  };

  window.resetStuTimer = function (silent) {
    clearInterval(state.stuTimer);
    state.stuRunning = false;
    state.stuFinished = false;
    state.stuWarned = false;
    state.stuElapsed = 0;
    state.stuHistory = [];
    state.stuPeak = 0;
    const btn = document.getElementById("stu-pause-btn");
    if (btn) btn.textContent = "Start";
    document.getElementById("stu-timeup-banner").classList.add("hidden");
    document.getElementById("stu-timeup-banner").classList.remove("flex");
    updateStuTimerDisplay();
    if (!silent) showToast("Timer reset");
  };

  function updateStuStats() {
    const v = stuAnswer.value;
    const words = v.trim() ? v.trim().split(/\s+/).length : 0;
    document.getElementById("student-words").textContent = words;
    document.getElementById("student-chars").textContent = v.length;
  }

  stuAnswer.addEventListener("input", () => {
    if (!state.stuRunning && !state.stuFinished && stuAnswer.value.length > 0) startStuTimer();
    if (state.stuSubMode === "exam" && state.examItems[state.examActiveIdx]) {
      state.examItems[state.examActiveIdx].answer = stuAnswer.value;
      try { localStorage.setItem("specs_exam_items", JSON.stringify(state.examItems)); } catch (e) {}
    }
    updateStuStats();
  });

  stuExamQInput.addEventListener("input", () => {
    if (state.examItems[state.examActiveIdx]) {
      state.examItems[state.examActiveIdx].question = stuExamQInput.value;
      refreshFullPaperPreview();
      try { localStorage.setItem("specs_exam_items", JSON.stringify(state.examItems)); } catch (e) {}
    }
  });

  window.openExamPaperModal = () => {
    document.getElementById("exam-paper-modal").classList.remove("hidden");
    document.getElementById("exam-paper-modal").classList.add("flex");
  };
  window.closeExamPaperModal = () => {
    document.getElementById("exam-paper-modal").classList.add("hidden");
    document.getElementById("exam-paper-modal").classList.remove("flex");
  };

  function parseExamQuestions(raw) {
    const cleaned = raw.replace(/\r\n/g, "\n").trim();
    const byPrefix = cleaned.split(/\n(?=(?:Q\s*\d+[\.\):]?|\d+[\.\)])\s+)/i).map(s => s.trim()).filter(Boolean);
    if (byPrefix.length > 1) return byPrefix;
    const byBlank = cleaned.split(/\n\s*\n+/).map(s => s.trim()).filter(Boolean);
    return byBlank.length ? byBlank : [cleaned];
  }

  function activateExamQuestions(qs) {
    state.examItems = qs.map(q => ({ question: q, answer: "" }));
    state.examActiveIdx = 0;
    try { localStorage.setItem("specs_exam_items", JSON.stringify(state.examItems)); } catch (e) {}
    refreshFullPaperPreview();
    window.selectExamQuestion(0);
    window.closeExamPaperModal();
  }

  function refreshFullPaperPreview() {
    document.getElementById("stu-full-paper-box").innerHTML = state.examItems.map((item, i) =>
      `<div><strong class="text-secondary">Q${i + 1}:</strong> ${esc(item.question || "(No question text yet)")}</div>`
    ).join("");
  }

  function renderExamNav() {
    const nav = document.getElementById("stu-exam-nav");
    nav.innerHTML = state.examItems.map((_, i) => `
      <button onclick="selectExamQuestion(${i})" type="button"
        class="px-3 py-1 rounded-full text-xs font-semibold transition-all ${i === state.examActiveIdx ? "bg-primary text-on-primary" : "bg-surface-container text-on-surface-variant hover:text-primary"}">Q${i + 1}</button>
    `).join("") + `<button onclick="addExamQuestionSlot()" type="button" class="px-3 py-1 rounded-full bg-secondary-container/80 hover:bg-secondary text-on-secondary-container hover:text-on-secondary text-xs font-semibold transition-colors">+ Add Question</button>`;
  }

  window.selectExamQuestion = function (idx, focusQuestion = false) {
    if (!state.examItems.length) state.examItems = [{ question: "", answer: "" }];
    state.examActiveIdx = Math.max(0, Math.min(state.examItems.length - 1, idx));
    const current = state.examItems[state.examActiveIdx];
    document.getElementById("stu-exam-qnum").textContent = `Question ${state.examActiveIdx + 1} of ${state.examItems.length}`;
    stuExamQInput.placeholder = `Type Question ${state.examActiveIdx + 1} here...`;
    stuExamQInput.value = current.question || "";
    stuAnswer.value = current.answer || "";
    document.getElementById("stu-exam-del-btn").classList.toggle("hidden", state.examItems.length <= 1);
    renderExamNav();
    refreshFullPaperPreview();
    updateStuStats();
    if (focusQuestion) stuExamQInput.focus();
    else stuAnswer.focus();
  };

  window.addExamQuestionSlot = function () {
    state.examItems.push({ question: "", answer: "" });
    try { localStorage.setItem("specs_exam_items", JSON.stringify(state.examItems)); } catch (e) {}
    window.selectExamQuestion(state.examItems.length - 1, true);
    showToast(`Added Question ${state.examItems.length}`);
  };

  window.deleteCurrentExamQuestion = function () {
    if (state.examItems.length <= 1) return;
    state.examItems.splice(state.examActiveIdx, 1);
    try { localStorage.setItem("specs_exam_items", JSON.stringify(state.examItems)); } catch (e) {}
    window.selectExamQuestion(Math.max(0, state.examActiveIdx - 1));
    showToast("Question removed");
  };

  window.commitExamPaperPaste = function () {
    const raw = document.getElementById("exam-paper-paste").value.trim();
    if (!raw) return showToast("Paste questions first");
    activateExamQuestions(parseExamQuestions(raw));
    document.getElementById("exam-paper-paste").value = "";
    showToast(`Loaded ${state.examItems.length} questions`);
  };

  window.toggleFullPaperPreview = () => document.getElementById("stu-full-paper-box").classList.toggle("hidden");

  window.handleExamFileUpload = async function (e) {
    const text = await extractUploadedFileText(e.target.files && e.target.files[0]);
    if (text) {
      document.getElementById("exam-paper-paste").value = text;
      activateExamQuestions(parseExamQuestions(text));
      showToast("Question paper loaded");
    }
  };

  function buildStudentExportText() {
    if (state.stuSubMode === "exam" && state.examItems.length) {
      return state.examItems.map((item, i) => `Q${i + 1}: ${item.question || "(No question)"}\nAnswer:\n${item.answer || "(Unanswered)"}\n`).join("\n---\n\n");
    }
    const q = document.getElementById("student-q-input").value.trim();
    return (q ? `Question:\n${q}\n\n` : "") + `Answer:\n${stuAnswer.value}`;
  }
  window.copyStudentAnswer = () => copySafe(buildStudentExportText(), "Copied answer sheet");
  window.downloadStudentAnswer = () => downloadTxt("specs-student-answers.txt", buildStudentExportText());

  // 9. CODE WRITER ENGINE
  const codeInput = document.getElementById("code-writer-input");
  const codeGutter = document.getElementById("code-gutter");

  function updateCodeStats() {
    const v = codeInput.value;
    const lines = v ? v.split("\n").length : 1;
    const words = v.trim() ? v.trim().split(/\s+/).length : 0;
    const wpm = state.codeElapsed > 0 && words > 0 ? Math.round(words / (state.codeElapsed / 60)) : 0;
    document.getElementById("code-time").textContent = fmtTime(state.codeElapsed);
    document.getElementById("code-wpm").textContent = wpm;
    document.getElementById("code-lines").textContent = lines;
    document.getElementById("code-chars").textContent = v.length;
    document.getElementById("code-words").textContent = words;
    const nums = [];
    for (let i = 1; i <= lines; i++) nums.push(i);
    codeGutter.textContent = nums.join("\n");
  }

  codeInput.addEventListener("input", () => {
    if (!state.codeStart && codeInput.value.length > 0) {
      state.codeStart = Date.now();
      state.codeTimer = setInterval(() => {
        state.codeElapsed = Math.floor((Date.now() - state.codeStart) / 1000);
        const w = codeInput.value.trim() ? codeInput.value.trim().split(/\s+/).length : 0;
        const wpm = state.codeElapsed > 0 ? Math.round(w / (state.codeElapsed / 60)) : 0;
        if (wpm > 0) {
          state.codeHistory.push(wpm);
          if (wpm > state.codePeak) state.codePeak = wpm;
        }
        updateCodeStats();
      }, 1000);
    }
    updateCodeStats();
  });

  codeInput.addEventListener("keydown", e => {
    if (e.key === "Tab") {
      e.preventDefault();
      const start = codeInput.selectionStart;
      const end = codeInput.selectionEnd;
      const spaces = " ".repeat(state.codeTabSpaces);
      codeInput.value = codeInput.value.substring(0, start) + spaces + codeInput.value.substring(end);
      codeInput.selectionStart = codeInput.selectionEnd = start + spaces.length;
      updateCodeStats();
    }
  });

  codeInput.addEventListener("scroll", () => {
    codeGutter.scrollTop = codeInput.scrollTop;
  });

  window.toggleCodeTabSize = function () {
    state.codeTabSpaces = state.codeTabSpaces === 2 ? 4 : 2;
    document.getElementById("code-tabsize-btn").textContent = `Tab: ${state.codeTabSpaces} spaces`;
  };
  window.copyCodeText = () => (codeInput.value ? copySafe(codeInput.value, "Code copied") : showToast("No code to copy"));
  window.downloadCodeText = () => (codeInput.value ? downloadTxt(document.getElementById("code-filename").value.trim() || "code.txt", codeInput.value) : showToast("No code to download"));
  window.resetCodeWriter = () => {
    clearInterval(state.codeTimer);
    state.codeStart = null;
    state.codeElapsed = 0;
    state.codeHistory = [];
    state.codePeak = 0;
    codeInput.value = "";
    updateCodeStats();
  };

  // 10. UNIFIED STAT REPORT MODAL (All 4 Modes)
  window.openStatReport = function (src) {
    let tag = "Practice Report", wpm = 0, peak = 0, m2L = "Accuracy", m2V = "100%", m2S = "0 mistakes", m3L = "Completed", m3V = "0%", m3S = "0 chars", time = 0, hist = [];

    if (src === "practice") {
      clearInterval(state.timer);
      wpm = calcPracticeWpm();
      peak = Math.max(wpm, state.peakWpm);
      const acc = calcPracticeAcc();
      const errs = state.statuses.filter(s => s === "error").length;
      const pct = Math.min(100, Math.round((state.typedIndex / (state.graphemes.length || 1)) * 100));
      m2V = `${acc}%`;
      m2S = `${errs} mistakes`;
      m3V = `${pct}%`;
      m3S = `${state.typedIndex}/${state.graphemes.length} ch`;
      time = state.elapsed;
      hist = state.wpmHistory;
    } else if (src === "free") {
      tag = "Free Type Report";
      const v = freeInput.value;
      const words = v.trim() ? v.trim().split(/\s+/).length : 0;
      const lines = v ? v.split("\n").length : 1;
      wpm = state.freeElapsed > 0 ? Math.round(words / (state.freeElapsed / 60)) : 0;
      peak = Math.max(wpm, state.freePeak);
      m2L = "Words";
      m2V = words;
      m2S = `${lines} lines`;
      m3L = "Characters";
      m3V = v.length;
      m3S = "Free writing";
      time = state.freeElapsed;
      hist = state.freeHistory;
    } else if (src === "student") {
      tag = state.stuSubMode === "exam" ? "Exam Mode Report" : "Student Study Report";
      const txt = buildStudentExportText();
      const words = txt.trim() ? txt.trim().split(/\s+/).length : 0;
      wpm = state.stuElapsed > 0 ? Math.round(words / (state.stuElapsed / 60)) : 0;
      peak = Math.max(wpm, state.stuPeak);
      m2L = "Words";
      m2V = words;
      m2S = state.stuSubMode === "exam" ? `${state.examItems.length} Qs` : "Study session";
      m3L = "Characters";
      m3V = txt.length;
      m3S = "Written";
      time = state.stuElapsed;
      hist = state.stuHistory;
    } else if (src === "code") {
      tag = "Code Writer Report";
      const v = codeInput.value;
      const words = v.trim() ? v.trim().split(/\s+/).length : 0;
      const lines = v ? v.split("\n").length : 1;
      wpm = state.codeElapsed > 0 ? Math.round(words / (state.codeElapsed / 60)) : 0;
      peak = Math.max(wpm, state.codePeak);
      m2L = "Lines";
      m2V = lines;
      m2S = `${words} words`;
      m3L = "Characters";
      m3V = v.length;
      m3S = document.getElementById("code-filename").value;
      time = state.codeElapsed;
      hist = state.codeHistory;
    }

    document.getElementById("stat-mode-tag").textContent = tag;
    document.getElementById("rep-wpm").textContent = wpm;
    document.getElementById("rep-peak").textContent = `Peak ${peak} WPM`;
    document.getElementById("rep-m2-label").textContent = m2L;
    document.getElementById("rep-m2-val").textContent = m2V;
    document.getElementById("rep-m2-sub").textContent = m2S;
    document.getElementById("rep-m3-label").textContent = m3L;
    document.getElementById("rep-m3-val").textContent = m3V;
    document.getElementById("rep-m3-sub").textContent = m3S;
    document.getElementById("rep-time").textContent = fmtTime(time);

    const pts = hist.length >= 2 ? hist : [wpm, wpm];
    const maxV = Math.max(...pts, 20);
    const path = "M" + pts.map((val, i) => `${((i / (pts.length - 1)) * 400).toFixed(1)},${(54 - (val / maxV) * 44).toFixed(1)}`).join(" L");
    document.getElementById("rep-spark-line").setAttribute("d", path);
    document.getElementById("rep-spark-area").setAttribute("d", `${path} L400,60 L0,60 Z`);

    state.lastReportText = `Specs.typing (${tag}) — ${wpm} WPM | ${m2L}: ${m2V} | ${m3L}: ${m3V} | Time: ${fmtTime(time)}`;
    document.getElementById("stat-report-modal").classList.remove("hidden");
    document.getElementById("stat-report-modal").classList.add("flex");
  };

  window.closeStatReport = () => {
    document.getElementById("stat-report-modal").classList.add("hidden");
    document.getElementById("stat-report-modal").classList.remove("flex");
  };
  window.copyStatReport = () => copySafe(state.lastReportText, "Stat report copied");

  // 11. APPEARANCE, TYPOGRAPHY (SM–10XL) & VIEWPORT-CLAMPED EYE POWER ENGINE
  function buildFontScaleGrid() {
    const grid = document.getElementById("font-scale-grid");
    grid.innerHTML = FONT_SCALES.map((f, i) => `
      <button id="fscale-${i}" onclick="setFontScaleIdx(${i})" type="button"
        class="py-1.5 rounded-lg text-[11px] font-semibold transition-all ${i === state.fontScaleIdx ? "bg-surface-container-high text-primary" : "text-on-surface-variant hover:text-primary"}">${f.label}</button>
    `).join("");
  }

  window.setFontScaleIdx = function (idx) {
    state.fontScaleIdx = Math.max(0, Math.min(FONT_SCALES.length - 1, idx));
    document.getElementById("font-scale-indicator").textContent = FONT_SCALES[state.fontScaleIdx].label;
    buildFontScaleGrid();
    applyAppearance();
  };
  window.stepFontScale = delta => window.setFontScaleIdx(state.fontScaleIdx + delta);

  window.adjustZoom = function (delta) {
    state.zoom = Math.min(200, Math.max(80, state.zoom + delta));
    document.getElementById("zoom-label").textContent = `${state.zoom}%`;
    applyAppearance();
  };

  window.setFontPalette = function (p) {
    state.fontPalette = p;
    document.querySelectorAll(".ink-btn").forEach(b => b.classList.remove("bg-surface-container-high"));
    const el = document.getElementById("ink-" + p);
    if (el) el.classList.add("bg-surface-container-high");
    applyAppearance();
  };

  window.applyGenrePreset = function (g) {
    state.genre = g;
    document.querySelectorAll(".genre-btn").forEach(b => b.classList.remove("ring-2", "ring-secondary"));
    const el = document.getElementById("preset-" + g);
    if (el) el.classList.add("ring-2", "ring-secondary");
    applyAppearance();
  };

  window.setCanvasSurface = function (s) {
    state.canvasSurface = s;
    applyAppearance();
  };

  window.setAspectRatio = function (r) {
    state.aspectRatio = r;
    document.querySelectorAll(".ratio-btn").forEach(b => {
      b.className = b.dataset.r === r
        ? "ratio-btn py-2 rounded-xl bg-surface-container-high text-primary text-[11px] font-semibold"
        : "ratio-btn py-2 rounded-xl bg-surface-container text-on-surface-variant text-[11px] font-semibold";
    });
    applyAppearance();
  };

  function applyAppearance() {
    const card = document.getElementById("manuscript-canvas-card");
    const stream = document.getElementById("character-rendering-stream");
    const scrollBox = document.getElementById("typing-scroll-container");
    const g1 = document.getElementById("canvas-glow-1");
    const g2 = document.getElementById("canvas-glow-2");

    const ratios = {
      fluid: "max-w-[96ch] min-h-[58vh]",
      "16-9": "max-w-[900px] aspect-video",
      "9-16": "max-w-[400px] aspect-[9/16]",
      "1-1": "max-w-[540px] aspect-square"
    };
    card.className = `relative w-full ${ratios[state.aspectRatio] || ratios.fluid} rounded-2xl border border-outline-variant/25 p-5 sm:p-8 shadow-2xl flex flex-col justify-between overflow-hidden transition-all duration-300`;

    // Preserve dark gradient outlines via --canvas-fill instead of overwriting background
    if (state.theme === "dark") {
      const darkFills = {
        default: "linear-gradient(var(--canvas-bg), var(--canvas-bg))",
        pastel: "linear-gradient(#252936, #252936)",
        emerald: "linear-gradient(#162724, #162724)",
        gradient: "linear-gradient(135deg, #1b202d 0%, #262033 100%)"
      };
      card.style.background = "";
      card.style.setProperty("--canvas-fill", darkFills[state.canvasSurface] || darkFills.default);
    } else {
      const lightFills = {
        default: "var(--canvas-bg)",
        pastel: "#222634",
        emerald: "#0c1d1a",
        gradient: "linear-gradient(135deg, #121622 0%, #1e192b 100%)"
      };
      card.style.removeProperty("--canvas-fill");
      card.style.background = lightFills[state.canvasSurface] || "var(--canvas-bg)";
    }

    const glows = {
      none: ["rgba(212,159,136,0.08)", "rgba(123,189,161,0.08)"],
      horror: ["rgba(185,28,28,0.24)", "rgba(88,28,135,0.18)"],
      mystery: ["rgba(217,119,6,0.2)", "rgba(120,113,108,0.2)"],
      jolly: ["rgba(251,191,36,0.2)", "rgba(52,211,153,0.18)"],
      romantic: ["rgba(244,114,182,0.2)", "rgba(192,132,252,0.18)"]
    };
    const cg = glows[state.genre] || glows.none;
    g1.style.backgroundColor = cg[0];
    g2.style.backgroundColor = cg[1];

    // Viewport-clamped sizing — avoids compounding multipliers and horizontal overflow
    const cardW = card.clientWidth || Math.min(window.innerWidth - 32, 960);
    const maxSafePx = state.eyePowerActive
      ? Math.min(72, Math.max(32, Math.floor(cardW * 0.115)))
      : Math.min(115, Math.max(36, Math.floor(cardW * 0.135)));
    const rawPx = state.eyePowerActive
      ? state.eyeFontPx * (state.zoom / 100)
      : FONT_SCALES[state.fontScaleIdx].rem * 16 * (state.zoom / 100);
    const finalPx = Math.round(Math.max(16, Math.min(maxSafePx, rawPx)) * 10) / 10;

    // Optical spacing
    const spacingMap = {
      standard: { ls: "0em", ws: "0em", lh: state.lang !== "en" ? 1.9 : 1.65 },
      relaxed: { ls: "0.04em", ws: "0.10em", lh: 1.95 },
      wide: { ls: "0.075em", ws: "0.18em", lh: 2.15 }
    };
    const sp = state.eyePowerActive ? (spacingMap[state.eyeSpacing] || spacingMap.standard) : spacingMap.standard;

    // Ink & Optical Font
    const inks = { auto: "var(--canvas-ink)", amber: "#fbbf24", cyan: "#5eead4", rose: "#fb7185", charcoal: "#1e293b" };
    const ink = inks[state.fontPalette] || "var(--canvas-ink)";

    let fontCls = state.lang === "hi" ? "font-hindi" : state.lang === "bn" ? "font-bengali" : "font-mono";
    if (state.lang === "en" && state.eyePowerActive) {
      if (state.eyeFont === "atkinson") fontCls = "font-atkinson";
      else if (state.eyeFont === "lexend") fontCls = "font-lexend";
    }

    stream.className = `${fontCls} select-none`;
    stream.style.fontSize = `${finalPx}px`;
    stream.style.lineHeight = String(sp.lh);
    stream.style.letterSpacing = sp.ls;
    stream.style.wordSpacing = sp.ws;
    stream.style.fontWeight = (state.eyePowerActive && state.lang === "en") ? "500" : "400";
    stream.style.color = ink;

    // Center-Focus Reading Column + 3-Line Focus Window
    const laneW = (state.eyePowerActive && state.eyeFocusLane !== "full") ? state.eyeFocusLane : "";
    if (scrollBox) {
      scrollBox.style.maxWidth = laneW;
      scrollBox.style.marginInline = laneW ? "auto" : "";
      const isFocusWin = state.eyePowerActive && state.eyeFocusWindow;
      scrollBox.classList.toggle("focus-window-active", isFocusWin);
      if (isFocusWin) {
        const winH = Math.max(170, Math.min(Math.round(window.innerHeight * 0.52), Math.round(finalPx * sp.lh * 3.4)));
        scrollBox.style.setProperty("--focus-window-h", `${winH}px`);
      } else {
        scrollBox.style.removeProperty("--focus-window-h");
      }
    }

    // Sync Free Type, Student & Code Writer safely
    const editorPx = Math.min(finalPx, 48);
    const editorFont = (state.eyePowerActive && state.eyeFont === "atkinson")
      ? '"Atkinson Hyperlegible", sans-serif'
      : (state.eyePowerActive && state.eyeFont === "lexend")
        ? '"Lexend", sans-serif'
        : "";

    freeInput.style.fontSize = `${editorPx}px`;
    freeInput.style.lineHeight = String(sp.lh);
    freeInput.style.letterSpacing = sp.ls;
    freeInput.style.wordSpacing = sp.ws;
    freeInput.style.fontFamily = editorFont;
    freeInput.style.maxWidth = laneW;
    freeInput.style.marginInline = laneW ? "auto" : "";
    freeInput.style.color = ink;

    stuAnswer.style.fontSize = `${editorPx}px`;
    stuAnswer.style.lineHeight = String(sp.lh);
    stuAnswer.style.letterSpacing = sp.ls;
    stuAnswer.style.wordSpacing = sp.ws;
    stuAnswer.style.fontFamily = editorFont;
    stuAnswer.style.maxWidth = laneW;
    stuAnswer.style.marginInline = laneW ? "auto" : "";
    stuAnswer.style.setProperty("color", ink, "important");

    const stuQInput = document.getElementById("student-q-input");
    const stuQDisp = document.getElementById("student-q-display");
    if (stuQInput) stuQInput.style.setProperty("color", ink, "important");
    if (stuExamQInput) stuExamQInput.style.setProperty("color", ink, "important");
    if (stuQDisp) stuQDisp.style.color = ink;

    const codePx = Math.min(finalPx, 34);
    codeInput.style.fontSize = `${codePx}px`;
    codeGutter.style.fontSize = `${codePx}px`;
    codeInput.style.lineHeight = "1.65";
    codeGutter.style.lineHeight = "1.65";
    codeInput.style.color = ink;
  }

  // Eye Power Modal & Persistence
  function saveEyePrefs() {
    try {
      localStorage.setItem("specs_eye_prefs", JSON.stringify({
        active: state.eyePowerActive,
        val: state.eyePowerVal,
        fontPx: state.eyeFontPx,
        focusLane: state.eyeFocusLane,
        spacing: state.eyeSpacing,
        font: state.eyeFont,
        tint: state.eyeTint,
        focusWindow: state.eyeFocusWindow,
        uiBoost: state.uiBoost
      }));
    } catch (e) {}
  }

  window.openEyePowerModal = () => {
    document.getElementById("eye-power-modal").classList.remove("hidden");
    document.getElementById("eye-power-modal").classList.add("flex");
  };
  window.closeEyePowerModal = () => {
    document.getElementById("eye-power-modal").classList.add("hidden");
    document.getElementById("eye-power-modal").classList.remove("flex");
  };

  function calibrateFromDiopter(v) {
    const a = Math.abs(v);
    if (v >= 0 || a < 0.25) return window.resetEyePower();
    state.eyePowerActive = true;
    state.eyePowerVal = Math.max(-15, v);
    if (a <= 3) {
      state.eyeFontPx = 26;
      state.eyeFocusLane = "full";
      state.eyeSpacing = "relaxed";
      state.eyeFocusWindow = false;
      state.uiBoost = false;
    } else if (a <= 6) {
      state.eyeFontPx = 34;
      state.eyeFocusLane = "48ch";
      state.eyeSpacing = "relaxed";
      state.eyeFocusWindow = false;
      state.uiBoost = false;
    } else if (a <= 10) {
      state.eyeFontPx = 44;
      state.eyeFocusLane = "38ch";
      state.eyeSpacing = "wide";
      state.eyeFocusWindow = true;
      state.uiBoost = true;
    } else {
      state.eyeFontPx = 56;
      state.eyeFocusLane = "38ch";
      state.eyeSpacing = "wide";
      state.eyeFocusWindow = true;
      state.uiBoost = true;
    }
    if (state.eyeFont === "default" && a >= 3.5) state.eyeFont = "atkinson";
    if (state.eyeTint === 0) state.eyeTint = 6;
    document.getElementById("eye-power-input").value = state.eyePowerVal;
    syncEyePowerUI();
    saveEyePrefs();
    showToast(`Eye Power ${state.eyePowerVal}D calibrated`);
  }

  window.applyEyePreset = function (val) {
    if (val === 0) {
      window.resetEyePower();
      showToast("Standard view (No Specs)");
      return;
    }
    calibrateFromDiopter(val);
  };

  window.applyEyePowerInput = function () {
    const v = parseFloat(document.getElementById("eye-power-input").value);
    if (Number.isNaN(v)) return showToast("Enter a negative power like -7");
    if (v > 0) return showToast("Enter a negative number (e.g. -4, -7.5)");
    calibrateFromDiopter(v);
  };

  window.setEyeFontPx = function (px) {
    state.eyeFontPx = Math.max(20, Math.min(72, parseInt(px, 10) || 22));
    state.eyePowerActive = true;
    syncEyePowerUI();
    saveEyePrefs();
  };

  window.setEyeFocusLane = function (lane) {
    state.eyeFocusLane = lane;
    state.eyePowerActive = true;
    syncEyePowerUI();
    saveEyePrefs();
  };

  window.setEyeSpacing = function (sp) {
    state.eyeSpacing = sp;
    state.eyePowerActive = true;
    syncEyePowerUI();
    saveEyePrefs();
  };

  window.setEyeFont = function (f) {
    state.eyeFont = f;
    state.eyePowerActive = true;
    syncEyePowerUI();
    saveEyePrefs();
  };

  window.setEyeTint = function (pct) {
    state.eyeTint = Math.max(0, Math.min(15, parseInt(pct, 10) || 0));
    syncEyePowerUI();
    saveEyePrefs();
  };

  window.toggleEyeFocusWindow = function (on) {
    state.eyeFocusWindow = on;
    if (on) state.eyePowerActive = true;
    syncEyePowerUI();
    saveEyePrefs();
  };

  window.toggleUiBoost = function (on) {
    state.uiBoost = on;
    syncEyePowerUI();
    saveEyePrefs();
  };

  window.resetEyePower = function () {
    state.eyePowerActive = false;
    state.eyePowerVal = 0;
    state.eyeFontPx = 22;
    state.eyeFocusLane = "full";
    state.eyeSpacing = "standard";
    state.eyeFont = "default";
    state.eyeTint = 0;
    state.eyeFocusWindow = false;
    state.uiBoost = false;
    document.getElementById("eye-power-input").value = "";
    syncEyePowerUI();
    saveEyePrefs();
  };

  function getActivePresetKey() {
    if (!state.eyePowerActive || state.eyePowerVal === 0) return "0";
    const a = Math.abs(state.eyePowerVal);
    if (a <= 3) return "-2";
    if (a <= 6) return "-5";
    if (a <= 10) return "-8";
    return "-12";
  }

  function syncEyePowerUI() {
    document.body.classList.toggle("eye-power-active", state.eyePowerActive);
    document.body.classList.toggle("eye-ui-boost", state.uiBoost);
    document.documentElement.style.setProperty("--glare-tint-alpha", (state.eyeTint / 100).toFixed(3));

    document.getElementById("eye-px-slider").value = state.eyeFontPx;
    document.getElementById("eye-px-label").textContent = `${state.eyeFontPx}px`;
    document.getElementById("eye-tint-slider").value = state.eyeTint;
    document.getElementById("eye-tint-label").textContent = `${state.eyeTint}%`;
    document.getElementById("eye-focus-window").checked = state.eyeFocusWindow;
    document.getElementById("eye-ui-boost").checked = state.uiBoost;

    const activePreset = getActivePresetKey();
    document.querySelectorAll(".eye-preset-btn").forEach(btn => {
      const isMatch = btn.dataset.p === activePreset && (state.eyePowerActive || activePreset === "0");
      btn.className = isMatch
        ? "eye-preset-btn py-2 px-1.5 rounded-xl bg-secondary-container text-on-secondary-container ring-1 ring-secondary text-[11px] font-semibold transition-all"
        : "eye-preset-btn py-2 px-1.5 rounded-xl bg-surface-container hover:bg-surface-container-high text-primary text-[11px] font-semibold transition-all";
    });

    ["full", "48ch", "38ch"].forEach(l => {
      const el = document.getElementById("lane-" + l);
      if (el) {
        el.className = l === state.eyeFocusLane
          ? "py-1.5 rounded-lg bg-surface-container-high text-primary text-[11px] font-semibold"
          : "py-1.5 rounded-lg bg-surface-container text-on-surface-variant text-[11px] font-semibold";
      }
    });
    ["standard", "relaxed", "wide"].forEach(s => {
      const el = document.getElementById("sp-" + s);
      if (el) {
        el.className = s === state.eyeSpacing
          ? "py-1.5 rounded-lg bg-surface-container-high text-primary text-[11px] font-semibold"
          : "py-1.5 rounded-lg bg-surface-container text-on-surface-variant text-[11px] font-semibold";
      }
    });
    ["default", "atkinson", "lexend"].forEach(f => {
      const el = document.getElementById("efont-" + f);
      const extra = f === "atkinson" ? " font-atkinson" : (f === "lexend" ? " font-lexend" : "");
      if (el) {
        el.className = (f === state.eyeFont
          ? "py-1.5 rounded-lg bg-surface-container-high text-primary text-xs font-semibold"
          : "py-1.5 rounded-lg bg-surface-container text-on-surface-variant text-xs font-semibold") + extra;
      }
    });

    document.getElementById("header-eye-label").textContent = state.eyePowerActive
      ? (state.eyePowerVal < 0 ? `${state.eyePowerVal}D` : `${state.eyeFontPx}px`)
      : "Eye Power";

    applyAppearance();
    renderStream();
  }

  window.addEventListener("resize", () => applyAppearance());

  // 12. CUSTOMIZE DRAWER & STEALTH VIEW
  window.openCustomizeDrawer = function (section) {
    document.getElementById("customize-drawer").classList.remove("translate-x-full");
    document.getElementById("drawer-backdrop").classList.remove("hidden");
    if (section === "audio") document.getElementById("drawer-section-audio").scrollIntoView({ behavior: "smooth" });
  };
  window.closeCustomizeDrawer = function () {
    document.getElementById("customize-drawer").classList.add("translate-x-full");
    document.getElementById("drawer-backdrop").classList.add("hidden");
  };

  window.toggleStealthMode = function () {
    state.isStealth = !state.isStealth;
    ["app-header", "top-mode-bar", "app-footer"].forEach(id => document.getElementById(id).classList.toggle("hidden", state.isStealth));
    document.getElementById("exit-stealth-btn").classList.toggle("hidden", !state.isStealth);
    document.getElementById("exit-stealth-btn").classList.toggle("flex", state.isStealth);
  };

  window.toggleFullscreen = function () {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
      document.getElementById("fullscreen-icon").textContent = "fullscreen_exit";
    } else {
      document.exitFullscreen().catch(() => {});
      document.getElementById("fullscreen-icon").textContent = "fullscreen";
    }
  };

  // 13. LOAD TEXT MODAL & FILE EXTRACTION
  window.openIngestionModal = () => {
    document.getElementById("ingestion-modal").classList.remove("hidden");
    document.getElementById("ingestion-modal").classList.add("flex");
  };
  window.closeIngestionModal = () => {
    document.getElementById("ingestion-modal").classList.add("hidden");
    document.getElementById("ingestion-modal").classList.remove("flex");
  };

  window.loadClassic = key => {
    const c = CLASSICS[key];
    if (c) loadPassage(c.text, c.title, c.lang, false);
  };

  window.renderDykList = function (lang) {
    ["en", "hi", "bn"].forEach(l => {
      document.getElementById("dyk-tab-" + l).className = l === lang
        ? "px-2.5 py-0.5 rounded-full bg-surface-container-highest text-primary text-[11px] font-semibold"
        : "px-2.5 py-0.5 rounded-full text-on-surface-variant text-[11px] font-semibold";
    });
    document.getElementById("dyk-list").innerHTML = DYK[lang].map((item, i) => `
      <button onclick="loadDyk('${lang}', ${i}); closeIngestionModal();" type="button"
        class="p-2.5 rounded-xl bg-surface-container-lowest hover:bg-surface-container border border-outline-variant/20 text-left text-xs font-medium text-primary truncate">${esc(item.title)}</button>
    `).join("");
  };

  window.loadDyk = (lang, i) => {
    const item = DYK[lang][i];
    if (item) loadPassage(item.text, `DID YOU KNOW? — ${item.title.toUpperCase()}`, lang, false);
  };

  window.commitCustomText = function () {
    const v = document.getElementById("custom-text-input").value.trim();
    if (!v) return showToast("Paste some text first");
    const lang = detectScript(v);
    loadPassage(v, "CUSTOM TEXT", lang, false);
    window.closeIngestionModal();
    if (lang !== "en") {
      showToast(lang === "hi" ? "Hindi detected — switch your keyboard to Hindi" : "Bengali detected — switch your keyboard to Bengali");
    }
  };

  async function extractUploadedFileText(file) {
    if (!file) return "";
    try {
      const ext = file.name.split(".").pop().toLowerCase();
      if (ext === "txt") return (await file.text()).trim();
      if (ext === "docx" && typeof mammoth !== "undefined") {
        return (await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() })).value.trim();
      }
      if (ext === "pdf" && typeof pdfjsLib !== "undefined") {
        pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
        const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
        const pages = [];
        for (let p = 1; p <= pdf.numPages; p++) {
          const content = await (await pdf.getPage(p)).getTextContent();
          pages.push(content.items.map(i => i.str).join(" "));
        }
        return pages.join("\n").trim();
      }
      showToast("Unsupported format");
    } catch (err) {
      showToast("Could not read file");
    }
    return "";
  }

  window.handleTextFileUpload = async function (e) {
    const file = e.target.files && e.target.files[0];
    const text = await extractUploadedFileText(file);
    if (text) {
      const lang = detectScript(text);
      loadPassage(text, file.name.toUpperCase(), lang, false);
      window.closeIngestionModal();
      showToast(`Loaded ${file.name}`);
    }
  };

  // 14. AUDIO ENGINE (Soft Rain + Local Loop + Spotify + Radio Browser)
  function startRain() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!state.ambientCtx) {
        state.ambientCtx = new AC();
        const len = 2 * state.ambientCtx.sampleRate;
        const buf = state.ambientCtx.createBuffer(1, len, state.ambientCtx.sampleRate);
        const out = buf.getChannelData(0);
        let last = 0;
        for (let i = 0; i < len; i++) {
          last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
          out[i] = last * 0.25;
        }
        const src = state.ambientCtx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        const flt = state.ambientCtx.createBiquadFilter();
        flt.type = "lowpass";
        flt.frequency.value = 480;
        state.ambientGain = state.ambientCtx.createGain();
        state.ambientGain.gain.value = 0.35;
        src.connect(flt);
        flt.connect(state.ambientGain);
        state.ambientGain.connect(state.ambientCtx.destination);
        src.start(0);
      } else if (state.ambientCtx.state === "suspended") {
        state.ambientCtx.resume();
      }
    } catch (e) {}
  }

  window.toggleMasterAudio = function (on) {
    state.audioMasterOn = on;
    document.getElementById("audio-module-body").classList.toggle("opacity-40", !on);
    document.getElementById("audio-module-body").classList.toggle("pointer-events-none", !on);
    if (!on) {
      if (state.audioPlaying) window.toggleAudioPlayback();
      if (state.radioPlaying) window.stopRadioPlayback();
    }
  };

  window.toggleAudioPlayback = function () {
    const p = document.getElementById("local-audio-player");
    state.audioPlaying = !state.audioPlaying;
    if (state.audioPlaying) {
      if (state.radioPlaying) window.stopRadioPlayback();
      if (state.hasCustomAudio) p.play().catch(() => {});
      else startRain();
      document.getElementById("play-pause-icon").textContent = "pause";
      document.getElementById("visualizer-bars").classList.add("eq-playing");
      document.getElementById("track-sub-label").textContent = "Playing • Loop";
    } else {
      p.pause();
      if (state.ambientCtx && state.ambientCtx.state === "running") state.ambientCtx.suspend();
      document.getElementById("play-pause-icon").textContent = "play_arrow";
      document.getElementById("visualizer-bars").classList.remove("eq-playing");
      document.getElementById("track-sub-label").textContent = "Paused";
    }
    updateAudioDot();
  };

  window.handleAudioUpload = function (e) {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    if (state.ambientCtx && state.ambientCtx.state === "running") state.ambientCtx.suspend();
    const p = document.getElementById("local-audio-player");
    p.src = URL.createObjectURL(f);
    state.hasCustomAudio = true;
    document.getElementById("track-name-label").textContent = f.name;
    if (!state.audioPlaying) window.toggleAudioPlayback();
    else p.play().catch(() => {});
  };

  window.updateAudioVolume = val => {
    document.getElementById("volume-indicator").textContent = `${val}%`;
    document.getElementById("local-audio-player").volume = val / 100;
    if (state.ambientGain) state.ambientGain.gain.value = (val / 100) * 0.5;
  };

  window.switchAudioTab = tab => {
    const loc = tab === "local";
    document.getElementById("audio-panel-local").classList.toggle("hidden", !loc);
    document.getElementById("audio-panel-local").classList.toggle("flex", loc);
    document.getElementById("audio-panel-external").classList.toggle("hidden", loc);
    document.getElementById("audio-panel-external").classList.toggle("flex", !loc);
    document.getElementById("tab-local-audio").className = loc
      ? "py-1.5 rounded-lg bg-surface-container-high text-primary text-xs font-medium"
      : "py-1.5 rounded-lg text-on-surface-variant text-xs font-medium";
    document.getElementById("tab-external-stream").className = !loc
      ? "py-1.5 rounded-lg bg-surface-container-high text-primary text-xs font-medium"
      : "py-1.5 rounded-lg text-on-surface-variant text-xs font-medium";
  };

  window.setExternalPlatform = plat => {
    const sp = plat === "spotify";
    document.getElementById("ext-panel-spotify").classList.toggle("hidden", !sp);
    document.getElementById("ext-panel-spotify").classList.toggle("flex", sp);
    document.getElementById("ext-panel-radio").classList.toggle("hidden", sp);
    document.getElementById("ext-panel-radio").classList.toggle("flex", !sp);
    document.getElementById("btn-stream-spotify").className = sp
      ? "py-1.5 rounded-lg bg-surface-container-high text-primary text-[11px] font-semibold"
      : "py-1.5 rounded-lg bg-surface-container text-on-surface-variant text-[11px] font-semibold";
    document.getElementById("btn-stream-radio").className = !sp
      ? "py-1.5 rounded-lg bg-surface-container-high text-primary text-[11px] font-semibold"
      : "py-1.5 rounded-lg bg-surface-container text-on-surface-variant text-[11px] font-semibold";
  };

  window.loadExternalStream = function () {
    const u = document.getElementById("stream-url-field").value.trim();
    const m = u.match(/open\.spotify\.com\/(?:intl-[a-z]{2}\/)?(track|album|playlist|episode)\/([a-zA-Z0-9]+)/);
    if (!m) return showToast("Paste a valid Spotify link");
    document.getElementById("embed-player-container").innerHTML = `<iframe style="border-radius:12px" src="https://open.spotify.com/embed/${m[1]}/${m[2]}?utm_source=generator&theme=0" width="100%" height="152" frameborder="0" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy"></iframe>`;
    showToast("Spotify updated");
  };

  window.quickSearchRadio = tag => {
    document.getElementById("radio-search-field").value = tag;
    window.searchRadioStations(tag);
  };

  window.searchRadioStations = async function (override) {
    const q = (typeof override === "string" ? override : document.getElementById("radio-search-field").value).trim();
    if (!q) return;
    const listEl = document.getElementById("radio-results-list");
    listEl.innerHTML = `<div class="p-3 text-center text-xs text-outline">Searching "${esc(q)}"...</div>`;
    for (const base of RADIO_MIRRORS) {
      try {
        const res = await fetch(`${base}/json/stations/search?tag=${encodeURIComponent(q)}&hidebroken=true&order=clickcount&reverse=true&limit=18`);
        if (!res.ok) continue;
        const data = await res.json();
        state.radioResults = data.filter(s => (s.url_resolved || "").startsWith("https://") && !/\.m3u8?|\.pls/i.test(s.url_resolved)).slice(0, 10);
        listEl.innerHTML = state.radioResults.length
          ? state.radioResults.map((s, i) => `<button onclick="playRadioStation(${i})" type="button" class="w-full px-3 py-2 flex items-center justify-between text-left hover:bg-surface-container text-xs text-on-surface"><span class="truncate">${esc(s.name)}</span><span class="material-symbols-outlined text-[16px] text-outline shrink-0">play_circle</span></button>`).join("")
          : `<div class="p-3 text-center text-xs text-outline">No stations found.</div>`;
        return;
      } catch (e) {}
    }
    listEl.innerHTML = `<div class="p-3 text-center text-xs text-error">Radio directory unreachable.</div>`;
  };

  window.playRadioStation = function (i) {
    const st = state.radioResults[i];
    const rp = document.getElementById("radio-audio-player");
    if (!st) return;
    if (state.audioPlaying) window.toggleAudioPlayback();
    state.activeRadioIdx = i;
    state.radioPlaying = true;
    document.getElementById("radio-now-playing").classList.remove("hidden");
    document.getElementById("radio-now-playing").classList.add("flex");
    document.getElementById("radio-station-title").textContent = st.name;
    document.getElementById("radio-station-meta").textContent = "Live";
    document.getElementById("radio-play-icon").textContent = "pause";
    rp.src = st.url_resolved;
    rp.play().catch(() => showToast("Station offline — try another"));
    updateAudioDot();
  };

  window.toggleRadioPlayback = function () {
    const rp = document.getElementById("radio-audio-player");
    if (!rp.src) return;
    if (state.radioPlaying) {
      rp.pause();
      state.radioPlaying = false;
      document.getElementById("radio-play-icon").textContent = "play_arrow";
    } else {
      rp.play().catch(() => {});
      state.radioPlaying = true;
      document.getElementById("radio-play-icon").textContent = "pause";
    }
    updateAudioDot();
  };

  window.stopRadioPlayback = function () {
    const rp = document.getElementById("radio-audio-player");
    rp.pause();
    rp.removeAttribute("src");
    rp.load();
    state.radioPlaying = false;
    document.getElementById("radio-now-playing").classList.add("hidden");
    updateAudioDot();
  };

  window.updateRadioVolume = val => {
    document.getElementById("radio-volume-indicator").textContent = `${val}%`;
    document.getElementById("radio-audio-player").volume = val / 100;
  };

  // 15. COMMENTS & ABOUT MODALS
  window.openCommentsModal = function () {
    document.getElementById("comments-modal").classList.remove("hidden");
    document.getElementById("comments-modal").classList.add("flex");
    loadComments();
  };
  window.closeCommentsModal = () => {
    document.getElementById("comments-modal").classList.add("hidden");
    document.getElementById("comments-modal").classList.remove("flex");
  };

  async function loadComments() {
    const el = document.getElementById("gb-comments-list");
    try {
      const res = await fetch(COMMENTS_API_URL, { redirect: "follow" });
      const data = await res.json();
      const items = Array.isArray(data.comments) ? data.comments : [];
      el.innerHTML = items.length
        ? items.map(c => `<div class="p-3"><div class="flex justify-between text-xs"><strong class="text-primary">${esc(c.name || "Anonymous")}</strong><span class="text-[10px] text-outline">${esc(c.date || "")}</span></div><p class="text-xs text-on-surface-variant mt-1">${esc(c.message || "")}</p></div>`).join("")
        : `<div class="p-4 text-center text-xs text-outline">No comments yet.</div>`;
    } catch (e) {
      el.innerHTML = `<div class="p-4 text-center text-xs text-error">Could not load comments.</div>`;
    }
  }

  window.submitGuestbookComment = async function (e) {
    e.preventDefault();
    const btn = document.getElementById("gb-submit-btn");
    const msg = document.getElementById("gb-message").value.trim();
    if (!msg) return;
    btn.disabled = true;
    btn.textContent = "Sending...";
    try {
      await fetch(COMMENTS_API_URL, {
        method: "POST",
        redirect: "follow",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          name: document.getElementById("gb-name").value.trim() || "Anonymous",
          message: msg,
          website: document.getElementById("gb-website").value
        })
      });
      document.getElementById("gb-name").value = "";
      document.getElementById("gb-message").value = "";
      document.getElementById("gb-status").textContent = "Sent! It will appear after review.";
    } catch (err) {
      document.getElementById("gb-status").textContent = "Could not send right now.";
    } finally {
      btn.disabled = false;
      btn.textContent = "Post Comment";
    }
  };

  window.openAboutModal = () => {
    document.getElementById("about-modal").classList.remove("hidden");
    document.getElementById("about-modal").classList.add("flex");
  };
  window.closeAboutModal = () => {
    document.getElementById("about-modal").classList.add("hidden");
    document.getElementById("about-modal").classList.remove("flex");
  };

  document.addEventListener("keydown", e => {
    if (e.key === "Escape") {
      window.closeCustomizeDrawer();
      window.closeEyePowerModal();
      window.closeIngestionModal();
      window.closeExamPaperModal();
      window.closeStatReport();
      window.closeCommentsModal();
      window.closeAboutModal();
      if (state.isStealth) window.toggleStealthMode();
    }
  });

  // 16. BOOT
  buildFontScaleGrid();
  renderPastelSwatches();
  window.renderDykList("en");

  const savedPastel = (() => { try { return localStorage.getItem("specs_pastel_pref"); } catch (e) { return null; } })();
  if (savedPastel) state.pastelId = savedPastel;

  const savedTheme = (() => { try { return localStorage.getItem("specs_theme_pref"); } catch (e) { return null; } })();
  window.setPageTheme(savedTheme || "dark", true);

  const hasChosen = (() => { try { return localStorage.getItem("specs_theme_chosen") === "1"; } catch (e) { return true; } })();
  if (!hasChosen) {
    document.getElementById("first-visit-modal").classList.remove("hidden");
    document.getElementById("first-visit-modal").classList.add("flex");
  }

  const touch = ("ontouchstart" in window) || navigator.maxTouchPoints > 0;
  window.setDeviceMode(touch && window.innerWidth < 768 ? "mobile" : (touch && window.innerWidth <= 1180 ? "tab" : "pc"), true);

  try {
    const savedExam = localStorage.getItem("specs_exam_items");
    if (savedExam) {
      const parsed = JSON.parse(savedExam);
      if (Array.isArray(parsed) && parsed.length) state.examItems = parsed;
    }
  } catch (e) {}

  try {
    const savedEye = JSON.parse(localStorage.getItem("specs_eye_prefs") || "null");
    if (savedEye) {
      state.eyePowerActive = !!savedEye.active;
      state.eyePowerVal = savedEye.val || 0;
      state.eyeFontPx = savedEye.fontPx || 22;
      state.eyeFocusLane = savedEye.focusLane || "full";
      state.eyeSpacing = savedEye.spacing || "standard";
      state.eyeFont = savedEye.font || "default";
      state.eyeTint = savedEye.tint || 0;
      state.eyeFocusWindow = !!savedEye.focusWindow;
      state.uiBoost = !!savedEye.uiBoost;
      if (state.eyePowerVal < 0) document.getElementById("eye-power-input").value = state.eyePowerVal;
    }
  } catch (e) {}

  updateStuTimerDisplay();
  updateCodeStats();
  loadPassage(CLASSICS.poe.text, CLASSICS.poe.title, "en", false);
  syncEyePowerUI();
})();

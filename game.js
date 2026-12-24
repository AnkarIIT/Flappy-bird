(function () {
  "use strict";

  var canvas = document.getElementById("game");
  var scoreEl = document.getElementById("score");
  var panelEl = document.getElementById("panel");
  var titleEl = document.getElementById("title");
  var textEl = document.getElementById("text");
  var soundBtn = document.getElementById("soundBtn");
  var pauseBtnEl = document.getElementById("pauseBtn");
  var splashEl = document.getElementById("splash");
  var loadFillEl = document.getElementById("loadFill");
  var loadBirdEl = document.getElementById("loadBird");
  var menuEl = document.getElementById("menu");
  var bestBadgeEl = document.getElementById("bestBadge");
  var pauseEl = document.getElementById("pauseScr");
  var overEl = document.getElementById("overScr");
  var settingsEl = document.getElementById("settingsScr");
  var aboutEl = document.getElementById("aboutScr");
  var confirmEl = document.getElementById("confirmScr");
  var rotateEl = document.getElementById("rotateScr");
  var toastEl = document.getElementById("toast");
  var finalScoreEl = document.getElementById("finalScore");
  var finalBestEl = document.getElementById("finalBest");
  var medalEl = document.getElementById("medal");
  var medalNameEl = document.getElementById("medalName");
  var newBestEl = document.getElementById("newBest");
  var setSoundEl = document.getElementById("setSound");
  var setVibEl = document.getElementById("setVib");
  var setWakeEl = document.getElementById("setWake");
  var volRangeEl = document.getElementById("volRange");
  var volValEl = document.getElementById("volVal");
  var diffEasyEl = document.getElementById("diffEasy");
  var diffNormalEl = document.getElementById("diffNormal");
  var diffHardEl = document.getElementById("diffHard");
  var themeDayEl = document.getElementById("themeDay");
  var themeNightEl = document.getElementById("themeNight");
  var menuDiffEasyEl = document.getElementById("menuDiffEasy");
  var menuDiffNormalEl = document.getElementById("menuDiffNormal");
  var menuDiffHardEl = document.getElementById("menuDiffHard");
  var pauseSubEl = document.getElementById("pauseSub");
  var overLevelEl = document.getElementById("overLevel");
  var statBestLabelEl = document.getElementById("statBestLabel");
  var statBestEl = document.getElementById("statBest");
  var statGamesEl = document.getElementById("statGames");
  var statTotalEl = document.getElementById("statTotal");
  var aboutVersionEl = document.getElementById("aboutVersion");
  var ctx = canvas.getContext("2d");

  var W = 0, H = 0, groundH = 60, groundTop = 0;
  var state = "splash"; // splash | menu | ready | play | paused | over
  var bird = { x: 0, y: 0, r: 17, vel: 0, tilt: 0 };
  var pipes = [];
  var clouds = [];
  var stars = [];
  var score = 0, dist = 0, overAt = 0, t = 0;

  // --- CONFIG: difficulty table aur theme palette ek hi jagah ---
  var DIFFICULTY = {
    easy:   { speedBase: 0.36, ramp: 2, speedCap: 0.50, gapFrac: 0.27,  gapMin: 150, gapMax: 225, gapShrinkMax: 0,    spacingW: 0.95, spacingMin: 250, gravity: 0.92, flap: 0.96 },
    normal: { speedBase: 0.45, ramp: 3, speedCap: 0.72, gapFrac: 0.24,  gapMin: 130, gapMax: 190, gapShrinkMax: 0.09, spacingW: 0.85, spacingMin: 240, gravity: 1,    flap: 1 },
    hard:   { speedBase: 0.53, ramp: 5, speedCap: 0.85, gapFrac: 0.205, gapMin: 112, gapMax: 165, gapShrinkMax: 0.12, spacingW: 0.75, spacingMin: 220, gravity: 1.08, flap: 1.04 }
  };
  var THEMES = {
    day:   { skyTop: "#70c5ce", skyBot: "#cdeac0", cloud: "rgba(255,255,255,0.85)", hill: "#9fd08a", ground: "#ded895", grass: "#74bf2e", stripe: "rgba(0,0,0,0.10)", pipeLight: "#7cc24a", pipeBase: "#5aa832", pipeDark: "#478524", pipeLine: "#2f6316" },
    night: { skyTop: "#0b1e3a", skyBot: "#274b73", cloud: "rgba(25,40,70,0.65)",   hill: "#1d3a5f", ground: "#8a7f5c", grass: "#3d7a1e", stripe: "rgba(0,0,0,0.18)", pipeLight: "#4d8a3a", pipeBase: "#3c6e2a", pipeDark: "#2d551f", pipeLine: "#173a0c" }
  };
  var runDifficulty = "normal";
  var runParams = DIFFICULTY.normal;
  var bests = { easy: 0, normal: 0, hard: 0 };
  var runBanked = true; // is run ka score stats me gaya ya nahi (double-count rokne ke liye)
  var APP_VERSION = "1.0"; // build.gradle versionName ke saath sync rakho
  var settingsFrom = "menu";
  var rotated = false;
  var loadStart = Date.now();
  var loadFrames = 0;
  var toastTimer = null;
  var wakeLockObj = null;

  // Best per difficulty. Purani ek hi "flappy-best" wali value Normal best me migrate hogi.
  function bestKeyFor(level) { return "flappy-best-" + level; }
  function getBest(level) { return bests[level] || 0; }
  function loadBests() {
    var levels = ["easy", "normal", "hard"];
    for (var i = 0; i < levels.length; i++) {
      try {
        var raw = localStorage.getItem(bestKeyFor(levels[i]));
        if (raw !== null && raw !== undefined) bests[levels[i]] = parseInt(raw, 10) || 0;
      } catch (e) {}
    }
    try {
      if (localStorage.getItem(bestKeyFor("normal")) === null) {
        var legacy = parseInt(localStorage.getItem("flappy-best"), 10) || 0;
        if (legacy > 0) {
          bests.normal = legacy;
          localStorage.setItem(bestKeyFor("normal"), String(legacy));
        }
      }
    } catch (e) {}
  }
  function levelName(level) { return level.charAt(0).toUpperCase() + level.slice(1); }

  // Run ka score stats+best me ek hi baar jata hai (maut par, ya Home/Restart se quit karne par)
  function bankRunScore() {
    if (runBanked) return;
    runBanked = true;
    settings.stats.total += score;
    if (score > getBest(runDifficulty)) {
      bests[runDifficulty] = score;
      try { localStorage.setItem(bestKeyFor(runDifficulty), String(score)); } catch (e) {}
    }
    saveSettings();
  }

  // --- Settings: ek hi object, localStorage me save. Purani flappy-muted wali setting migrate hogi ---
  function defaultSettings() {
    return {
      sound: true, volume: 80, vibration: true,
      difficulty: "normal", theme: "day", wakeLock: true,
      stats: { games: 0, total: 0 }
    };
  }
  var settings = defaultSettings();

  function saveSettings() {
    try { localStorage.setItem("flappy-settings-v1", JSON.stringify(settings)); } catch (e) {}
  }

  function loadSettings() {
    try {
      var raw = localStorage.getItem("flappy-settings-v1");
      if (raw) {
        var p = JSON.parse(raw);
        if (p && typeof p === "object") {
          if (typeof p.sound === "boolean") settings.sound = p.sound;
          if (typeof p.volume === "number" && isFinite(p.volume)) settings.volume = clamp(Math.round(p.volume), 0, 100);
          if (typeof p.vibration === "boolean") settings.vibration = p.vibration;
          if (["easy", "normal", "hard"].indexOf(p.difficulty) >= 0) settings.difficulty = p.difficulty;
          if (["day", "night"].indexOf(p.theme) >= 0) settings.theme = p.theme;
          if (typeof p.wakeLock === "boolean") settings.wakeLock = p.wakeLock;
          if (p.stats && typeof p.stats === "object") {
            if (typeof p.stats.games === "number" && p.stats.games >= 0) settings.stats.games = Math.floor(p.stats.games);
            if (typeof p.stats.total === "number" && p.stats.total >= 0) settings.stats.total = Math.floor(p.stats.total);
          }
        }
      } else {
        var oldMuted = localStorage.getItem("flappy-muted");
        if (oldMuted !== null && oldMuted !== undefined) settings.sound = oldMuted !== "1";
      }
    } catch (e) {}
    saveSettings();
  }

  function vibrate(pattern) {
    if (!settings.vibration) return;
    try { if (navigator && navigator.vibrate) navigator.vibrate(pattern); } catch (e) {}
  }

  function acquireWake() {
    if (!settings.wakeLock || wakeLockObj) return;
    try {
      if (navigator && navigator.wakeLock && navigator.wakeLock.request) {
        navigator.wakeLock.request("screen").then(function (w) { wakeLockObj = w; }, function () {});
      }
    } catch (e) {}
  }
  function releaseWake() {
    if (!wakeLockObj) return;
    try { var p = wakeLockObj.release && wakeLockObj.release(); if (p && p.catch) p.catch(function () {}); } catch (e) {}
    wakeLockObj = null;
  }

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.className = "";
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.className = "hidden"; }, 1600);
  }

  // --- Sound: WebAudio se synthesized, koi audio file nahi ---
  var audioCtx = null;

  function ensureAudio() {
    if (!settings.sound) return null;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === "suspended") audioCtx.resume();
      return audioCtx;
    } catch (e) { return null; }
  }

  function tone(f0, f1, dur, type, vol, delay) {
    var ac = ensureAudio();
    if (!ac) return;
    vol = vol * (settings.volume / 100);
    if (vol < 0.01) return;
    try {
      var t0 = ac.currentTime + (delay || 0);
      var o = ac.createOscillator(), g = ac.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f0, t0);
      o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
      g.gain.setValueAtTime(vol, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      o.connect(g);
      g.connect(ac.destination);
      o.start(t0);
      o.stop(t0 + dur + 0.02);
    } catch (e) {}
  }

  function soundFlap() { tone(340, 760, 0.09, "triangle", 0.22, 0); }
  function soundPoint() {
    tone(1046, 1046, 0.07, "sine", 0.25, 0);
    tone(1568, 1568, 0.14, "sine", 0.25, 0.07);
  }
  function soundHit() {
    tone(220, 55, 0.28, "sawtooth", 0.3, 0);
    tone(110, 40, 0.25, "sine", 0.35, 0);
  }

  function soundClick() { tone(700, 700, 0.05, "sine", 0.18, 0); }

  function updateSoundBtn() { soundBtn.textContent = settings.sound ? "♪ On" : "♪ Off"; }
  function toggleMute() {
    settings.sound = !settings.sound;
    saveSettings();
    syncSettingsUI();
    if (settings.sound) soundPoint(); // feedback sunai de ki sound wapas on hai
  }

  function setSwitch(el, on) {
    el.className = "switch" + (on ? " on" : "");
    if (el.setAttribute) el.setAttribute("aria-checked", on ? "true" : "false");
  }
  function setSeg(el, active) { el.className = active ? "active" : ""; }

  function setDifficulty(level) {
    settings.difficulty = level;
    saveSettings();
    syncSettingsUI();
  }

  function syncSettingsUI() {
    updateSoundBtn();
    setSwitch(setSoundEl, settings.sound);
    setSwitch(setVibEl, settings.vibration);
    setSwitch(setWakeEl, settings.wakeLock);
    volRangeEl.value = settings.volume;
    volValEl.textContent = settings.volume + "%";
    volRangeEl.disabled = !settings.sound;
    setSeg(diffEasyEl, settings.difficulty === "easy");
    setSeg(diffNormalEl, settings.difficulty === "normal");
    setSeg(diffHardEl, settings.difficulty === "hard");
    setSeg(themeDayEl, settings.theme === "day");
    setSeg(themeNightEl, settings.theme === "night");
    setSeg(menuDiffEasyEl, settings.difficulty === "easy");
    setSeg(menuDiffNormalEl, settings.difficulty === "normal");
    setSeg(menuDiffHardEl, settings.difficulty === "hard");
    statBestLabelEl.textContent = "Best · " + levelName(settings.difficulty);
    statBestEl.textContent = getBest(settings.difficulty);
    statGamesEl.textContent = settings.stats.games;
    statTotalEl.textContent = settings.stats.total;
    bestBadgeEl.textContent = "BEST " + getBest(settings.difficulty);
    if (aboutVersionEl) aboutVersionEl.textContent = "v" + APP_VERSION;
    var metaThemeEl = document.querySelector('meta[name="theme-color"]');
    if (metaThemeEl) metaThemeEl.setAttribute("content", settings.theme === "night" ? "#0b1e3a" : "#70c5ce");
  }

  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

  function showScore() {
    panelEl.className = "hidden";
    scoreEl.className = "";
    scoreEl.textContent = score;
    pauseBtnEl.className = "";
  }

  function hideScreens() {
    menuEl.className = "hidden";
    pauseEl.className = "screen hidden";
    overEl.className = "screen hidden";
    settingsEl.className = "screen hidden";
    aboutEl.className = "screen hidden";
    confirmEl.className = "screen hidden";
    panelEl.className = "hidden";
    pauseBtnEl.className = "hidden";
  }

  function goMenu() {
    if (state === "play" || state === "paused") bankRunScore();
    state = "menu";
    releaseWake();
    resetRun();
    hideScreens();
    menuEl.className = "";
    scoreEl.className = "hidden";
    bestBadgeEl.textContent = "BEST " + getBest(settings.difficulty);
  }

  function showReady() {
    state = "ready";
    resetRun();
    hideScreens();
    titleEl.textContent = "GET READY!";
    textEl.innerHTML = levelName(runDifficulty) + " · Tap to flap<br>Best: " + getBest(runDifficulty);
    panelEl.className = "";
    scoreEl.className = "hidden";
  }

  // Play / Retry par seedha game start (Get Ready par rukta nahi, pehli flap bhi ho jati hai)
  function startPlay() {
    showReady();
    onTap();
  }

  // Pause se Restart: pehle current run ka score bank, phir seedha naya run
  function restartFromPause() {
    bankRunScore();
    startPlay();
  }

  function pauseGame() {
    if (state !== "play") return;
    state = "paused";
    releaseWake();
    hideScreens();
    pauseSubEl.textContent = levelName(runDifficulty) + " · Score " + score;
    pauseEl.className = "screen";
    scoreEl.className = "";
    scoreEl.textContent = score;
  }

  function resumeGame() {
    if (state !== "paused") return;
    state = "play";
    hideScreens();
    last = null;
    showScore();
    acquireWake();
  }

  function openSettings(from) {
    settingsFrom = from;
    syncSettingsUI();
    hideScreens();
    settingsEl.className = "screen";
  }

  function closeSettings() {
    hideScreens();
    if (settingsFrom === "pause" && state === "paused") pauseEl.className = "screen";
    else menuEl.className = "";
  }

  function openAbout() {
    hideScreens();
    aboutEl.className = "screen";
  }

  function medalFor(s) {
    if (s >= 40) return ["#d7dee8", "Platinum", true];
    if (s >= 30) return ["#ffd94d", "Gold", true];
    if (s >= 20) return ["#d9d9d9", "Silver", true];
    if (s >= 10) return ["#e09a5a", "Bronze", true];
    return ["#b8b8b8", "No medal yet", false];
  }

  function doReset() {
    settings = defaultSettings();
    bests = { easy: 0, normal: 0, hard: 0 };
    try {
      var keys = [bestKeyFor("easy"), bestKeyFor("normal"), bestKeyFor("hard"), "flappy-best"];
      for (var i = 0; i < keys.length; i++) {
        if (localStorage.removeItem) localStorage.removeItem(keys[i]);
        else localStorage.setItem(keys[i], "0");
      }
    } catch (e) {}
    saveSettings();
    syncSettingsUI();
    confirmEl.className = "screen hidden";
    soundPoint();
    showToast("Data reset");
  }

  function fallbackCopy(url) {
    try {
      if (navigator && navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(function () { showToast("Link copied"); }, function () { showToast("Copy failed"); });
      } else showToast("Copy failed");
    } catch (e) { showToast("Copy failed"); }
  }

  function openExternal(url) {
    try { if (window.FlappyNative && FlappyNative.openLink) { FlappyNative.openLink(url); return; } } catch (e) {}
    try { window.open(url, "_blank"); } catch (e) {}
  }

  function doShare() {
    // APK (Android WebView) me native share sheet, sahi Play Store link ke saath
    try { if (window.FlappyNative && FlappyNative.shareApp) { FlappyNative.shareApp(); return; } } catch (e) {}
    var url = "";
    try { url = location.href; } catch (e) {}
    try {
      if (navigator && navigator.share) {
        navigator.share({ title: "Flappy Bird", text: "Play Flappy Bird!", url: url })
          .then(function () {}, function () { fallbackCopy(url); });
        return;
      }
    } catch (e) {}
    fallbackCopy(url);
  }

  function updateRotate() {
    var touch = false;
    try { touch = ("ontouchstart" in window) || (navigator && navigator.maxTouchPoints > 0); } catch (e) {}
    var land = touch && W > H && W <= 1024;
    if (land !== rotated) {
      rotated = land;
      rotateEl.className = land ? "" : "hidden";
      if (land && state === "play") pauseGame();
    }
  }

  function resetRun() {
    bird.y = H * 0.45;
    bird.vel = 0;
    bird.tilt = 0;
    pipes = [];
    score = 0;
    dist = 0;
    runDifficulty = settings.difficulty;
    runParams = DIFFICULTY[runDifficulty] || DIFFICULTY.normal;
    runBanked = false;
  }

  function resize() {
    var oldW = W, oldH = H;
    W = window.innerWidth;
    H = window.innerHeight;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = W + "px";
    canvas.style.height = H + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    groundH = clamp(H * 0.09, 48, 80);
    groundTop = H - groundH;
    bird.x = W * 0.28;
    bird.r = clamp(Math.min(W, H) * 0.065, 18, 28);

    if (!oldW) {
      resetRun();
      for (var i = 0; i < 5; i++) {
        clouds.push({ x: Math.random() * W, y: H * (0.06 + Math.random() * 0.22), s: 0.7 + Math.random() * 0.9 });
      }
      for (var si = 0; si < 60; si++) {
        stars.push({ fx: Math.random(), fy: Math.random() * 0.55, s: 1 + Math.random() * 1.6 });
      }
    } else {
      var sx = W / oldW, sy = H / oldH;
      bird.y *= sy;
      bird.vel *= sy;
      for (var j = 0; j < pipes.length; j++) { pipes[j].x *= sx; pipes[j].gapY *= sy; pipes[j].gap *= sy; }
      for (var k = 0; k < clouds.length; k++) { clouds[k].x *= sx; clouds[k].y *= sy; }
    }
    bird.y = clamp(bird.y, bird.r, groundTop - bird.r);
    updateRotate();
  }

  // Gap spawn ke time ke score par fix: baad me score badhne se on-screen pipe ka gap nahi badlega.
  function gapFor(atScore) {
    var p = runParams;
    var shrink = Math.min((atScore / 10) * 0.03, p.gapShrinkMax);
    return clamp(H * p.gapFrac, p.gapMin, p.gapMax) * (1 - shrink);
  }
  function pipeW() { return clamp(W * 0.17, 54, 84); }
  function speed() { return Math.min(W * runParams.speedBase + score * runParams.ramp, W * runParams.speedCap); }

  function spawnPipe(x) {
    var g = gapFor(score);
    var margin = H * 0.1;
    pipes.push({ x: x, gapY: margin + Math.random() * Math.max(10, groundTop - g - margin * 2), gap: g, scored: false });
  }

  function flap() {
    bird.vel = -H * 0.68 * runParams.flap;
    soundFlap();
  }

  function onTap() {
    if (state === "ready") {
      state = "play";
      settings.stats.games++;
      saveSettings();
      showScore();
      acquireWake();
      flap();
    }
    else if (state === "play") { flap(); }
    else if (state === "over" && Date.now() - overAt > 600) { startPlay(); }
    else if (state === "splash" && Date.now() - loadStart >= 1000) { finishSplash(); }
    // menu | paused me tap ka koi asar nahi
  }

  function die() {
    var prevBest = getBest(runDifficulty);
    var isNewBest = score > prevBest && score > 0;
    state = "over";
    overAt = Date.now();
    soundHit();
    vibrate([70, 30, 70]);
    releaseWake();
    bankRunScore();
    var m = medalFor(score);
    medalEl.style.background = m[2] ? m[0] : "rgba(255,255,255,.55)";
    medalEl.style.borderStyle = m[2] ? "solid" : "dashed";
    medalEl.innerHTML = m[2] ? "★" : '<svg viewBox="0 0 64 48" width="52" height="39" aria-hidden="true"><path d="M7 27 L20 21 L17 34 Z" fill="#e8830c" stroke="#b35c00" stroke-width="1.6" stroke-linejoin="round"/><ellipse cx="34" cy="26" rx="20" ry="15" fill="#ffc93c" stroke="#b35c00" stroke-width="2"/><ellipse cx="40" cy="32" rx="11" ry="7" fill="#fff3d6"/><ellipse cx="27" cy="26" rx="13" ry="7" fill="#f28c13" stroke="#b35c00" stroke-width="1.8" transform="rotate(-18 27 26)"/><circle cx="44" cy="21" r="5.2" fill="#fff" stroke="#b35c00" stroke-width="1.4"/><circle cx="45.8" cy="21" r="2.4" fill="#222"/><path d="M51 24 L63 28 L51 33 Z" fill="#ff6b35" stroke="#c24a17" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    medalNameEl.textContent = m[2] ? m[1] : "No medal yet · score 10+ for Bronze";
    overLevelEl.textContent = levelName(runDifficulty);
    finalScoreEl.textContent = score;
    finalBestEl.textContent = getBest(runDifficulty);
    newBestEl.className = isNewBest ? "badge" : "badge hidden";
    hideScreens();
    overEl.className = "screen";
    scoreEl.className = "hidden";
  }

  function hitsPipe(p) {
    var pw = pipeW(), g = p.gap;
    var rects = [
      [p.x, 0, pw, p.gapY],
      [p.x, p.gapY + g, pw, groundTop - (p.gapY + g)]
    ];
    for (var i = 0; i < rects.length; i++) {
      var r = rects[i];
      var cx = clamp(bird.x, r[0], r[0] + r[2]);
      var cy = clamp(bird.y, r[1], r[1] + r[3]);
      var dx = bird.x - cx, dy = bird.y - cy;
      if (dx * dx + dy * dy < bird.r * bird.r) return true;
    }
    return false;
  }

  function splashStep() {
    loadFrames++;
    var elapsed = Date.now() - loadStart;
    var pct = Math.min(100, (elapsed / 3000) * 100);
    loadFillEl.style.width = pct + "%";
    if (loadBirdEl) loadBirdEl.style.left = pct + "%";
    if (elapsed >= 3000 && loadFrames >= 3) finishSplash();
  }

  function finishSplash() {
    if (state !== "splash") return;
    loadFillEl.style.width = "100%";
    if (loadBirdEl) loadBirdEl.style.left = "100%";
    splashEl.className = "fade";
    setTimeout(function () {
      splashEl.className = "hidden";
      if (state === "menu-pending") goMenu();
    }, 260);
    state = "menu-pending";
  }

  function step(dt) {
    if (state === "paused") return; // poora scene freeze
    t += dt;
    var i, p;
    // Clouds aur ground ki scrolling (har state me alive lagta hai)
    for (i = 0; i < clouds.length; i++) {
      clouds[i].x -= (8 + clouds[i].s * 10) * dt;
      if (clouds[i].x < -70) { clouds[i].x = W + 20; clouds[i].y = H * (0.06 + Math.random() * 0.22); }
    }

    if (state === "splash") splashStep();
    if (state === "ready" || state === "menu" || state === "splash" || state === "menu-pending") {
      var baseY = (state === "menu" || state === "menu-pending") ? H * 0.62 : H * 0.45;
      bird.y = baseY + Math.sin(t * 3) * H * 0.015;
      bird.tilt += (Math.sin(t * 3) * 0.08 - bird.tilt) * Math.min(1, dt * 8);
      return;
    }

    dist += speed() * dt;
    bird.vel = Math.min(bird.vel + H * 2.4 * runParams.gravity * dt, H * 0.95 * runParams.flap);
    bird.y += bird.vel * dt;

    if (bird.y < bird.r) { bird.y = bird.r; bird.vel = 0; }

    var targetTilt = state === "over"
      ? (bird.y >= groundTop - bird.r - 1 ? 0.25 : 1.25)
      : clamp(bird.vel / (H * 0.9), -0.35, 1.2) * 1.1;
    bird.tilt += (targetTilt - bird.tilt) * Math.min(1, dt * (state === "over" ? 6 : 12));

    if (state === "over") {
      if (bird.y > groundTop - bird.r) { bird.y = groundTop - bird.r; bird.vel = 0; }
      return;
    }

    // Pipes
    var spacing = Math.max(runParams.spacingMin, W * runParams.spacingW);
    if (!pipes.length || pipes[pipes.length - 1].x < W - spacing) {
      spawnPipe(W + 10);
    }
    for (i = 0; i < pipes.length; i++) {
      p = pipes[i];
      p.x -= speed() * dt;
      if (!p.scored && p.x + pipeW() < bird.x) {
        p.scored = true;
        score++;
        scoreEl.textContent = score;
        scoreEl.className = "pop";
        setTimeout(function () { if (state === "play" || state === "paused") scoreEl.className = ""; }, 150);
        soundPoint();
        vibrate(25);
      }
      if (hitsPipe(p)) { die(); return; }
    }
    while (pipes.length && pipes[0].x + pipeW() < -10) pipes.shift();

    if (bird.y >= groundTop - bird.r) { bird.y = groundTop - bird.r; die(); }
  }

  function drawPipe(p, pal) {
    var pw = pipeW(), g = p.gap;
    var capH = 26, capOver = 4;
    var pipeGrad = ctx.createLinearGradient(p.x, 0, p.x + pw, 0);
    pipeGrad.addColorStop(0, pal.pipeLight);
    pipeGrad.addColorStop(0.55, pal.pipeBase);
    pipeGrad.addColorStop(1, pal.pipeDark);
    ctx.fillStyle = pipeGrad;
    ctx.strokeStyle = pal.pipeLine;
    ctx.lineWidth = 2;
    // Upar wala hissa
    ctx.fillRect(p.x, -4, pw, p.gapY + 4);
    ctx.strokeRect(p.x, -4, pw, p.gapY + 4);
    ctx.fillRect(p.x - capOver, p.gapY - capH, pw + capOver * 2, capH);
    ctx.strokeRect(p.x - capOver, p.gapY - capH, pw + capOver * 2, capH);
    // Neeche wala hissa
    var by = p.gapY + g;
    ctx.fillRect(p.x, by, pw, groundTop - by + 4);
    ctx.strokeRect(p.x, by, pw, groundTop - by + 4);
    ctx.fillRect(p.x - capOver, by, pw + capOver * 2, capH);
    ctx.strokeRect(p.x - capOver, by, pw + capOver * 2, capH);
    // Halki highlight
    ctx.fillStyle = "rgba(255,255,255,0.18)";
    ctx.fillRect(p.x + 6, 0, 8, p.gapY - capH);
    ctx.fillRect(p.x + 6, by + capH, 8, groundTop - by - capH);
  }

  function drawBird() {
    var r = bird.r;
    ctx.save();
    ctx.translate(bird.x, bird.y);
    ctx.rotate(bird.tilt);

    // Puchh ke pankh (sharir ke peeche, baayein taraf)
    ctx.fillStyle = "#e8830c";
    ctx.strokeStyle = "#b35c00";
    ctx.lineWidth = 1.5;
    var tailAngles = [-0.55, -0.15, 0.25];
    for (var ti = 0; ti < tailAngles.length; ti++) {
      ctx.save();
      ctx.translate(-r * 0.85, r * 0.1);
      ctx.rotate(tailAngles[ti]);
      ctx.beginPath();
      ctx.ellipse(-r * 0.32, 0, r * 0.5, r * 0.16, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.restore();
    }

    // Sir ke upar chhote pankh (crest)
    var crestAngles = [-0.7, -0.35];
    for (var ci = 0; ci < crestAngles.length; ci++) {
      ctx.save();
      ctx.translate(r * 0.05, -r * 0.8);
      ctx.rotate(crestAngles[ci]);
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.28, r * 0.14, r * 0.34, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.restore();
    }

    // Sharir: gradient wala andaakar
    var bodyGrad = ctx.createLinearGradient(0, -r, 0, r);
    bodyGrad.addColorStop(0, "#ffe259");
    bodyGrad.addColorStop(1, "#ffa751");
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = "#b35c00";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.12, r * 0.98, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();

    // Pet (halka cream hissa neeche-saamne)
    ctx.fillStyle = "rgba(255,244,214,0.95)";
    ctx.beginPath();
    ctx.ellipse(r * 0.2, r * 0.44, r * 0.6, r * 0.4, -0.2, 0, Math.PI * 2);
    ctx.fill();

    // Pankh: kandhe se ghumta hai — flap par tez, glide par dheere
    var idleWing = state === "ready" || state === "menu" || state === "splash" || state === "menu-pending";
    var wingPower = state === "over" ? 0 : (idleWing ? 0.45 : (bird.vel < 0 ? 1 : 0.4));
    var wingSpeed = idleWing ? 9 : 26;
    var wingRot = -0.35 + Math.sin(t * wingSpeed) * 0.55 * wingPower;
    ctx.save();
    ctx.translate(-r * 0.12, r * 0.02);
    ctx.rotate(wingRot);
    ctx.fillStyle = "#f28c13";
    ctx.strokeStyle = "#b35c00";
    ctx.beginPath();
    ctx.ellipse(-r * 0.48, r * 0.14, r * 0.62, r * 0.34, 0.35, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#ffb84d";
    ctx.beginPath();
    ctx.ellipse(-r * 0.42, r * 0.18, r * 0.42, r * 0.22, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Gaal par halki laali
    ctx.fillStyle = "rgba(255,120,120,0.35)";
    ctx.beginPath();
    ctx.ellipse(r * 0.4, r * 0.14, r * 0.22, r * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();

    // Aankh: zinda ho to chamakti hui, marne par X
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.arc(r * 0.42, -r * 0.28, r * 0.34, 0, Math.PI * 2); ctx.fill();
    if (state === "over") {
      ctx.strokeStyle = "#222";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(r * 0.3, -r * 0.4); ctx.lineTo(r * 0.54, -r * 0.16);
      ctx.moveTo(r * 0.54, -r * 0.4); ctx.lineTo(r * 0.3, -r * 0.16);
      ctx.stroke();
    } else {
      ctx.fillStyle = "#222";
      ctx.beginPath(); ctx.arc(r * 0.54, -r * 0.28, r * 0.17, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.beginPath(); ctx.arc(r * 0.6, -r * 0.36, r * 0.06, 0, Math.PI * 2); ctx.fill();
    }

    // Chonch: upar-badi aur neeche-chhoti, dono hisse alag rang ke
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "#c24a17";
    ctx.fillStyle = "#ff6b35";
    ctx.beginPath();
    ctx.moveTo(r * 0.72, -r * 0.2);
    ctx.quadraticCurveTo(r * 1.38, -r * 0.14, r * 1.44, r * 0.06);
    ctx.quadraticCurveTo(r * 1.02, r * 0.2, r * 0.74, r * 0.06);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#e8542a";
    ctx.beginPath();
    ctx.moveTo(r * 0.74, r * 0.08);
    ctx.quadraticCurveTo(r * 1.12, r * 0.12, r * 1.3, r * 0.22);
    ctx.quadraticCurveTo(r * 0.98, r * 0.44, r * 0.72, r * 0.3);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    ctx.restore();
  }

  function draw() {
    var night = settings.theme === "night";
    var pal = THEMES[settings.theme] || THEMES.day;
    var grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, pal.skyTop);
    grad.addColorStop(1, pal.skyBot);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    if (night) {
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      for (var si = 0; si < stars.length; si++) {
        ctx.beginPath();
        ctx.arc(stars[si].fx * W, stars[si].fy * H, stars[si].s, 0, Math.PI * 2);
        ctx.fill();
      }
      // Chaand (halka crescent)
      ctx.fillStyle = "#f5f3ce";
      ctx.beginPath(); ctx.arc(W * 0.82, H * 0.13, 26, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#14294a";
      ctx.beginPath(); ctx.arc(W * 0.82 + 11, H * 0.13 - 5, 22, 0, Math.PI * 2); ctx.fill();
    }

    ctx.fillStyle = pal.cloud;
    for (var i = 0; i < clouds.length; i++) {
      var c = clouds[i], s = c.s;
      ctx.beginPath();
      ctx.arc(c.x, c.y, 18 * s, 0, Math.PI * 2);
      ctx.arc(c.x + 20 * s, c.y + 4 * s, 14 * s, 0, Math.PI * 2);
      ctx.arc(c.x - 20 * s, c.y + 5 * s, 13 * s, 0, Math.PI * 2);
      ctx.fill();
    }

    // Door ki pahadiyaan (sabse dheere scroll — parallax)
    ctx.fillStyle = pal.hill;
    ctx.beginPath();
    ctx.moveTo(0, groundTop);
    for (var hx = 0; hx <= W; hx += 24) {
      var hy = groundTop - 30 - 15 * Math.sin((hx + dist * 0.35) * 0.011) - 9 * Math.sin((hx + dist * 0.35) * 0.023 + 1.3);
      ctx.lineTo(hx, hy);
    }
    ctx.lineTo(W, groundTop);
    ctx.closePath();
    ctx.fill();

    for (var j = 0; j < pipes.length; j++) drawPipe(pipes[j], pal);

    // Zameen
    ctx.fillStyle = pal.ground;
    ctx.fillRect(0, groundTop, W, groundH);
    ctx.fillStyle = pal.grass;
    ctx.fillRect(0, groundTop, W, 14);
    ctx.strokeStyle = "rgba(0,0,0,0.25)";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, groundTop + 14); ctx.lineTo(W, groundTop + 14); ctx.stroke();
    ctx.fillStyle = pal.stripe;
    var off = -(dist % 36);
    for (var x = off; x < W; x += 36) ctx.fillRect(x, groundTop + 18, 16, groundH - 20);

    // Bird ka zameen par shadow (unchai ke hisaab se gehara/chhota)
    var hgt = clamp(1 - (groundTop - bird.y) / H, 0, 1);
    ctx.fillStyle = "rgba(0,0,0," + (0.08 + 0.14 * hgt) + ")";
    ctx.beginPath();
    ctx.ellipse(bird.x, groundTop + groundH * 0.45, bird.r * (0.6 + 0.7 * hgt), bird.r * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();

    drawBird();
  }

  var last = null;
  function loop(ts) {
    if (last === null) last = ts;
    var dt = (ts - last) / 1000;
    last = ts;
    if (dt > 0.05) dt = 0.05; // Tab switch / notification ke baad jump na ho
    step(dt);
    draw();
    requestAnimationFrame(loop);
  }

  // Input: touch pehle (mobile), mouse fallback (desktop/testing ke liye)
  document.addEventListener("touchstart", function (e) { e.preventDefault(); onTap(); }, { passive: false });
  document.addEventListener("mousedown", onTap);
  document.addEventListener("keydown", function (e) {
    if ((e.code === "Space" || e.code === "ArrowUp") && !e.repeat) { e.preventDefault(); onTap(); }
    else if ((e.code === "Escape" || e.code === "KeyP") && !e.repeat) {
      if (state === "play") pauseGame();
      else if (state === "paused") resumeGame();
    }
  });
  document.addEventListener("visibilitychange", function () {
    if (document.hidden && state === "play") pauseGame();
  });
  window.addEventListener("resize", resize);
  window.addEventListener("orientationchange", resize);

  // Har button ke liye ek hi bandobast: tap par game flap na ho (events roke),
  // aur touch ke baad click aaye to double-trigger na ho (500ms guard).
  function bindBtn(el, fn, useClickSound) {
    var lastFire = 0;
    function fire() {
      var now = Date.now();
      if (now - lastFire < 500) return;
      lastFire = now;
      if (useClickSound !== false) soundClick();
      fn();
    }
    el.addEventListener("touchstart", function (e) {
      e.preventDefault();
      e.stopPropagation();
      fire();
    }, { passive: false });
    el.addEventListener("mousedown", function (e) { e.stopPropagation(); });
    el.addEventListener("click", function (e) { e.stopPropagation(); fire(); });
  }

  bindBtn(soundBtn, toggleMute, false);
  bindBtn(pauseBtnEl, pauseGame);
  bindBtn(document.getElementById("playBtn"), startPlay);
  bindBtn(document.getElementById("menuSettingsBtn"), function () { openSettings("menu"); });
  bindBtn(document.getElementById("resumeBtn"), resumeGame);
  bindBtn(document.getElementById("restartBtn"), restartFromPause);
  bindBtn(document.getElementById("pauseSettingsBtn"), function () { openSettings("pause"); });
  bindBtn(document.getElementById("homeBtnPause"), goMenu);
  bindBtn(document.getElementById("retryBtn"), startPlay);
  bindBtn(document.getElementById("homeBtnOver"), goMenu);
  bindBtn(document.getElementById("settingsBack"), closeSettings);
  bindBtn(document.getElementById("aboutBtn"), openAbout);
  bindBtn(document.getElementById("aboutBack"), function () { hideScreens(); settingsEl.className = "screen"; });
  bindBtn(document.getElementById("resetBtn"), function () { confirmEl.className = "screen"; });
  bindBtn(document.getElementById("cancelResetBtn"), function () { confirmEl.className = "screen hidden"; });
  bindBtn(document.getElementById("confirmResetBtn"), doReset);
  bindBtn(document.getElementById("shareBtn"), doShare);
  bindBtn(document.getElementById("rateBtn"), function () {
    try { if (window.FlappyNative && FlappyNative.rateApp) { FlappyNative.rateApp(); return; } } catch (e) {}
    showToast("Coming soon on Play Store");
  });
  bindBtn(document.getElementById("privacyBtn"), function () { openExternal("https://AnkarIIT.github.io/Flappy-bird/privacy-policy.html"); });
  bindBtn(document.getElementById("termsBtn"), function () { openExternal("https://AnkarIIT.github.io/Flappy-bird/terms.html"); });

  // Settings controls
  bindBtn(setSoundEl, function () {
    settings.sound = !settings.sound;
    saveSettings();
    syncSettingsUI();
    if (settings.sound) soundPoint();
  }, false);
  bindBtn(setVibEl, function () {
    settings.vibration = !settings.vibration;
    saveSettings();
    syncSettingsUI();
    if (settings.vibration) vibrate(40);
  }, false);
  bindBtn(setWakeEl, function () {
    settings.wakeLock = !settings.wakeLock;
    saveSettings();
    syncSettingsUI();
    if (!settings.wakeLock) releaseWake();
    else if (state === "play") acquireWake();
  }, false);
  bindBtn(diffEasyEl, function () { setDifficulty("easy"); });
  bindBtn(diffNormalEl, function () { setDifficulty("normal"); });
  bindBtn(diffHardEl, function () { setDifficulty("hard"); });
  bindBtn(menuDiffEasyEl, function () { setDifficulty("easy"); });
  bindBtn(menuDiffNormalEl, function () { setDifficulty("normal"); });
  bindBtn(menuDiffHardEl, function () { setDifficulty("hard"); });
  bindBtn(themeDayEl, function () { settings.theme = "day"; saveSettings(); syncSettingsUI(); });
  bindBtn(themeNightEl, function () { settings.theme = "night"; saveSettings(); syncSettingsUI(); });

  volRangeEl.addEventListener("touchstart", function (e) { e.stopPropagation(); });
  volRangeEl.addEventListener("mousedown", function (e) { e.stopPropagation(); });
  volRangeEl.addEventListener("input", function (e) {
    settings.volume = clamp(parseInt(e.target.value, 10) || 0, 0, 100);
    volValEl.textContent = settings.volume + "%";
    saveSettings();
  });
  volRangeEl.addEventListener("change", function () { soundPoint(); });

  loadSettings();
  loadBests();
  resize();
  syncSettingsUI();
  requestAnimationFrame(loop);
})();

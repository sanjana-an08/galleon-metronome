const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const WIDTH = canvas.width;
const HEIGHT = canvas.height;

// DOM elements
const mainMenu = document.getElementById("mainMenu");
const instructionsScreen = document.getElementById("instructionsScreen");
const levelsScreen = document.getElementById("levelsScreen");
const pauseScreen = document.getElementById("pauseScreen");
const victoryScreen = document.getElementById("victoryScreen");
const victorySummary = document.getElementById("victorySummary");
const nextLevelBtn = document.getElementById("nextLevelBtn");
const gameOverScreen = document.getElementById("gameOverScreen");
const gameOverSummary = document.getElementById("gameOverSummary");
const inGameMenuBtn = document.getElementById("inGameMenuBtn");
const selectedLevelLabel = document.getElementById("selectedLevelLabel");
const levelList = document.getElementById("levelList");
const soundBtn = document.getElementById("soundBtn");

const LEVELS = [
  {
    id: "forgotten-deck",
    num: 1,
    name: "The Forgotten Deck",
    desc: "One ballast, one platform, basic tempo sync.",
    bpm: 72,
    difficulty: "Beginner",
    tutorial: true,
    metronomeCount: 1,
    platformCount: 1,
    platformSpeedMult: 1.0,
    splitConveyors: false,
    cannonCount: 2,
  },
  {
    id: "moving-cargo",
    num: 2,
    name: "The Moving Cargo",
    desc: "Two moving platforms & rolling cannon ballast.",
    bpm: 92,
    difficulty: "Normal",
    tutorial: false,
    metronomeCount: 1,
    platformCount: 2,
    platformSpeedMult: 1.25,
    splitConveyors: false,
    cannonCount: 2,
  },
  {
    id: "split-current",
    num: 3,
    name: "Split Current",
    desc: "Two conveyor lanes & every-3rd-beat reversal.",
    bpm: 108,
    difficulty: "Hard",
    tutorial: false,
    metronomeCount: 1,
    platformCount: 2,
    platformSpeedMult: 1.35,
    splitConveyors: true,
    cannonCount: 2,
  },
  {
    id: "cannon-chamber",
    num: 4,
    name: "Cannon Chamber",
    desc: "Multiple cannons, faster conveyors & tight energy.",
    bpm: 132,
    difficulty: "Master",
    tutorial: false,
    metronomeCount: 1,
    platformCount: 2,
    platformSpeedMult: 1.65,
    splitConveyors: false,
    cannonCount: 4,
  },
  {
    id: "galleons-heart",
    num: 5,
    name: "The Galleon's Heart",
    desc: "Dual metronomes, split lanes & rapid tempo shifts.",
    bpm: 140,
    difficulty: "Final",
    tutorial: false,
    metronomeCount: 2,
    platformCount: 2,
    platformSpeedMult: 1.75,
    splitConveyors: true,
    cannonCount: 4,
  },
];

// Web Audio API synthesizer for metronome & feedback sounds
let audioCtx = null;
function ensureAudio() {
  if (!audioCtx) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (AudioContext) audioCtx = new AudioContext();
  }
  if (audioCtx && audioCtx.state === "suspended") {
    audioCtx.resume();
  }
}

function playTone(freq, duration, type = "sine", volume = 0.12) {
  if (!state.soundEnabled) return;
  ensureAudio();
  if (!audioCtx) return;

  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
  gain.gain.setValueAtTime(volume, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);

  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + duration);
}

// Game state
const state = {
  screen: "menu", // "menu" | "instructions" | "levels" | "playing"
  soundEnabled: true,
  unlockedCount: 1,
  selectedLevel: LEVELS[0],
  time: 0,
  score: 0,
  activationCount: 0,
  syncProgress: 0,
  syncGoal: 5,
  syncCountdown: 10,
  maxCountdown: 10,
  energy: 100,
  maxEnergy: 100,
  feedbackText: "PRESS SPACE OR CLICK ON THE BEAT",
  feedbackAlpha: 0.9,
  feedbackColor: "#d8c89e",
  metronomes: [
    {
      id: 0,
      label: "LEFT",
      pos: 0.5,
      dragging: false,
      trackLeft: 80,
      trackRight: 400,
      trackY: 395,
      bpm: 72,
      targetBpm: 72,
      beatTotal: 0,
      beatPhase: 0,
      lastBeatIndex: -1,
      beatPulse: 0,
      synced: false,
    },
    {
      id: 1,
      label: "RIGHT",
      pos: 0.5,
      dragging: false,
      trackLeft: 500,
      trackRight: 820,
      trackY: 395,
      bpm: 72,
      targetBpm: 72,
      beatTotal: 0,
      beatPhase: 0,
      lastBeatIndex: -1,
      beatPulse: 0,
      synced: false,
    },
  ],
  player: {
    x: WIDTH / 2,
    y: HEIGHT - 72,
    vx: 0,
    vy: 0,
    speed: 230,
    facing: 1,
    walkPhase: 0,
    hitCooldown: 0,
  },
  cannons: [
    {
      y: HEIGHT - 102,
      minX: 70,
      maxX: WIDTH - 70,
      x: 70,
      dir: 1,
      speed: 290,
      phase: "warning", // "idle" | "warning" | "moving"
      timer: 0.9,
    },
    {
      y: HEIGHT - 52,
      minX: 70,
      maxX: WIDTH - 70,
      x: WIDTH - 70,
      dir: -1,
      speed: 330,
      phase: "idle",
      timer: 1.6,
    },
  ],
  conveyors: [
    {
      y: HEIGHT - 52,
      left: 110,
      right: WIDTH - 110,
      height: 22,
      dir: 1,
      speed: 75,
      items: [150, 340, 530, 700],
    },
    {
      y: HEIGHT - 26,
      left: 110,
      right: WIDTH - 110,
      height: 22,
      dir: -1,
      speed: 115,
      items: [210, 420, 630],
    },
  ],
  ballast: {
    pos: 0.5, // 0.0 (left) to 1.0 (right)
    dragging: false,
    trackLeft: 170,
    trackRight: 730,
    trackY: 395,
  },
  platforms: [
    {
      x: WIDTH / 2,
      y: 488,
      width: 120,
      height: 18,
      minX: 190,
      maxX: 710,
      targetBpm: 72,
      phaseOffset: 0,
      synced: false,
    },
  ],
  bubbles: [],
  rays: [
    { x: 180, width: 90, speed: 0.18, offset: 0 },
    { x: 430, width: 130, speed: 0.12, offset: 1.7 },
    { x: 700, width: 80, speed: 0.22, offset: 3.1 },
  ],
};

// Initialize ambient underwater bubbles
for (let i = 0; i < 36; i++) {
  state.bubbles.push({
    x: Math.random() * WIDTH,
    y: Math.random() * HEIGHT,
    radius: 1.5 + Math.random() * 4.5,
    speed: 18 + Math.random() * 34,
    wobbleFreq: 1 + Math.random() * 2,
    wobbleAmp: 6 + Math.random() * 14,
    phase: Math.random() * Math.PI * 2,
  });
}

function setScreen(screenName) {
  state.screen = screenName;
  if (screenName !== "playing") {
    keys.clear();
  }
  mainMenu.classList.toggle("active", screenName === "menu");
  instructionsScreen.classList.toggle("active", screenName === "instructions");
  levelsScreen.classList.toggle("active", screenName === "levels");
  pauseScreen.classList.toggle("active", screenName === "paused");
  victoryScreen.classList.toggle("active", screenName === "victory");
  gameOverScreen.classList.toggle("active", screenName === "gameover");
  inGameMenuBtn.classList.toggle("hidden", screenName !== "playing");
}

function triggerVictory() {
  victorySummary.textContent = `${state.selectedLevel.name} Cleared! Final Score: ${state.score}`;
  const currentIdx = LEVELS.findIndex((l) => l.id === state.selectedLevel.id);
  if (currentIdx >= 0 && currentIdx + 2 > state.unlockedCount) {
    state.unlockedCount = Math.min(LEVELS.length, currentIdx + 2);
  }
  nextLevelBtn.style.display = currentIdx >= 0 && currentIdx < LEVELS.length - 1 ? "block" : "none";
  playTone(523, 0.12, "triangle", 0.12);
  setTimeout(() => playTone(659, 0.12, "triangle", 0.12), 110);
  setTimeout(() => playTone(784, 0.25, "triangle", 0.14), 220);
  setScreen("victory");
}

function triggerGameOver() {
  state.energy = 0;
  gameOverSummary.textContent = `${state.selectedLevel.name} — Final Score: ${state.score}`;
  playTone(140, 0.35, "sawtooth", 0.14);
  setScreen("gameover");
}

function buildConveyorsForLevel(level) {
  if (level.splitConveyors) {
    return [
      {
        y: HEIGHT - 52,
        left: 90,
        right: 415,
        height: 22,
        dir: 1,
        speed: 85,
        items: [130, 260, 380],
      },
      {
        y: HEIGHT - 52,
        left: 485,
        right: WIDTH - 90,
        height: 22,
        dir: -1,
        speed: 110,
        items: [520, 650, 770],
      },
      {
        y: HEIGHT - 26,
        left: 90,
        right: 415,
        height: 22,
        dir: -1,
        speed: 105,
        items: [150, 290],
      },
      {
        y: HEIGHT - 26,
        left: 485,
        right: WIDTH - 90,
        height: 22,
        dir: 1,
        speed: 90,
        items: [540, 710],
      },
    ];
  }

  return [
    {
      y: HEIGHT - 52,
      left: 110,
      right: WIDTH - 110,
      height: 22,
      dir: 1,
      speed: 75,
      items: [150, 340, 530, 700],
    },
    {
      y: HEIGHT - 26,
      left: 110,
      right: WIDTH - 110,
      height: 22,
      dir: -1,
      speed: 115,
      items: [210, 420, 630],
    },
  ];
}

function buildPlatformsForLevel(level) {
  if (level.splitConveyors) {
    return [
      {
        x: 250,
        y: 478,
        width: 110,
        height: 16,
        minX: 115,
        maxX: 395,
        targetBpm: level.bpm - 12,
        phaseOffset: 0,
        synced: false,
      },
      {
        x: 650,
        y: 478,
        width: 110,
        height: 16,
        minX: 505,
        maxX: 785,
        targetBpm: level.bpm + 14,
        phaseOffset: Math.PI * 0.5,
        synced: false,
      },
    ];
  }

  if (level.platformCount === 2) {
    return [
      {
        x: WIDTH / 2,
        y: 472,
        width: 115,
        height: 16,
        minX: 180,
        maxX: 720,
        targetBpm: level.bpm - 10,
        phaseOffset: 0,
        synced: false,
      },
      {
        x: WIDTH / 2,
        y: 514,
        width: 115,
        height: 16,
        minX: 180,
        maxX: 720,
        targetBpm: level.bpm + 12,
        phaseOffset: Math.PI * 0.65,
        synced: false,
      },
    ];
  }

  return [
    {
      x: WIDTH / 2,
      y: 492,
      width: 120,
      height: 18,
      minX: 190,
      maxX: 710,
      targetBpm: level.bpm,
      phaseOffset: 0,
      synced: false,
    },
  ];
}

function buildCannonsForLevel(level) {
  const isTutorial = Boolean(level.tutorial);
  if (level.cannonCount === 4) {
    return [
      { y: HEIGHT - 114, minX: 60, maxX: WIDTH - 60, x: 60, dir: 1, speed: 340, phase: "warning", timer: 0.8, stationary: false },
      { y: HEIGHT - 90, minX: 60, maxX: WIDTH - 60, x: WIDTH - 60, dir: -1, speed: 370, phase: "idle", timer: 1.1, stationary: false },
      { y: HEIGHT - 66, minX: 60, maxX: WIDTH - 60, x: 60, dir: 1, speed: 390, phase: "idle", timer: 1.7, stationary: false },
      { y: HEIGHT - 42, minX: 60, maxX: WIDTH - 60, x: WIDTH - 60, dir: -1, speed: 355, phase: "warning", timer: 0.9, stationary: false },
    ];
  }

  return [
    { y: HEIGHT - 102, minX: 70, maxX: WIDTH - 70, x: 70, dir: 1, speed: 290, phase: isTutorial ? "idle" : "warning", timer: 0.9, stationary: isTutorial },
    { y: HEIGHT - 52, minX: 70, maxX: WIDTH - 70, x: WIDTH - 70, dir: -1, speed: 330, phase: "idle", timer: 1.6, stationary: isTutorial },
  ];
}

function startGame() {
  ensureAudio();
  const isTutorial = Boolean(state.selectedLevel.tutorial);
  const isFinal = state.selectedLevel.id === "galleons-heart";
  state.score = 0;
  state.activationCount = 0;
  state.syncProgress = 0;
  state.syncGoal = isFinal ? 7 : 5;
  state.maxCountdown = isFinal ? 6.0 : state.selectedLevel.id === "cannon-chamber" ? 7.5 : 10;
  state.syncCountdown = state.maxCountdown;
  state.energy = isFinal ? 75 : state.maxEnergy;
  state.player.x = WIDTH / 2;
  state.player.y = HEIGHT - 72;
  state.player.vx = 0;
  state.player.vy = 0;
  state.player.hitCooldown = 0;
  state.platforms = buildPlatformsForLevel(state.selectedLevel);
  state.conveyors = buildConveyorsForLevel(state.selectedLevel);
  state.cannons = buildCannonsForLevel(state.selectedLevel);

  const baseBpm = state.selectedLevel.bpm;
  state.metronomes[0].pos = isTutorial ? 0.25 : 0.5;
  state.metronomes[0].bpm = baseBpm;
  state.metronomes[0].targetBpm = state.platforms[0].targetBpm;
  state.metronomes[0].lastBeatIndex = Math.floor(state.metronomes[0].beatTotal);

  state.metronomes[1].pos = 0.5;
  state.metronomes[1].bpm = baseBpm;
  state.metronomes[1].targetBpm = state.platforms[1] ? state.platforms[1].targetBpm : baseBpm;
  state.metronomes[1].lastBeatIndex = Math.floor(state.metronomes[1].beatTotal);

  state.feedbackText = isTutorial
    ? "TUTORIAL: Slide ballast (Drag or Q/E) to match 72 BPM!"
    : "Synchronize each cargo platform & dodge cannon ballast!";
  state.feedbackColor = "#d8c89e";
  state.feedbackAlpha = 0.95;
  setScreen("playing");
}

function renderLevelCards() {
  levelList.innerHTML = "";
  LEVELS.forEach((lvl, idx) => {
    const unlocked = idx < state.unlockedCount;
    const card = document.createElement("div");
    card.className =
      "level-card" +
      (lvl.id === state.selectedLevel.id ? " selected" : "") +
      (!unlocked ? " locked" : "");
    card.innerHTML = `
      <span class="lvl-name">Level ${lvl.num}: ${lvl.name}</span>
      <span class="lvl-meta">${lvl.bpm} BPM &bull; ${lvl.difficulty}</span>
      <span class="lvl-desc">${lvl.desc}</span>
      <button class="level-play-btn" ${unlocked ? "" : "disabled"}>${unlocked ? "Play" : "Locked"}</button>
    `;
    const playBtn = card.querySelector(".level-play-btn");
    if (unlocked) {
      card.addEventListener("click", () => {
        state.selectedLevel = lvl;
        selectedLevelLabel.textContent = `Selected: ${lvl.name} (${lvl.bpm} BPM)`;
        playTone(520, 0.08, "triangle", 0.1);
        renderLevelCards();
      });
      playBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        state.selectedLevel = lvl;
        selectedLevelLabel.textContent = `Selected: ${lvl.name} (${lvl.bpm} BPM)`;
        playTone(620, 0.1, "triangle", 0.12);
        startGame();
      });
    }
    levelList.appendChild(card);
  });
}

// Menu button wiring
document.getElementById("playBtn").addEventListener("click", () => {
  playTone(620, 0.1, "triangle", 0.12);
  startGame();
});

document.getElementById("instructionsBtn").addEventListener("click", () => {
  playTone(480, 0.08, "triangle", 0.1);
  setScreen("instructions");
});

document.getElementById("levelsBtn").addEventListener("click", () => {
  playTone(480, 0.08, "triangle", 0.1);
  renderLevelCards();
  setScreen("levels");
});

soundBtn.addEventListener("click", () => {
  state.soundEnabled = !state.soundEnabled;
  soundBtn.textContent = `Sound: ${state.soundEnabled ? "ON" : "OFF"}`;
  if (state.soundEnabled) playTone(580, 0.09, "triangle", 0.12);
});

document.getElementById("instructionsBackBtn").addEventListener("click", () => {
  playTone(420, 0.08, "triangle", 0.1);
  setScreen("menu");
});

document.getElementById("levelsBackBtn").addEventListener("click", () => {
  playTone(420, 0.08, "triangle", 0.1);
  setScreen("menu");
});

inGameMenuBtn.addEventListener("click", () => {
  playTone(420, 0.08, "triangle", 0.1);
  setScreen("paused");
});

document.getElementById("resumeBtn").addEventListener("click", () => {
  playTone(580, 0.08, "triangle", 0.1);
  setScreen("playing");
});

document.getElementById("restartBtn").addEventListener("click", () => {
  playTone(620, 0.1, "triangle", 0.12);
  startGame();
});

document.getElementById("pauseMenuBtn").addEventListener("click", () => {
  playTone(420, 0.08, "triangle", 0.1);
  setScreen("menu");
});

nextLevelBtn.addEventListener("click", () => {
  const idx = LEVELS.findIndex((l) => l.id === state.selectedLevel.id);
  if (idx >= 0 && idx < LEVELS.length - 1) {
    state.selectedLevel = LEVELS[idx + 1];
    selectedLevelLabel.textContent = `Selected: ${state.selectedLevel.name} (${state.selectedLevel.bpm} BPM)`;
    playTone(620, 0.1, "triangle", 0.12);
    startGame();
  }
});

document.getElementById("victoryReplayBtn").addEventListener("click", () => {
  playTone(620, 0.1, "triangle", 0.12);
  startGame();
});

document.getElementById("victoryMenuBtn").addEventListener("click", () => {
  playTone(420, 0.08, "triangle", 0.1);
  setScreen("menu");
});

document.getElementById("retryBtn").addEventListener("click", () => {
  playTone(620, 0.1, "triangle", 0.12);
  startGame();
});

document.getElementById("gameOverMenuBtn").addEventListener("click", () => {
  playTone(420, 0.08, "triangle", 0.1);
  setScreen("menu");
});

function shiftPlatformTempo(plat) {
  const base = state.selectedLevel.bpm;
  const minT = Math.max(45, base - 24);
  const maxT = Math.min(175, base + 24);
  // Pick a noticeably different target BPM within reachable ballast range
  let next = plat.targetBpm + (plat.targetBpm >= base ? -14 : 16);
  if (next < minT) next = base + 12;
  if (next > maxT) next = base - 12;
  plat.targetBpm = Math.round(next);
}

function triggerBeatInput() {
  if (state.screen !== "playing") return;

  const anySynced = state.metronomes.some((m) => m.synced);
  const dist = Math.min(
    ...state.metronomes.map((m) => Math.min(m.beatPhase, 1 - m.beatPhase))
  );
  const syncBonus = anySynced ? 1.5 : 1;
  if (dist < 0.14) {
    state.score += Math.round(100 * syncBonus);
    state.energy = Math.min(state.maxEnergy, state.energy + (anySynced ? 10 : 6));
    state.activationCount += 1;
    state.feedbackText = anySynced ? "SYNCED PERFECT!" : "PERFECT!";
    state.feedbackColor = "#5eead4";
    for (const m of state.metronomes) m.beatPulse = 1;
    playTone(880, 0.12, "sine", 0.14);
  } else if (dist < 0.26) {
    state.score += Math.round(50 * syncBonus);
    state.energy = Math.min(state.maxEnergy, state.energy + (anySynced ? 5 : 3));
    state.activationCount += 1;
    state.feedbackText = "GOOD";
    state.feedbackColor = "#facc15";
    for (const m of state.metronomes) m.beatPulse = 0.65;
    playTone(660, 0.1, "sine", 0.11);
  } else {
    state.energy = Math.max(0, state.energy - 15);
    state.feedbackText = "OFF BEAT (-15 ENERGY)";
    state.feedbackColor = "#f87171";
    playTone(190, 0.12, "sawtooth", 0.08);
    if (state.energy <= 0) {
      triggerGameOver();
    }
  }

  // Change target tempo(s) after each successful synchronization
  if (dist < 0.26 && anySynced) {
    state.syncProgress += 1;
    if (state.syncProgress >= state.syncGoal) {
      triggerVictory();
      return;
    }
    state.metronomes.forEach((m, idx) => {
      if (m.synced) {
        shiftPlatformTempo(m);
        if (state.platforms[idx]) {
          state.platforms[idx].targetBpm = m.targetBpm;
        }
      }
    });
    state.syncCountdown = state.maxCountdown;
  }

  // Every-third-activation mechanic: reverse adjacent conveyor lanes
  if (dist < 0.26 && state.activationCount > 0 && state.activationCount % 3 === 0) {
    for (const lane of state.conveyors) {
      lane.dir *= -1;
    }
    state.feedbackText = "3RD ACTIVATION — CONVEYORS REVERSED!";
    state.feedbackColor = "#38bdf8";
    playTone(440, 0.16, "triangle", 0.14);
  }

  state.feedbackAlpha = 1;
}

const keys = new Set();

window.addEventListener("keydown", (e) => {
  keys.add(e.code);
  if ((e.code === "Escape" || e.code === "KeyP") && state.screen === "playing") {
    setScreen("paused");
    return;
  }
  if ((e.code === "Escape" || e.code === "KeyP") && state.screen === "paused") {
    setScreen("playing");
    return;
  }
  if (e.code === "Escape" && state.screen !== "menu") {
    setScreen("menu");
    return;
  }
  if (e.code === "Space" && state.screen === "playing") {
    e.preventDefault();
    triggerBeatInput();
  }
});

window.addEventListener("keyup", (e) => {
  keys.delete(e.code);
});

window.addEventListener("blur", () => {
  keys.clear();
});

function getCanvasPoint(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * WIDTH,
    y: ((e.clientY - rect.top) / rect.height) * HEIGHT,
  };
}

function setBallastFromX(m, x) {
  m.pos = Math.max(0, Math.min(1, (x - m.trackLeft) / (m.trackRight - m.trackLeft)));
}

canvas.addEventListener("pointerdown", (e) => {
  if (state.screen === "playing") {
    const pt = getCanvasPoint(e);
    for (const m of state.metronomes) {
      const weightX = m.trackLeft + m.pos * (m.trackRight - m.trackLeft);
      const nearTrack =
        pt.x >= m.trackLeft - 20 &&
        pt.x <= m.trackRight + 20 &&
        Math.abs(pt.y - m.trackY) <= 32;
      const nearWeight = Math.hypot(pt.x - weightX, pt.y - m.trackY) <= 32;

      if (nearTrack || nearWeight) {
        m.dragging = true;
        setBallastFromX(m, pt.x);
        return;
      }
    }
  }
  triggerBeatInput();
});

window.addEventListener("pointermove", (e) => {
  if (state.screen !== "playing") return;
  const pt = getCanvasPoint(e);
  for (const m of state.metronomes) {
    if (m.dragging) {
      setBallastFromX(m, pt.x);
    }
  }
});

window.addEventListener("pointerup", () => {
  for (const m of state.metronomes) {
    m.dragging = false;
  }
});

function update(dt) {
  state.time += dt;

  const baseBpm = state.selectedLevel.bpm;
  for (const m of state.metronomes) {
    if (state.screen === "playing") {
      const offsetBpm = Math.round((m.pos - 0.5) * 60);
      m.bpm = Math.max(40, Math.min(180, baseBpm + offsetBpm));
    } else {
      m.bpm = baseBpm;
    }

    const beatsPerSecond = m.bpm / 60;
    m.beatTotal += dt * beatsPerSecond;
    const currentBeatIndex = Math.floor(m.beatTotal);
    m.beatPhase = m.beatTotal - currentBeatIndex;

    if (currentBeatIndex !== m.lastBeatIndex) {
      m.lastBeatIndex = currentBeatIndex;
      m.beatPulse = 0.85;
      if (state.screen === "playing" && m.id === 0) {
        playTone(340, 0.05, "triangle", 0.07);
      }
    }

    m.beatPulse = Math.max(0, m.beatPulse - dt * 2.4);
    m.synced = Math.abs(m.bpm - m.targetBpm) <= 2;
  }

  state.feedbackAlpha = Math.max(0.35, state.feedbackAlpha - dt * 0.7);

  if (state.screen === "playing") {
    updatePlayer(dt);
    updateBallast(dt);
    updatePlatform();
    updateCannons(dt);
    updateConveyors(dt);

    // Countdown indicator: if timer expires before a successful sync, shift tempo & penalize
    state.syncCountdown -= dt;
    if (state.syncCountdown <= 0) {
      state.syncCountdown = state.maxCountdown;
      state.metronomes.forEach((m, idx) => {
        shiftPlatformTempo(m);
        if (state.platforms[idx]) {
          state.platforms[idx].targetBpm = m.targetBpm;
        }
      });
      state.energy = Math.max(0, state.energy - 10);
      state.feedbackText = "TIME UP! TARGET TEMPO SHIFTED (-10 ENERGY)";
      state.feedbackColor = "#facc15";
      state.feedbackAlpha = 1;
      if (state.energy <= 0) {
        triggerGameOver();
        return;
      }
    }
    // Drain energy slowly when no metronome is in tempo sync
    if (!state.metronomes.some((m) => m.synced)) {
      state.energy = Math.max(0, state.energy - 3.5 * dt);
      if (state.energy <= 0) {
        triggerGameOver();
      }
    }
  }

  // Update bubbles
  for (const b of state.bubbles) {
    b.y -= b.speed * dt;
    b.x += Math.sin(state.time * b.wobbleFreq + b.phase) * b.wobbleAmp * dt;
    if (b.y < -12) {
      b.y = HEIGHT + 12;
      b.x = Math.random() * WIDTH;
    }
  }
}

function drawBackground() {
  const grad = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  grad.addColorStop(0, "#0c3b54");
  grad.addColorStop(0.45, "#072233");
  grad.addColorStop(1, "#030e17");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Subtle caustic shimmer near the water surface
  ctx.save();
  for (let i = 0; i < 6; i++) {
    const cx = (i * 170 + Math.sin(state.time * 0.4 + i) * 35) % (WIDTH + 120) - 60;
    const cGrad = ctx.createRadialGradient(cx, 20, 8, cx, 60, 140);
    cGrad.addColorStop(0, "rgba(130, 235, 255, 0.10)");
    cGrad.addColorStop(1, "rgba(130, 235, 255, 0)");
    ctx.fillStyle = cGrad;
    ctx.fillRect(0, 0, WIDTH, 220);
  }

  // Drifting underwater light rays
  for (const ray of state.rays) {
    const sway = Math.sin(state.time * ray.speed + ray.offset) * 35;
    const rayGrad = ctx.createLinearGradient(ray.x + sway, 0, ray.x + sway + 60, HEIGHT * 0.88);
    rayGrad.addColorStop(0, "rgba(120, 230, 255, 0.12)");
    rayGrad.addColorStop(1, "rgba(120, 230, 255, 0)");
    ctx.fillStyle = rayGrad;
    ctx.beginPath();
    ctx.moveTo(ray.x + sway - ray.width * 0.3, 0);
    ctx.lineTo(ray.x + sway + ray.width * 0.3, 0);
    ctx.lineTo(ray.x + sway + ray.width * 1.15, HEIGHT * 0.9);
    ctx.lineTo(ray.x + sway - ray.width * 0.95, HEIGHT * 0.9);
    ctx.closePath();
    ctx.fill();
  }
  // Reversal warning banner above conveyor lanes
  if (reversalImminent) {
    const blink = Math.sin(state.time * 14) > 0;
    ctx.fillStyle = blink ? "#facc15" : "#f87171";
    ctx.font = "bold 12px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText("⚠ CONVEYOR REVERSAL ON NEXT BEAT!", WIDTH / 2, state.conveyors[0].y - 18);
  }

  ctx.restore();
}

function drawSunkenGalleon() {
  const deckTop = HEIGHT - 135;

  // Distant stern & bulwark silhouette
  ctx.save();
  ctx.fillStyle = "#0b1b24";
  ctx.beginPath();
  ctx.moveTo(0, deckTop + 18);
  ctx.lineTo(130, deckTop - 26);
  ctx.lineTo(270, deckTop - 12);
  ctx.lineTo(660, deckTop - 12);
  ctx.lineTo(810, deckTop - 30);
  ctx.lineTo(WIDTH, deckTop + 12);
  ctx.lineTo(WIDTH, HEIGHT);
  ctx.lineTo(0, HEIGHT);
  ctx.closePath();
  ctx.fill();

  // Railing posts & top rail along the back of the deck
  ctx.strokeStyle = "#1d313d";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(40, deckTop - 14);
  ctx.lineTo(WIDTH - 40, deckTop - 14);
  ctx.stroke();

  ctx.fillStyle = "#172933";
  for (let x = 65; x <= WIDTH - 65; x += 64) {
    ctx.fillRect(x - 4, deckTop - 14, 8, 22);
  }

  // Main mast & yardarm (left-of-center so metronome stays clear)
  const mastX = 210;
  ctx.fillStyle = "#162630";
  ctx.fillRect(mastX - 16, 45, 32, deckTop - 35);
  // Mast iron bands
  ctx.fillStyle = "#263945";
  for (const by of [120, 225, 335]) {
    ctx.fillRect(mastX - 18, by, 36, 7);
  }
  // Yardarm
  ctx.save();
  ctx.translate(mastX, 130);
  ctx.rotate(-0.07);
  ctx.fillStyle = "#162630";
  ctx.fillRect(-130, -7, 290, 14);
  ctx.restore();

  // Ship's helm (steering wheel) on the right quarterdeck
  const helmX = 720;
  const helmY = deckTop - 26;
  ctx.save();
  ctx.translate(helmX, helmY);
  ctx.strokeStyle = "#2c3e4a";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 28, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + 0.2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * 35, Math.sin(a) * 35);
    ctx.stroke();
  }
  ctx.fillStyle = "#3a4d59";
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Swaying underwater ropes & rigging
  const sway = Math.sin(state.time * 0.9) * 8;
  ctx.strokeStyle = "rgba(110, 135, 140, 0.35)";
  ctx.lineWidth = 2.2;
  const ropes = [
    [mastX - 110, 138, 45, deckTop - 12],
    [mastX + 140, 120, 410, deckTop - 12],
    [mastX + 10, 75, WIDTH - 95, deckTop - 16],
    [mastX - 12, 225, 115, deckTop - 10],
  ];
  for (const [x1, y1, x2, y2] of ropes) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo((x1 + x2) / 2 + sway, (y1 + y2) / 2 + 28, x2, y2);
    ctx.stroke();
  }

  // Wooden deck floor
  const deckGrad = ctx.createLinearGradient(0, deckTop, 0, HEIGHT);
  deckGrad.addColorStop(0, "#1c2c33");
  deckGrad.addColorStop(0.4, "#152228");
  deckGrad.addColorStop(1, "#0c151a");
  ctx.fillStyle = deckGrad;
  ctx.fillRect(0, deckTop, WIDTH, HEIGHT - deckTop);

  // Horizontal plank seams
  ctx.strokeStyle = "#0a1217";
  ctx.lineWidth = 2;
  for (let y = deckTop + 18; y < HEIGHT; y += 22) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(WIDTH, y);
    ctx.stroke();
  }

  // Perspective vertical plank joints & brass nails
  ctx.strokeStyle = "rgba(10, 18, 23, 0.75)";
  ctx.lineWidth = 1.5;
  for (let row = 0; row < 6; row++) {
    const y1 = deckTop + row * 22;
    const y2 = y1 + 22;
    const offset = (row % 2) * 55;
    for (let x = offset; x < WIDTH; x += 110) {
      ctx.beginPath();
      ctx.moveTo(x, y1);
      ctx.lineTo(x - 10, y2);
      ctx.stroke();

      ctx.fillStyle = "rgba(140, 115, 70, 0.35)";
      ctx.fillRect(x - 6, y1 + 6, 2, 2);
      ctx.fillRect(x - 6, y2 - 7, 2, 2);
    }
  }

  // Heavy sunken anchor resting on the left deck
  ctx.save();
  ctx.translate(105, deckTop + 52);
  ctx.rotate(-0.35);
  ctx.strokeStyle = "#2b3d47";
  ctx.lineWidth = 7;
  ctx.lineCap = "round";
  // Shank
  ctx.beginPath();
  ctx.moveTo(0, -48);
  ctx.lineTo(0, 22);
  ctx.stroke();
  // Crossbar
  ctx.beginPath();
  ctx.moveTo(-20, -34);
  ctx.lineTo(20, -34);
  ctx.stroke();
  // Flukes
  ctx.beginPath();
  ctx.arc(0, 6, 26, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  // Anchor ring
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, -56, 8, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Reversal warning banner above conveyor lanes
  if (reversalImminent) {
    const blink = Math.sin(state.time * 14) > 0;
    ctx.fillStyle = blink ? "#facc15" : "#f87171";
    ctx.font = "bold 12px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText("⚠ CONVEYOR REVERSAL ON NEXT BEAT!", WIDTH / 2, state.conveyors[0].y - 18);
  }

  ctx.restore();
}

function drawMetronome() {
  const m0 = state.metronomes[0];
  const pivotX = WIDTH / 2;
  const pivotY = 140;
  const armLength = 250;

  const swingAngle = Math.sin(m0.beatTotal * Math.PI) * 0.55;

  ctx.save();
  ctx.translate(pivotX, pivotY);

  // Metronome housing arch
  ctx.strokeStyle = "#6b5332";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, 0, 28, Math.PI, 0);
  ctx.stroke();

  // Beat pulse ring
  if (m0.beatPulse > 0) {
    ctx.beginPath();
    ctx.arc(0, 0, 32 + (1 - m0.beatPulse) * 45, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(94, 234, 212, ${m0.beatPulse * 0.55})`;
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  // Pendulum arm
  ctx.rotate(swingAngle);
  ctx.strokeStyle = "#b08d57";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, armLength);
  ctx.stroke();

  // Brass pendulum weight
  ctx.fillStyle = "#c9a461";
  ctx.beginPath();
  ctx.arc(0, armLength - 28, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#5c4423";
  ctx.lineWidth = 3;
  ctx.stroke();

  // Pivot pin
  ctx.fillStyle = "#d8c89e";
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, Math.PI * 2);
  ctx.fill();

  // Reversal warning banner above conveyor lanes
  if (reversalImminent) {
    const blink = Math.sin(state.time * 14) > 0;
    ctx.fillStyle = blink ? "#facc15" : "#f87171";
    ctx.font = "bold 12px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText("⚠ CONVEYOR REVERSAL ON NEXT BEAT!", WIDTH / 2, state.conveyors[0].y - 18);
  }

  ctx.restore();
}

function drawBubbles() {
  ctx.save();
  for (const b of state.bubbles) {
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(165, 243, 252, 0.22)";
    ctx.fill();
    ctx.strokeStyle = "rgba(165, 243, 252, 0.45)";
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  // Reversal warning banner above conveyor lanes
  if (reversalImminent) {
    const blink = Math.sin(state.time * 14) > 0;
    ctx.fillStyle = blink ? "#facc15" : "#f87171";
    ctx.font = "bold 12px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText("⚠ CONVEYOR REVERSAL ON NEXT BEAT!", WIDTH / 2, state.conveyors[0].y - 18);
  }

  ctx.restore();
}

function drawHUD() {
  if (state.screen !== "playing") return;

  ctx.save();
  ctx.fillStyle = "#d8c89e";
  ctx.font = "bold 28px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText("GALLEON METRONOME", WIDTH / 2, 48);

  const m0 = state.metronomes[0];
  const m1 = state.metronomes[1];
  ctx.font = "15px Georgia, serif";
  ctx.fillStyle = "#94b8c7";
  ctx.fillText(
    `${state.selectedLevel.name.toUpperCase()}  |  SCORE: ${state.score}  |  SYNC: ${state.syncProgress}/${state.syncGoal}`,
    WIDTH / 2,
    74
  );

  ctx.font = "13px Georgia, serif";
  ctx.fillStyle = "#d8c89e";
  ctx.fillText(
    `L: ${m0.bpm}/${m0.targetBpm} BPM   •   R: ${m1.bpm}/${m1.targetBpm} BPM`,
    WIDTH / 2,
    95
  );

  // Ballast Energy Bar (top-left)
  const barX = 20;
  const barY = 18;
  const barW = 180;
  const barH = 16;
  const pct = Math.max(0, state.energy / state.maxEnergy);

  ctx.textAlign = "left";
  ctx.fillStyle = "#d8c89e";
  ctx.font = "bold 12px Georgia, serif";
  ctx.fillText(`BALLAST ENERGY: ${Math.ceil(state.energy)}%`, barX, barY + 32);
  ctx.fillStyle = "#94b8c7";
  ctx.fillText(`ACTIVATIONS: ${state.activationCount}  (${state.activationCount % 3}/3)`, barX, barY + 48);

  // Countdown indicator
  ctx.fillStyle = state.syncCountdown <= 3 ? "#f87171" : "#5eead4";
  ctx.fillText(`SYNC TIMER: ${state.syncCountdown.toFixed(1)}s`, barX, barY + 64);

  ctx.fillStyle = "rgba(8, 22, 32, 0.85)";
  ctx.fillRect(barX, barY, barW, barH);
  ctx.fillStyle = pct > 0.5 ? "#5eead4" : pct > 0.25 ? "#facc15" : "#f87171";
  ctx.fillRect(barX + 2, barY + 2, (barW - 4) * pct, barH - 4);
  ctx.strokeStyle = "#7c6038";
  ctx.lineWidth = 2;
  ctx.strokeRect(barX, barY, barW, barH);

  ctx.textAlign = "center";

  ctx.globalAlpha = state.feedbackAlpha;
  ctx.fillStyle = state.feedbackColor;
  ctx.font = "bold 20px Georgia, serif";
  ctx.fillText(state.feedbackText, WIDTH / 2, HEIGHT - 24);
  // Reversal warning banner above conveyor lanes
  if (reversalImminent) {
    const blink = Math.sin(state.time * 14) > 0;
    ctx.fillStyle = blink ? "#facc15" : "#f87171";
    ctx.font = "bold 12px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText("⚠ CONVEYOR REVERSAL ON NEXT BEAT!", WIDTH / 2, state.conveyors[0].y - 18);
  }

  ctx.restore();
}

function updatePlatform() {
  const speedMult = state.selectedLevel.platformSpeedMult || 1;
  for (const plat of state.platforms) {
    const center = (plat.minX + plat.maxX) / 2;
    const amplitude = (plat.maxX - plat.minX) / 2;

    // Movement speed is directly driven by the metronome beatTotal (BPM) * level speed multiplier
    plat.x = center + Math.sin(state.beatTotal * Math.PI * 0.5 * speedMult + plat.phaseOffset) * amplitude;
    // Smaller synchronization tolerance (±2 BPM)
    plat.synced = Math.abs(state.bpm - plat.targetBpm) <= 2;
  }
}

function drawMovingPlatform() {
  if (state.screen !== "playing") return;

  for (const plat of state.platforms) {
    const left = plat.x - plat.width / 2;
    const top = plat.y - plat.height / 2;

    ctx.save();

    // Visual synchronization effect when current tempo matches this platform's target tempo
    if (plat.synced) {
      const m = state.metronomes[0];
      const glowAlpha = 0.28 + m.beatPulse * 0.35;
      ctx.shadowColor = `rgba(94, 234, 212, ${glowAlpha})`;
      ctx.shadowBlur = 22;
      ctx.strokeStyle = `rgba(94, 234, 212, ${0.55 + m.beatPulse * 0.45})`;
      ctx.lineWidth = 3;
      ctx.strokeRect(left - 4, top - 4, plat.width + 8, plat.height + 8);
    }

    // Wooden/brass floating platform
    const pGrad = ctx.createLinearGradient(left, top, left, top + plat.height);
    pGrad.addColorStop(0, plat.synced ? "#2c5e63" : "#4a3822");
    pGrad.addColorStop(1, plat.synced ? "#18383d" : "#2b1f12");
    ctx.fillStyle = pGrad;
    ctx.fillRect(left, top, plat.width, plat.height);

    ctx.strokeStyle = plat.synced ? "#5eead4" : "#b08d57";
    ctx.lineWidth = 2;
    ctx.strokeRect(left, top, plat.width, plat.height);

    // Rivets on platform ends
    ctx.fillStyle = plat.synced ? "#99f6e4" : "#d8c89e";
    ctx.beginPath();
    ctx.arc(left + 10, plat.y, 3, 0, Math.PI * 2);
    ctx.arc(left + plat.width - 10, plat.y, 3, 0, Math.PI * 2);
    ctx.fill();

    // Target tempo / SYNCED badge on each platform
    ctx.fillStyle = plat.synced ? "#5eead4" : "#d8c89e";
    ctx.font = "bold 11px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText(plat.synced ? `SYNCED (${plat.targetBpm})` : `${plat.targetBpm} BPM`, plat.x, top - 6);

    ctx.restore();
  }
}

function updateConveyors(dt) {
  for (const lane of state.conveyors) {
    const span = lane.right - lane.left;
    for (let i = 0; i < lane.items.length; i++) {
      lane.items[i] += lane.dir * lane.speed * dt;
      if (lane.dir === 1 && lane.items[i] > lane.right) {
        lane.items[i] -= span;
      } else if (lane.dir === -1 && lane.items[i] < lane.left) {
        lane.items[i] += span;
      }
    }
  }
}

function drawConveyors() {
  if (state.screen !== "playing") return;

  const reversalImminent = state.activationCount % 3 === 2;

  ctx.save();
  for (const lane of state.conveyors) {
    const top = lane.y - lane.height / 2;
    const width = lane.right - lane.left;

    // Conveyor belt base
    ctx.fillStyle = "rgba(18, 34, 44, 0.9)";
    ctx.fillRect(lane.left, top, width, lane.height);
    ctx.strokeStyle = reversalImminent && Math.sin(state.time * 14) > 0 ? "#facc15" : "#5c4629";
    ctx.lineWidth = reversalImminent ? 2.5 : 1.5;
    ctx.strokeRect(lane.left, top, width, lane.height);

    // Animated directional arrows
    const arrowSpacing = 44;
    const scroll = ((state.time * lane.speed * lane.dir) % arrowSpacing + arrowSpacing) % arrowSpacing;
    ctx.fillStyle = "rgba(94, 234, 212, 0.45)";
    ctx.font = "bold 12px Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const arrowChar = lane.dir === 1 ? "▶" : "◀";

    for (let x = lane.left + scroll + 16; x < lane.right - 12; x += arrowSpacing) {
      ctx.fillText(arrowChar, x, lane.y + 1);
    }

    // Smoothly moving cargo crates on the lane
    for (const ix of lane.items) {
      ctx.fillStyle = "#8b6838";
      ctx.strokeStyle = "#d4b170";
      ctx.lineWidth = 1.5;
      ctx.fillRect(ix - 11, lane.y - 8, 22, 16);
      ctx.strokeRect(ix - 11, lane.y - 8, 22, 16);

      // Crate cross brace
      ctx.strokeStyle = "#4a3519";
      ctx.beginPath();
      ctx.moveTo(ix - 11, lane.y - 8);
      ctx.lineTo(ix + 11, lane.y + 8);
      ctx.stroke();
    }
  }
  // Reversal warning banner above conveyor lanes
  if (reversalImminent) {
    const blink = Math.sin(state.time * 14) > 0;
    ctx.fillStyle = blink ? "#facc15" : "#f87171";
    ctx.font = "bold 12px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText("⚠ CONVEYOR REVERSAL ON NEXT BEAT!", WIDTH / 2, state.conveyors[0].y - 18);
  }

  ctx.restore();
}

function updateCannons(dt) {
  const p = state.player;
  if (p.hitCooldown > 0) p.hitCooldown = Math.max(0, p.hitCooldown - dt);

  for (const c of state.cannons) {
    if (c.stationary) continue;
    if (c.phase === "idle") {
      c.timer -= dt;
      if (c.timer <= 0) {
        c.phase = "warning";
        c.timer = 1.1;
      }
    } else if (c.phase === "warning") {
      c.timer -= dt;
      if (c.timer <= 0) {
        c.phase = "moving";
      }
    } else if (c.phase === "moving") {
      c.x += c.dir * c.speed * dt;
      if (c.dir === 1 && c.x >= c.maxX) {
        c.x = c.maxX;
        c.dir = -1;
        c.phase = "idle";
        c.timer = 1.4;
      } else if (c.dir === -1 && c.x <= c.minX) {
        c.x = c.minX;
        c.dir = 1;
        c.phase = "idle";
        c.timer = 1.4;
      }
    }

    // Collision detection with player
    if (p.hitCooldown <= 0 && Math.hypot(p.x - c.x, p.y - c.y) < 26) {
      p.hitCooldown = 1.0;
      state.energy = Math.max(0, state.energy - 20);
      state.feedbackText = "CANNON BALLAST HIT! (-20 ENERGY)";
      state.feedbackColor = "#f87171";
      state.feedbackAlpha = 1;
      playTone(130, 0.2, "sawtooth", 0.14);
      if (state.energy <= 0) {
        triggerGameOver();
        return;
      }
    }
  }
}

function drawCannons() {
  if (state.screen !== "playing") return;

  ctx.save();
  for (const c of state.cannons) {
    // Fixed iron track on the deck
    ctx.strokeStyle = "rgba(30, 48, 58, 0.9)";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(c.minX, c.y + 8);
    ctx.lineTo(c.maxX, c.y + 8);
    ctx.stroke();

    ctx.strokeStyle = "#5c4629";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(c.minX, c.y + 6);
    ctx.lineTo(c.maxX, c.y + 6);
    ctx.stroke();

    // Warning indicator before movement
    if (c.phase === "warning") {
      const blink = Math.sin(state.time * 18) > 0;
      ctx.strokeStyle = blink ? "rgba(248, 113, 113, 0.85)" : "rgba(250, 204, 21, 0.55)";
      ctx.lineWidth = 2.5;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.moveTo(c.minX, c.y);
      ctx.lineTo(c.maxX, c.y);
      ctx.stroke();
      ctx.setLineDash([]);

      // Warning badge above cannon ballast
      ctx.fillStyle = blink ? "#f87171" : "#facc15";
      ctx.font = "bold 16px Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillText(c.dir === 1 ? "⚠ ▶" : "◀ ⚠", c.x, c.y - 22);
    }

    // Cannon ballast sphere
    ctx.fillStyle = "#1f2933";
    ctx.strokeStyle = c.phase === "warning" ? "#facc15" : "#6b5332";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(c.x, c.y, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Specular highlight
    ctx.fillStyle = "rgba(216, 200, 158, 0.35)";
    ctx.beginPath();
    ctx.arc(c.x - 4, c.y - 4, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Reversal warning banner above conveyor lanes
  if (reversalImminent) {
    const blink = Math.sin(state.time * 14) > 0;
    ctx.fillStyle = blink ? "#facc15" : "#f87171";
    ctx.font = "bold 12px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText("⚠ CONVEYOR REVERSAL ON NEXT BEAT!", WIDTH / 2, state.conveyors[0].y - 18);
  }

  ctx.restore();
}

function updatePlayer(dt) {
  const p = state.player;
  let ix = 0;
  let iy = 0;

  if (keys.has("ArrowLeft") || keys.has("KeyA")) ix -= 1;
  if (keys.has("ArrowRight") || keys.has("KeyD")) ix += 1;
  if (keys.has("ArrowUp") || keys.has("KeyW")) iy -= 1;
  if (keys.has("ArrowDown") || keys.has("KeyS")) iy += 1;

  // Normalize diagonal movement
  if (ix !== 0 && iy !== 0) {
    const inv = 1 / Math.SQRT2;
    ix *= inv;
    iy *= inv;
  }

  const targetVx = ix * p.speed;
  const targetVy = iy * p.speed;
  const smoothing = 1 - Math.exp(-14 * dt);

  p.vx += (targetVx - p.vx) * smoothing;
  p.vy += (targetVy - p.vy) * smoothing;

  p.x += p.vx * dt;
  p.y += p.vy * dt;

  if (Math.abs(ix) > 0.01) {
    p.facing = ix > 0 ? 1 : -1;
  }

  const speedMag = Math.hypot(p.vx, p.vy);
  if (speedMag > 10) {
    p.walkPhase += dt * 11;
  } else {
    p.walkPhase = 0;
  }

  // Screen & deck boundary restrictions
  const minX = 28;
  const maxX = WIDTH - 28;
  const minY = HEIGHT - 125;
  const maxY = HEIGHT - 24;

  p.x = Math.max(minX, Math.min(maxX, p.x));
  p.y = Math.max(minY, Math.min(maxY, p.y));
}

function updateBallast(dt) {
  const m0 = state.metronomes[0];
  if (!m0.dragging) {
    let dir0 = 0;
    if (keys.has("KeyQ")) dir0 -= 1;
    if (keys.has("KeyE")) dir0 += 1;
    if (dir0 !== 0) {
      m0.pos = Math.max(0, Math.min(1, m0.pos + dir0 * 0.55 * dt));
    }
  }

  const m1 = state.metronomes[1];
  if (!m1.dragging) {
    let dir1 = 0;
    if (keys.has("KeyJ") || keys.has("BracketLeft")) dir1 -= 1;
    if (keys.has("KeyL") || keys.has("BracketRight")) dir1 += 1;
    if (dir1 !== 0) {
      m1.pos = Math.max(0, Math.min(1, m1.pos + dir1 * 0.55 * dt));
    }
  }
}

function drawRiggingTrack() {
  if (state.screen !== "playing") return;

  for (const m of state.metronomes) {
    const { trackLeft, trackRight, trackY } = m;
    const trackWidth = trackRight - trackLeft;
    const weightX = trackLeft + m.pos * trackWidth;
    const centerX = (trackLeft + trackRight) / 2;
    const percent = Math.round(m.pos * 100);

    ctx.save();

    // Rigging rope / rail
    ctx.strokeStyle = "#6b5332";
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(trackLeft, trackY);
    ctx.lineTo(trackRight, trackY);
    ctx.stroke();

    ctx.strokeStyle = "#a68550";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(trackLeft, trackY - 1);
    ctx.lineTo(trackRight, trackY - 1);
    ctx.stroke();

    // Tick marks along the track
    ctx.strokeStyle = "rgba(216, 200, 158, 0.45)";
    ctx.lineWidth = 1.5;
    for (let i = 0; i <= 8; i++) {
      const tx = trackLeft + (trackWidth * i) / 8;
      const tickH = i === 4 ? 10 : 6;
      ctx.beginPath();
      ctx.moveTo(tx, trackY - tickH);
      ctx.lineTo(tx, trackY + tickH);
      ctx.stroke();
    }

    // End brackets
    for (const ex of [trackLeft, trackRight]) {
      ctx.fillStyle = "#3f3322";
      ctx.strokeStyle = "#b08d57";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ex, trackY, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Independent pendulum hanging from this ballast carriage
    const swingAngle = Math.sin(m.beatTotal * Math.PI) * (0.35 + m.pos * 0.25);
    const pendulumLen = 68;

    ctx.save();
    ctx.translate(weightX, trackY);
    ctx.rotate(swingAngle);

    ctx.strokeStyle = "#b08d57";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, pendulumLen);
    ctx.stroke();

    ctx.fillStyle = m.synced ? "#5eead4" : "#c9a461";
    ctx.strokeStyle = "#3f2e18";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, pendulumLen, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Ballast carriage on the rail
    ctx.fillStyle = m.dragging ? "#5eead4" : m.synced ? "#99f6e4" : "#c9a461";
    ctx.strokeStyle = "#3f2e18";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(weightX, trackY, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#2b2114";
    ctx.beginPath();
    ctx.arc(weightX, trackY, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Position & Tempo indicator for this mechanism
    ctx.fillStyle = "#e6cfa0";
    ctx.font = "bold 12px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText(`${m.label}: ${percent}%`, weightX, trackY - 20);

    const pulseRadius = 4 + m.beatPulse * 3.5;
    ctx.fillStyle = m.synced ? "#5eead4" : m.beatPulse > 0.35 ? "#facc15" : "#6b5332";
    ctx.beginPath();
    ctx.arc(centerX - 86, trackY + 24, pulseRadius, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = m.synced ? "#5eead4" : "#e6cfa0";
    ctx.font = "bold 12px Georgia, serif";
    ctx.fillText(`${m.bpm} / ${m.targetBpm} BPM`, centerX + 8, trackY + 28);

    ctx.fillStyle = "#94b8c7";
    ctx.font = "11px Georgia, serif";
    ctx.fillText(m.id === 0 ? "Drag or Q / E" : "Drag or J / L", centerX, trackY + 44);

    ctx.restore();
  }
}

  // Reversal warning banner above conveyor lanes
  if (reversalImminent) {
    const blink = Math.sin(state.time * 14) > 0;
    ctx.fillStyle = blink ? "#facc15" : "#f87171";
    ctx.font = "bold 12px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText("⚠ CONVEYOR REVERSAL ON NEXT BEAT!", WIDTH / 2, state.conveyors[0].y - 18);
  }

  ctx.restore();
}

function drawPlayer() {
  if (state.screen !== "playing") return;

  const p = state.player;
  const bob = Math.abs(Math.sin(p.walkPhase)) * 3.5;
  const stride = Math.sin(p.walkPhase) * 6;

  ctx.save();
  ctx.translate(p.x, p.y);

  // Ground shadow on deck
  ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
  ctx.beginPath();
  ctx.ellipse(0, 18, 16, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.scale(p.facing, 1);
  ctx.translate(0, -bob);

  // Boots / legs
  ctx.strokeStyle = "#2b1d12";
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-4, 4);
  ctx.lineTo(-4 - stride, 16);
  ctx.moveTo(4, 4);
  ctx.lineTo(4 + stride, 16);
  ctx.stroke();

  // Pirate coat
  ctx.fillStyle = "#7c2d2d";
  ctx.beginPath();
  ctx.moveTo(-11, -14);
  ctx.lineTo(11, -14);
  ctx.lineTo(13, 6);
  ctx.lineTo(-13, 6);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#c9a461";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Head
  ctx.fillStyle = "#e6c39c";
  ctx.beginPath();
  ctx.arc(0, -22, 8.5, 0, Math.PI * 2);
  ctx.fill();

  // Tricorn pirate hat
  ctx.fillStyle = "#1c1917";
  ctx.beginPath();
  ctx.moveTo(-14, -26);
  ctx.quadraticCurveTo(0, -39, 14, -26);
  ctx.lineTo(8, -29);
  ctx.lineTo(-8, -29);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#c9a461";
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Reversal warning banner above conveyor lanes
  if (reversalImminent) {
    const blink = Math.sin(state.time * 14) > 0;
    ctx.fillStyle = blink ? "#facc15" : "#f87171";
    ctx.font = "bold 12px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText("⚠ CONVEYOR REVERSAL ON NEXT BEAT!", WIDTH / 2, state.conveyors[0].y - 18);
  }

  ctx.restore();
}

function render() {
  drawBackground();
  drawSunkenGalleon();
  drawMetronome();
  drawRiggingTrack();
  drawConveyors();
  drawMovingPlatform();
  drawCannons();
  drawPlayer();
  drawBubbles();
  drawHUD();
}

let lastTimestamp = performance.now();

function gameLoop(timestamp) {
  const dt = Math.min(0.05, (timestamp - lastTimestamp) / 1000);
  lastTimestamp = timestamp;

  update(dt);
  render();

  requestAnimationFrame(gameLoop);
}

renderLevelCards();
requestAnimationFrame(gameLoop);

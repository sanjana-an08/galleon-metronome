const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const WIDTH = canvas.width;
const HEIGHT = canvas.height;

// Game state
const state = {
  time: 0,
  bpm: 84,
  beatPhase: 0,
  lastBeatIndex: -1,
  beatPulse: 0,
  score: 0,
  feedbackText: "PRESS SPACE OR CLICK ON THE BEAT",
  feedbackAlpha: 0.9,
  feedbackColor: "#d8c89e",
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

function triggerBeatInput() {
  // Distance from nearest beat (0 or 1 in beatPhase)
  const dist = Math.min(state.beatPhase, 1 - state.beatPhase);

  if (dist < 0.14) {
    state.score += 100;
    state.feedbackText = "PERFECT!";
    state.feedbackColor = "#5eead4";
    state.beatPulse = 1;
  } else if (dist < 0.26) {
    state.score += 50;
    state.feedbackText = "GOOD";
    state.feedbackColor = "#facc15";
    state.beatPulse = 0.65;
  } else {
    state.feedbackText = "OFF BEAT";
    state.feedbackColor = "#f87171";
  }
  state.feedbackAlpha = 1;
}

window.addEventListener("keydown", (e) => {
  if (e.code === "Space") {
    e.preventDefault();
    triggerBeatInput();
  }
});

canvas.addEventListener("pointerdown", () => {
  triggerBeatInput();
});

function update(dt) {
  state.time += dt;

  // Metronome beat progression
  const beatsPerSecond = state.bpm / 60;
  const totalBeats = state.time * beatsPerSecond;
  const currentBeatIndex = Math.floor(totalBeats);
  state.beatPhase = totalBeats - currentBeatIndex;

  if (currentBeatIndex !== state.lastBeatIndex) {
    state.lastBeatIndex = currentBeatIndex;
    state.beatPulse = 0.85;
  }

  state.beatPulse = Math.max(0, state.beatPulse - dt * 2.4);
  state.feedbackAlpha = Math.max(0.35, state.feedbackAlpha - dt * 0.7);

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
  grad.addColorStop(0, "#0b3147");
  grad.addColorStop(0.55, "#061b29");
  grad.addColorStop(1, "#030c14");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Drifting underwater light rays
  ctx.save();
  for (const ray of state.rays) {
    const sway = Math.sin(state.time * ray.speed + ray.offset) * 35;
    const rayGrad = ctx.createLinearGradient(ray.x + sway, 0, ray.x + sway + 60, HEIGHT * 0.85);
    rayGrad.addColorStop(0, "rgba(110, 220, 255, 0.10)");
    rayGrad.addColorStop(1, "rgba(110, 220, 255, 0)");
    ctx.fillStyle = rayGrad;
    ctx.beginPath();
    ctx.moveTo(ray.x + sway - ray.width * 0.3, 0);
    ctx.lineTo(ray.x + sway + ray.width * 0.3, 0);
    ctx.lineTo(ray.x + sway + ray.width * 1.1, HEIGHT * 0.88);
    ctx.lineTo(ray.x + sway - ray.width * 0.9, HEIGHT * 0.88);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawSunkenGalleon() {
  // Seabed sand
  ctx.fillStyle = "#0b1921";
  ctx.beginPath();
  ctx.moveTo(0, HEIGHT - 70);
  ctx.quadraticCurveTo(WIDTH * 0.3, HEIGHT - 95, WIDTH * 0.65, HEIGHT - 65);
  ctx.quadraticCurveTo(WIDTH * 0.85, HEIGHT - 50, WIDTH, HEIGHT - 75);
  ctx.lineTo(WIDTH, HEIGHT);
  ctx.lineTo(0, HEIGHT);
  ctx.closePath();
  ctx.fill();

  // Sunken galleon hull silhouette
  ctx.save();
  ctx.translate(WIDTH / 2, HEIGHT - 72);
  ctx.rotate(-0.04);

  // Broken main mast
  ctx.fillStyle = "#172630";
  ctx.fillRect(-10, -290, 20, 240);
  ctx.fillRect(-85, -210, 170, 12);

  // Hull body
  ctx.fillStyle = "#122029";
  ctx.beginPath();
  ctx.moveTo(-250, -35);
  ctx.lineTo(230, -50);
  ctx.lineTo(185, 35);
  ctx.lineTo(-195, 35);
  ctx.closePath();
  ctx.fill();

  // Hull planks & portholes
  ctx.strokeStyle = "#1e3340";
  ctx.lineWidth = 2;
  ctx.stroke();

  for (let i = -140; i <= 140; i += 56) {
    ctx.beginPath();
    ctx.arc(i, -6, 8, 0, Math.PI * 2);
    ctx.fillStyle = "#081218";
    ctx.fill();
    ctx.strokeStyle = "#3f3322";
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  ctx.restore();
}

function drawMetronome() {
  const pivotX = WIDTH / 2;
  const pivotY = 140;
  const armLength = 250;

  // Swing angle oscillates smoothly between -0.55 and +0.55 radians
  const beatsPerSecond = state.bpm / 60;
  const swingAngle = Math.sin(state.time * beatsPerSecond * Math.PI) * 0.55;

  ctx.save();
  ctx.translate(pivotX, pivotY);

  // Metronome housing arch
  ctx.strokeStyle = "#6b5332";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, 0, 28, Math.PI, 0);
  ctx.stroke();

  // Beat pulse ring
  if (state.beatPulse > 0) {
    ctx.beginPath();
    ctx.arc(0, 0, 32 + (1 - state.beatPulse) * 45, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(94, 234, 212, ${state.beatPulse * 0.55})`;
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
  ctx.restore();
}

function drawHUD() {
  ctx.save();
  ctx.fillStyle = "#d8c89e";
  ctx.font = "bold 28px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText("GALLEON METRONOME", WIDTH / 2, 48);

  ctx.font = "16px Georgia, serif";
  ctx.fillStyle = "#94b8c7";
  ctx.fillText(`SCORE: ${state.score}   |   TEMPO: ${state.bpm} BPM`, WIDTH / 2, 78);

  ctx.globalAlpha = state.feedbackAlpha;
  ctx.fillStyle = state.feedbackColor;
  ctx.font = "bold 20px Georgia, serif";
  ctx.fillText(state.feedbackText, WIDTH / 2, HEIGHT - 24);
  ctx.restore();
}

function render() {
  drawBackground();
  drawSunkenGalleon();
  drawMetronome();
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

requestAnimationFrame(gameLoop);

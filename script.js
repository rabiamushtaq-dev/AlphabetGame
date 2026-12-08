/**
 * Alligator Letter Hunt & Trace
 * Fixed: Cross-browser rounded rectangle helper & clean syntax
 */

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const letterSelect = document.getElementById('letterSelect');
const autoAdvanceToggle = document.getElementById('autoAdvanceToggle');
const audioToggle = document.getElementById('audioToggle');
const hintBtn = document.getElementById('hintBtn');
const resetBtn = document.getElementById('resetBtn');
const instructionText = document.getElementById('instructionText');

const ALL_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'.split('');

// --- Cross-Browser Rounded Rect Helper ---
function drawRoundedRect(context, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  context.moveTo(x + r, y);
  context.lineTo(x + width - r, y);
  context.quadraticCurveTo(x + width, y, x + width, y + r);
  context.lineTo(x + width, y + height - r);
  context.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  context.lineTo(x + r, y + height);
  context.quadraticCurveTo(x, y + height, x, y + height - r);
  context.lineTo(x, y + r);
  context.quadraticCurveTo(x, y, x + r, y);
  context.closePath();
}

// --- Web Audio API Sound Effects Engine ---
class SoundEffects {
  constructor() {
    this.ctx = null;
  }

  ensureContext() {
    if (!audioToggle.checked) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    return this.ctx;
  }

  playChomp() {
    const audioCtx = this.ensureContext();
    if (!audioCtx) return;
    const now = audioCtx.currentTime;

    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(65, now + 0.14);

    gain.gain.setValueAtTime(0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  playNudge() {
    const audioCtx = this.ensureContext();
    if (!audioCtx) return;
    const now = audioCtx.currentTime;

    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.linearRampToValueAtTime(175, now + 0.16);

    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.17);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  playStrokeComplete(strokeNum) {
    const audioCtx = this.ensureContext();
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    const baseFreq = 440 + strokeNum * 65;

    [baseFreq, baseFreq * 1.25].forEach((freq, idx) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.07);

      gain.gain.setValueAtTime(0.22, now + idx * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.07 + 0.25);

      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + idx * 0.07);
      osc.stop(now + idx * 0.07 + 0.26);
    });
  }

  playHintChime() {
    const audioCtx = this.ensureContext();
    if (!audioCtx) return;
    const now = audioCtx.currentTime;

    [587.33, 880].forEach((freq, i) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.09);

      gain.gain.setValueAtTime(0.18, now + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.28);

      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + 0.29);
    });
  }

  playFanfare() {
    const audioCtx = this.ensureContext();
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];

    notes.forEach((freq, i) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'triangle';
      const start = now + i * 0.11;
      const dur = i === notes.length - 1 ? 0.55 : 0.22;

      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.25, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur);

      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(start);
      osc.stop(start + dur + 0.02);
    });
  }
}

const sfx = new SoundEffects();

// --- Geometry & Curve Helpers ---
function line(x1, y1, x2, y2, steps = 24) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    pts.push({ x: x1 + (x2 - x1) * t, y: y1 + (y2 - y1) * t });
  }
  return pts;
}

function arc(cx, cy, rx, ry, startDeg, endDeg, steps = 36) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const rad = ((startDeg + (endDeg - startDeg) * t) * Math.PI) / 180;
    pts.push({ x: cx + rx * Math.cos(rad), y: cy + ry * Math.sin(rad) });
  }
  return pts;
}

function poly(...segments) {
  const result = [];
  segments.forEach((seg, idx) => {
    if (idx === 0) result.push(...seg);
    else result.push(...seg.slice(1));
  });
  return result;
}

// --- Stroke Definitions (Proper Order & Smooth Curves for A-Z and a-z) ---
const LETTER_STROKES = {
  A: () => [line(0, -0.45, -0.3, 0.45), line(0, -0.45, 0.3, 0.45), line(-0.18, 0.12, 0.18, 0.12)],
  B: () => [
    line(-0.22, -0.45, -0.22, 0.45),
    poly(line(-0.22, -0.45, 0.04, -0.45), arc(0.04, -0.225, 0.22, 0.225, -90, 90), line(0.04, 0, -0.22, 0)),
    poly(line(-0.22, 0, 0.06, 0), arc(0.06, 0.225, 0.24, 0.225, -90, 90), line(0.06, 0.45, -0.22, 0.45))
  ],
  C: () => [arc(0.04, 0, 0.3, 0.45, -50, -310, 48)],
  D: () => [
    line(-0.22, -0.45, -0.22, 0.45),
    poly(line(-0.22, -0.45, -0.04, -0.45), arc(-0.04, 0, 0.32, 0.45, -90, 90), line(-0.04, 0.45, -0.22, 0.45))
  ],
  E: () => [
    line(-0.22, -0.45, -0.22, 0.45),
    line(-0.22, -0.45, 0.24, -0.45),
    line(-0.22, 0, 0.18, 0),
    line(-0.22, 0.45, 0.24, 0.45)
  ],
  F: () => [
    line(-0.22, -0.45, -0.22, 0.45),
    line(-0.22, -0.45, 0.24, -0.45),
    line(-0.22, 0, 0.18, 0)
  ],
  G: () => [arc(0.02, 0, 0.3, 0.45, -45, -355, 50), line(0.04, 0.04, 0.32, 0.04)],
  H: () => [line(-0.24, -0.45, -0.24, 0.45), line(0.24, -0.45, 0.24, 0.45), line(-0.24, 0, 0.24, 0)],
  I: () => [line(0, -0.45, 0, 0.45), line(-0.18, -0.45, 0.18, -0.45), line(-0.18, 0.45, 0.18, 0.45)],
  J: () => [poly(line(0.14, -0.45, 0.14, 0.22), arc(-0.04, 0.22, 0.18, 0.23, 0, 175)), line(-0.08, -0.45, 0.3, -0.45)],
  K: () => [line(-0.22, -0.45, -0.22, 0.45), line(0.24, -0.45, -0.22, 0.02), line(-0.1, -0.08, 0.26, 0.45)],
  L: () => [line(-0.22, -0.45, -0.22, 0.45), line(-0.22, 0.45, 0.24, 0.45)],
  M: () => [
    line(-0.28, -0.45, -0.28, 0.45),
    line(-0.28, -0.45, 0, 0.15),
    line(0, 0.15, 0.28, -0.45),
    line(0.28, -0.45, 0.28, 0.45)
  ],
  N: () => [line(-0.24, -0.45, -0.24, 0.45), line(-0.24, -0.45, 0.24, 0.45), line(0.24, -0.45, 0.24, 0.45)],
  O: () => [arc(0, 0, 0.3, 0.45, -90, -450, 56)],
  P: () => [
    line(-0.22, -0.45, -0.22, 0.45),
    poly(line(-0.22, -0.45, 0.04, -0.45), arc(0.04, -0.21, 0.24, 0.24, -90, 90), line(0.04, 0.03, -0.22, 0.03))
  ],
  Q: () => [arc(0, -0.02, 0.3, 0.43, -90, -450, 56), line(0.08, 0.22, 0.32, 0.46)],
  R: () => [
    line(-0.22, -0.45, -0.22, 0.45),
    poly(line(-0.22, -0.45, 0.04, -0.45), arc(0.04, -0.22, 0.24, 0.23, -90, 90), line(0.04, 0.01, -0.22, 0.01)),
    line(0.02, 0.01, 0.28, 0.45)
  ],
  S: () => [poly(arc(0, -0.23, 0.24, 0.22, -35, -260, 32), arc(0, 0.22, 0.25, 0.23, -100, 145, 32))],
  T: () => [line(-0.28, -0.45, 0.28, -0.45), line(0, -0.45, 0, 0.45)],
  U: () => [poly(line(-0.24, -0.45, -0.24, 0.18), arc(0, 0.18, 0.24, 0.27, 180, 0), line(0.24, 0.18, 0.24, -0.45))],
  V: () => [line(-0.28, -0.45, 0, 0.45), line(0, 0.45, 0.28, -0.45)],
  W: () => [
    line(-0.32, -0.45, -0.16, 0.45),
    line(-0.16, 0.45, 0, -0.1),
    line(0, -0.1, 0.16, 0.45),
    line(0.16, 0.45, 0.32, -0.45)
  ],
  X: () => [line(-0.26, -0.45, 0.26, 0.45), line(0.26, -0.45, -0.26, 0.45)],
  Y: () => [line(-0.26, -0.45, 0, 0.02), line(0.26, -0.45, 0, 0.02), line(0, 0.02, 0, 0.45)],
  Z: () => [line(-0.26, -0.45, 0.26, -0.45), line(0.26, -0.45, -0.26, 0.45), line(-0.26, 0.45, 0.26, 0.45)],

  a: () => [arc(0.0, 0.16, 0.24, 0.28, -35, -325, 44), line(0.21, -0.1, 0.21, 0.44)],
  b: () => [line(-0.2, -0.45, -0.2, 0.45), arc(-0.02, 0.17, 0.24, 0.28, -140, 140, 44)],
  c: () => [arc(0.04, 0.17, 0.24, 0.28, -45, -315, 42)],
  d: () => [arc(0.02, 0.17, 0.24, 0.28, -40, -320, 44), line(0.2, -0.45, 0.2, 0.45)],
  e: () => [poly(line(-0.22, 0.16, 0.24, 0.16), arc(0.01, 0.17, 0.23, 0.28, 0, -315, 48))],
  f: () => [poly(arc(0.1, -0.26, 0.16, 0.19, -20, -180), line(-0.06, -0.26, -0.06, 0.45)), line(-0.22, -0.04, 0.16, -0.04)],
  g: () => [
    arc(0.0, 0.1, 0.23, 0.25, -35, -325, 44),
    poly(line(0.21, -0.12, 0.21, 0.34), arc(-0.01, 0.34, 0.22, 0.2, 0, 165))
  ],
  h: () => [line(-0.2, -0.45, -0.2, 0.45), poly(arc(0.0, 0.12, 0.2, 0.23, -165, 0), line(0.2, 0.12, 0.2, 0.45))],
  i: () => [line(0, -0.1, 0, 0.45), arc(0, -0.32, 0.04, 0.04, 0, 360, 16)],
  j: () => [
    poly(line(0.08, -0.1, 0.08, 0.34), arc(-0.08, 0.34, 0.16, 0.18, 0, 165)),
    arc(0.08, -0.32, 0.04, 0.04, 0, 360, 16)
  ],
  k: () => [line(-0.2, -0.45, -0.2, 0.45), line(0.2, -0.1, -0.2, 0.2), line(-0.04, 0.08, 0.22, 0.45)],
  l: () => [line(0, -0.45, 0, 0.45)],
  m: () => [
    line(-0.3, -0.1, -0.3, 0.45),
    poly(arc(-0.15, 0.1, 0.15, 0.2, -170, 0), line(0, 0.1, 0, 0.45)),
    poly(arc(0.15, 0.1, 0.15, 0.2, -170, 0), line(0.3, 0.1, 0.3, 0.45))
  ],
  n: () => [line(-0.2, -0.1, -0.2, 0.45), poly(arc(0, 0.12, 0.2, 0.22, -165, 0), line(0.2, 0.12, 0.2, 0.45))],
  o: () => [arc(0, 0.17, 0.25, 0.28, -90, -450, 48)],
  p: () => [line(-0.2, -0.1, -0.2, 0.52), arc(-0.02, 0.14, 0.23, 0.25, -140, 140, 44)],
  q: () => [arc(0.02, 0.14, 0.23, 0.25, -40, -320, 44), line(0.2, -0.1, 0.2, 0.52)],
  r: () => [line(-0.16, -0.1, -0.16, 0.45), arc(0.04, 0.12, 0.2, 0.22, -165, -25, 28)],
  s: () => [poly(arc(0, 0.03, 0.18, 0.14, -35, -260, 28), arc(0, 0.31, 0.19, 0.14, -100, 145, 28))],
  t: () => [line(0, -0.38, 0, 0.45), line(-0.18, -0.1, 0.18, -0.1)],
  u: () => [poly(line(-0.2, -0.1, -0.2, 0.22), arc(0, 0.22, 0.2, 0.23, 180, 0)), line(0.2, -0.1, 0.2, 0.45)],
  v: () => [line(-0.22, -0.1, 0, 0.45), line(0, 0.45, 0.22, -0.1)],
  w: () => [
    line(-0.28, -0.1, -0.14, 0.45),
    line(-0.14, 0.45, 0, 0.05),
    line(0, 0.05, 0.14, 0.45),
    line(0.14, 0.45, 0.28, -0.1)
  ],
  x: () => [line(-0.2, -0.1, 0.2, 0.45), line(0.2, -0.1, -0.2, 0.45)],
  y: () => [line(-0.2, -0.1, 0, 0.32), line(0.22, -0.1, -0.14, 0.54)],
  z: () => [line(-0.2, -0.1, 0.2, -0.1), line(0.2, -0.1, -0.2, 0.45), line(-0.2, 0.45, 0.2, 0.45)]
};

// --- Application State ---
const state = {
  letter: 'A',
  stage: 'HUNT',
  width: 0,
  height: 0,
  scale: 300,
  centerX: 0,
  centerY: 0,
  tokens: [],
  nextCount: 1,
  alligator: {
    x: 0,
    y: 0,
    targetX: 0,
    targetY: 0,
    angle: 0,
    mouthOpen: 0,
    chompTimer: 0,
    targetToken: null
  },
  strokes: [],
  activeStrokeIdx: 0,
  strokeProgress: 0,
  strokeLengths: [],
  isPointerDown: false,
  confetti: [],
  flowers: [],
  idleTimer: 0,
  hintActive: false,
  hintTimer: 0,
  hintProgress: 0,
  autoAdvanceTimer: 0,
  autoAdvanceDuration: 3.2
};

// --- Populate Letter Selector ---
function populateSelector() {
  ALL_LETTERS.forEach((char) => {
    const opt = document.createElement('option');
    opt.value = char;
    opt.textContent = char === char.toUpperCase() ? `Capital ${char}` : `Small ${char}`;
    letterSelect.appendChild(opt);
  });
}

// --- Speech Synthesis ---
function speak(text) {
  if (!audioToggle.checked || !('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'en-US';
  utterance.rate = 1.05;
  utterance.pitch = 1.15;
  window.speechSynthesis.speak(utterance);
}

// --- Coordinate Mapping ---
function toScreen(normPt) {
  return {
    x: state.centerX + normPt.x * state.scale,
    y: state.centerY + normPt.y * state.scale
  };
}

function buildScreenStrokes(letter) {
  const rawStrokes = LETTER_STROKES[letter]();
  state.strokes = rawStrokes.map((stroke) => stroke.map(toScreen));
  state.strokeLengths = state.strokes.map((pts) => {
    const cum = [0];
    for (let i = 1; i < pts.length; i++) {
      const dx = pts[i].x - pts[i - 1].x;
      const dy = pts[i].y - pts[i - 1].y;
      cum.push(cum[i - 1] + Math.hypot(dx, dy));
    }
    return cum;
  });
}

function getTenLetterSlots() {
  const allSegments = [];
  let totalLen = 0;

  state.strokes.forEach((pts) => {
    for (let i = 1; i < pts.length; i++) {
      const len = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
      if (len > 0.001) {
        allSegments.push({ p1: pts[i - 1], p2: pts[i], start: totalLen, len });
        totalLen += len;
      }
    }
  });

  const slots = [];
  for (let k = 0; k < 10; k++) {
    const targetDist = (k / 9) * totalLen;
    const seg =
      allSegments.find((s) => targetDist >= s.start && targetDist <= s.start + s.len) ||
      allSegments[allSegments.length - 1];
    const t = seg.len > 0 ? Math.min(1, Math.max(0, (targetDist - seg.start) / seg.len)) : 0;
    slots.push({
      x: seg.p1.x + (seg.p2.x - seg.p1.x) * t,
      y: seg.p1.y + (seg.p2.y - seg.p1.y) * t
    });
  }
  return slots;
}

// --- Initialize / Reset Game ---
function initGame() {
  resizeCanvas();
  state.stage = 'HUNT';
  state.nextCount = 1;
  state.activeStrokeIdx = 0;
  state.strokeProgress = 0;
  state.isPointerDown = false;
  state.confetti = [];
  state.idleTimer = 0;
  state.hintActive = false;
  state.hintTimer = 0;
  state.autoAdvanceTimer = 0;

  const caseLabel = state.letter === state.letter.toUpperCase() ? 'Capital' : 'Small';
  instructionText.textContent = `Stage 1: Tap the numbered items in order (1 to 10) to build ${caseLabel} "${state.letter}"!`;

  buildScreenStrokes(state.letter);
  const letterSlots = getTenLetterSlots();

  state.alligator.x = state.width * 0.14;
  state.alligator.y = state.height * 0.82;
  state.alligator.targetX = state.alligator.x;
  state.alligator.targetY = state.alligator.y;
  state.alligator.angle = 0;
  state.alligator.mouthOpen = 0;
  state.alligator.chompTimer = 0;
  state.alligator.targetToken = null;

  const tokenRadius = Math.max(24, Math.min(34, state.scale * 0.085));
  const placed = [];
  const colors = [
    '#FF595E', '#FF924C', '#FFCA3A', '#8AC926', '#1982C4',
    '#6A4C93', '#FF6B6B', '#F77F00', '#06D6A0', '#EF476F'
  ];

  state.tokens = [];
  for (let i = 1; i <= 10; i++) {
    let x, y;
    let attempts = 0;
    do {
      x = tokenRadius * 1.6 + Math.random() * Math.max(40, state.width - tokenRadius * 3.2);
      y = tokenRadius * 1.6 + Math.random() * Math.max(40, state.height - tokenRadius * 3.2);
      attempts++;
    } while (
      attempts < 150 &&
      (placed.some((p) => Math.hypot(p.x - x, p.y - y) < tokenRadius * 2.5) ||
        Math.hypot(x - state.alligator.x, y - state.alligator.y) < tokenRadius * 3.2)
    );

    placed.push({ x, y });
    state.tokens.push({
      num: i,
      x,
      y,
      homeX: letterSlots[i - 1].x,
      homeY: letterSlots[i - 1].y,
      radius: tokenRadius,
      color: colors[(i - 1) % colors.length],
      status: 'SCATTERED',
      pulsePhase: Math.random() * Math.PI * 2
    });
  }

  state.flowers = Array.from({ length: 28 }, () => ({
    x: Math.random() * state.width,
    y: Math.random() * state.height,
    size: 4 + Math.random() * 5,
    color: ['#fff9c4', '#ffffff', '#ffecb3', '#f8bbd0'][Math.floor(Math.random() * 4)]
  }));
}

function advanceToNextLetter() {
  const currentIndex = ALL_LETTERS.indexOf(state.letter);
  const nextIndex = (currentIndex + 1) % ALL_LETTERS.length;
  state.letter = ALL_LETTERS[nextIndex];
  letterSelect.value = state.letter;
  initGame();
}

function triggerHint(withAudio = true) {
  if (state.stage === 'CELEBRATE') return;
  state.hintActive = true;
  state.hintTimer = 2.6;
  state.hintProgress = 0;
  state.idleTimer = 0;

  if (withAudio) {
    sfx.playHintChime();
    if (state.stage === 'HUNT') {
      speak(`Tap number ${state.nextCount}`);
    } else if (state.stage === 'TRACE') {
      speak(`Start at number ${state.activeStrokeIdx + 1} and follow the guide`);
    }
  }
}

function resizeCanvas() {
  const rect = canvas.parentElement.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const w = Math.max(300, rect.width || window.innerWidth);
  const h = Math.max(300, rect.height || window.innerHeight - 60);

  canvas.width = w * dpr;
  canvas.height = h * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  state.width = w;
  state.height = h;
  state.centerX = w * 0.5;
  state.centerY = h * 0.5;
  state.scale = Math.min(w, h) * 0.72;
}

// --- Continuous Segment Distance & Progress Evaluation ---
function pointToSegmentProjection(px, py, ax, ay, bx, by) {
  const abx = bx - ax;
  const aby = by - ay;
  const abLenSq = abx * abx + aby * aby;
  if (abLenSq === 0) {
    return { dist: Math.hypot(px - ax, py - ay), t: 0, projX: ax, projY: ay };
  }
  let t = ((px - ax) * abx + (py - ay) * aby) / abLenSq;
  t = Math.max(0, Math.min(1, t));
  const projX = ax + t * abx;
  const projY = ay + t * aby;
  return {
    dist: Math.hypot(px - projX, py - projY),
    t,
    projX,
    projY
  };
}

function evaluateTracePointer(px, py) {
  if (state.stage !== 'TRACE') return;
  const stroke = state.strokes[state.activeStrokeIdx];
  const cumLengths = state.strokeLengths[state.activeStrokeIdx];
  if (!stroke || !cumLengths) return;

  const totalStrokeLen = cumLengths[cumLengths.length - 1];
  const hitTolerance = Math.max(36, state.scale * 0.13);
  const maxStepAdvance = Math.max(75, totalStrokeLen * 0.35);

  let bestCandidateProgress = -1;
  let bestDist = Infinity;

  for (let i = 1; i < stroke.length; i++) {
    const segStartDist = cumLengths[i - 1];
    const segLen = cumLengths[i] - segStartDist;
    const proj = pointToSegmentProjection(px, py, stroke[i - 1].x, stroke[i - 1].y, stroke[i].x, stroke[i].y);

    if (proj.dist <= hitTolerance) {
      const candidateProgress = segStartDist + proj.t * segLen;
      if (
        candidateProgress >= state.strokeProgress - 15 &&
        candidateProgress <= state.strokeProgress + maxStepAdvance
      ) {
        if (proj.dist < bestDist) {
          bestDist = proj.dist;
          bestCandidateProgress = candidateProgress;
        }
      }
    }
  }

  if (bestCandidateProgress > state.strokeProgress) {
    state.strokeProgress = bestCandidateProgress;
    state.idleTimer = 0;
    state.hintActive = false;

    const pos = getPointAtArcLength(stroke, cumLengths, state.strokeProgress);
    const dx = pos.x - state.alligator.x;
    const dy = pos.y - state.alligator.y;
    if (Math.hypot(dx, dy) > 1) {
      state.alligator.angle = Math.atan2(dy, dx);
    }
    state.alligator.x = pos.x;
    state.alligator.y = pos.y;
    state.alligator.mouthOpen = 0.45;

    if (state.strokeProgress >= totalStrokeLen * 0.96) {
      state.strokeProgress = totalStrokeLen;
      advanceStroke();
    }
  }
}

function getPointAtArcLength(stroke, cumLengths, targetLen) {
  const total = cumLengths[cumLengths.length - 1];
  const clamped = Math.max(0, Math.min(total, targetLen));
  for (let i = 1; i < cumLengths.length; i++) {
    if (clamped <= cumLengths[i]) {
      const segLen = cumLengths[i] - cumLengths[i - 1];
      const t = segLen > 0 ? (clamped - cumLengths[i - 1]) / segLen : 0;
      return {
        x: stroke[i - 1].x + (stroke[i].x - stroke[i - 1].x) * t,
        y: stroke[i - 1].y + (stroke[i].y - stroke[i - 1].y) * t
      };
    }
  }
  return stroke[stroke.length - 1];
}

function advanceStroke() {
  state.activeStrokeIdx++;
  state.strokeProgress = 0;
  state.idleTimer = 0;
  state.hintActive = false;

  if (state.activeStrokeIdx >= state.strokes.length) {
    triggerCelebration();
  } else {
    sfx.playStrokeComplete(state.activeStrokeIdx);
    const nextStart = state.strokes[state.activeStrokeIdx][0];
    state.alligator.targetX = nextStart.x;
    state.alligator.targetY = nextStart.y;
    instructionText.textContent = `Stage 2: Great! Now trace stroke ${state.activeStrokeIdx + 1} of ${state.strokes.length}!`;
  }
}

function triggerCelebration() {
  state.stage = 'CELEBRATE';
  state.alligator.mouthOpen = 0.7;
  state.autoAdvanceTimer = state.autoAdvanceDuration;

  sfx.playFanfare();
  const caseLabel = state.letter === state.letter.toUpperCase() ? 'Capital' : 'Small';
  instructionText.textContent = `Awesome job! You traced ${caseLabel} ${state.letter}!`;
  speak(`Awesome job! You traced ${caseLabel} ${state.letter}!`);

  const confettiColors = ['#FF595E', '#FFCA3A', '#8AC926', '#1982C4', '#6A4C93', '#FFFFFF'];
  for (let i = 0; i < 140; i++) {
    state.confetti.push({
      x: state.centerX + (Math.random() - 0.5) * 120,
      y: state.centerY + (Math.random() - 0.5) * 80,
      vx: (Math.random() - 0.5) * 14,
      vy: -6 - Math.random() * 10,
      size: 6 + Math.random() * 7,
      color: confettiColors[i % confettiColors.length],
      rotation: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 0.25
    });
  }
}

// --- Pointer Input Handlers ---
function getPointerPos(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: e.clientX - rect.left,
    y: e.clientY - rect.top
  };
}

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  sfx.ensureContext();
  if (canvas.setPointerCapture) {
    canvas.setPointerCapture(e.pointerId);
  }
  state.isPointerDown = true;
  state.idleTimer = 0;
  const pos = getPointerPos(e);

  if (state.stage === 'HUNT') {
    handleHuntTap(pos.x, pos.y);
  } else if (state.stage === 'TRACE') {
    evaluateTracePointer(pos.x, pos.y);
  }
});

canvas.addEventListener('pointermove', (e) => {
  if (!state.isPointerDown) return;
  e.preventDefault();
  const pos = getPointerPos(e);
  if (state.stage === 'TRACE') {
    evaluateTracePointer(pos.x, pos.y);
  }
});

canvas.addEventListener('pointerup', (e) => {
  state.isPointerDown = false;
  state.alligator.mouthOpen = 0;
  if (canvas.hasPointerCapture && canvas.hasPointerCapture(e.pointerId)) {
    canvas.releasePointerCapture(e.pointerId);
  }
});

canvas.addEventListener('pointercancel', () => {
  state.isPointerDown = false;
  state.alligator.mouthOpen = 0;
});

function handleHuntTap(px, py) {
  const expectedToken = state.tokens.find((t) => t.num === state.nextCount && t.status === 'SCATTERED');
  if (!expectedToken) return;

  const dist = Math.hypot(px - expectedToken.x, py - expectedToken.y);
  if (dist <= expectedToken.radius * 1.35) {
    expectedToken.status = 'TARGETED';
    state.alligator.targetToken = expectedToken;
    state.alligator.targetX = expectedToken.x;
    state.alligator.targetY = expectedToken.y;
    state.nextCount++;
    state.hintActive = false;
  } else {
    const tappedOther = state.tokens.find(
      (t) => t.status === 'SCATTERED' && Math.hypot(px - t.x, py - t.y) <= t.radius * 1.2
    );
    if (tappedOther) {
      sfx.playNudge();
      speak(`Find number ${state.nextCount}`);
    }
  }
}

// --- Update Loop ---
function update(dt) {
  const gator = state.alligator;

  if (!state.isPointerDown && state.stage !== 'CELEBRATE' && !gator.targetToken) {
    state.idleTimer += dt;
    if (state.idleTimer > 5.5 && !state.hintActive) {
      triggerHint(false);
    }
  }

  if (state.hintActive) {
    state.hintTimer -= dt;
    state.hintProgress = (state.hintProgress + dt * 0.65) % 1;
    if (state.hintTimer <= 0) {
      state.hintActive = false;
    }
  }

  state.tokens.forEach((tok) => {
    tok.pulsePhase += dt * 4;
    if (tok.status === 'FLYING') {
      const dx = tok.homeX - tok.x;
      const dy = tok.homeY - tok.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 4) {
        tok.x = tok.homeX;
        tok.y = tok.homeY;
        tok.status = 'PLACED';
        checkAllTokensPlaced();
      } else {
        tok.x += dx * Math.min(1, dt * 7.5);
        tok.y += dy * Math.min(1, dt * 7.5);
      }
    }
  });

  if (state.stage === 'HUNT' && gator.targetToken) {
    const tok = gator.targetToken;
    const dx = tok.x - gator.x;
    const dy = tok.y - gator.y;
    const dist = Math.hypot(dx, dy);

    if (dist > 14) {
      gator.angle = Math.atan2(dy, dx);
      const speed = 620;
      gator.x += (dx / dist) * Math.min(dist, speed * dt);
      gator.y += (dy / dist) * Math.min(dist, speed * dt);
      gator.mouthOpen = dist < 110 ? 0.85 : 0.25;
    } else {
      gator.chompTimer = 0.28;
      gator.mouthOpen = 0;
      sfx.playChomp();
      speak(String(tok.num));
      tok.status = 'FLYING';
      gator.targetToken = null;
    }
  } else if (state.stage === 'TRACE' && !state.isPointerDown) {
    const startPt = state.strokes[state.activeStrokeIdx]?.[0];
    if (startPt && state.strokeProgress === 0) {
      const dx = startPt.x - gator.x;
      const dy = startPt.y - gator.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 3) {
        gator.angle = Math.atan2(dy, dx);
        gator.x += dx * Math.min(1, dt * 6);
        gator.y += dy * Math.min(1, dt * 6);
      }
    }
  }

  if (gator.chompTimer > 0) {
    gator.chompTimer -= dt;
  }

  if (state.stage === 'CELEBRATE') {
    state.confetti.forEach((c) => {
      c.x += c.vx;
      c.y += c.vy;
      c.vy += 0.32;
      c.rotation += c.vRot;
    });

    if (autoAdvanceToggle.checked) {
      state.autoAdvanceTimer -= dt;
      if (state.autoAdvanceTimer <= 0) {
        advanceToNextLetter();
      }
    }
  }
}

function checkAllTokensPlaced() {
  const allPlaced = state.tokens.every((t) => t.status === 'PLACED');
  if (allPlaced && state.stage === 'HUNT') {
    state.stage = 'TRACE';
    state.activeStrokeIdx = 0;
    state.strokeProgress = 0;
    state.idleTimer = 0;
    state.hintActive = false;

    const firstPt = state.strokes[0][0];
    state.alligator.targetX = firstPt.x;
    state.alligator.targetY = firstPt.y;

    sfx.playStrokeComplete(0);
    const caseLabel = state.letter === state.letter.toUpperCase() ? 'Capital' : 'Small';
    instructionText.textContent = `Stage 2: Trace ${caseLabel} "${state.letter}" starting at number 1!`;
    speak(`Great! Now trace ${caseLabel} ${state.letter}`);
  }
}

// --- Rendering ---
function drawMeadow() {
  const grad = ctx.createLinearGradient(0, 0, 0, state.height);
  grad.addColorStop(0, '#68b948');
  grad.addColorStop(1, '#4c9a2a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, state.width, state.height);

  state.flowers.forEach((f) => {
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.size, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fbc02d';
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.size * 0.4, 0, Math.PI * 2);
    ctx.fill();
  });
}

function drawTokens() {
  state.tokens.forEach((tok) => {
    const isNext = state.stage === 'HUNT' && tok.num === state.nextCount && tok.status === 'SCATTERED';
    const scaleBoost = isNext ? 1 + Math.sin(tok.pulsePhase) * 0.08 : 1;
    const r = tok.radius * (tok.status === 'PLACED' ? 0.72 : scaleBoost);

    ctx.save();
    ctx.translate(tok.x, tok.y);

    if (isNext) {
      ctx.beginPath();
      ctx.arc(0, 0, r + 7, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 3.5;
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = tok.color;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${Math.round(r * 1.1)}px 'Segoe UI', sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(tok.num), 0, 2);

    ctx.restore();
  });
}

function drawStrokeGuides() {
  if (state.stage !== 'TRACE' && state.stage !== 'CELEBRATE') return;

  const trackWidth = Math.max(26, state.scale * 0.095);

  state.strokes.forEach((pts) => {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = trackWidth;
    ctx.stroke();

    ctx.setLineDash([10, 10]);
    ctx.strokeStyle = 'rgba(30, 63, 26, 0.5)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  });

  state.strokes.forEach((pts, sIdx) => {
    if (sIdx < state.activeStrokeIdx || state.stage === 'CELEBRATE') {
      drawTrailPolyline(pts, trackWidth * 0.78);
    } else if (sIdx === state.activeStrokeIdx && state.strokeProgress > 0) {
      const partialPts = getPartialPolyline(pts, state.strokeLengths[sIdx], state.strokeProgress);
      drawTrailPolyline(partialPts, trackWidth * 0.78);
    }
  });

  state.strokes.forEach((pts, sIdx) => {
    const start = pts[0];
    const isCompleted = sIdx < state.activeStrokeIdx || state.stage === 'CELEBRATE';
    const isCurrent = sIdx === state.activeStrokeIdx && state.stage === 'TRACE';

    if (isCurrent && pts.length > 2) {
      const p1 = pts[0];
      const p2 = pts[Math.min(3, pts.length - 1)];
      const ang = Math.atan2(p2.y - p1.y, p2.x - p1.x);
      ctx.save();
      ctx.translate(p1.x + Math.cos(ang) * 34, p1.y + Math.sin(ang) * 34);
      ctx.rotate(ang);
      ctx.fillStyle = '#ffeb3b';
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.lineTo(-8, -7);
      ctx.lineTo(-8, 7);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    ctx.beginPath();
    ctx.arc(start.x, start.y, 17, 0, Math.PI * 2);
    ctx.fillStyle = isCompleted ? '#00e676' : isCurrent ? '#ff9800' : '#37474f';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(sIdx + 1), start.x, start.y + 1);
    ctx.restore();
  });
}

function drawHintOverlay() {
  if (!state.hintActive) return;

  if (state.stage === 'HUNT') {
    const target = state.tokens.find((t) => t.num === state.nextCount && t.status === 'SCATTERED');
    if (!target) return;

    const rippleRadius = target.radius + 10 + state.hintProgress * 32;
    const alpha = 1 - state.hintProgress;

    ctx.save();
    ctx.beginPath();
    ctx.arc(target.x, target.y, rippleRadius, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(41, 182, 246, ${alpha})`;
    ctx.lineWidth = 5;
    ctx.stroke();

    const bounce = Math.sin(state.hintProgress * Math.PI * 2) * 8;
    drawPointerHand(target.x + 12, target.y + 18 + bounce);
    ctx.restore();
  } else if (state.stage === 'TRACE') {
    const stroke = state.strokes[state.activeStrokeIdx];
    const cumLengths = state.strokeLengths[state.activeStrokeIdx];
    if (!stroke || !cumLengths) return;

    const totalLen = cumLengths[cumLengths.length - 1];
    const startLen = state.strokeProgress;
    const demoLen = startLen + (totalLen - startLen) * state.hintProgress;
    const ghostPos = getPointAtArcLength(stroke, cumLengths, demoLen);

    ctx.save();
    ctx.beginPath();
    ctx.arc(ghostPos.x, ghostPos.y, 18, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(41, 182, 246, 0.75)';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    drawPointerHand(ghostPos.x + 8, ghostPos.y + 14);
    ctx.restore();
  }
}

function drawPointerHand(x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#1e3f1a';
  ctx.lineWidth = 2.5;

  ctx.beginPath();
  drawRoundedRect(ctx, -5, -14, 10, 22, 5);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  drawRoundedRect(ctx, -11, -2, 22, 18, 8);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawAutoAdvanceIndicator() {
  if (state.stage !== 'CELEBRATE' || !autoAdvanceToggle.checked) return;

  const progress = Math.max(0, state.autoAdvanceTimer / state.autoAdvanceDuration);
  const cx = state.width - 54;
  const cy = state.height - 54;
  const radius = 26;

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(30, 63, 26, 0.85)';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy, radius - 4, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
  ctx.strokeStyle = '#ffca3a';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('NEXT', cx, cy + 1);
  ctx.restore();
}

function drawTrailPolyline(pts, width) {
  if (pts.length < 2) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.strokeStyle = '#ffeb3b';
  ctx.lineWidth = width;
  ctx.shadowColor = 'rgba(255, 235, 59, 0.8)';
  ctx.shadowBlur = 12;
  ctx.stroke();
  ctx.restore();
}

function getPartialPolyline(pts, cumLengths, targetLen) {
  const result = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    if (cumLengths[i] <= targetLen) {
      result.push(pts[i]);
    } else {
      const segLen = cumLengths[i] - cumLengths[i - 1];
      const t = segLen > 0 ? (targetLen - cumLengths[i - 1]) / segLen : 0;
      result.push({
        x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * t,
        y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * t
      });
      break;
    }
  }
  return result;
}

function drawAlligator() {
  const { x, y, angle, mouthOpen } = state.alligator;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // Tail
  ctx.fillStyle = '#1b5e20';
  ctx.beginPath();
  ctx.moveTo(-22, 0);
  ctx.lineTo(-52, -10);
  ctx.lineTo(-46, 0);
  ctx.lineTo(-52, 10);
  ctx.closePath();
  ctx.fill();

  // Body
  ctx.fillStyle = '#2e7d32';
  ctx.beginPath();
  ctx.ellipse(-6, 0, 24, 16, 0, 0, Math.PI * 2);
  ctx.fill();

  // Back ridges
  ctx.fillStyle = '#1b5e20';
  for (let rx = -20; rx <= 2; rx += 8) {
    ctx.beginPath();
    ctx.arc(rx, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Lower jaw
  const jawAngle = mouthOpen * 0.45;
  ctx.save();
  ctx.rotate(jawAngle);
  ctx.fillStyle = '#4caf50';
  ctx.beginPath();
  drawRoundedRect(ctx, 8, -2, 28, 12, 6);
  ctx.fill();
  ctx.restore();

  // Upper snout
  ctx.save();
  ctx.rotate(-jawAngle);
  ctx.fillStyle = '#388e3c';
  ctx.beginPath();
  drawRoundedRect(ctx, 8, -11, 30, 13, 6);
  ctx.fill();

  // Teeth
  ctx.fillStyle = '#ffffff';
  for (let tx = 14; tx <= 32; tx += 6) {
    ctx.beginPath();
    ctx.moveTo(tx, 2);
    ctx.lineTo(tx + 2.5, 6);
    ctx.lineTo(tx + 5, 2);
    ctx.fill();
  }
  ctx.restore();

  // Eyes
  [-7, 7].forEach((ey) => {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(8, ey, 5.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#111111';
    ctx.beginPath();
    ctx.arc(9.5, ey, 2.5, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.restore();
}

function drawConfetti() {
  if (state.stage !== 'CELEBRATE') return;
  state.confetti.forEach((c) => {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rotation);
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.size / 2, -c.size / 2, c.size, c.size * 0.6);
    ctx.restore();
  });
}

// --- Main Animation Loop ---
let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  update(dt);

  ctx.clearRect(0, 0, state.width, state.height);
  drawMeadow();
  drawTokens();
  drawStrokeGuides();
  drawAlligator();
  drawHintOverlay();
  drawConfetti();
  drawAutoAdvanceIndicator();

  requestAnimationFrame(loop);
}

// --- Event Listeners ---
letterSelect.addEventListener('change', (e) => {
  state.letter = e.target.value;
  initGame();
});

hintBtn.addEventListener('click', () => {
  sfx.ensureContext();
  triggerHint(true);
});

resetBtn.addEventListener('click', () => {
  sfx.ensureContext();
  initGame();
});

audioToggle.addEventListener('change', () => {
  if (!audioToggle.checked && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  } else {
    sfx.ensureContext();
  }
});

window.addEventListener('resize', () => {
  initGame();
});

// Boot
populateSelector();
initGame();
requestAnimationFrame(loop);

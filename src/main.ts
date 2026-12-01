import './style.css';
import { RetroAudio } from './audio';
import { SnakeEngine } from './engine';
import { ICONS } from './icons';
import { SnakeRenderer } from './renderer';
import { loadPersistedData, savePersistedData } from './storage';
import type { Direction, TouchControlsMode } from './types';

function mustGetEl<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing required element #${id}`);
  return el as T;
}

// Mount SVG icons (zero emojis)
mustGetEl('brand-icon').innerHTML = ICONS.snake;
mustGetEl('trophy-icon').innerHTML = ICONS.trophy;
mustGetEl('combo-icon').innerHTML = ICONS.zap;
mustGetEl('speed-icon').innerHTML = ICONS.zap;
mustGetEl('ready-icon').innerHTML = ICONS.keyboard;
mustGetEl('paused-modal-icon').innerHTML = ICONS.pause;
mustGetEl('resume-btn-icon').innerHTML = ICONS.play;
mustGetEl('restart-paused-icon').innerHTML = ICONS.restart;
mustGetEl('sparkles-icon').innerHTML = ICONS.sparkles;
mustGetEl('play-again-icon').innerHTML = ICONS.restart;

const btnDpad = mustGetEl<HTMLButtonElement>('btn-dpad');
const btnMute = mustGetEl<HTMLButtonElement>('btn-mute');
const btnPause = mustGetEl<HTMLButtonElement>('btn-pause');
const btnResume = mustGetEl<HTMLButtonElement>('btn-resume');
const btnRestartPaused = mustGetEl<HTMLButtonElement>('btn-restart-paused');
const btnPlayAgain = mustGetEl<HTMLButtonElement>('btn-play-again');

btnDpad.innerHTML = `<span class="w-4 h-4 block">${ICONS.gamepad}</span>`;

const hudScore = mustGetEl('hud-score');
const hudHighScore = mustGetEl('hud-high-score');
const hudSpeed = mustGetEl('hud-speed');
const comboPill = mustGetEl('combo-pill');
const comboText = mustGetEl('combo-text');

const overlayReady = mustGetEl('overlay-ready');
const overlayPaused = mustGetEl('overlay-paused');
const overlayGameOver = mustGetEl('overlay-gameover');
const newHighScoreBadge = mustGetEl('new-highscore-badge');
const gameoverGames = mustGetEl('gameover-games');
const gameoverScore = mustGetEl('gameover-score');
const gameoverBest = mustGetEl('gameover-best');

const stageContainer = mustGetEl('stage-container');
const canvas = mustGetEl<HTMLCanvasElement>('game-canvas');
const dpadContainer = mustGetEl('dpad-container');

// D-pad button icons
const dpadIconMap: Record<Direction, string> = {
  UP: ICONS.chevronUp,
  DOWN: ICONS.chevronDown,
  LEFT: ICONS.chevronLeft,
  RIGHT: ICONS.chevronRight,
};

document.querySelectorAll<HTMLButtonElement>('.dpad-btn').forEach((btn) => {
  const dir = btn.dataset.dir as Direction | undefined;
  if (dir && dpadIconMap[dir]) {
    btn.innerHTML = `<span class="w-6 h-6 block">${dpadIconMap[dir]}</span>`;
  }
});

// Load persistence
const persisted = loadPersistedData();
const engine = new SnakeEngine({}, persisted.highScore);
const audio = new RetroAudio(persisted.settings.muted);
const renderer = new SnakeRenderer(canvas, engine.config.gridCols, engine.config.gridRows);

function updateMuteButton(): void {
  const muted = audio.isMuted();
  btnMute.innerHTML = `<span class="w-4 h-4 block">${muted ? ICONS.volumeOff : ICONS.volumeOn}</span>`;
  btnMute.setAttribute('aria-pressed', String(muted));
}

function updatePauseButton(): void {
  const isPaused = engine.getStatus() === 'PAUSED';
  btnPause.innerHTML = `<span class="w-4 h-4 block">${isPaused ? ICONS.play : ICONS.pause}</span>`;
}

function isCoarsePointerDevice(): boolean {
  return window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
}

function updateDpadVisibility(): void {
  const mode: TouchControlsMode = persisted.settings.showTouchControls;
  const visible = mode === 'on' || (mode === 'auto' && isCoarsePointerDevice());
  dpadContainer.classList.toggle('hidden', !visible);
  btnDpad.classList.toggle('border-emerald-500/60', visible);
  btnDpad.classList.toggle('text-emerald-400', visible);
}

function syncUI(nowMs: number): void {
  const snap = engine.getSnapshot();
  hudScore.textContent = String(snap.score);
  hudHighScore.textContent = String(Math.max(persisted.highScore, snap.score));
  hudSpeed.textContent = String(snap.speedLevel + 1);

  const showCombo = snap.status === 'PLAYING' && snap.comboMultiplier > 1 && nowMs < snap.comboExpiresAt;
  comboPill.classList.toggle('hidden', !showCombo);
  comboPill.classList.toggle('flex', showCombo);
  if (showCombo) {
    comboText.textContent = `${snap.comboMultiplier}x`;
  }

  overlayReady.classList.toggle('hidden', snap.status !== 'READY');
  overlayPaused.classList.toggle('hidden', snap.status !== 'PAUSED');
  overlayPaused.classList.toggle('flex', snap.status === 'PAUSED');
  overlayGameOver.classList.toggle('hidden', snap.status !== 'GAME_OVER');
  overlayGameOver.classList.toggle('flex', snap.status === 'GAME_OVER');

  if (snap.status === 'GAME_OVER') {
    gameoverScore.textContent = String(snap.score);
    gameoverBest.textContent = String(persisted.highScore);
    gameoverGames.textContent = String(persisted.gamesPlayed);
    newHighScoreBadge.classList.toggle('hidden', !snap.isNewHighScore);
    newHighScoreBadge.classList.toggle('inline-flex', snap.isNewHighScore);
  }

  updatePauseButton();
}

function handleGameOver(): void {
  const snap = engine.getSnapshot();
  persisted.gamesPlayed += 1;
  if (snap.score > persisted.highScore) {
    persisted.highScore = snap.score;
  }
  savePersistedData(persisted);
  renderer.triggerShake(260, 7);
  audio.playGameOver();
}

function restartGame(): void {
  renderer.clearEffects();
  engine.reset(persisted.highScore);
  accumulator = 0;
  syncUI(performance.now());
}

function sendDirection(dir: Direction): void {
  const accepted = engine.enqueueDirection(dir);
  if (accepted) {
    syncUI(performance.now());
  }
}

// Resize handling
function handleResize(): void {
  const rect = stageContainer.getBoundingClientRect();
  renderer.resize(rect.width, rect.height);
}

const resizeObserver = new ResizeObserver(() => handleResize());
resizeObserver.observe(stageContainer);
handleResize();

// Keyboard Controls
const KEY_TO_DIR: Record<string, Direction> = {
  ArrowUp: 'UP',
  KeyW: 'UP',
  ArrowDown: 'DOWN',
  KeyS: 'DOWN',
  ArrowLeft: 'LEFT',
  KeyA: 'LEFT',
  ArrowRight: 'RIGHT',
  KeyD: 'RIGHT',
};

window.addEventListener('keydown', (e) => {
  const dir = KEY_TO_DIR[e.code];
  if (dir) {
    e.preventDefault();
    sendDirection(dir);
    return;
  }

  if (e.code === 'KeyP' || e.code === 'Escape') {
    e.preventDefault();
    const status = engine.getStatus();
    if (status === 'PLAYING' || status === 'PAUSED') {
      engine.togglePause();
      syncUI(performance.now());
    }
    return;
  }

  if (e.code === 'KeyM') {
    e.preventDefault();
    persisted.settings.muted = !audio.isMuted();
    audio.setMuted(persisted.settings.muted);
    savePersistedData(persisted);
    updateMuteButton();
    return;
  }

  if ((e.code === 'Space' || e.code === 'Enter') && engine.getStatus() === 'GAME_OVER') {
    e.preventDefault();
    restartGame();
  }
});

// Pause on tab switch / visibility change
document.addEventListener('visibilitychange', () => {
  if (document.hidden && engine.pauseIfPlaying()) {
    syncUI(performance.now());
  }
});

// Button Controls
btnMute.addEventListener('click', () => {
  persisted.settings.muted = !audio.isMuted();
  audio.setMuted(persisted.settings.muted);
  savePersistedData(persisted);
  updateMuteButton();
});

btnPause.addEventListener('click', () => {
  const status = engine.getStatus();
  if (status === 'PLAYING' || status === 'PAUSED') {
    engine.togglePause();
    syncUI(performance.now());
  }
});

btnResume.addEventListener('click', () => {
  if (engine.getStatus() === 'PAUSED') {
    engine.togglePause();
    syncUI(performance.now());
  }
});

btnRestartPaused.addEventListener('click', restartGame);
btnPlayAgain.addEventListener('click', restartGame);

btnDpad.addEventListener('click', () => {
  const currentlyVisible = !dpadContainer.classList.contains('hidden');
  persisted.settings.showTouchControls = currentlyVisible ? 'off' : 'on';
  savePersistedData(persisted);
  updateDpadVisibility();
});

// D-Pad pointer events (instant response on pointerdown)
document.querySelectorAll<HTMLButtonElement>('.dpad-btn').forEach((btn) => {
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const dir = btn.dataset.dir as Direction | undefined;
    if (dir) {
      sendDirection(dir);
    }
  });
});

// Touch / Pointer Swipe Controls on stage
let swipeStartX = 0;
let swipeStartY = 0;
let swipeActive = false;
const SWIPE_THRESHOLD_PX = 22;

stageContainer.addEventListener(
  'touchstart',
  (e) => {
    if (engine.getStatus() === 'GAME_OVER' || engine.getStatus() === 'PAUSED') {
      return;
    }
    if (e.touches.length > 0) {
      swipeStartX = e.touches[0].clientX;
      swipeStartY = e.touches[0].clientY;
      swipeActive = true;
    }
  },
  { passive: true }
);

stageContainer.addEventListener(
  'touchmove',
  (e) => {
    if (!swipeActive || e.touches.length === 0) return;
    const dx = e.touches[0].clientX - swipeStartX;
    const dy = e.touches[0].clientY - swipeStartY;

    if (Math.abs(dx) < SWIPE_THRESHOLD_PX && Math.abs(dy) < SWIPE_THRESHOLD_PX) {
      return;
    }

    if (Math.abs(dx) > Math.abs(dy)) {
      sendDirection(dx > 0 ? 'RIGHT' : 'LEFT');
    } else {
      sendDirection(dy > 0 ? 'DOWN' : 'UP');
    }

    // Reset anchor so continuous swiping without lifting finger works smoothly
    swipeStartX = e.touches[0].clientX;
    swipeStartY = e.touches[0].clientY;
  },
  { passive: true }
);

stageContainer.addEventListener('touchend', () => {
  swipeActive = false;
});

// One-tap restart on Game Over overlay background
overlayGameOver.addEventListener('click', (e) => {
  if (e.target === overlayGameOver) {
    restartGame();
  }
});

// Initial UI setup
updateMuteButton();
updateDpadVisibility();
syncUI(performance.now());

// Fixed-timestep 60fps loop
let lastTime = performance.now();
let accumulator = 0;

function gameLoop(timestamp: number): void {
  const rawDelta = timestamp - lastTime;
  lastTime = timestamp;
  // Cap deltaTime to avoid huge catch-up jumps after tab switch
  const deltaTime = Math.min(rawDelta, 100);

  if (engine.getStatus() === 'PLAYING') {
    engine.updateTimers(timestamp);
    accumulator += deltaTime;

    while (accumulator >= engine.getCurrentTickMs() && engine.getStatus() === 'PLAYING') {
      const tickMs = engine.getCurrentTickMs();
      const events = engine.step(timestamp);
      accumulator -= tickMs;

      if (events.turned) {
        audio.playTurn();
      }
      if (events.ateFood && events.foodPos) {
        renderer.spawnBurst(events.foodPos, '#F43F5E', 14);
        audio.playEat(engine.getSnapshot().comboMultiplier);
      }
      if (events.ateBonus && events.bonusPos) {
        renderer.spawnBurst(events.bonusPos, '#FBBF24', 20);
        audio.playBonus();
      }
      if (events.leveledUp) {
        audio.playLevelUp();
      }
      if (events.gameOver) {
        handleGameOver();
        accumulator = 0;
        break;
      }
    }

    syncUI(timestamp);
  }

  const alpha =
    engine.getStatus() === 'PLAYING' ? accumulator / engine.getCurrentTickMs() : 1;
  renderer.render(engine.getSnapshot(), alpha, deltaTime, timestamp);
  requestAnimationFrame(gameLoop);
}

requestAnimationFrame(gameLoop);

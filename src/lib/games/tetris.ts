import { editingField } from "@/lib/utils/keyboard";

const tetrominos = {
  I: { shape: [[1, 1, 1, 1]], color: "bg-cyan-500" },
  O: {
    shape: [
      [1, 1],
      [1, 1],
    ],
    color: "bg-yellow-500",
  },
  T: {
    shape: [
      [0, 1, 0],
      [1, 1, 1],
    ],
    color: "bg-purple-500",
  },
  S: {
    shape: [
      [0, 1, 1],
      [1, 1, 0],
    ],
    color: "bg-green-500",
  },
  Z: {
    shape: [
      [1, 1, 0],
      [0, 1, 1],
    ],
    color: "bg-red-500",
  },
  J: {
    shape: [
      [1, 0, 0],
      [1, 1, 1],
    ],
    color: "bg-blue-500",
  },
  L: {
    shape: [
      [0, 0, 1],
      [1, 1, 1],
    ],
    color: "bg-orange-500",
  },
} as const;

type TetrominoType = keyof typeof tetrominos;
type Board = (string | null)[][];
interface Piece {
  type: TetrominoType;
  shape: number[][];
  x: number;
  y: number;
}

const boardWidth = 10;
const boardHeight = 20;
const wallKicks = [0, -1, 1, -2, 2];
const linePoints = [0, 100, 300, 500, 800];
const pieceTypes = Object.keys(tetrominos) as TetrominoType[];
const midiHz = (n: number) => 440 * 2 ** ((n - 69) / 12);
const synthTracks: readonly { title: string; stepMs: number; melody: readonly [number, number][]; bass: readonly [number, number][] }[] = [
  {
    title: "Korobeiniki (8-bit)",
    stepMs: 145,
    melody: [
      [76, 2],
      [71, 1],
      [72, 1],
      [74, 2],
      [72, 1],
      [71, 1],
      [69, 2],
      [69, 1],
      [72, 1],
      [76, 2],
      [74, 1],
      [72, 1],
      [71, 3],
      [72, 1],
      [74, 2],
      [76, 2],
      [72, 2],
      [69, 2],
      [69, 4],
      [0, 1],
      [74, 2],
      [77, 1],
      [81, 2],
      [79, 1],
      [77, 1],
      [76, 3],
      [72, 1],
      [76, 2],
      [74, 1],
      [72, 1],
      [71, 2],
      [71, 1],
      [72, 1],
      [74, 2],
      [76, 2],
      [72, 2],
      [69, 2],
      [69, 4],
    ],
    bass: [
      [52, 2],
      [64, 2],
      [52, 2],
      [64, 2],
      [45, 2],
      [57, 2],
      [45, 2],
      [57, 2],
      [56, 2],
      [64, 2],
      [52, 2],
      [64, 2],
      [45, 2],
      [57, 2],
      [45, 2],
      [48, 2],
      [50, 2],
      [62, 2],
      [50, 2],
      [62, 2],
      [48, 2],
      [60, 2],
      [48, 2],
      [60, 2],
      [52, 2],
      [64, 2],
      [56, 2],
      [64, 2],
      [45, 2],
      [57, 2],
      [45, 2],
      [52, 2],
    ],
  },
  {
    title: "Starlight Pulse (8-bit)",
    stepMs: 155,
    melody: [
      [72, 2],
      [76, 2],
      [79, 2],
      [76, 2],
      [74, 2],
      [77, 2],
      [79, 2],
      [74, 2],
      [76, 2],
      [79, 2],
      [84, 2],
      [81, 2],
      [79, 3],
      [76, 1],
      [74, 4],
    ],
    bass: [
      [48, 2],
      [55, 2],
      [48, 2],
      [55, 2],
      [50, 2],
      [57, 2],
      [55, 2],
      [59, 2],
      [48, 2],
      [55, 2],
      [53, 2],
      [57, 2],
      [55, 2],
      [59, 2],
      [55, 4],
    ],
  },
];

class ChiptunePlayer {
  private ctx: AudioContext | null = null;
  private timer: number | undefined;
  private melIdx = 0;
  private bassIdx = 0;
  private melRem = 0;
  private bassRem = 0;
  trackIndex = 0;
  playing = false;

  private playTone(freq: number, durSec: number, type: OscillatorType, gainLevel: number) {
    if (!this.ctx || freq <= 0) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainLevel, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(0.04, durSec * 0.92));
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + durSec);
  }

  start(idx = this.trackIndex): boolean {
    const AudioCtx = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return false;
    this.stop();
    if (!this.ctx) this.ctx = new AudioCtx();
    if (this.ctx.state === "suspended") void this.ctx.resume();

    this.trackIndex = idx % synthTracks.length;
    this.melIdx = 0;
    this.bassIdx = 0;
    this.melRem = 0;
    this.bassRem = 0;
    this.playing = true;

    const track = synthTracks[this.trackIndex];
    const step = () => {
      if (!this.playing) return;
      if (this.melRem <= 0) {
        const [note, len] = track.melody[this.melIdx];
        this.melIdx = (this.melIdx + 1) % track.melody.length;
        this.melRem = len;
        if (note > 0) this.playTone(midiHz(note), (len * track.stepMs) / 1000, "square", 0.045);
      }
      if (this.bassRem <= 0) {
        const [note, len] = track.bass[this.bassIdx];
        this.bassIdx = (this.bassIdx + 1) % track.bass.length;
        this.bassRem = len;
        if (note > 0) this.playTone(midiHz(note), (len * track.stepMs) / 1000, "triangle", 0.07);
      }
      this.melRem--;
      this.bassRem--;
    };
    step();
    this.timer = window.setInterval(step, track.stepMs);
    return true;
  }

  stop() {
    clearInterval(this.timer);
    this.timer = undefined;
    this.playing = false;
  }
}

const emptyBoard = (): Board => Array.from({ length: boardHeight }, () => Array(boardWidth).fill(null));
const randomPiece = (): TetrominoType => pieceTypes[Math.floor(Math.random() * pieceTypes.length)];
const copyShape = (t: TetrominoType): number[][] => tetrominos[t].shape.map((r) => [...r]);
const inBounds = (x: number, y: number) => x >= 0 && x < boardWidth && y >= 0 && y < boardHeight;

const rotateMatrix = (m: number[][]): number[][] =>
  Array.from({ length: m[0].length }, (_, i) => Array.from({ length: m.length }, (_, j) => m[m.length - 1 - j][i]));

function eachCell(shape: number[][], fn: (r: number, c: number) => void) {
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (shape[r][c]) fn(r, c);
    }
  }
}

function isColliding(shape: number[][], x: number, y: number, board: Board): boolean {
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (shape[r][c]) {
        const nx = x + c,
          ny = y + r;
        if (nx < 0 || nx >= boardWidth || ny >= boardHeight || (ny >= 0 && board[ny][nx])) return true;
      }
    }
  }
  return false;
}

const cellClass = (cell: string | null) =>
  cell === "ghost" ? "aspect-square bg-slate-700/50 border border-slate-500/30" : cell ? `aspect-square ${cell} shadow-inner` : "aspect-square bg-slate-900/50";

export function initTetris(): void {
  const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T | null;
  const cells = Array.from(document.querySelectorAll<HTMLElement>("[data-tetris-cell]"));
  const boardWrap = byId("tetris-board-wrap");
  const nextGrid = byId("tetris-next");
  const scoreEl = byId("tetris-score");
  const levelEl = byId("tetris-level");
  const statusEl = byId("tetris-status");
  const overScoreEl = byId("tetris-over-score");
  const startOverlay = byId("tetris-start-overlay");
  const pauseOverlay = byId("tetris-pause-overlay");
  const overOverlay = byId("tetris-over-overlay");
  const resetBtn = byId<HTMLButtonElement>("tetris-reset-btn");
  const musicBtn = byId<HTMLButtonElement>("tetris-music-btn");
  const resumeBtn = byId<HTMLButtonElement>("tetris-resume-btn");
  const trackBanner = byId("tetris-track-banner");
  const trackTitle = byId("tetris-track-title");
  const liveEl = byId("tetris-live");

  if (
    !cells.length ||
    !boardWrap ||
    !nextGrid ||
    !scoreEl ||
    !levelEl ||
    !statusEl ||
    !overScoreEl ||
    !startOverlay ||
    !pauseOverlay ||
    !overOverlay ||
    !resetBtn ||
    !musicBtn ||
    !resumeBtn ||
    !trackBanner ||
    !trackTitle
  ) {
    return;
  }

  let board = emptyBoard();
  let currentPiece: Piece | null = null;
  let nextPiece: TetrominoType = randomPiece();
  let score = 0;
  let lines = 0;
  let level = 1;
  let gameOver = false;
  let isPaused = false;
  let isStarted = false;
  let tickTimer: number | undefined;
  const prevClasses = new Array<string>(boardWidth * boardHeight).fill("");

  const synth = new ChiptunePlayer();
  let touchStart: { x: number; y: number } | null = null;
  let lastMove = 0;
  let lastDrop = 0;

  const announce = (msg: string) => {
    if (liveEl) liveEl.textContent = msg;
  };

  function renderNext() {
    const { shape, color } = tetrominos[nextPiece];
    nextGrid!.style.gridTemplateColumns = `repeat(${shape[0].length}, 20px)`;
    const frag = document.createDocumentFragment();
    shape.forEach((row) => {
      row.forEach((filled) => {
        const div = document.createElement("div");
        div.className = `w-5 h-5 ${filled ? color : "bg-transparent"}`;
        frag.appendChild(div);
      });
    });
    nextGrid!.replaceChildren(frag);
  }

  function render() {
    const display = board.map((row) => [...row]);
    if (currentPiece) {
      let ghostY = currentPiece.y;
      while (!isColliding(currentPiece.shape, currentPiece.x, ghostY + 1, board)) ghostY++;
      if (ghostY !== currentPiece.y) {
        eachCell(currentPiece.shape, (r, c) => {
          const by = ghostY + r,
            bx = currentPiece!.x + c;
          if (inBounds(bx, by) && !board[by][bx]) display[by][bx] = "ghost";
        });
      }
      const color = tetrominos[currentPiece.type].color;
      eachCell(currentPiece.shape, (r, c) => {
        const by = currentPiece!.y + r,
          bx = currentPiece!.x + c;
        if (inBounds(bx, by)) display[by][bx] = color;
      });
    }

    for (let y = 0; y < boardHeight; y++) {
      for (let x = 0; x < boardWidth; x++) {
        const idx = y * boardWidth + x;
        const cls = cellClass(display[y][x]);
        if (prevClasses[idx] !== cls) {
          prevClasses[idx] = cls;
          cells[idx].className = cls;
        }
      }
    }

    scoreEl!.textContent = String(score);
    levelEl!.textContent = String(level);
    overScoreEl!.textContent = String(score);

    const state = gameOver ? "over" : isPaused ? "paused" : isStarted ? "playing" : "ready";
    statusEl!.className = `font-bold ${gameOver ? "text-destructive" : isPaused ? "text-amber-800 dark:text-amber-400" : "text-emerald-700 dark:text-emerald-400"}`;
    statusEl!.textContent = statusEl!.dataset[state] || "";

    startOverlay!.classList.toggle("hidden", isStarted);
    pauseOverlay!.classList.toggle("hidden", !isPaused);
    overOverlay!.classList.toggle("hidden", !gameOver);

    resetBtn!.querySelector("[data-label-reset]")?.classList.toggle("hidden", gameOver);
    resetBtn!.querySelector("[data-label-again]")?.classList.toggle("hidden", !gameOver);
  }

  function syncTimer() {
    clearInterval(tickTimer);
    if (isStarted && !gameOver && !isPaused) {
      const speed = Math.max(100, 800 - (level - 1) * 50);
      tickTimer = window.setInterval(() => movePiece(0, 1), speed);
    }
  }

  function placePieceAndSpawn(piece: Piece, dropY: number) {
    const color = tetrominos[piece.type].color;
    eachCell(piece.shape, (r, c) => {
      const ny = dropY + r,
        nx = piece.x + c;
      if (inBounds(nx, ny)) board[ny][nx] = color;
    });

    const kept = board.filter((row) => !row.every(Boolean));
    const cleared = boardHeight - kept.length;
    while (kept.length < boardHeight) kept.unshift(Array(boardWidth).fill(null));
    board = kept;

    if (cleared > 0) {
      score += linePoints[cleared] * level;
      lines += cleared;
      const nextLevel = Math.floor(lines / 10) + 1;
      if (nextLevel > level) {
        level = nextLevel;
        syncTimer();
      }
      announce(`${statusEl!.dataset.playing || ""} ${score}`);
    }

    const shape = copyShape(nextPiece);
    const startX = Math.floor((boardWidth - shape[0].length) / 2);
    if (isColliding(shape, startX, 0, board)) {
      gameOver = true;
      currentPiece = null;
      syncTimer();
      render();
      announce(`${statusEl!.dataset.over || "Game over"} ${score}`);
      overOverlay!.querySelector<HTMLButtonElement>("[data-tetris-start]")?.focus();
      return;
    }
    currentPiece = { type: nextPiece, shape, x: startX, y: 0 };
    nextPiece = randomPiece();
    renderNext();
    render();
  }

  function movePiece(dx: number, dy: number) {
    if (!currentPiece || gameOver || isPaused) return;
    const nx = currentPiece.x + dx,
      ny = currentPiece.y + dy;
    if (!isColliding(currentPiece.shape, nx, ny, board)) {
      currentPiece = { ...currentPiece, x: nx, y: ny };
      render();
    } else if (dy > 0) {
      placePieceAndSpawn(currentPiece, currentPiece.y);
    }
  }

  function rotatePiece() {
    if (!currentPiece || gameOver || isPaused) return;
    const rotated = rotateMatrix(currentPiece.shape);
    for (const kick of wallKicks) {
      if (!isColliding(rotated, currentPiece.x + kick, currentPiece.y, board)) {
        currentPiece = { ...currentPiece, shape: rotated, x: currentPiece.x + kick };
        render();
        return;
      }
    }
  }

  function hardDrop() {
    if (!currentPiece || gameOver || isPaused) return;
    let y = currentPiece.y;
    while (!isColliding(currentPiece.shape, currentPiece.x, y + 1, board)) y++;
    placePieceAndSpawn(currentPiece, y);
  }

  function startGame() {
    board = emptyBoard();
    score = 0;
    lines = 0;
    level = 1;
    gameOver = false;
    isPaused = false;
    isStarted = true;
    const type = randomPiece();
    const shape = copyShape(type);
    currentPiece = { type, shape, x: Math.floor((boardWidth - shape[0].length) / 2), y: 0 };
    nextPiece = randomPiece();
    renderNext();
    render();
    syncTimer();
    announce(statusEl!.dataset.playing || "");
    boardWrap!.focus();
  }

  function togglePause() {
    if (!isStarted || gameOver) return;
    isPaused = !isPaused;
    render();
    syncTimer();
    announce(isPaused ? statusEl!.dataset.paused || "" : statusEl!.dataset.playing || "");
    if (isPaused) resumeBtn!.focus();
    else boardWrap!.focus();
  }

  function syncMusicUi() {
    musicBtn!.setAttribute("aria-pressed", String(synth.playing));
    musicBtn!.className = `px-4 py-2 rounded-lg transition-colors flex items-center gap-2 ${
      synth.playing ? "bg-primary text-primary-foreground" : "border hover:bg-muted"
    }`;
    musicBtn!.querySelector("[data-label-on]")?.classList.toggle("hidden", !synth.playing);
    musicBtn!.querySelector("[data-label-off]")?.classList.toggle("hidden", synth.playing);
    trackBanner!.classList.toggle("hidden", !synth.playing);
    trackTitle!.textContent = synthTracks[synth.trackIndex].title;
  }

  function toggleMusic() {
    if (synth.playing) {
      synth.stop();
      synth.trackIndex = (synth.trackIndex + 1) % synthTracks.length;
    } else {
      synth.start(synth.trackIndex);
    }
    syncMusicUi();
  }

  document.querySelectorAll("[data-tetris-start]").forEach((btn) => btn.addEventListener("click", startGame));
  resumeBtn.addEventListener("click", togglePause);
  musicBtn.addEventListener("click", toggleMusic);

  const keyActions: Record<string, () => void> = {
    ArrowLeft: () => movePiece(-1, 0),
    KeyA: () => movePiece(-1, 0),
    ArrowRight: () => movePiece(1, 0),
    KeyD: () => movePiece(1, 0),
    ArrowDown: () => movePiece(0, 1),
    KeyS: () => movePiece(0, 1),
    ArrowUp: rotatePiece,
    KeyW: rotatePiece,
    Space: hardDrop,
    KeyP: togglePause,
    Escape: togglePause,
  };

  window.addEventListener("keydown", (e) => {
    if (e.defaultPrevented || editingField(e.target) || document.querySelector("dialog[open]")) return;
    if (e.target instanceof HTMLElement && e.target.closest("button, a, summary") && ["Enter", "Space"].includes(e.code)) return;
    if (!isStarted || gameOver) {
      if (e.code === "Space" || e.code === "Enter") {
        e.preventDefault();
        startGame();
      }
      return;
    }
    if (keyActions[e.code]) {
      e.preventDefault();
      keyActions[e.code]();
    }
  });

  boardWrap.addEventListener(
    "touchstart",
    (e) => {
      if (!isStarted || gameOver || isPaused || !e.touches.length) return;
      touchStart = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    },
    { passive: true },
  );

  boardWrap.addEventListener(
    "touchmove",
    (e) => {
      if (!touchStart || !isStarted || gameOver || isPaused || !e.touches.length) return;
      e.preventDefault();
      const { clientX, clientY } = e.touches[0];
      const dx = clientX - touchStart.x,
        dy = clientY - touchStart.y,
        now = Date.now();
      if (Math.abs(dx) > 30 && now - lastMove > 100) {
        movePiece(dx > 0 ? 1 : -1, 0);
        touchStart = { x: clientX, y: touchStart.y };
        lastMove = now;
      }
      if (dy > 30 && now - lastDrop > 50) {
        movePiece(0, 1);
        touchStart = { x: touchStart.x, y: clientY };
        lastDrop = now;
      }
    },
    { passive: false },
  );

  boardWrap.addEventListener("touchend", (e) => {
    if (!touchStart || !isStarted || gameOver || isPaused || !e.changedTouches.length) {
      touchStart = null;
      return;
    }
    const { clientX, clientY } = e.changedTouches[0];
    const dx = clientX - touchStart.x,
      dy = clientY - touchStart.y;
    if (Math.abs(dx) < 10 && Math.abs(dy) < 10) rotatePiece();
    if (dy > 100 && Math.abs(dx) < 50) hardDrop();
    touchStart = null;
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && isStarted && !gameOver && !isPaused) togglePause();
  });

  window.addEventListener("pagehide", () => {
    clearInterval(tickTimer);
    synth.stop();
  });

  renderNext();
  render();
  syncMusicUi();
}

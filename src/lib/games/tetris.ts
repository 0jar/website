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

const playlist = Array.from({ length: 5 }, (_, i) => ({
  url: `https://www.soundhelix.com/examples/mp3/SoundHelix-Song-${i + 1}.mp3`,
  title: `SoundHelix Song ${i + 1}`,
}));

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
  const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
  const cells = Array.from(document.querySelectorAll<HTMLElement>("[data-tetris-cell]"));
  if (!cells.length) return;

  const boardWrap = $("tetris-board-wrap");
  const nextGrid = $("tetris-next");
  const scoreEl = $("tetris-score");
  const levelEl = $("tetris-level");
  const statusEl = $("tetris-status");
  const overScoreEl = $("tetris-over-score");
  const startOverlay = $("tetris-start-overlay");
  const pauseOverlay = $("tetris-pause-overlay");
  const overOverlay = $("tetris-over-overlay");
  const resetBtn = $<HTMLButtonElement>("tetris-reset-btn");
  const musicBtn = $<HTMLButtonElement>("tetris-music-btn");
  const trackBanner = $("tetris-track-banner");
  const trackTitle = $("tetris-track-title");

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

  let audio: HTMLAudioElement | null = null;
  let isMusicPlaying = false;
  let trackIndex = 0;

  let touchStart: { x: number; y: number } | null = null;
  let lastMove = 0;
  let lastDrop = 0;

  function renderNext() {
    const { shape, color } = tetrominos[nextPiece];
    nextGrid.style.gridTemplateColumns = `repeat(${shape[0].length}, 20px)`;
    const frag = document.createDocumentFragment();
    shape.forEach((row) => {
      row.forEach((filled) => {
        const div = document.createElement("div");
        div.className = `w-5 h-5 ${filled ? color : "bg-transparent"}`;
        frag.appendChild(div);
      });
    });
    nextGrid.replaceChildren(frag);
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
        cells[y * boardWidth + x].className = cellClass(display[y][x]);
      }
    }

    scoreEl.textContent = String(score);
    levelEl.textContent = String(level);
    overScoreEl.textContent = String(score);

    const state = gameOver ? "over" : isPaused ? "paused" : isStarted ? "playing" : "ready";
    statusEl.className = `font-bold ${gameOver ? "text-red-500" : isPaused ? "text-amber-500" : "text-green-500"}`;
    statusEl.textContent = statusEl.dataset[state] || "";

    startOverlay.classList.toggle("hidden", isStarted);
    pauseOverlay.classList.toggle("hidden", !isPaused);
    overOverlay.classList.toggle("hidden", !gameOver);

    resetBtn.querySelector("[data-label-reset]")!.classList.toggle("hidden", gameOver);
    resetBtn.querySelector("[data-label-again]")!.classList.toggle("hidden", !gameOver);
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
    }

    const shape = copyShape(nextPiece);
    const startX = Math.floor((boardWidth - shape[0].length) / 2);
    if (isColliding(shape, startX, 0, board)) {
      gameOver = true;
      currentPiece = null;
      syncTimer();
    } else {
      currentPiece = { type: nextPiece, shape, x: startX, y: 0 };
      nextPiece = randomPiece();
      renderNext();
    }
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
  }

  function togglePause() {
    if (!isStarted || gameOver) return;
    isPaused = !isPaused;
    render();
    syncTimer();
  }

  function syncMusicUi() {
    musicBtn.setAttribute("aria-pressed", String(isMusicPlaying));
    musicBtn.className = `px-4 py-2 rounded-lg transition-colors flex items-center gap-2 ${
      isMusicPlaying ? "bg-primary text-primary-foreground" : "border hover:bg-muted"
    }`;
    musicBtn.querySelector("[data-label-on]")!.classList.toggle("hidden", !isMusicPlaying);
    musicBtn.querySelector("[data-label-off]")!.classList.toggle("hidden", isMusicPlaying);
    trackBanner.classList.toggle("hidden", !isMusicPlaying);
    trackTitle.textContent = playlist[trackIndex].title;
  }

  function playTrack(idx: number) {
    trackIndex = idx % playlist.length;
    if (!audio) {
      audio = new Audio();
      audio.volume = 0.5;
      audio.crossOrigin = "anonymous";
      const advance = () => {
        if (isMusicPlaying) playTrack(trackIndex + 1);
      };
      audio.onended = advance;
      audio.onerror = advance;
    }
    audio.src = playlist[trackIndex].url;
    audio
      .play()
      .then(() => {
        isMusicPlaying = true;
        syncMusicUi();
      })
      .catch(() => {
        isMusicPlaying = false;
        trackIndex = (trackIndex + 1) % playlist.length;
        syncMusicUi();
      });
  }

  function toggleMusic() {
    if (isMusicPlaying && audio) {
      audio.pause();
      isMusicPlaying = false;
      syncMusicUi();
    } else {
      playTrack(trackIndex);
    }
  }

  document.querySelectorAll("[data-tetris-start]").forEach((btn) => btn.addEventListener("click", startGame));
  $("tetris-resume-btn").addEventListener("click", togglePause);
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
      touchStart = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    },
    { passive: true },
  );

  boardWrap.addEventListener(
    "touchmove",
    (e) => {
      if (!touchStart || !isStarted || gameOver || isPaused) return;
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
    { passive: true },
  );

  boardWrap.addEventListener("touchend", (e) => {
    if (!touchStart) return;
    const { clientX, clientY } = e.changedTouches[0];
    const dx = clientX - touchStart.x,
      dy = clientY - touchStart.y;
    if (Math.abs(dx) < 10 && Math.abs(dy) < 10) rotatePiece();
    if (dy > 100 && Math.abs(dx) < 50) hardDrop();
    touchStart = null;
  });

  window.addEventListener("pagehide", () => {
    clearInterval(tickTimer);
    audio?.pause();
  });

  renderNext();
  render();
  syncMusicUi();
}

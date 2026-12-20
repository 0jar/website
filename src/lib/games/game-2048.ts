import { editingField } from "@/lib/utils/keyboard";
import { readStorage, writeStorage } from "@/lib/utils/storage";

type GameBoard = number[][];
type Direction = "left" | "right" | "up" | "down";
interface GameState {
  board: GameBoard;
  score: number;
}

const validDirs = new Set<Direction>(["left", "right", "up", "down"]);
const keyMap: Record<string, Direction> = {
  ArrowLeft: "left",
  KeyA: "left",
  ArrowRight: "right",
  KeyD: "right",
  ArrowUp: "up",
  KeyW: "up",
  ArrowDown: "down",
  KeyS: "down",
};

const tileColors: Record<number, [string, string]> = {
  0: ["bg-transparent", "bg-transparent"],
  2: ["bg-slate-700 text-slate-100", "bg-slate-200 text-slate-800"],
  4: ["bg-blue-800 text-blue-100", "bg-blue-200 text-blue-800"],
  8: ["bg-cyan-700 text-cyan-100", "bg-cyan-300 text-cyan-900"],
  16: ["bg-teal-700 text-teal-100", "bg-teal-300 text-teal-900"],
  32: ["bg-green-700 text-green-100", "bg-green-300 text-green-900"],
  64: ["bg-lime-700 text-lime-100", "bg-lime-300 text-lime-900"],
  128: ["bg-yellow-700 text-yellow-100", "bg-yellow-300 text-yellow-900"],
  256: ["bg-amber-700 text-amber-100", "bg-amber-300 text-amber-900"],
  512: ["bg-orange-700 text-orange-100", "bg-orange-300 text-orange-900"],
  1024: ["bg-red-700 text-red-100", "bg-red-300 text-red-900"],
  2048: ["bg-purple-700 text-purple-100", "bg-purple-300 text-purple-900"],
  4096: ["bg-fuchsia-700 text-fuchsia-100", "bg-fuchsia-300 text-fuchsia-900"],
  8192: ["bg-pink-700 text-pink-100", "bg-pink-300 text-pink-900"],
  16384: ["bg-rose-700 text-rose-100", "bg-rose-300 text-rose-900"],
  32768: ["bg-indigo-700 text-indigo-100", "bg-indigo-300 text-indigo-900"],
  65536: ["bg-violet-700 text-violet-100", "bg-violet-300 text-violet-900"],
};

const emptyBoard = (): GameBoard => Array.from({ length: 4 }, () => Array(4).fill(0));
const areEqual = (a: GameBoard, b: GameBoard) => a.every((row, i) => row.every((v, j) => v === b[i][j]));
const hasWon = (board: GameBoard) => board.some((row) => row.includes(2048));

function addRandomTile(board: GameBoard): GameBoard {
  const next = board.map((row) => [...row]);
  const empty: [number, number][] = [];
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      if (next[i][j] === 0) empty.push([i, j]);
    }
  }
  if (empty.length) {
    const [i, j] = empty[Math.floor(Math.random() * empty.length)];
    next[i][j] = Math.random() < 0.9 ? 2 : 4;
  }
  return next;
}

const freshBoard = (): GameBoard => addRandomTile(addRandomTile(emptyBoard()));

function hasValidMoves(board: GameBoard): boolean {
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      const v = board[i][j];
      if (v === 0 || (j < 3 && board[i][j + 1] === v) || (i < 3 && board[i + 1][j] === v)) return true;
    }
  }
  return false;
}

function processLine(line: number[]): { result: number[]; score: number } {
  const nums = line.filter(Boolean);
  const out: number[] = [];
  let score = 0;
  for (let i = 0; i < nums.length; i++) {
    if (nums[i] === nums[i + 1]) {
      const merged = nums[i] * 2;
      out.push(merged);
      score += merged;
      i++;
    } else {
      out.push(nums[i]);
    }
  }
  while (out.length < 4) out.push(0);
  return { result: out, score };
}

function move(board: GameBoard, dir: Direction): { newBoard: GameBoard; score: number } {
  const vertical = dir === "up" || dir === "down";
  const reverse = dir === "right" || dir === "down";
  const next = board.map((row) => [...row]);
  let score = 0;
  for (let i = 0; i < 4; i++) {
    const line = vertical ? [0, 1, 2, 3].map((r) => next[r][i]) : [...next[i]];
    if (reverse) line.reverse();
    const { result, score: gained } = processLine(line);
    if (reverse) result.reverse();
    score += gained;
    if (vertical) {
      for (let r = 0; r < 4; r++) next[r][i] = result[r];
    } else {
      next[i] = result;
    }
  }
  return { newBoard: next, score };
}

const tileColor = (v: number, dark: boolean) =>
  tileColors[v]?.[dark ? 0 : 1] ??
  (dark ? "bg-gradient-to-br from-purple-700 to-pink-700 text-white" : "bg-gradient-to-br from-purple-300 to-pink-300 text-purple-900");

const fontSize = (v: number) => ["text-2xl", "text-2xl", "text-xl", "text-lg", "text-base"][v ? Math.floor(Math.log10(v)) + 1 : 1] ?? "text-sm";

export function initGame2048(): void {
  const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T | null;
  const cells = Array.from(document.querySelectorAll<HTMLElement>("[data-2048-cell]"));
  const boardRegion = byId("g2048-board");
  const scoreEl = byId("g2048-score");
  const bestEl = byId("g2048-best");
  const undoBtn = byId<HTMLButtonElement>("g2048-undo");
  const continueBtn = byId<HTMLButtonElement>("g2048-continue");
  const winOverlay = byId("g2048-win");
  const overOverlay = byId("g2048-over");
  const winScore = byId("g2048-win-score");
  const overScore = byId("g2048-over-score");
  const liveEl = byId("g2048-live");
  const resetBtns = document.querySelectorAll<HTMLButtonElement>("[data-2048-reset]");
  const dirBtns = document.querySelectorAll<HTMLButtonElement>("[data-2048-dir]");

  if (!cells.length || !scoreEl || !bestEl || !undoBtn || !continueBtn || !winOverlay || !overOverlay || !winScore || !overScore) return;

  let board = freshBoard();
  let score = 0;
  let bestScore = Number(readStorage("2048-best-score")) || 0;
  let gameOver = false;
  let gameWon = false;
  let hasWonBefore = false;
  let isAnimating = false;
  let moveTimer: number | undefined;
  let history: GameState[] = [];

  const controller = new AbortController();
  const { signal } = controller;

  const announce = (msg: string) => {
    if (liveEl) liveEl.textContent = msg;
  };

  function render() {
    const dark = document.documentElement.classList.contains("dark");
    board.forEach((row, r) => {
      row.forEach((val, c) => {
        const cell = cells[r * 4 + c];
        cell.className = `w-16 h-16 sm:w-20 sm:h-20 rounded-lg flex items-center justify-center transition-all duration-150 font-bold ${tileColor(val, dark)} ${fontSize(val)}`;
        cell.textContent = val > 0 ? String(val) : "";
      });
    });

    if (score > bestScore) {
      bestScore = score;
      writeStorage("2048-best-score", String(bestScore));
    }
    scoreEl!.textContent = String(score);
    bestEl!.textContent = String(bestScore);
    winScore!.textContent = String(score);
    overScore!.textContent = String(score);

    winOverlay!.classList.toggle("hidden", !gameWon);
    overOverlay!.classList.toggle("hidden", gameWon || !gameOver);

    undoBtn!.disabled = history.length === 0 || isAnimating;
    dirBtns.forEach((btn) => {
      btn.disabled = gameOver || gameWon || isAnimating;
    });
  }

  function finishMove(movedBoard: GameBoard, gained: number) {
    board = addRandomTile(movedBoard);
    if (hasWon(board) && !hasWonBefore) {
      gameWon = true;
      hasWonBefore = true;
    }
    if (!hasValidMoves(board)) gameOver = true;
    isAnimating = false;
    render();

    if (gameWon) {
      announce(`${winOverlay!.dataset.label || "You win"} ${score}`);
      continueBtn!.focus();
    } else if (gameOver) {
      announce(`${overOverlay!.dataset.label || "Game over"} ${score}`);
      overOverlay!.querySelector<HTMLButtonElement>("[data-2048-reset]")?.focus();
    } else if (gained > 0) {
      announce(`${score}`);
    }
  }

  function processMove(dir: Direction) {
    if (gameOver || gameWon || isAnimating) return;
    const result = move(board, dir);
    if (areEqual(board, result.newBoard)) return;

    history = [...history, { board, score }].slice(-20);
    board = result.newBoard;
    score += result.score;

    const reduceMotion = document.documentElement.classList.contains("reduce-motion") || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) {
      finishMove(result.newBoard, result.score);
      return;
    }

    isAnimating = true;
    render();
    clearTimeout(moveTimer);
    moveTimer = window.setTimeout(() => {
      moveTimer = undefined;
      finishMove(result.newBoard, result.score);
    }, 150);
  }

  function undoMove() {
    if (!history.length || isAnimating) return;
    const prev = history.pop()!;
    board = prev.board;
    score = prev.score;
    gameOver = false;
    gameWon = false;
    render();
    announce(`${score}`);
  }

  function resetGame() {
    clearTimeout(moveTimer);
    moveTimer = undefined;
    board = freshBoard();
    score = 0;
    gameOver = false;
    gameWon = false;
    hasWonBefore = false;
    isAnimating = false;
    history = [];
    render();
    boardRegion?.focus();
  }

  undoBtn.addEventListener("click", undoMove, { signal });
  resetBtns.forEach((btn) => btn.addEventListener("click", resetGame, { signal }));
  continueBtn.addEventListener(
    "click",
    () => {
      gameWon = false;
      render();
      boardRegion?.focus();
    },
    { signal },
  );
  dirBtns.forEach((btn) =>
    btn.addEventListener(
      "click",
      () => {
        const dir = btn.dataset.dir as Direction | undefined;
        if (dir && validDirs.has(dir)) processMove(dir);
      },
      { signal },
    ),
  );

  window.addEventListener(
    "keydown",
    (e) => {
      if (e.defaultPrevented || editingField(e.target) || document.querySelector("dialog[open]")) return;
      if (e.code === "KeyZ" && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        undoMove();
        return;
      }
      if (gameWon || gameOver) return;
      const dir = keyMap[e.code];
      if (dir) {
        e.preventDefault();
        processMove(dir);
      }
    },
    { signal },
  );

  document.addEventListener("theme-change", render, { signal });
  window.addEventListener(
    "pagehide",
    () => {
      clearTimeout(moveTimer);
      controller.abort();
    },
    { once: true },
  );
  render();
}

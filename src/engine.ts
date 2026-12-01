import type { BonusFood, Direction, GameConfig, GameSnapshot, GameStatus, Point } from './types';

export const DEFAULT_CONFIG: GameConfig = {
  gridCols: 20,
  gridRows: 20,
  baseTickMs: 130,
  minTickMs: 55,
  speedStepMs: 10,
  foodsPerSpeedLevel: 5,
  comboWindowMs: 3500,
  maxComboMultiplier: 4,
  bonusDurationMs: 7000,
};

const OPPOSITE_DIRECTION: Record<Direction, Direction> = {
  UP: 'DOWN',
  DOWN: 'UP',
  LEFT: 'RIGHT',
  RIGHT: 'LEFT',
};

const DIRECTION_DELTA: Record<Direction, Point> = {
  UP: { x: 0, y: -1 },
  DOWN: { x: 0, y: 1 },
  LEFT: { x: -1, y: 0 },
  RIGHT: { x: 1, y: 0 },
};

export interface StepEvents {
  moved: boolean;
  turned: boolean;
  ateFood: boolean;
  ateBonus: boolean;
  leveledUp: boolean;
  comboActive: boolean;
  gameOver: boolean;
  foodPos?: Point;
  bonusPos?: Point;
  pointsEarned: number;
}

export class SnakeEngine {
  public readonly config: GameConfig;
  private status: GameStatus = 'READY';
  private snake: Point[] = [];
  private prevSnake: Point[] = [];
  private direction: Direction = 'RIGHT';
  private inputQueue: Direction[] = [];
  private pendingGrowth = 0;
  private food: Point = { x: 0, y: 0 };
  private bonusFood: BonusFood | null = null;
  private score = 0;
  private foodsEaten = 0;
  private speedLevel = 0;
  private currentTickMs: number;
  private comboCount = 0;
  private comboMultiplier = 1;
  private comboExpiresAt = 0;
  private highScore = 0;
  private isNewHighScore = false;
  private rng: () => number;

  constructor(config: Partial<GameConfig> = {}, initialHighScore = 0, rng: () => number = Math.random) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.currentTickMs = this.config.baseTickMs;
    this.highScore = initialHighScore;
    this.rng = rng;
    this.reset(initialHighScore);
  }

  public reset(highScore = this.highScore): void {
    this.highScore = highScore;
    const centerX = Math.floor(this.config.gridCols / 2);
    const centerY = Math.floor(this.config.gridRows / 2);

    this.snake = [
      { x: centerX, y: centerY },
      { x: centerX - 1, y: centerY },
      { x: centerX - 2, y: centerY },
    ];
    this.prevSnake = this.snake.map((p) => ({ ...p }));
    this.direction = 'RIGHT';
    this.inputQueue = [];
    this.pendingGrowth = 0;
    this.bonusFood = null;
    this.score = 0;
    this.foodsEaten = 0;
    this.speedLevel = 0;
    this.currentTickMs = this.config.baseTickMs;
    this.comboCount = 0;
    this.comboMultiplier = 1;
    this.comboExpiresAt = 0;
    this.isNewHighScore = false;
    this.status = 'READY';
    this.food = this.spawnFreeCell();
  }

  public setHighScore(highScore: number): void {
    this.highScore = highScore;
  }

  public getStatus(): GameStatus {
    return this.status;
  }

  public getCurrentTickMs(): number {
    return this.currentTickMs;
  }

  public getSnapshot(): GameSnapshot {
    return {
      status: this.status,
      snake: this.snake.map((p) => ({ ...p })),
      prevSnake: this.prevSnake.map((p) => ({ ...p })),
      direction: this.direction,
      food: { ...this.food },
      bonusFood: this.bonusFood ? { ...this.bonusFood, pos: { ...this.bonusFood.pos } } : null,
      score: this.score,
      foodsEaten: this.foodsEaten,
      speedLevel: this.speedLevel,
      currentTickMs: this.currentTickMs,
      comboCount: this.comboCount,
      comboMultiplier: this.comboMultiplier,
      comboExpiresAt: this.comboExpiresAt,
      isNewHighScore: this.isNewHighScore,
    };
  }

  public enqueueDirection(nextDir: Direction): boolean {
    if (this.status === 'PAUSED' || this.status === 'GAME_OVER') {
      return false;
    }

    if (this.status === 'READY') {
      if (nextDir === OPPOSITE_DIRECTION[this.direction]) {
        return false;
      }
      this.status = 'PLAYING';
      if (nextDir !== this.direction) {
        this.inputQueue.push(nextDir);
      }
      return true;
    }

    const lastScheduled =
      this.inputQueue.length > 0 ? this.inputQueue[this.inputQueue.length - 1] : this.direction;

    if (nextDir === lastScheduled || nextDir === OPPOSITE_DIRECTION[lastScheduled]) {
      return false;
    }

    if (this.inputQueue.length >= 2) {
      return false;
    }

    this.inputQueue.push(nextDir);
    return true;
  }

  public togglePause(): GameStatus {
    if (this.status === 'PLAYING') {
      this.status = 'PAUSED';
    } else if (this.status === 'PAUSED') {
      this.status = 'PLAYING';
    }
    return this.status;
  }

  public pauseIfPlaying(): boolean {
    if (this.status === 'PLAYING') {
      this.status = 'PAUSED';
      return true;
    }
    return false;
  }

  public updateTimers(nowMs: number): void {
    if (this.status !== 'PLAYING') return;

    if (this.bonusFood && nowMs >= this.bonusFood.expiresAt) {
      this.bonusFood = null;
    }

    if (this.comboCount > 0 && nowMs >= this.comboExpiresAt) {
      this.comboCount = 0;
      this.comboMultiplier = 1;
      this.comboExpiresAt = 0;
    }
  }

  public step(nowMs: number): StepEvents {
    const events: StepEvents = {
      moved: false,
      turned: false,
      ateFood: false,
      ateBonus: false,
      leveledUp: false,
      comboActive: false,
      gameOver: false,
      pointsEarned: 0,
    };

    if (this.status !== 'PLAYING') {
      return events;
    }

    this.updateTimers(nowMs);
    this.prevSnake = this.snake.map((p) => ({ ...p }));

    const nextDir = this.inputQueue.shift();
    if (nextDir && nextDir !== this.direction && nextDir !== OPPOSITE_DIRECTION[this.direction]) {
      this.direction = nextDir;
      events.turned = true;
    }

    const delta = DIRECTION_DELTA[this.direction];
    const head = this.snake[0];
    const nextHead: Point = { x: head.x + delta.x, y: head.y + delta.y };

    // Wall collision
    if (
      nextHead.x < 0 ||
      nextHead.x >= this.config.gridCols ||
      nextHead.y < 0 ||
      nextHead.y >= this.config.gridRows
    ) {
      this.status = 'GAME_OVER';
      events.gameOver = true;
      return events;
    }

    const willEatFood = nextHead.x === this.food.x && nextHead.y === this.food.y;
    const willEatBonus =
      this.bonusFood !== null &&
      nextHead.x === this.bonusFood.pos.x &&
      nextHead.y === this.bonusFood.pos.y;

    const willGrow = this.pendingGrowth > 0 || willEatFood;

    // Self collision: exclude the tail tip if the snake is not growing on this tick
    const bodyCheckLimit = willGrow ? this.snake.length : this.snake.length - 1;
    for (let i = 0; i < bodyCheckLimit; i++) {
      if (this.snake[i].x === nextHead.x && this.snake[i].y === nextHead.y) {
        this.status = 'GAME_OVER';
        events.gameOver = true;
        return events;
      }
    }

    // Move snake
    this.snake.unshift(nextHead);
    if (this.pendingGrowth > 0) {
      this.pendingGrowth--;
    } else {
      this.snake.pop();
    }
    events.moved = true;

    if (willEatFood) {
      events.ateFood = true;
      events.foodPos = { ...this.food };
      this.pendingGrowth += 1;
      this.foodsEaten += 1;

      if (nowMs < this.comboExpiresAt && this.comboCount > 0) {
        this.comboCount += 1;
        this.comboMultiplier = Math.min(this.config.maxComboMultiplier, this.comboCount);
        events.comboActive = true;
      } else {
        this.comboCount = 1;
        this.comboMultiplier = 1;
      }
      this.comboExpiresAt = nowMs + this.config.comboWindowMs;

      const earned = 10 * this.comboMultiplier;
      this.score += earned;
      events.pointsEarned += earned;

      // Difficulty scaling every N foods eaten
      const nextLevel = Math.floor(this.foodsEaten / this.config.foodsPerSpeedLevel);
      if (nextLevel > this.speedLevel) {
        this.speedLevel = nextLevel;
        this.currentTickMs = Math.max(
          this.config.minTickMs,
          this.config.baseTickMs - this.speedLevel * this.config.speedStepMs
        );
        events.leveledUp = true;

        // Spawn timed bonus food every 5 eats
        if (!this.bonusFood) {
          const bonusPos = this.spawnFreeCell();
          this.bonusFood = {
            pos: bonusPos,
            expiresAt: nowMs + this.config.bonusDurationMs,
            durationMs: this.config.bonusDurationMs,
          };
        }
      }

      this.food = this.spawnFreeCell();
    }

    if (willEatBonus && this.bonusFood) {
      events.ateBonus = true;
      events.bonusPos = { ...this.bonusFood.pos };
      const bonusEarned = 50 * this.comboMultiplier;
      this.score += bonusEarned;
      events.pointsEarned += bonusEarned;
      this.bonusFood = null;
    }

    if (this.score > this.highScore) {
      this.highScore = this.score;
      this.isNewHighScore = true;
    }

    return events;
  }

  private spawnFreeCell(): Point {
    const occupied = new Set<string>();
    for (const seg of this.snake) {
      occupied.add(`${seg.x},${seg.y}`);
    }
    if (this.food) {
      occupied.add(`${this.food.x},${this.food.y}`);
    }
    if (this.bonusFood) {
      occupied.add(`${this.bonusFood.pos.x},${this.bonusFood.pos.y}`);
    }

    const free: Point[] = [];
    for (let y = 0; y < this.config.gridRows; y++) {
      for (let x = 0; x < this.config.gridCols; x++) {
        if (!occupied.has(`${x},${y}`)) {
          free.push({ x, y });
        }
      }
    }

    if (free.length === 0) {
      return { x: 0, y: 0 };
    }

    const idx = Math.floor(this.rng() * free.length);
    return free[idx];
  }
}

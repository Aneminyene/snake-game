export type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

export type GameStatus = 'READY' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export interface Point {
  x: number;
  y: number;
}

export interface GameConfig {
  gridCols: number;
  gridRows: number;
  baseTickMs: number;
  minTickMs: number;
  speedStepMs: number;
  foodsPerSpeedLevel: number;
  comboWindowMs: number;
  maxComboMultiplier: number;
  bonusDurationMs: number;
}

export interface BonusFood {
  pos: Point;
  expiresAt: number;
  durationMs: number;
}

export interface GameSnapshot {
  status: GameStatus;
  snake: Point[];
  prevSnake: Point[];
  direction: Direction;
  food: Point;
  bonusFood: BonusFood | null;
  score: number;
  foodsEaten: number;
  speedLevel: number;
  currentTickMs: number;
  comboCount: number;
  comboMultiplier: number;
  comboExpiresAt: number;
  isNewHighScore: boolean;
}

export type TouchControlsMode = 'auto' | 'on' | 'off';

export interface PersistedData {
  version: 1;
  highScore: number;
  gamesPlayed: number;
  settings: {
    muted: boolean;
    showTouchControls: TouchControlsMode;
  };
}

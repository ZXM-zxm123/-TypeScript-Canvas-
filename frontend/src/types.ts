export interface Vector2 {
  x: number;
  y: number;
}

export interface GameObject {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface IceBlock extends GameObject {
  id: string;
  platformIndex: number;
  health: number;
  maxHealth: number;
  cracked: boolean;
  destroyed: boolean;
  hasFish: boolean;
  shakeTime: number;
}

export interface Platform {
  index: number;
  y: number;
  iceBlocks: IceBlock[];
}

export interface Penguin extends GameObject {
  velocityX: number;
  velocityY: number;
  isFalling: boolean;
  currentPlatform: number;
  isAttacking: boolean;
  attackCooldown: number;
  facingRight: boolean;
  invincible: boolean;
  invincibleTime: number;
}

export interface Enemy extends GameObject {
  id: string;
  velocityX: number;
  currentPlatform: number;
  direction: number;
}

export interface Fish extends GameObject {
  id: string;
  collected: boolean;
  platformIndex: number;
}

export interface GameState {
  score: number;
  lives: number;
  level: number;
  isPaused: boolean;
  isGameOver: boolean;
  isPlaying: boolean;
}

export interface User {
  id?: number;
  username: string;
  token?: string;
}

export interface ScoreEntry {
  id?: number;
  username: string;
  score: number;
  level: number;
  created_at?: string;
}

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  message?: string;
}

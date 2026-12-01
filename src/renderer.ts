import type { Direction, GameSnapshot, Point } from './types';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export class SnakeRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private gridCols: number;
  private gridRows: number;
  private cellSize = 20;
  private logicalSize = 400;
  private particles: Particle[] = [];
  private shakeTimeLeft = 0;
  private shakeIntensity = 0;
  private reducedMotionQuery: MediaQueryList;

  constructor(canvas: HTMLCanvasElement, gridCols: number, gridRows: number) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = context;
    this.gridCols = gridCols;
    this.gridRows = gridRows;
    this.reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  }

  public resize(containerWidth: number, containerHeight: number): void {
    const maxSquare = Math.max(200, Math.floor(Math.min(containerWidth, containerHeight)));
    this.cellSize = Math.max(10, Math.floor(maxSquare / this.gridCols));
    this.logicalSize = this.cellSize * this.gridCols;

    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    this.canvas.width = this.logicalSize * dpr;
    this.canvas.height = this.logicalSize * dpr;
    this.canvas.style.width = `${this.logicalSize}px`;
    this.canvas.style.height = `${this.logicalSize}px`;

    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  public spawnBurst(gridPos: Point, color: string, count = 14): void {
    if (this.reducedMotionQuery.matches) return;

    const cx = (gridPos.x + 0.5) * this.cellSize;
    const cy = (gridPos.y + 0.5) * this.cellSize;

    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const speed = (1.5 + Math.random() * 2.8) * (this.cellSize / 20);
      const maxLife = 260 + Math.random() * 180;
      this.particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: maxLife,
        maxLife,
        color,
        size: 2.2 + Math.random() * 2.4,
      });
    }
  }

  public triggerShake(durationMs = 240, intensity = 6): void {
    if (this.reducedMotionQuery.matches) return;
    this.shakeTimeLeft = durationMs;
    this.shakeIntensity = intensity;
  }

  public clearEffects(): void {
    this.particles = [];
    this.shakeTimeLeft = 0;
  }

  public render(snapshot: GameSnapshot, alpha: number, deltaMs: number, nowMs: number): void {
    const ctx = this.ctx;
    const size = this.logicalSize;
    const cell = this.cellSize;

    ctx.save();

    // Screen shake offset
    if (this.shakeTimeLeft > 0 && !this.reducedMotionQuery.matches) {
      this.shakeTimeLeft = Math.max(0, this.shakeTimeLeft - deltaMs);
      const progress = this.shakeTimeLeft / 240;
      const mag = this.shakeIntensity * progress;
      const dx = (Math.random() - 0.5) * 2 * mag;
      const dy = (Math.random() - 0.5) * 2 * mag;
      ctx.translate(dx, dy);
    }

    // Background
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, size, size);

    // Subtle grid lines
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 1; x < this.gridCols; x++) {
      const px = x * cell + 0.5;
      ctx.moveTo(px, 0);
      ctx.lineTo(px, size);
    }
    for (let y = 1; y < this.gridRows; y++) {
      const py = y * cell + 0.5;
      ctx.moveTo(0, py);
      ctx.lineTo(size, py);
    }
    ctx.stroke();

    // Standard food (circle + pulsing ring)
    this.drawStandardFood(snapshot.food, nowMs);

    // Timed bonus food (diamond + pulsing ring + timer arc)
    if (snapshot.bonusFood) {
      const remaining = Math.max(0, snapshot.bonusFood.expiresAt - nowMs);
      const ratio = Math.min(1, remaining / snapshot.bonusFood.durationMs);
      this.drawBonusFood(snapshot.bonusFood.pos, ratio, nowMs);
    }

    // Snake interpolation factor
    const interp = snapshot.status === 'PLAYING' ? Math.max(0, Math.min(1, alpha)) : 1;
    this.drawSnake(snapshot.snake, snapshot.prevSnake, snapshot.direction, interp);

    // Particles
    this.updateAndDrawParticles(deltaMs);

    ctx.restore();
  }

  private drawStandardFood(pos: Point, nowMs: number): void {
    const ctx = this.ctx;
    const cell = this.cellSize;
    const cx = (pos.x + 0.5) * cell;
    const cy = (pos.y + 0.5) * cell;
    const pulse = this.reducedMotionQuery.matches ? 0.5 : (Math.sin(nowMs * 0.006) + 1) * 0.5;

    // Outer pulsing ring
    ctx.beginPath();
    ctx.arc(cx, cy, cell * (0.34 + pulse * 0.14), 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(244, 63, 94, ${0.45 - pulse * 0.25})`;
    ctx.lineWidth = Math.max(1.5, cell * 0.08);
    ctx.stroke();

    // Core pellet
    ctx.beginPath();
    ctx.arc(cx, cy, cell * 0.31, 0, Math.PI * 2);
    ctx.fillStyle = '#F43F5E';
    ctx.fill();

    // Specular highlight
    ctx.beginPath();
    ctx.arc(cx - cell * 0.09, cy - cell * 0.09, cell * 0.08, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.fill();
  }

  private drawBonusFood(pos: Point, timeRatio: number, nowMs: number): void {
    const ctx = this.ctx;
    const cell = this.cellSize;
    const cx = (pos.x + 0.5) * cell;
    const cy = (pos.y + 0.5) * cell;
    const pulse = this.reducedMotionQuery.matches ? 0.5 : (Math.sin(nowMs * 0.01) + 1) * 0.5;

    // Countdown ring
    ctx.beginPath();
    ctx.arc(
      cx,
      cy,
      cell * 0.45,
      -Math.PI / 2,
      -Math.PI / 2 + Math.PI * 2 * timeRatio
    );
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
    ctx.lineWidth = Math.max(1.5, cell * 0.09);
    ctx.stroke();

    // Diamond shape (colorblind-safe distinction from circle food)
    const r = cell * (0.29 + pulse * 0.04);
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r, cy);
    ctx.lineTo(cx, cy + r);
    ctx.lineTo(cx - r, cy);
    ctx.closePath();
    ctx.fillStyle = '#FBBF24';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 0.45);
    ctx.lineTo(cx + r * 0.45, cy);
    ctx.lineTo(cx, cy + r * 0.45);
    ctx.lineTo(cx - r * 0.45, cy);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.fill();
  }

  private drawSnake(
    snake: Point[],
    prevSnake: Point[],
    direction: Direction,
    interp: number
  ): void {
    const ctx = this.ctx;
    const cell = this.cellSize;
    const pad = Math.max(1, cell * 0.07);
    const segSize = cell - pad * 2;
    const radius = Math.max(3, segSize * 0.28);

    for (let i = snake.length - 1; i >= 0; i--) {
      const curr = snake[i];
      const prev = prevSnake[Math.min(i, prevSnake.length - 1)] ?? curr;

      const gx = prev.x + (curr.x - prev.x) * interp;
      const gy = prev.y + (curr.y - prev.y) * interp;

      const x = gx * cell + pad;
      const y = gy * cell + pad;
      const isHead = i === 0;

      ctx.fillStyle = isHead ? '#4ADE80' : '#22C55E';
      this.roundRect(ctx, x, y, segSize, segSize, radius);
      ctx.fill();

      if (isHead) {
        this.drawHeadEyes(x, y, segSize, direction);
      }
    }
  }

  private drawHeadEyes(x: number, y: number, segSize: number, direction: Direction): void {
    const ctx = this.ctx;
    const eyeRadius = Math.max(1.6, segSize * 0.11);
    const cx = x + segSize / 2;
    const cy = y + segSize / 2;
    const forward = segSize * 0.18;
    const side = segSize * 0.2;

    let e1: Point;
    let e2: Point;

    switch (direction) {
      case 'RIGHT':
        e1 = { x: cx + forward, y: cy - side };
        e2 = { x: cx + forward, y: cy + side };
        break;
      case 'LEFT':
        e1 = { x: cx - forward, y: cy - side };
        e2 = { x: cx - forward, y: cy + side };
        break;
      case 'UP':
        e1 = { x: cx - side, y: cy - forward };
        e2 = { x: cx + side, y: cy - forward };
        break;
      case 'DOWN':
        e1 = { x: cx - side, y: cy + forward };
        e2 = { x: cx + side, y: cy + forward };
        break;
    }

    ctx.fillStyle = '#052E16';
    ctx.beginPath();
    ctx.arc(e1.x, e1.y, eyeRadius, 0, Math.PI * 2);
    ctx.arc(e2.x, e2.y, eyeRadius, 0, Math.PI * 2);
    ctx.fill();
  }

  private updateAndDrawParticles(deltaMs: number): void {
    if (this.particles.length === 0) return;

    const ctx = this.ctx;
    const dtFactor = deltaMs / 16.67;

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= deltaMs;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }

      p.x += p.vx * dtFactor;
      p.y += p.vy * dtFactor;
      p.vx *= 0.94;
      p.vy *= 0.94;

      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  private roundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
  ): void {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  }
}

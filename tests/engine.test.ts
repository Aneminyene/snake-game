import assert from 'node:assert/strict';
import test from 'node:test';
import { SnakeEngine } from '../src/engine.ts';

test('starts in READY state with 3 segments and transitions to PLAYING on valid input', () => {
  const engine = new SnakeEngine({ gridCols: 20, gridRows: 20 }, 0, () => 0);
  assert.equal(engine.getStatus(), 'READY');
  assert.equal(engine.getSnapshot().snake.length, 3);

  // Opposite of initial RIGHT direction should be ignored
  assert.equal(engine.enqueueDirection('LEFT'), false);
  assert.equal(engine.getStatus(), 'READY');

  // Valid direction starts gameplay
  assert.equal(engine.enqueueDirection('UP'), true);
  assert.equal(engine.getStatus(), 'PLAYING');
});

test('2-slot FIFO input queue handles rapid U-turn within a single tick without 180 reversal', () => {
  const engine = new SnakeEngine({ gridCols: 20, gridRows: 20 }, 0, () => 0);
  engine.enqueueDirection('RIGHT'); // Starts moving RIGHT

  // Rapidly press UP then LEFT before next tick
  assert.equal(engine.enqueueDirection('UP'), true);
  assert.equal(engine.enqueueDirection('LEFT'), true);
  // 3rd input in same tick is dropped (2-slot cap)
  assert.equal(engine.enqueueDirection('DOWN'), false);

  // Tick 1: turns UP
  const step1 = engine.step(1000);
  assert.equal(step1.turned, true);
  assert.equal(engine.getSnapshot().direction, 'UP');

  // Tick 2: turns LEFT
  const step2 = engine.step(1130);
  assert.equal(step2.turned, true);
  assert.equal(engine.getSnapshot().direction, 'LEFT');
});

test('prevents direct 180-degree reversal during PLAYING', () => {
  const engine = new SnakeEngine({ gridCols: 20, gridRows: 20 }, 0, () => 0);
  engine.enqueueDirection('RIGHT');
  assert.equal(engine.enqueueDirection('LEFT'), false);
});

test('detects wall collision and transitions to GAME_OVER', () => {
  const engine = new SnakeEngine({ gridCols: 10, gridRows: 10 }, 0, () => 0);
  engine.enqueueDirection('RIGHT');

  let gameOver = false;
  for (let i = 0; i < 10; i++) {
    const res = engine.step(1000 + i * 130);
    if (res.gameOver) {
      gameOver = true;
      break;
    }
  }
  assert.equal(gameOver, true);
  assert.equal(engine.getStatus(), 'GAME_OVER');
});

test('grows, scales speed, and spawns bonus food every 5 eats', () => {
  const engine = new SnakeEngine(
    {
      gridCols: 20,
      gridRows: 20,
      baseTickMs: 130,
      minTickMs: 55,
      speedStepMs: 10,
      foodsPerSpeedLevel: 5,
    },
    0,
    () => 0
  );

  // Access food placement via snapshot and steer to it
  engine.enqueueDirection('RIGHT');

  // Simulate eating 5 foods by stepping until score increases 5 times or using deterministic board
  // Let's use a 4x4 board where food spawns predictably and snake can loop
  const smallEngine = new SnakeEngine(
    {
      gridCols: 20,
      gridRows: 20,
      baseTickMs: 130,
      minTickMs: 55,
      speedStepMs: 10,
      foodsPerSpeedLevel: 5,
    },
    0,
    (() => {
      let i = 0;
      const vals = [0.25, 0.55, 0.75, 0.35, 0.65, 0.15];
      return () => vals[i++ % vals.length];
    })()
  );
  smallEngine.enqueueDirection('UP');
  let eats = 0;
  let now = 1000;
  for (let steps = 0; steps < 300 && eats < 5; steps++) {
    const snap = smallEngine.getSnapshot();
    const head = snap.snake[0];
    const food = snap.food;
    if (head.x < food.x && snap.direction !== 'LEFT') smallEngine.enqueueDirection('RIGHT');
    else if (head.x > food.x && snap.direction !== 'RIGHT') smallEngine.enqueueDirection('LEFT');
    else if (head.y < food.y && snap.direction !== 'UP') smallEngine.enqueueDirection('DOWN');
    else if (head.y > food.y && snap.direction !== 'DOWN') smallEngine.enqueueDirection('UP');
    else if (head.x === food.x && ((head.y < food.y && snap.direction === 'UP') || (head.y > food.y && snap.direction === 'DOWN'))) {
      smallEngine.enqueueDirection(head.x > 0 ? 'LEFT' : 'RIGHT');
    } else if (head.y === food.y && ((head.x < food.x && snap.direction === 'LEFT') || (head.x > food.x && snap.direction === 'RIGHT'))) {
      smallEngine.enqueueDirection(head.y > 0 ? 'UP' : 'DOWN');
    }

    now += 130;
    const ev = smallEngine.step(now);
    if (ev.ateFood) eats++;
    if (ev.gameOver) break;
  }

  assert.equal(eats, 5);
  const finalSnap = smallEngine.getSnapshot();
  assert.equal(finalSnap.speedLevel, 1);
  assert.equal(finalSnap.currentTickMs, 120);
  assert.ok(finalSnap.bonusFood !== null);
  assert.ok(finalSnap.score >= 50);
});

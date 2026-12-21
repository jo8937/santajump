const { test, expect } = require('@playwright/test');

async function boot(page) {
  // Capture the real engine instance from the vendor global without changing game code.
  await page.addInitScript(() => {
    Object.defineProperty(window, 'Phaser', {
      configurable: true,
      set(engine) {
        Object.defineProperty(window, 'Phaser', { value: engine, writable: true, configurable: true });
        const Game = engine.Game;
        engine.Game = class extends Game {
          constructor(...args) {
            super(...args);
            window.classicTestGame = this;
          }
        };
      },
    });
  });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await page.getByRole('link', {name: 'Classic', exact: true}).click();
  await expect(page.locator('#game canvas')).toBeVisible();
  await expect.poll(() => page.evaluate(() => {
    const game = window.classicTestGame;
    const scene = game && game.scene.getScene('MainScene');
    return scene && scene.sys.isActive() && scene.stage.getTotalFloor();
  })).toBe(19);
  return errors;
}

test('classic loads real assets, lands, and jumps via the primary input', async ({ page, isMobile }, info) => {
  const errors = await boot(page);
  const state = () => page.evaluate(() => {
    const game = window.classicTestGame;
    const main = game.scene.getScene('MainScene');
    const santa = main.stage.santa;
    return {
      y: santa.body.y,
      vy: santa.body.velocity.y,
      lastY: santa.lastLandedPanelPos.y,
      canvasWidth: game.canvas.getBoundingClientRect().width,
      viewport: window.visualViewport.width,
      visibleTextures: ['bg', 'panel', 'santa', 'icespear'].every(key => game.textures.exists(key)),
      loadedAudio: ['bgm', 'jump'].every(key => game.cache.audio.exists(key)),
    };
  });
  await expect.poll(async () => (await state()).lastY).toBeGreaterThan(0);
  const before = await state();
  expect(before.visibleTextures).toBe(true);
  expect(before.loadedAudio).toBe(true);
  expect(before.canvasWidth).toBeLessThanOrEqual(before.viewport + 0.5);
  let touch;
  try {
    if (isMobile) {
      touch = await page.context().newCDPSession(page);
      const box = await page.locator('canvas').boundingBox();
      await touch.send('Input.dispatchTouchEvent', {
        type: 'touchStart', touchPoints: [{ x: box.x + 120, y: box.y + 360 }],
      });
    } else {
      await page.keyboard.down('Space');
    }
    await expect.poll(async () => (await state()).vy, { timeout: 2500, intervals: [50, 75] }).toBeLessThan(-300);
    await expect.poll(async () => (await state()).y, { timeout: 2500, intervals: [50, 75] }).toBeLessThan(before.y - 35);
    await page.locator('canvas').screenshot({ path: info.outputPath('classic-jump.png'), scale: 'css' });
  } finally {
    if (touch) await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    else if (!isMobile) await page.keyboard.up('Space');
  }
  expect(errors).toEqual([]);
});

test('Endless opens from the menu, jumps, ends and retries the same seed', async ({ page, isMobile }, info) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'Phaser', {
      configurable: true,
      set(engine) {
        Object.defineProperty(window, 'Phaser', { value: engine, writable: true, configurable: true });
        const Game = engine.Game;
        engine.Game = class extends Game {
          constructor(...args) { super(...args); window.classicTestGame = this; }
        };
      },
    });
  });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await expect(page.getByRole('heading', {name: 'SantaJump'})).toBeVisible();
  await page.screenshot({path:info.outputPath('mode-menu.png'),scale:'css'});
  await page.getByRole('link', {name: 'Endless ascent'}).click();
  const canvas = page.locator('canvas');
  await expect(canvas).toBeVisible();
  const state = () => page.evaluate(() => {
    const scene = window.classicTestGame?.scene.getScene('EndlessScene');
    return scene?.run && { highest: scene.run.highest, seed: scene.seed };
  });
  await expect.poll(async () => (await state())?.seed).toBeDefined();
  const seed = (await state()).seed;
  let touch;
  if (isMobile) {
    touch = await page.context().newCDPSession(page);
    const box = await canvas.boundingBox();
    await touch.send('Input.dispatchTouchEvent', {type:'touchStart',touchPoints:[{x:box.x+125,y:box.y+320}]});
  } else {
    await page.keyboard.down('Space');
  }
  try {
    await expect.poll(async () => (await state()).highest).toBeGreaterThan(45);
    await canvas.screenshot({path:info.outputPath('endless-play.png'),scale:'css'});
  } finally {
    if (touch) await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    else await page.keyboard.up('Space');
  }
  await expect(page.getByRole('heading',{name:'Run over'})).toBeVisible({timeout:10000});
  const record = await page.evaluate(() => JSON.parse(localStorage.getItem('santajump.endless.record.v1')));
  expect(record.height).toBeGreaterThan(45);
  expect(record.gifts).toBeGreaterThanOrEqual(0);
  await expect(page.locator('#run-record')).toContainText('New best');

  await page.getByRole('link',{name:'Retry same map'}).click();
  await expect.poll(async () => (await state())?.seed).toBe(seed);
  await expect(page.getByRole('heading',{name:'Run over'})).toBeHidden();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('santajump.endless.record.v1')))).toEqual(record);
  await page.getByRole('link',{name:'Mode select'}).click();
  await expect(page.getByRole('heading',{name:'SantaJump'})).toBeVisible();
  expect(errors).toEqual([]);
});

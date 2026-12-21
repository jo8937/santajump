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

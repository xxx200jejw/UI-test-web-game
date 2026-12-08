const { test, expect } = require('@playwright/test');
const cells = page => page.locator('.grid > div');
const score = page => page.locator('#score');

// Seed only the DOM because this version reads tile values from it.
// Select the first empty cell for each spawn, without changing game files.
async function seed(page, values) {
  await cells(page).evaluateAll((els, board) => {
    els.forEach((el, i) => { el.textContent = String(board[i] ?? 0); });
  }, values);
  await page.evaluate(() => {
    Math.random = () => {
      const tiles = [...document.querySelectorAll('.grid > div')];
      const i = tiles.findIndex(el => el.textContent === '0');
      if (i < 0) throw new Error('Spawn requested on a full fixture');
      return (i + 0.5) / tiles.length;
    };
  });
}

// Keep page dialogs observable without blocking further keyboard input.
test.beforeEach(async ({ page }) => {
  page.on('dialog', dialog => dialog.accept());
  await page.goto('/');
});

test('TC01: game loads and displays 16 tiles', async ({ page }) => {
  await expect(page.locator('.header')).toHaveText('2048 Game');
  await expect(cells(page)).toHaveCount(16);
});

test('TC02: two starting tiles and score zero', async ({ page }) => {
  await expect(cells(page).filter({ hasText: /^2$/ })).toHaveCount(2);
  await expect(cells(page).filter({ hasText: /^0$/ })).toHaveCount(14);
  await expect(score(page)).toHaveText('0');
  await page.screenshot({ path: test.info().outputPath('opening-board.png') });
});

test('TC03: left slides a tile to column 1', async ({ page }) => {
  await seed(page, [0, 4]);
  await page.keyboard.press('ArrowLeft');
  await expect(cells(page).nth(0)).toHaveText('4');
});

test('TC04: two twos merge and add four points', async ({ page }) => {
  await seed(page, [2, 2]);
  await page.keyboard.press('ArrowLeft');
  await expect(cells(page).nth(0)).toHaveText('4');
  await expect(score(page)).toHaveText('4');
});

for (const [id, key, from, to] of [
  ['TC05', 'ArrowRight', 1, 3],
  ['TC06', 'ArrowUp', 4, 0],
  ['TC07', 'ArrowDown', 4, 12],
]) {
  test(id + ': ' + key + ' slides the tile', async ({ page }) => {
    const values = Array(16).fill(0);
    values[from] = 4;
    await seed(page, values);
    await page.keyboard.press(key);
    await expect(cells(page).nth(to)).toHaveText('4');
  });
}

test('TC08: refresh resets a changed board and score', async ({ page }) => {
  await seed(page, [2, 2]);
  await page.keyboard.press('ArrowLeft');
  await expect(score(page)).toHaveText('4');
  await page.reload();
  await expect(cells(page).filter({ hasText: /^2$/ })).toHaveCount(2);
  await expect(score(page)).toHaveText('0');
});

test('TC09: four equal tiles merge once per pair', async ({ page }) => {
  await seed(page, [2, 2, 2, 2]);
  await page.keyboard.press('ArrowLeft');
  await expect(cells(page).nth(0)).toHaveText('4');
  await expect(cells(page).nth(1)).toHaveText('4');
  await expect(score(page)).toHaveText('8');
});

test('TC10 / BUG-001: a blocked direction does not spawn a tile', async ({ page }) => {
  await seed(page, [4]);
  await page.keyboard.press('ArrowLeft');
  await page.screenshot({ path: test.info().outputPath('blocked-left.png') });
  expect(await cells(page).allTextContents()).toEqual(
    ['4', ...Array(15).fill('0')],
  );
});

test('TC11 / BUG-002: full board with legal merge stays playable', async ({ page }) => {
  const dialogs = [];
  page.on('dialog', dialog => dialogs.push(dialog.message()));
  await seed(page, [
    0, 4, 8, 16, 4, 16, 32, 64, 16, 32, 64, 128, 32, 64, 128, 256,
  ]);
  await page.keyboard.press('ArrowLeft');
  const filled = await cells(page).allTextContents();
  expect(filled).not.toContain('0');
  expect(filled[0] === filled[4]).toBe(true);
  await page.screenshot({ path: test.info().outputPath('full-with-merge.png') });
  expect(dialogs).not.toContain('Game Over!! Refresh the page to play again.');
  await page.keyboard.press('ArrowUp');
  await expect(score(page)).toHaveText('8');
});

test('TC12: full checkerboard without legal merges ends game', async ({ page }) => {
  // Left shifts only the first row; force the final spawn to be a 2.
  await seed(page, [0, 2, 4, 8, 4, 2, 4, 8, 2, 4, 2, 4, 8, 2, 4, 2]);
  const dialogs = [];
  page.on('dialog', dialog => dialogs.push(dialog.message()));
  await page.keyboard.press('ArrowLeft');
  expect(dialogs).toContain('Game Over!! Refresh the page to play again.');
});

test('TC13 / BUG-003: a horizontal merge to 2048 shows the win dialog', async ({ page }) => {
  const dialogs = [];
  page.on('dialog', dialog => dialogs.push(dialog.message()));
  await seed(page, [1024, 1024]);
  await page.keyboard.press('ArrowLeft');
  await expect(cells(page).nth(0)).toHaveText('2048');
  await expect(score(page)).toHaveText('2048');
  expect(dialogs).toContain('Congratulations!! Refresh the page to play again.');
});

test('TC14 / BUG-004: horizontal merge does not wrap across rows', async ({ page }) => {
  await seed(page, [4, 8, 16, 2, 2, 4, 8, 16]);
  await page.keyboard.press('ArrowLeft');
  const board = await cells(page).allTextContents();
  expect(board.slice(0, 8)).toEqual(['4','8','16','2','2','4','8','16']);
  await expect(score(page)).toHaveText('0');
});

test('TC15: a vertical merge to 2048 shows the win dialog', async ({ page }) => {
  const dialogs = [];
  page.on('dialog', dialog => dialogs.push(dialog.message()));
  await seed(page, [1024, 0, 0, 0, 1024]);
  await page.keyboard.press('ArrowUp');
  await expect(cells(page).nth(0)).toHaveText('2048');
  expect(dialogs).toContain('Congratulations!! Refresh the page to play again.');
});

const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page }) => {

  await page.goto('/');

});

// TEST 1: Kas mäng avaneb?

test('Mäng avaneb korrektselt', async ({ page }) => {

  await expect(page.locator('.header')).toHaveText('2048 Game');

  await expect(page.locator('.grid div')).toHaveCount(16);

});

// TEST 2: Kas mängu algseis on õige?

test('Mängu alguses on kaks numbrit ja skoor on null', async ({ page }) => {

  const cells = page.locator('.grid div');

  await expect(cells).toHaveCount(16);

  await expect(cells.filter({ hasText: /^2$/ })).toHaveCount(2);

  await expect(page.locator('#score')).toHaveText('0');

});

// TEST 3: Kas numbrid liiguvad vasakule?

test('Numbrid liiguvad vasakule', async ({ page }) => {

  const cells = page.locator('.grid div');

  // Valmistame testi jaoks ette kindla mängulaua.

  await cells.evaluateAll((elements) => {

    elements.forEach((cell) => {

      cell.textContent = '0';

    });

    elements[1].textContent = '2';

  });

  // Vajutame vasakule nooleklahvi.

  await page.keyboard.press('ArrowLeft');

  // Kontrollime, kas number jõudis esimesele ruudule.

  await expect(cells.nth(0)).toHaveText('2');

});

// TEST 4: Kas kahe sama numbriga ruudu ühendamisel skoor suureneb?

test('Kahe numbri ühendamisel skoor suureneb', async ({ page }) => {

  const cells = page.locator('.grid div');

  // Valmistame ette kindla mängulaua.

  await cells.evaluateAll((elements) => {

    elements.forEach((cell) => {

      cell.textContent = '0';

    });

    elements[0].textContent = '2';

    elements[1].textContent = '2';

  });

  // Liigutame numbrid vasakule.

  await page.keyboard.press('ArrowLeft');

  // Kontrollime, kas kaks 2 numbrit ühendati 4-ks.

  await expect(cells.nth(0)).toHaveText('4');

  // Kontrollime, kas skoor suurenes.

  await expect(page.locator('#score')).toHaveText('4');

});

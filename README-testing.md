# 2048 UI tests

Run from the root of this fork in a GitHub Codespace:

```bash
npm install
npx playwright install --with-deps chromium
npm test
npm run report
```

All 15 Chromium cases are in `tests/game.spec.js`. For only the four assignment cases, run `npx playwright test -g 'TC0[1-4]'`. Keep the original game unchanged. Failing checks reproduce gameplay bugs. The opening-board screenshot is saved in `test-results/`.

Optional logic-only check: `node tests/node-fallback.cjs script.js index.html`. This does not launch a browser.

# 2048 UI testing

`tests/game.spec.js` contains the four tests provided in section 12 of the assignment handout. The original game files are unchanged.

```sh
npm install
npx playwright install --with-deps chromium
npx playwright test
npx playwright show-report
```

The GitHub Actions workflow runs the same four tests and uploads the Playwright HTML report and screenshots. Its separate browser evidence step is for the exercise's bug-hunting section; it adds no tests to the Playwright suite.

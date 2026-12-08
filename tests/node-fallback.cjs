// Runs the same assertions against upstream script.js in a minimal DOM.
// This is not a browser run. Only Playwright can produce browser screenshots.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const path = require('node:path');
const src = fs.readFileSync(process.argv[2] ?? 'script.js', 'utf8');
const html = fs.readFileSync(process.argv[3] ?? 'index.html', 'utf8');
const tests = [];
const befores = [];
const test = (name, fun) => tests.push({ name, fun });
test.beforeEach = fn => befores.push(fn);
test.info = () => ({ outputPath: name => name });
function expect(actual) {
  function checkToContain(x) {
    assert.ok(actual.includes(x), JSON.stringify(actual) + ' does not contain ' + x);
  }
  return {
    toHaveText(v) { assert.equal(actual.text(), v); },
    toHaveCount(n) { assert.equal(actual.count(), n); },
    toEqual(v) { assert.equal(JSON.stringify(actual), JSON.stringify(v), "Actual: " + JSON.stringify(actual) + "; expected: " + JSON.stringify(v)); },
    toBe(v) { assert.equal(actual, v); },
    toContain: checkToContain,
    not: { toContain(x) { assert.ok(!actual.includes(x), JSON.stringify(actual) + ' unexpectedly contains ' + x); } },
  };
}

function fakePage() {
  const handlers = [];
  let ctx, listener, getTiles, header, score;
  function reset() {
    const tiles = [];
    let randomCall = 0;
    const element = (initial) => {
      let value = String(initial);
      return {
        get innerHTML() { return value; }, set innerHTML(v) { value = String(v); },
        get textContent() { return value; }, set textContent(v) { value = String(v); },
      };
    };
    header = element(html.match(/class\s*=\s*"header"[^>]*>\s*([^<]+)/)?.[1]?.trim() ?? '');
    score = element(html.match(/id="score"[^>]*>\s*([^<]+)/)?.[1]?.trim() ?? '');
    getTiles = () => tiles;
    const events = {};
    const document = {
      addEventListener(k, fn) { events[k] = fn; },
      removeEventListener(k, fn) { if (events[k] === fn) delete events[k]; },
      querySelector() { return { appendChild: node => tiles.push(node) }; },
      querySelectorAll() { return tiles; },
      getElementById() { return score; },
      createElement() { return element('0'); },
    };
    const math = Object.create(Math);
    math.random = () => ((randomCall++ % 16) + 0.5) / 16;
    ctx = vm.createContext({ document, Math: math,
      alert: message => handlers.forEach(fn => fn({ message: () => message, accept() {} })),
    });
    vm.runInContext(src, ctx, { filename: 'upstream-script.js' });
    events.DOMContentLoaded();
    listener = key => events.keyup?.({ keyCode: { ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40 }[key] });
  }
  function locator(els) {
    return {
      text: () => els[0]?.textContent,
      count: () => els.length,
      nth: i => locator(els.slice(i, i + 1)),
      filter: ({ hasText }) => locator(els.filter(el => hasText.test(el.textContent))),
      evaluateAll: (fn, values) => fn(els, values),
      allTextContents: () => els.map(el => el.textContent),
    };
  }
  return {
    goto: reset, reload: reset, on: (evt, fn) => handlers.push(fn),
    evaluate: fn => vm.runInContext('(' + fn.toString() + ')()', ctx),
    screenshot: () => undefined,
    locator: selector => locator(selector === '.header' ? [header] : selector === '#score' ? [score] : getTiles()),
    keyboard: { press: key => listener(key) },
  };
}

const spec = fs.readFileSync(path.join(__dirname, 'game.spec.js'), 'utf8');
vm.runInThisContext('(function(require){' + spec + '\n})', { filename: 'tests/game.spec.js' })(name => {
  if (name !== '@playwright/test') throw new Error('Unexpected import: ' + name);
  return { test, expect };
});
(async () => {
  let failing = 0;
  console.log('Node DOM fallback: no Chromium was used.');
  for (const { name, fun } of tests) {
    const page = fakePage();
    try {
      for (const before of befores) await before({ page });
      await fun({ page });
      console.log('PASS ' + name);
    } catch (e) {
      failing++;
      console.log('FAIL ' + name + '\n     ' + e.message.replace(/\n/g, '\n     '));
    }
  }
  console.log(tests.length + ' checks: ' + (tests.length - failing) + ' passed, ' + failing + ' failed.');
  process.exitCode = failing ? 1 : 0;
})();

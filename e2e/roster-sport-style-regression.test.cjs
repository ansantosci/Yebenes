'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
const js = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
test('sports fixture layout rules survive frontend changes', () => {
  for (const selector of ['.roster-sport-fixture','.roster-fixture-day','.roster-fixture-team','.roster-fixture-score','.roster-fixture-home','.roster-fixture-away']) {
    assert.ok(css.includes(selector+'{'), `Missing CSS selector: ${selector}`);
    assert.ok(js.includes(selector.slice(1)), `Missing fixture class in app: ${selector}`);
  }
  assert.match(css, /\.roster-sport-fixture\{display:grid;grid-template-columns:/);
});
test('form badges and responsive fixture layout are styled', () => {
  for (const selector of ['.roster-form-overview','.roster-form-sequence','.roster-form-match','.roster-form-dot','.roster-form-dot--V','.roster-form-dot--E','.roster-form-dot--D','.roster-form-totals']) {
    assert.ok(css.includes(selector+'{'), `Missing CSS selector: ${selector}`);
  }
  assert.match(css, /@media\(max-width:670px\)\{\.roster-sport-fixture/);
});

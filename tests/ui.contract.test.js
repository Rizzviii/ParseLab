'use strict';
const fs = require('fs');
const assert = require('assert');

const html = fs.readFileSync('index.html', 'utf8');
const app = fs.readFileSync('js/app.js', 'utf8');
const css = fs.readFileSync('css/styles.css', 'utf8');
const ids = [...app.matchAll(/\$\('([^']+)'\)/g)].map(match => match[1]);
const uniqueIds = [...new Set(ids)];

for (const id of uniqueIds) {
  assert.match(html, new RegExp(`id=["']${id}["']`), `app.js references missing element #${id}`);
}
for (const asset of ['css/styles.css', 'js/ll1.js', 'js/app.js']) {
  assert.ok(html.includes(asset), `index.html does not load ${asset}`);
}
for (const required of ['grammarInput', 'stringInput', 'firstSets', 'followSets', 'tableWrap', 'stackView', 'inputView', 'lookaheadView', 'actionExplanation', 'operationView', 'previousButton', 'nextButton', 'resetButton', 'traceBody']) {
  assert.match(html, new RegExp(`id=["']${required}["']`), `proposal feature element #${required} is missing`);
}
assert.match(css, /\.parse-table td\.conflict/, 'conflict highlighting style is missing');
assert.match(css, /\.token\.active/, 'active stack/input highlighting is missing');
assert.match(css, /\.op\.push/, 'push-operation emphasis is missing');
assert.match(css, /@media\(max-width:/, 'responsive layout rules are missing');

console.log(`UI contract passed: ${uniqueIds.length} bindings and all required proposal controls verified.`);

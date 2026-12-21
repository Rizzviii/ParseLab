'use strict';
const assert = require('assert');
const LL1 = require('../js/ll1.js');

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log(`✓ ${name}`); }
  catch (error) { console.error(`✗ ${name}\n  ${error.message}`); process.exitCode = 1; }
}
const expression = "E -> T E'\nE' -> + T E' | ε\nT -> F T'\nT' -> * F T' | ε\nF -> ( E ) | id";

test('parses alternatives and identifies symbols', () => {
  const g = LL1.parseGrammar(expression);
  assert.deepStrictEqual(g.errors, []); assert.strictEqual(g.start, 'E');
  assert.strictEqual(g.productions.length, 8); assert.deepStrictEqual(g.terminals, ['+', '*', '(', ')', 'id']);
});
test('calculates FIRST sets with epsilon', () => {
  const a = LL1.analyze(expression);
  assert.deepStrictEqual([...a.first.get('E')].sort(), ['(', 'id']);
  assert.deepStrictEqual([...a.first.get("E'")].sort(), ['+', 'ε']);
});
test('calculates FOLLOW sets through nullable suffixes', () => {
  const a = LL1.analyze(expression);
  assert.deepStrictEqual([...a.follow.get('E')].sort(), ['$', ')']);
  assert.deepStrictEqual([...a.follow.get('T')].sort(), ['$', ')', '+']);
});
test('constructs expected parsing-table entries', () => {
  const a = LL1.analyze(expression);
  assert.strictEqual(LL1.productionText(a.table.get('E').get('id')[0]), "E → T E'");
  assert.strictEqual(LL1.productionText(a.table.get("T'").get('+')[0]), "T' → ε");
  assert.strictEqual(a.conflicts.length, 0);
});
test('accepts a valid expression and retains a full trace', () => {
  const result = LL1.simulate(LL1.analyze(expression), 'id + id * id');
  assert.strictEqual(result.result, 'accepted'); assert.strictEqual(result.steps.at(-1).type, 'accept');
  assert.ok(result.steps.some(step => step.type === 'epsilon')); assert.ok(result.steps.length > 10);
});
test('rejects invalid syntax with a useful parser error', () => {
  const result = LL1.simulate(LL1.analyze(expression), 'id + * id');
  assert.strictEqual(result.result, 'rejected'); assert.strictEqual(result.steps.at(-1).type, 'error');
  assert.match(result.steps.at(-1).explanation, /M\[T, \*\] is empty/);
});
test('handles a completely nullable grammar and empty input', () => {
  const result = LL1.simulate(LL1.analyze('S -> A B\nA -> a | ε\nB -> b | ε'), '');
  assert.strictEqual(result.result, 'accepted');
});
test('detects a FIRST/FIRST conflict', () => {
  const a = LL1.analyze('S -> a A | a B\nA -> c\nB -> d');
  assert.strictEqual(a.conflicts.length, 1); assert.deepStrictEqual([a.conflicts[0].nonterminal, a.conflicts[0].terminal], ['S', 'a']);
});
test('detects direct and indirect left recursion', () => {
  assert.deepStrictEqual(LL1.analyze('E -> E + T | T\nT -> id').leftRecursive, ['E']);
  assert.deepStrictEqual(LL1.analyze('A -> B a | x\nB -> A b | y').leftRecursive.sort(), ['A', 'B']);
});
test('reports malformed and undefined grammar symbols', () => {
  assert.ok(LL1.analyze('S A').errors.length);
  assert.match(LL1.analyze('S -> A x').errors.join(' '), /has no production/);
});
test('reports input tokens outside the terminal alphabet', () => {
  const result = LL1.simulate(LL1.analyze('S -> a'), 'b');
  assert.match(result.errors[0], /not in the grammar/);
});
test('supports quoted uppercase terminals without treating them as undefined', () => {
  const a = LL1.analyze("S -> 'A'");
  assert.deepStrictEqual(a.errors, []); assert.deepStrictEqual(a.grammar.terminals, ['A']);
  assert.strictEqual(LL1.simulate(a, 'A').result, 'accepted');
});
test('supports textual epsilon aliases', () => {
  for (const alias of ['epsilon', 'eps', 'lambda']) {
    const a = LL1.analyze(`S -> ${alias}`);
    assert.deepStrictEqual(a.errors, []); assert.ok(a.first.get('S').has(LL1.EPSILON));
  }
});
test('reserves the end-marker for parser use', () => {
  assert.match(LL1.analyze('S -> $').errors.join(' '), /reserved/);
});
test('records explicit push, pop, and consume operations for visualization', () => {
  const result = LL1.simulate(LL1.analyze('S -> a'), 'a');
  assert.deepStrictEqual(result.steps[0].operation.push, ['$', 'S']);
  assert.deepStrictEqual(result.steps[1].operation, { pop: 'S', push: ['a'] });
  assert.deepStrictEqual(result.steps[2].operation, { pop: 'a', consume: 'a' });
});

if (!process.exitCode) console.log(`\n${passed} tests passed.`);

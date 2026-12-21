(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.LL1 = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const EPSILON = 'ε';
  const END = '$';

  function splitAlternatives(text) {
    const parts = []; let current = ''; let quote = null;
    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      if (quote && char === quote) quote = null;
      else if (!quote && (char === '"' || char === "'") && (i === 0 || /\s/.test(text[i - 1]))) quote = char;
      if (char === '|' && !quote) { parts.push(current); current = ''; } else current += char;
    }
    parts.push(current);
    return parts;
  }

  function tokenizeDetailed(text) {
    const found = []; const regex = /"([^"\\]*(?:\\.[^"\\]*)*)"|'([^'\\]*(?:\\.[^'\\]*)*)'|\S+/g; let match;
    while ((match = regex.exec(text.trim()))) found.push({ value: match[1] ?? match[2] ?? match[0], quoted: match[1] !== undefined || match[2] !== undefined });
    return found;
  }
  function tokenize(text) { return tokenizeDetailed(text).map(token => token.value); }

  function parseGrammar(source) {
    const errors = []; const productions = []; const nonterminals = []; const lines = source.split(/\r?\n/);
    lines.forEach((raw, index) => {
      const line = raw.replace(/#.*$/, '').trim();
      if (!line) return;
      const arrow = line.match(/^(.*?)\s*(?:->|→|::=)\s*(.*)$/);
      if (!arrow) { errors.push(`Line ${index + 1}: expected an arrow (->).`); return; }
      const lhs = arrow[1].trim(); const rhsText = arrow[2].trim();
      if (!lhs || /\s/.test(lhs)) { errors.push(`Line ${index + 1}: the left side must be one non-terminal.`); return; }
      if (lhs === EPSILON || lhs === END) { errors.push(`Line ${index + 1}: “${lhs}” cannot be a non-terminal.`); return; }
      if (!nonterminals.includes(lhs)) nonterminals.push(lhs);
      if (!rhsText) { errors.push(`Line ${index + 1}: the production has no right side; use ε for empty.`); return; }
      splitAlternatives(rhsText).forEach(part => {
        const detailed = tokenizeDetailed(part);
        let symbols = detailed.map(token => !token.quoted && /^(?:epsilon|eps|lambda)$/i.test(token.value) ? EPSILON : token.value);
        if (!symbols.length) { errors.push(`Line ${index + 1}: an empty alternative must be written as ε.`); return; }
        if (symbols.includes(EPSILON) && symbols.length > 1) { errors.push(`Line ${index + 1}: ε must be the only symbol in its alternative.`); return; }
        productions.push({ lhs, rhs: symbols[0] === EPSILON ? [] : symbols, quoted: symbols[0] === EPSILON ? [] : detailed.map(token => token.quoted), line: index + 1 });
      });
    });
    if (!productions.length && !errors.length) errors.push('Enter at least one production.');
    const nonterminalSet = new Set(nonterminals);
    const terminals = [];
    productions.forEach(p => p.rhs.forEach(symbol => {
      if (!nonterminalSet.has(symbol) && symbol !== END && !terminals.includes(symbol)) terminals.push(symbol);
    }));
    // Common convention: an unquoted capitalized symbol on a RHS is intended as a non-terminal.
    productions.forEach(p => p.rhs.forEach((symbol, index) => {
      if (!p.quoted[index] && !nonterminalSet.has(symbol) && /^[A-Z][A-Za-z0-9_']*$/.test(symbol))
        errors.push(`Line ${p.line}: non-terminal “${symbol}” has no production.`);
    }));
    if (productions.some(p => p.rhs.includes(END))) errors.push('The end-marker $ is reserved and must not appear in a production.');
    return { productions, nonterminals, terminals, start: nonterminals[0] || null, errors: [...new Set(errors)] };
  }

  function firstOfSequence(sequence, first, nonterminalSet) {
    const result = new Set();
    if (!sequence.length) { result.add(EPSILON); return result; }
    let nullable = true;
    for (const symbol of sequence) {
      const symbolFirst = nonterminalSet.has(symbol) ? first.get(symbol) : new Set([symbol]);
      for (const value of symbolFirst) if (value !== EPSILON) result.add(value);
      if (!symbolFirst.has(EPSILON)) { nullable = false; break; }
    }
    if (nullable) result.add(EPSILON);
    return result;
  }

  function computeFirst(grammar) {
    const nts = new Set(grammar.nonterminals); const first = new Map(grammar.nonterminals.map(n => [n, new Set()]));
    let changed = true;
    while (changed) {
      changed = false;
      for (const p of grammar.productions) {
        for (const value of firstOfSequence(p.rhs, first, nts)) {
          if (!first.get(p.lhs).has(value)) { first.get(p.lhs).add(value); changed = true; }
        }
      }
    }
    return first;
  }

  function computeFollow(grammar, first) {
    const nts = new Set(grammar.nonterminals); const follow = new Map(grammar.nonterminals.map(n => [n, new Set()]));
    follow.get(grammar.start).add(END); let changed = true;
    while (changed) {
      changed = false;
      for (const p of grammar.productions) for (let i = 0; i < p.rhs.length; i++) {
        const symbol = p.rhs[i]; if (!nts.has(symbol)) continue;
        const tailFirst = firstOfSequence(p.rhs.slice(i + 1), first, nts);
        for (const value of tailFirst) if (value !== EPSILON && !follow.get(symbol).has(value)) { follow.get(symbol).add(value); changed = true; }
        if (tailFirst.has(EPSILON)) for (const value of follow.get(p.lhs)) if (!follow.get(symbol).has(value)) { follow.get(symbol).add(value); changed = true; }
      }
    }
    return follow;
  }

  function productionText(p) { return `${p.lhs} → ${p.rhs.length ? p.rhs.join(' ') : EPSILON}`; }

  function buildTable(grammar, first, follow) {
    const nts = new Set(grammar.nonterminals); const table = new Map();
    grammar.nonterminals.forEach(n => table.set(n, new Map()));
    const add = (n, terminal, p) => {
      const row = table.get(n); if (!row.has(terminal)) row.set(terminal, []);
      if (!row.get(terminal).includes(p)) row.get(terminal).push(p);
    };
    grammar.productions.forEach(p => {
      const values = firstOfSequence(p.rhs, first, nts);
      for (const value of values) if (value !== EPSILON) add(p.lhs, value, p);
      if (values.has(EPSILON)) for (const value of follow.get(p.lhs)) add(p.lhs, value, p);
    });
    const conflicts = [];
    for (const [nonterminal, row] of table) for (const [terminal, entries] of row)
      if (entries.length > 1) conflicts.push({ nonterminal, terminal, productions: entries });
    return { table, conflicts, columns: [...grammar.terminals, END] };
  }

  function detectLeftRecursion(grammar, first) {
    const nts = new Set(grammar.nonterminals); const graph = new Map(grammar.nonterminals.map(n => [n, new Set()]));
    grammar.productions.forEach(p => {
      for (const symbol of p.rhs) {
        if (!nts.has(symbol)) break;
        graph.get(p.lhs).add(symbol);
        if (!first.get(symbol).has(EPSILON)) break;
      }
    });
    const recursive = [];
    for (const start of grammar.nonterminals) {
      const visit = (node, seen) => {
        if (seen.has(node)) return false;
        const nextSeen = new Set(seen).add(node);
        for (const next of graph.get(node)) if (next === start || visit(next, nextSeen)) return true;
        return false;
      };
      if (visit(start, new Set())) recursive.push(start);
    }
    return recursive;
  }

  function analyze(source) {
    const grammar = parseGrammar(source);
    if (grammar.errors.length) return { grammar, errors: grammar.errors };
    const first = computeFirst(grammar); const follow = computeFollow(grammar, first);
    const tableResult = buildTable(grammar, first, follow); const leftRecursive = detectLeftRecursion(grammar, first);
    return { grammar, first, follow, ...tableResult, leftRecursive, errors: [] };
  }

  function tokenizeInput(text, grammar) {
    const trimmed = text.trim(); if (!trimmed) return [];
    if (/\s/.test(trimmed) || grammar.terminals.some(t => t.length > 1)) return tokenize(trimmed);
    return [...trimmed];
  }

  function simulate(analysis, inputText, maxSteps = 1000) {
    if (analysis.errors.length) return { errors: analysis.errors, steps: [] };
    if (analysis.conflicts.length) return { errors: ['The grammar has parsing-table conflicts and cannot be simulated deterministically.'], steps: [] };
    const tokens = tokenizeInput(inputText, analysis.grammar); const unknown = tokens.filter(t => !analysis.grammar.terminals.includes(t));
    if (unknown.length) return { errors: [`Input contains token(s) not in the grammar: ${[...new Set(unknown)].join(', ')}.`], steps: [] };
    const input = [...tokens, END]; const stack = [END, analysis.grammar.start]; const steps = []; let pointer = 0; let result = 'running';
    const record = (type, title, explanation, operation = {}) => steps.push({ stack: [...stack], input: input.slice(pointer), lookahead: input[pointer], type, title, explanation, operation });
    record('ready', 'Parser initialized', `Push $ and start symbol ${analysis.grammar.start}; append $ to the input.`, { push: [END, analysis.grammar.start] });
    while (steps.length < maxSteps && result === 'running') {
      const top = stack[stack.length - 1]; const lookahead = input[pointer];
      if (top === END && lookahead === END) { record('accept', 'Input accepted', 'Both the stack and input reached the end-marker $. The input belongs to the grammar.'); result = 'accepted'; break; }
      if (!analysis.grammar.nonterminals.includes(top)) {
        if (top === lookahead) { stack.pop(); pointer++; record('match', `Matched ${top}`, `The stack terminal matched the lookahead, so “${top}” was consumed.`, { pop: top, consume: top }); }
        else { record('error', `Unexpected token ${lookahead}`, `Expected “${top}” at the top of the stack, but the current input token is “${lookahead}”.`); result = 'rejected'; }
        continue;
      }
      const entries = analysis.table.get(top).get(lookahead) || [];
      if (!entries.length) { record('error', 'Missing table entry', `M[${top}, ${lookahead}] is empty. No production can continue the parse at this step.`); result = 'rejected'; continue; }
      const production = entries[0]; stack.pop();
      for (let i = production.rhs.length - 1; i >= 0; i--) stack.push(production.rhs[i]);
      const epsilon = production.rhs.length === 0;
      record(epsilon ? 'epsilon' : 'expand', productionText(production), epsilon
        ? `M[${production.lhs}, ${lookahead}] selects an ε-production, so ${production.lhs} is removed without consuming input.`
        : `M[${production.lhs}, ${lookahead}] selects this production. Its right side is pushed in reverse order.`, { pop: production.lhs, push: [...production.rhs] });
    }
    if (result === 'running') { record('error', 'Simulation stopped', `The parser exceeded ${maxSteps} steps. Check the grammar for a non-terminating cycle.`); result = 'rejected'; }
    return { steps, result, errors: [] };
  }

  return { EPSILON, END, parseGrammar, computeFirst, computeFollow, firstOfSequence, buildTable, detectLeftRecursion, analyze, tokenizeInput, simulate, productionText };
});

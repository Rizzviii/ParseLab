(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const examples = {
    expression: { grammar: "E -> T E'\nE' -> + T E' | ε\nT -> F T'\nT' -> * F T' | ε\nF -> ( E ) | id", input: 'id + id * id' },
    nullable: { grammar: 'S -> A B\nA -> a A | ε\nB -> b B | ε', input: 'a a b b' },
    conflict: { grammar: 'S -> a A | a B\nA -> c\nB -> d', input: 'a c' },
    leftRecursive: { grammar: 'E -> E + T | T\nT -> id', input: 'id + id' }
  };
  let analysis = null; let simulation = null; let currentStep = 0;
  const escape = value => String(value).replace(/[&<>"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]);

  function loadExample(name) {
    $('grammarInput').value = examples[name].grammar; $('stringInput').value = examples[name].input;
    clearResults();
  }
  function clearResults() {
    analysis = simulation = null; currentStep = 0; $('messages').innerHTML = ''; $('warnings').innerHTML = '';
    $('grammarBadge').className = 'badge neutral'; $('grammarBadge').textContent = 'Not analyzed';
    ['startSymbol','nonterminalCount','terminalCount'].forEach(id => $(id).textContent = '—');
    $('firstSets').innerHTML = 'Analyze a grammar to begin.'; $('followSets').innerHTML = 'Sets will appear here.';
    $('tableWrap').className = 'table-wrap empty-state'; $('tableWrap').innerHTML = 'The LL(1) table will be generated after analysis.';
    $('simulation').hidden = true; $('simulationEmpty').hidden = false; $('stepCounter').textContent = 'Step — / —';
  }
  function renderSet(map) {
    return [...map].map(([name, values]) => `<div class="set-item"><b>${escape(name)}</b><span>{ ${[...values].map(escape).join(', ')} }</span></div>`).join('');
  }
  function renderTable() {
    const columns = analysis.columns;
    let html = `<table class="parse-table"><thead><tr><th>Non-terminal</th>${columns.map(c => `<th>${escape(c)}</th>`).join('')}</tr></thead><tbody>`;
    for (const nt of analysis.grammar.nonterminals) {
      html += `<tr><th>${escape(nt)}</th>`;
      for (const terminal of columns) {
        const entries = analysis.table.get(nt).get(terminal) || []; const kind = entries.length > 1 ? 'conflict' : entries.length ? 'filled' : '';
        html += `<td class="${kind}" title="M[${escape(nt)}, ${escape(terminal)}]">${entries.map(p => escape(LL1.productionText(p))).join('<br>')}</td>`;
      }
      html += '</tr>';
    }
    $('tableWrap').className = 'table-wrap'; $('tableWrap').innerHTML = html + '</tbody></table>';
  }
  function showErrors(errors) { $('messages').innerHTML = errors.map(e => `<div>• ${escape(e)}</div>`).join(''); }
  function analyze() {
    $('messages').innerHTML = ''; $('warnings').innerHTML = '';
    analysis = LL1.analyze($('grammarInput').value);
    if (analysis.errors.length) { clearResults(); showErrors(analysis.errors); return; }
    $('startSymbol').textContent = analysis.grammar.start; $('nonterminalCount').textContent = analysis.grammar.nonterminals.length; $('terminalCount').textContent = analysis.grammar.terminals.length;
    $('firstSets').innerHTML = renderSet(analysis.first); $('followSets').innerHTML = renderSet(analysis.follow); renderTable();
    const unsuitable = analysis.conflicts.length > 0 || analysis.leftRecursive.length > 0;
    $('grammarBadge').className = `badge ${unsuitable ? 'bad' : 'good'}`; $('grammarBadge').textContent = unsuitable ? 'Not LL(1)' : 'LL(1) ready';
    const warnings = [];
    if (analysis.leftRecursive.length) warnings.push(`Left recursion detected through: ${analysis.leftRecursive.join(', ')}. Remove it before predictive parsing.`);
    analysis.conflicts.forEach(c => warnings.push(`Conflict at M[${c.nonterminal}, ${c.terminal}]: ${c.productions.map(LL1.productionText).join(' versus ')}.`));
    $('warnings').innerHTML = warnings.map(w => `<div>⚠ ${escape(w)}</div>`).join('');
    if (unsuitable) { $('simulation').hidden = true; $('simulationEmpty').hidden = false; $('simulationEmpty').textContent = 'Resolve the highlighted grammar issues to unlock deterministic simulation.'; return; }
    simulation = LL1.simulate(analysis, $('stringInput').value);
    if (simulation.errors.length) { showErrors(simulation.errors); $('simulation').hidden = true; $('simulationEmpty').hidden = false; $('simulationEmpty').textContent = 'Correct the input tokens, then analyze again.'; return; }
    currentStep = 0; $('simulation').hidden = false; $('simulationEmpty').hidden = true; renderSimulation();
    $('simulation').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function tokensHtml(tokens, activeIndex) {
    return tokens.length ? tokens.map((token, index) => `<span class="token ${index === activeIndex ? 'active' : ''}">${escape(token)}</span>`).join('') : '<span class="empty-state">empty</span>';
  }
  function renderSimulation() {
    const step = simulation.steps[currentStep]; const total = simulation.steps.length;
    $('stepCounter').textContent = `Step ${currentStep} / ${total - 1}`;
    const reversedStack = [...step.stack].reverse(); $('stackView').innerHTML = tokensHtml(reversedStack, 0); $('inputView').innerHTML = tokensHtml(step.input, 0);
    $('lookaheadView').textContent = step.lookahead ?? '—'; $('actionType').textContent = step.type; $('actionTitle').textContent = step.title; $('actionExplanation').textContent = step.explanation;
    const changes = [];
    if (step.operation.pop) changes.push(`<span class="op pop">POP <b>${escape(step.operation.pop)}</b></span>`);
    if (step.operation.push?.length) changes.push(`<span class="op push">PUSH <b>${step.operation.push.map(escape).join(' ')}</b></span>`);
    if (step.operation.consume) changes.push(`<span class="op consume">CONSUME <b>${escape(step.operation.consume)}</b></span>`);
    $('operationView').innerHTML = changes.join('');
    $('actionCard').className = `action-card ${step.type === 'error' ? 'error' : step.type === 'accept' ? 'accept' : ''}`;
    $('previousButton').disabled = currentStep === 0; $('nextButton').disabled = currentStep === total - 1;
    $('nextButton').textContent = currentStep === total - 1 ? (step.type === 'accept' ? 'Accepted ✓' : 'Parsing stopped') : 'Next step →';
    $('traceBody').innerHTML = simulation.steps.map((s, index) => `<tr class="${index === currentStep ? 'current' : ''}" data-step="${index}"><td>${index}</td><td>${escape([...s.stack].reverse().join(' '))}</td><td>${escape(s.input.join(' '))}</td><td>${escape(s.title)}</td></tr>`).join('');
    const active = $('traceBody').querySelector('.current'); if (active) active.scrollIntoView({ block: 'nearest' });
  }
  $('exampleSelect').addEventListener('change', event => loadExample(event.target.value));
  $('analyzeButton').addEventListener('click', analyze);
  $('nextButton').addEventListener('click', () => { if (currentStep < simulation.steps.length - 1) { currentStep++; renderSimulation(); } });
  $('previousButton').addEventListener('click', () => { if (currentStep > 0) { currentStep--; renderSimulation(); } });
  $('resetButton').addEventListener('click', () => { currentStep = 0; renderSimulation(); });
  $('traceBody').addEventListener('click', event => { const row = event.target.closest('tr[data-step]'); if (row) { currentStep = Number(row.dataset.step); renderSimulation(); } });
  $('themeButton').addEventListener('click', () => document.body.classList.toggle('dark'));
  loadExample('expression');
})();

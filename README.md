<div align="center">

# ParseLab

### Interactive LL(1) Parser with Stack Visualization

Enter a context-free grammar, inspect its FIRST and FOLLOW sets, build the predictive parsing table, and follow the parser stack one step at a time.

[![HTML5](https://img.shields.io/badge/HTML5-structure-E34F26?logo=html5&logoColor=white)](https://developer.mozilla.org/docs/Web/HTML)
[![CSS3](https://img.shields.io/badge/CSS3-responsive%20UI-1572B6?logo=css3&logoColor=white)](https://developer.mozilla.org/docs/Web/CSS)
[![JavaScript](https://img.shields.io/badge/JavaScript-LL(1)%20engine-F7DF1E?logo=javascript&logoColor=111)](https://developer.mozilla.org/docs/Web/JavaScript)
![Dependencies](https://img.shields.io/badge/runtime%20dependencies-none-0A7553)
![Tests](https://img.shields.io/badge/algorithm%20tests-15%20passing-0A7553)

</div>

![ParseLab application preview](assets/parselab-preview.png)

## About the project

ParseLab is a browser-based teaching tool for predictive parsing. It keeps the grammar, calculated sets, parsing table, stack, unread input, and current lookahead in one interface. Each parser action includes a short explanation and an explicit `PUSH`, `POP`, or `CONSUME` operation.

The application runs locally without a package manager, build command, server, or internet connection.

## Features

- Editable context-free grammars with alternatives and epsilon productions
- Automatic start-symbol, terminal, and non-terminal discovery
- FIRST and FOLLOW set calculation, including nullable sequences
- LL(1) predictive parsing-table generation
- Highlighted FIRST/FIRST and FIRST/FOLLOW conflicts
- Direct and indirect left-recursion detection
- Stack, remaining input, and one-symbol lookahead visualization
- Next, Previous, Reset, and clickable trace navigation
- Clear acceptance, terminal-mismatch, and missing-table-entry results
- Built-in expression, nullable, conflict, and left-recursion examples
- Responsive light and dark interfaces

## Quick start

1. Download or clone this repository.
2. Open [`index.html`](index.html) in a current browser.
3. Enter a grammar and input sequence, or choose one of the included examples.
4. Select **Analyze & prepare**.
5. Review the generated sets and table, then move through the parse with **Next step**.

```bash
git clone https://github.com/Rizzviii/ParseLab.git
cd ParseLab
```

No installation command is required.

## Grammar notation

Write one production per line and separate symbols with spaces:

```text
E  -> T E'
E' -> + T E' | ε
T  -> F T'
T' -> * F T' | ε
F  -> ( E ) | id
```

| Notation | Meaning |
|---|---|
| `A -> α` | Production with `A` on the left-hand side |
| `α \| β` | Alternative productions |
| `ε`, `epsilon`, `eps`, `lambda` | Empty production |
| `'A'` | Quoted terminal whose name resembles a non-terminal |
| `$` | Reserved input end-marker; ParseLab adds it automatically |

The first left-hand-side symbol is used as the start symbol. Multi-character input tokens must be separated by spaces, for example:

```text
id + id * id
```

## How it works

```text
Grammar text
    │
    ├── Validation and symbol discovery
    │
    ├── FIRST and FOLLOW calculation
    │
    ├── Predictive parsing-table construction
    │       └── Conflict detection
    │
    └── Stack-based parser simulation
            └── Complete navigable trace
```

The parser starts with `$` and the grammar's start symbol on its stack. At each step it either expands a non-terminal using the table, matches a terminal, applies an epsilon production, accepts the input, or reports the exact point where parsing cannot continue.

## Validation and diagnostics

ParseLab reports:

- Malformed productions and missing right-hand sides
- Undefined capitalized non-terminals
- Epsilon mixed with other symbols in one alternative
- Reserved `$` usage inside a production
- Input tokens outside the grammar alphabet
- Direct or indirect left recursion
- Multiple productions in one parsing-table cell
- Terminal mismatches and empty parsing-table entries

Conflicting and left-recursive grammars can still be inspected, but deterministic simulation remains disabled.

## Project structure

```text
ParseLab/
├── index.html                  Application interface
├── assets/
│   └── parselab-preview.png    Repository preview
├── css/
│   └── styles.css              Responsive layout and themes
├── js/
│   ├── app.js                  Interface controller
│   └── ll1.js                  Grammar and predictive-parser engine
└── tests/
    ├── ll1.test.js             Algorithm tests
    └── ui.contract.test.js     Interface binding checks
```

The parser engine in `js/ll1.js` does not depend on the browser interface, which allows it to run directly under Node.js during testing.

## Tests

Node.js is only needed to run the tests:

```bash
node tests/ll1.test.js
node tests/ui.contract.test.js
```

The suite contains 15 algorithm tests covering FIRST and FOLLOW sets, nullable grammars, accepted and rejected input, table conflicts, left recursion, malformed rules, unknown tokens, quoted terminals, epsilon aliases, the reserved end-marker, and recorded stack operations. The UI contract checks all controller bindings and required controls.

## Scope

ParseLab handles syntax analysis for LL(1) grammars. It reports grammars that need left-recursion removal or left factoring, but it does not rewrite them automatically. Lexical analysis, semantic analysis, optimization, and machine-code generation are outside the project scope.

## Author

**Baqar Rizvi**  
BS Computer Science, Bahria University Karachi Campus

Developed for **Compiler Construction Lab (CSL-323)** at Bahria University, Karachi Campus.

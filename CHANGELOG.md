# Changelog

## [0.2.0] - 2026-12-22

### Fixed
- Specificity followed regexes instead of Selectors Level 4, so the duel calculator picked wrong winners: `:where(#a .b) p` scored (1, 2, 1) instead of (0, 0, 1), `a:not(div)` (0, 1, 1) instead of (0, 0, 2), `:is(#a, .b) span` (1, 2, 1) instead of (1, 0, 1), and `p:before` (0, 1, 1) instead of (0, 0, 2). `computeCssSpecificity` is now a small tokenizer: `:where()` adds nothing, `:is()`, `:not()` and `:has()` take their most specific argument, `:nth-child(An+B of S)` adds one pseudo-class plus S, legacy single-colon pseudo-elements count as elements, and a selector list returns its most specific member. Nesting is capped at 32 levels, so 5,000 nested `:is(` parse in about 14 ms instead of overflowing the stack.
- `npm audit`: 6 advisories (3 critical, 3 moderate, all in the Vite/Vitest dev toolchain) down to 0.

### Changed
- Vite 8 (now a direct dev dependency), `@vitejs/plugin-react` 4 to 6, Vitest 2 to 5. Production JS 185.74 kB to 181.26 kB (gzip 57.49 to 57.53 kB, including the new parser), CSS 20.11 kB to 18.53 kB, build 803 ms to 299 ms on the same machine.
- Added an `npm run typecheck` script; Pages workflow builds on Node 24.
- 7 new tests (11 in total).

## [0.1.0]

- Initial release.

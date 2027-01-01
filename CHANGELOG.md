# Changelog

## [0.3.1] - 2027-01-02

### Fixed
- Class cleanup damaged template code inside a class attribute. In Svelte markup such as `class="{a ? 'x' : ''} {b ? 'y' : ''}"` it took the second `?`, `:` and `''}` for duplicate classes and removed them, and in Blade it removed a class from one branch of an `@if`. Values with `{ }`, `<?` or a Blade directive are now left as they are; the preview still shows their plain classes.
- The audit said that a fix changes the look when both classes set the same value (`px-4 p-4`, `w-1/2 w-2/4`), and that `text-2xl` has no effect beside `text-[1.5rem]`, although its line height is lost. Both are now told apart, checked against the real Tailwind CSS 3 on 346,000 pairs of classes.
- Stacking contexts made by `content-visibility` and `view-transition-name` were not found.
- An apostrophe in a comment inside an attribute (`onClick={() => { // don't`) hid all classes after it from the audit.
- Specificity of `:nth-child(2n of.a)`, without a space after `of`, left out the class.
- Preview: rules with two pseudo-class variants (`first:hover:` and `last:hover:`) came in the order of the markup instead of Tailwind's.

## [0.3.0] - 2026-12-24

### Fixed
- Tailwind cleanup removed classes that do not conflict: `rounded-lg rounded-t`, `overflow-x-auto overflow-y-hidden`, `gap-x-2 gap-y-4`, `bg-cover bg-center bg-slate-900` and others lost classes. It also rewrote `data-class`, comments, scripts and template code.
- The audit said that the later class in the attribute applies. Tailwind's stylesheet order decides; the audit now names the class that applies and says when a fix changes the look. The preview wrote its rules in the order of the markup and so showed the wrong winner.
- Utilities without CSS in the preview were ignored in silence (for example `hidden`). Many are supported now, the rest is listed.
- Stacking contexts: `body` was called one. Missing were flex and grid items with z-index, filter, clip-path, mask, blend modes, perspective, containment, `will-change` and the single transform properties. Every z-index of 100 or more inside a context was "trapped"; now a trap needs an element that is painted over it, and names it.
- Elements inside a box without width or height, or with `display: contents`, were missing. The 3D layers had invented minimum sizes and moved places.
- The rule list was read with a regular expression: rules in `@media` got the score of the at-rule, comments counted, nested rules were lost. It now uses the browser's parser.
- Specificity of escaped names such as `.\31 23`, of comments, `::slotted()` and `:host()`. A duel with an invalid selector had a winner.
- Track overlays stayed in place when the preview was scrolled. A failed copy was silent.
- README and SKILL.md named features that do not exist (share links, command palette, exports).

### Added
- Tests against the real Tailwind CSS 3: declarations and rule order of more than 400 utilities (27 tests in total).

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

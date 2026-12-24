# css-xray

![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)
![GitHub Pages](https://img.shields.io/badge/demo-GitHub%20Pages-22d3ee.svg)
![Zero Backend](https://img.shields.io/badge/runtime-100%25%20client--side-10b981.svg)

> Interactive 3D isometric DOM/layout X-Ray workbench with live stacking-context trapping analysis, flex/grid track overlays, CSS specificity breakdown, and 1-click Tailwind utility cleanup.

## Quickstart

```bash
npm install
npm run dev       # Open interactive 3D workbench locally
npm run build     # Output static GitHub Pages bundle to ./dist
```

## Features

- **5 presets:** *Complex Grid Layout*, *Z-Index Stacking Trap*, *Flexbox Overflow Bug* (`min-w-0`), *Dense Tailwind Utility Soup* and *Opacity & Isolation Layers*. Markup and CSS can be edited; everything stays in the browser.
- **3D layer stack:** every measured box, to one scale, lifted by its depth in the DOM. Drag to orbit, scroll to zoom, change the layer spacing, show stacking contexts only.
- **Stacking contexts:** names the property that creates each context (position with z-index, flex and grid items with z-index, opacity, transform, filter, clip-path, mask, blend mode, containment, `will-change` and others). A trapped z-index is reported with the element that is painted over it.
- **Overflow:** finds boxes with content that is too wide, and the flex or grid item that does not shrink.
- **Tailwind class audit:** finds classes that set the same property, and duplicates. Fix All keeps the last class, as tailwind-merge does. Tailwind itself applies the class that comes later in its stylesheet, not in the attribute, so the audit says when a fix changes the look.
- **Specificity:** every selector of the custom CSS as parsed by the browser, and a duel of two selectors, per Selectors Level 4 with `:where()`, `:is()`, `:not()`, `:has()`, `:nth-child(An+B of S)`, `::slotted()` and nesting.

## Limits

The preview has its own CSS for common Tailwind CSS 3 utilities of the default theme, with `sm:` to `2xl:`, `hover:`, `focus:`, `active:`, `first:`, `last:`, `odd:` and `even:`. The tests compare its declarations and order with the real Tailwind CSS 3. Classes without CSS here are listed above the preview. Scripts in the markup do not run. At most 1,500 elements are shown.

## Verify

See [CHANGELOG.md](CHANGELOG.md) for release notes.

```bash
npm test
npm run typecheck
npm run build
```

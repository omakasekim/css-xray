---
name: css-xray
description: >
  3D DOM layer view in the browser with box model, stacking contexts, trapped z-index, selector specificity and Tailwind class conflicts.
license: MIT
---

# css-xray

Inspects z-index stacking contexts in 3D, compares CSS selector specificity head-to-head, and deduplicates utility classes.

- **Live Interactive Workbench:** https://omakasekim.github.io/css-xray/
- **Repository:** https://github.com/omakasekim/css-xray
- **Category:** UI & Styling · **Deliverable:** Web Workbench
- **Ecosystems:** `tailwindcss`, `css`, `dom-3d`
- **Stack:** React, TypeScript, 3D CSS, Tailwind

## When to Use This Skill
Invoke `css-xray` whenever the user wants to analyze, debug, simulate, or visualize workflows related to **UI & Styling** (tailwindcss, css, dom-3d).

## Modes & Capabilities
- **3D Isometric DOM**
- **Specificity Duel**
- **Tailwind Audit**

## Operating Workflow
1. **Start the workbench:**
   ```bash
   npm install
   npm run dev
   ```
   It is a web page; there is no command-line tool. The same page is at https://omakasekim.github.io/css-xray/.
2. **Inspect:**
   Paste HTML with Tailwind classes and custom CSS, or choose a preset. Select a layer to see its box model, its stacking context and warnings. There are no share links and no file exports; "Copy cleaned" copies the markup after the class audit.
3. **Report:**
   Name the element, the property that causes the problem and the change to make. Fix All keeps the last class of each conflict; mention it when the audit says that this changes the look.

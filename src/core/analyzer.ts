import { explainStackingContext, findTraps, isFlexOrGrid, type StackingStyle } from './stacking.ts';
import type { LayoutNodeSnapshot, RuleSpecificity, SpecificityTuple } from './types.ts';

export { explainStackingContext } from './stacking.ts';

export { analyzeTailwindClasses, cleanTailwindMarkup, compilePreviewCss } from './tailwind.ts';

type Spec = [number, number, number];

const LEGACY_PSEUDO_ELEMENTS = new Set(['before', 'after', 'first-line', 'first-letter']);
const MAX_OF_ARGUMENTS = new Set(['is', 'not', 'has', 'matches', '-webkit-any', '-moz-any']);
const NTH_OF_SELECTOR = new Set(['nth-child', 'nth-last-child']);

const isIdentChar = (ch: string) => /[\w-]/.test(ch) || ch.charCodeAt(0) > 0x7f;

/** Splits on top-level commas, ignoring commas inside brackets, parentheses and strings. */
function splitSelectorList(list: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let quote = '';
  let current = '';
  for (let i = 0; i < list.length; i++) {
    const ch = list[i];
    if (quote) {
      if (ch === '\\') { current += ch + (list[++i] ?? ''); continue; }
      if (ch === quote) quote = '';
    } else if (ch === '"' || ch === "'") quote = ch;
    else if (ch === '\\') { current += ch + (list[++i] ?? ''); continue; }
    else if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
    else if (ch === ',' && depth === 0) { parts.push(current); current = ''; continue; }
    current += ch;
  }
  parts.push(current);
  return parts.map((p) => p.trim()).filter(Boolean);
}

/** Removes comments outside of strings. */
function stripComments(text: string): string {
  return text.replace(/"(?:[^"\\]|\\[\s\S])*"|'(?:[^'\\]|\\[\s\S])*'|\/\*[\s\S]*?(?:\*\/|$)/g, (m) => (m.startsWith('/*') ? '' : m));
}

const compareSpec = (x: Spec, y: Spec) => x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
/** Nesting deeper than this is not real CSS; stopping keeps typed input from exhausting the stack. */
const MAX_NESTING = 32;

const maxSpec = (list: string, depth = 0): Spec =>
  depth > MAX_NESTING
    ? [0, 0, 0]
    : splitSelectorList(list).map((sel) => complexSpec(sel, depth)).reduce<Spec>((best, s) => (compareSpec(s, best) > 0 ? s : best), [0, 0, 0]);

/** Specificity of one complex selector, per Selectors Level 4 section 17. */
function complexSpec(selector: string, depth: number): Spec {
  const spec: Spec = [0, 0, 0];
  let i = 0;
  const n = selector.length;
  const readIdent = () => {
    let out = '';
    while (i < n) {
      const ch = selector[i];
      if (ch === '\\') {
        // Up to six hex digits and one space, or any other single character
        const hex = /^[0-9a-f]{1,6}\s?/i.exec(selector.slice(i + 1, i + 8));
        out += hex ? String.fromCodePoint(Math.min(0x10ffff, parseInt(hex[0], 16))) : selector[i + 1] ?? '';
        i += 1 + (hex ? hex[0].length : 1);
        continue;
      }
      if (!isIdentChar(ch)) break;
      out += ch;
      i++;
    }
    return out;
  };
  /** Reads a balanced (...) group starting at the opening parenthesis and returns its contents. */
  const readGroup = () => {
    let depth = 0;
    let quote = '';
    const from = i + 1;
    for (; i < n; i++) {
      const ch = selector[i];
      if (quote) {
        if (ch === '\\') i++;
        else if (ch === quote) quote = '';
      } else if (ch === '"' || ch === "'") quote = ch;
      else if (ch === '\\') i++;
      else if (ch === '(') depth++;
      else if (ch === ')' && --depth === 0) { i++; return selector.slice(from, i - 1); }
    }
    return selector.slice(from);
  };
  const add = (s: Spec) => { spec[0] += s[0]; spec[1] += s[1]; spec[2] += s[2]; };

  while (i < n) {
    const ch = selector[i];
    if (ch === '#') { i++; readIdent(); spec[0]++; }
    else if (ch === '.') { i++; readIdent(); spec[1]++; }
    else if (ch === '[') {
      let quote = '';
      for (i++; i < n; i++) {
        const c = selector[i];
        if (quote) { if (c === '\\') i++; else if (c === quote) quote = ''; }
        else if (c === '"' || c === "'") quote = c;
        else if (c === ']') { i++; break; }
      }
      spec[1]++;
    } else if (ch === ':') {
      i++;
      if (selector[i] === ':') {
        i++;
        const element = readIdent().toLowerCase();
        const args = selector[i] === '(' ? readGroup() : undefined;
        if (element.startsWith('view-transition-') && args?.trim() === '*') continue;
        spec[2]++;
        if (element === 'slotted' && args !== undefined) add(maxSpec(args, depth + 1));
        continue;
      }
      const name = readIdent().toLowerCase();
      const args = selector[i] === '(' ? readGroup() : undefined;
      if (args === undefined && LEGACY_PSEUDO_ELEMENTS.has(name)) spec[2]++;
      else if (name === 'where') { /* contributes nothing */ }
      else if (args !== undefined && MAX_OF_ARGUMENTS.has(name)) add(maxSpec(args, depth + 1));
      else if (args !== undefined && NTH_OF_SELECTOR.has(name)) {
        spec[1]++;
        const of = args.match(/\sof(?![\w-])([\s\S]*)$/i);
        if (of) add(maxSpec(of[1], depth + 1));
      } else {
        spec[1]++;
        if (args !== undefined && (name === 'host' || name === 'host-context')) add(maxSpec(args, depth + 1));
      }
    } else if (ch === '*') i++;
    else if (ch === '\\' || isIdentChar(ch)) {
      readIdent();
      if (selector[i] === '|') { i++; if (selector[i] === '*') i++; else readIdent(); }
      spec[2]++;
    } else i++;
  }
  return spec;
}

/**
 * Specificity per Selectors Level 4: `:where()` adds nothing, `:is()`, `:not()` and `:has()` take
 * their most specific argument, `:nth-child(An+B of S)` adds one pseudo-class plus S, and
 * `:before`, `:after`, `:first-line` and `:first-letter` count as pseudo-elements. For a selector
 * list the most specific member is returned.
 */
export function computeCssSpecificity(selector: string): SpecificityTuple {
  const [ids, classes, elements] = maxSpec(stripComments(selector));
  return {
    ids,
    classes,
    elements,
    formatted: `(${ids}, ${classes}, ${elements})`,
  };
}

export function compareSpecificityDuel(selA: string, selB: string): {
  a: SpecificityTuple;
  b: SpecificityTuple;
  winner: 'A' | 'B' | 'tie';
  explanation: string;
} {
  const a = computeCssSpecificity(selA);
  const b = computeCssSpecificity(selB);
  const cmp =
    a.ids !== b.ids
      ? a.ids - b.ids
      : a.classes !== b.classes
        ? a.classes - b.classes
        : a.elements - b.elements;
  if (cmp > 0) {
    return {
      a,
      b,
      winner: 'A',
      explanation: `Selector A ${a.formatted} beats Selector B ${b.formatted} (${a.ids > b.ids ? 'more IDs' : a.classes > b.classes ? 'more classes/attributes/pseudo-classes' : 'more element/pseudo-element tags'}).`,
    };
  }
  if (cmp < 0) {
    return {
      a,
      b,
      winner: 'B',
      explanation: `Selector B ${b.formatted} beats Selector A ${a.formatted} (${b.ids > a.ids ? 'more IDs' : b.classes > a.classes ? 'more classes/attributes/pseudo-classes' : 'more element/pseudo-element tags'}).`,
    };
  }
  return {
    a,
    b,
    winner: 'tie',
    explanation: `Tie at ${a.formatted} — the rule appearing later in stylesheet source order wins.`,
  };
}

/** The part of a CSSOM rule that is read here. */
export interface RuleLike {
  selectorText?: string;
  cssRules?: ArrayLike<RuleLike>;
  keyText?: string;
}

/**
 * Specificity of every selector in a parsed stylesheet, one entry per member of a selector list,
 * including rules in @media, @supports, @layer and nested rules. The browser drops invalid rules.
 */
export function listRuleSpecificities(rules: ArrayLike<RuleLike>, parent = ''): RuleSpecificity[] {
  const out: RuleSpecificity[] = [];
  for (const rule of Array.from(rules)) {
    let scope = parent;
    if (rule.selectorText !== undefined) {
      // A nested selector counts with "&" as :is(parent)
      const own = rule.selectorText;
      const resolved = parent ? splitSelectorList(own).map((s) => (s.includes('&') ? s.replace(/&/g, `:is(${parent})`) : `:is(${parent}) ${s}`)) : splitSelectorList(own);
      splitSelectorList(own).forEach((selector, i) => out.push({ selector, specificity: computeCssSpecificity(resolved[i]) }));
      scope = resolved.join(', ');
    }
    if (rule.cssRules && rule.keyText === undefined) out.push(...listRuleSpecificities(Array.from(rule.cssRules).filter((r) => r.keyText === undefined), scope));
  }
  return out;
}

/** More elements than this are not drawn; the page says so. */
export const MAX_LAYERS = 1500;

export function extractDomSnapshot(doc: Document): LayoutNodeSnapshot[] {
  const view = doc.defaultView;
  if (!view || !doc.documentElement) return [];
  const results: LayoutNodeSnapshot[] = [];
  const styles: StackingStyle[] = [];
  const px = (v: string) => Math.round((parseFloat(v) || 0) * 100) / 100;

  const walk = (el: Element, depth: number, parentId: string | null, parentDisplay: string) => {
    if (results.length >= MAX_LAYERS) return;
    const cs = view.getComputedStyle(el);
    if (cs.display === 'none') return;
    let id = parentId;
    let display = parentDisplay;
    // An element with display: contents has no box; its children belong to the box around it.
    if (cs.display !== 'contents') {
      id = `n_${results.length}`;
      display = cs.display;
      const style: StackingStyle = {
        tag: el.tagName,
        position: cs.position,
        zIndex: cs.zIndex,
        opacity: cs.opacity,
        transform: cs.transform,
        isolation: cs.isolation,
        display: cs.display,
        parentDisplay,
        translate: cs.translate,
        rotate: cs.rotate,
        scale: cs.scale,
        filter: cs.filter,
        backdropFilter: cs.backdropFilter,
        perspective: cs.perspective,
        clipPath: cs.clipPath,
        maskImage: cs.maskImage,
        mixBlendMode: cs.mixBlendMode,
        willChange: cs.willChange,
        contain: cs.contain,
        contentVisibility: cs.contentVisibility,
        viewTransitionName: cs.viewTransitionName,
        transformStyle: cs.transformStyle,
        offsetPath: cs.offsetPath,
      };
      styles.push(style);
      const rect = el.getBoundingClientRect();
      const node: LayoutNodeSnapshot = {
        id,
        parentId,
        tag: el.tagName.toLowerCase(),
        idAttr: el.id || undefined,
        classes: Array.from(el.classList),
        depth,
        rect: { x: px(String(rect.left)), y: px(String(rect.top)), width: px(String(rect.width)), height: px(String(rect.height)) },
        boxModel: {
          margin: [px(cs.marginTop), px(cs.marginRight), px(cs.marginBottom), px(cs.marginLeft)],
          border: [px(cs.borderTopWidth), px(cs.borderRightWidth), px(cs.borderBottomWidth), px(cs.borderLeftWidth)],
          padding: [px(cs.paddingTop), px(cs.paddingRight), px(cs.paddingBottom), px(cs.paddingLeft)],
        },
        display: cs.display,
        position: cs.position,
        zIndex: cs.zIndex,
        opacity: cs.opacity,
        transform: cs.transform,
        gap: cs.gap || 'normal',
        gridTemplateColumns: cs.gridTemplateColumns,
        // Inline boxes have no client width; the page itself scrolls and does not overflow.
        overflowBug: el.clientWidth > 0 && el !== doc.documentElement && el.scrollWidth > el.clientWidth + 1 && cs.overflowX === 'visible',
        stacking: explainStackingContext(style),
        textPreview: (el.firstChild?.nodeValue ?? '').trim().slice(0, 36),
      };
      if (node.overflowBug) node.overflowAdvice = overflowAdvice(el, cs, view);
      results.push(node);
    }
    for (const child of Array.from(el.children)) walk(child, depth + (cs.display === 'contents' ? 0 : 1), id, display);
  };

  walk(doc.documentElement, 0, null, '');
  findTraps(results, styles);
  return results;
}

const nameOf = (el: Element) => `<${el.tagName.toLowerCase()}${el.classList[0] ? `.${el.classList[0]}` : ''}>`;

/** Names the flex or grid item that refuses to shrink, when there is one. */
function overflowAdvice(el: Element, cs: CSSStyleDeclaration, view: Window): string {
  if (isFlexOrGrid(cs.display)) {
    const edge = el.getBoundingClientRect().right - (parseFloat(cs.paddingRight) || 0) - (parseFloat(cs.borderRightWidth) || 0);
    for (const child of Array.from(el.children)) {
      const c = view.getComputedStyle(child);
      if (c.position !== 'absolute' && c.position !== 'fixed' && c.minWidth === 'auto' && c.overflowX === 'visible' && child.scrollWidth > 0 && child.getBoundingClientRect().right > edge + 1) {
        return `The item ${nameOf(child)} does not shrink below its content (min-width: auto). Give it min-w-0, and let its content wrap or scroll.`;
      }
    }
  }
  return 'The content is wider than this box. Let it wrap (overflow-wrap: anywhere) or scroll (overflow-x: auto).';
}

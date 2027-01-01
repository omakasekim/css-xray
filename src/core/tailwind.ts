import { PALETTE } from './palette.ts';
import type { TailwindConflict } from './types.ts';

/**
 * Property groups in the order in which Tailwind CSS 3 writes them into its stylesheet. Of two
 * classes with equal specificity the later rule applies, so this order decides, and the order of
 * the names in the class attribute does not.
 */
const GROUPS = [
  'position', 'inset', 'inset-x', 'inset-y', 'start', 'end', 'top', 'right', 'bottom', 'left', 'isolation', 'z-index',
  'col-span', 'm', 'mx', 'my', 'ms', 'me', 'mt', 'mr', 'mb', 'ml', 'display', 'size', 'height', 'max-height', 'min-height', 'width',
  'min-width', 'max-width', 'flex', 'flex-shrink', 'flex-grow', 'translate-x', 'translate-y', 'rotate', 'scale', 'grid-cols',
  'flex-direction', 'flex-wrap', 'align-items', 'justify-content', 'justify-items', 'gap', 'gap-x', 'gap-y', 'space-x', 'space-y',
  'align-self', 'justify-self', 'overflow', 'overflow-x', 'overflow-y', 'truncate', 'whitespace', 'border-radius', 'rounded-t', 'rounded-r', 'rounded-b',
  'rounded-l', 'border-width', 'border-t', 'border-r', 'border-b', 'border-l', 'border-color', 'background-color', 'p', 'px', 'py',
  'ps', 'pe', 'pt', 'pr', 'pb', 'pl', 'text-align', 'font-family', 'font-size', 'font-weight', 'line-height', 'text-color', 'opacity',
  'mix-blend-mode', 'will-change',
] as const;
type Group = (typeof GROUPS)[number];
/** Groups written by one plugin array share a rank; inside it the names are sorted. */
const SAME_RANK: Partial<Record<Group, Group>> = {
  'inset-y': 'inset-x', end: 'start', top: 'start', right: 'start', bottom: 'start', left: 'start',
  my: 'mx', me: 'ms', mt: 'ms', mr: 'ms', mb: 'ms', ml: 'ms', 'gap-y': 'gap-x', 'space-y': 'space-x', 'overflow-y': 'overflow-x',
  'rounded-r': 'rounded-t', 'rounded-b': 'rounded-t', 'rounded-l': 'rounded-t', 'border-r': 'border-t', 'border-b': 'border-t', 'border-l': 'border-t',
  py: 'px', pe: 'ps', pt: 'ps', pr: 'ps', pb: 'ps', pl: 'ps', 'translate-y': 'translate-x',
};

/** A later class of the first group makes earlier classes of the listed groups pointless. */
const COVERS: Partial<Record<Group, Group[]>> = {
  p: ['px', 'py', 'ps', 'pe', 'pt', 'pr', 'pb', 'pl'], px: ['pl', 'pr'], py: ['pt', 'pb'],
  m: ['mx', 'my', 'ms', 'me', 'mt', 'mr', 'mb', 'ml'], mx: ['ml', 'mr'], my: ['mt', 'mb'],
  inset: ['inset-x', 'inset-y', 'start', 'end', 'top', 'right', 'bottom', 'left'], 'inset-x': ['left', 'right'], 'inset-y': ['top', 'bottom'],
  size: ['width', 'height'], gap: ['gap-x', 'gap-y'], overflow: ['overflow-x', 'overflow-y'],
  'border-radius': ['rounded-t', 'rounded-r', 'rounded-b', 'rounded-l'], 'border-width': ['border-t', 'border-r', 'border-b', 'border-l'],
};

/** Keyword utilities in Tailwind's own order, with their declarations. */
const KEYWORDS: Partial<Record<Group, Record<string, string>>> = {
  position: Object.fromEntries(['static', 'fixed', 'absolute', 'relative', 'sticky'].map((v) => [v, `position: ${v}`])),
  isolation: { isolate: 'isolation: isolate', 'isolation-auto': 'isolation: auto' },
  display: {
    ...Object.fromEntries(['block', 'inline-block', 'inline', 'flex', 'inline-flex', 'table', 'flow-root', 'grid', 'inline-grid', 'contents', 'list-item'].map((v) => [v, `display: ${v}`])),
    hidden: 'display: none',
  },
  flex: { 'flex-1': 'flex: 1 1 0%', 'flex-auto': 'flex: 1 1 auto', 'flex-initial': 'flex: 0 1 auto', 'flex-none': 'flex: none' },
  'flex-shrink': { shrink: 'flex-shrink: 1', 'shrink-0': 'flex-shrink: 0' },
  'flex-grow': { grow: 'flex-grow: 1', 'grow-0': 'flex-grow: 0' },
  'flex-direction': { 'flex-row': 'flex-direction: row', 'flex-row-reverse': 'flex-direction: row-reverse', 'flex-col': 'flex-direction: column', 'flex-col-reverse': 'flex-direction: column-reverse' },
  'flex-wrap': { 'flex-wrap': 'flex-wrap: wrap', 'flex-wrap-reverse': 'flex-wrap: wrap-reverse', 'flex-nowrap': 'flex-wrap: nowrap' },
  'align-items': { 'items-start': 'align-items: flex-start', 'items-end': 'align-items: flex-end', 'items-center': 'align-items: center', 'items-baseline': 'align-items: baseline', 'items-stretch': 'align-items: stretch' },
  'justify-content': {
    'justify-normal': 'justify-content: normal', 'justify-start': 'justify-content: flex-start', 'justify-end': 'justify-content: flex-end', 'justify-center': 'justify-content: center',
    'justify-between': 'justify-content: space-between', 'justify-around': 'justify-content: space-around', 'justify-evenly': 'justify-content: space-evenly', 'justify-stretch': 'justify-content: stretch',
  },
  'justify-items': Object.fromEntries(['start', 'end', 'center', 'stretch'].map((v) => [`justify-items-${v}`, `justify-items: ${v}`])),
  'align-self': { 'self-auto': 'align-self: auto', 'self-start': 'align-self: flex-start', 'self-end': 'align-self: flex-end', 'self-center': 'align-self: center', 'self-stretch': 'align-self: stretch', 'self-baseline': 'align-self: baseline' },
  'justify-self': Object.fromEntries(['auto', 'start', 'end', 'center', 'stretch'].map((v) => [`justify-self-${v}`, `justify-self: ${v}`])),
  overflow: Object.fromEntries(['auto', 'hidden', 'clip', 'visible', 'scroll'].map((v) => [`overflow-${v}`, `overflow: ${v}`])),
  'overflow-x': Object.fromEntries(['auto', 'hidden', 'clip', 'visible', 'scroll'].map((v) => [`overflow-x-${v}`, `overflow-x: ${v}`])),
  'overflow-y': Object.fromEntries(['auto', 'hidden', 'clip', 'visible', 'scroll'].map((v) => [`overflow-y-${v}`, `overflow-y: ${v}`])),
  truncate: { truncate: 'overflow: hidden; text-overflow: ellipsis; white-space: nowrap' },
  whitespace: Object.fromEntries(['normal', 'nowrap', 'pre', 'pre-line', 'pre-wrap', 'break-spaces'].map((v) => [`whitespace-${v}`, `white-space: ${v}`])),
  'mix-blend-mode': Object.fromEntries(
    'normal multiply screen overlay darken lighten color-dodge color-burn hard-light soft-light difference exclusion hue saturation color luminosity plus-darker plus-lighter'.split(' ').map((v) => [`mix-blend-${v}`, `mix-blend-mode: ${v}`]),
  ),
  'text-align': Object.fromEntries(['left', 'center', 'right', 'justify', 'start', 'end'].map((v) => [`text-${v}`, `text-align: ${v}`])),
};
const KEYWORD_INDEX = new Map<string, { group: Group; order: number; css: string }>();
for (const [group, entries] of Object.entries(KEYWORDS)) {
  Object.entries(entries).forEach(([name, css], order) => KEYWORD_INDEX.set(name, { group: group as Group, order, css }));
}

const SPACING = new Set('0 px 0.5 1 1.5 2 2.5 3 3.5 4 5 6 7 8 9 10 11 12 14 16 20 24 28 32 36 40 44 48 52 56 60 64 72 80 96'.split(' '));
const FONT_SIZES: Record<string, string> = {
  xs: '0.75rem/1rem', sm: '0.875rem/1.25rem', base: '1rem/1.5rem', lg: '1.125rem/1.75rem', xl: '1.25rem/1.75rem', '2xl': '1.5rem/2rem', '3xl': '1.875rem/2.25rem',
  '4xl': '2.25rem/2.5rem', '5xl': '3rem/1', '6xl': '3.75rem/1', '7xl': '4.5rem/1', '8xl': '6rem/1', '9xl': '8rem/1',
};
const WEIGHTS: Record<string, string> = { thin: '100', extralight: '200', light: '300', normal: '400', medium: '500', semibold: '600', bold: '700', extrabold: '800', black: '900' };
const FONTS: Record<string, string> = {
  sans: 'ui-sans-serif, system-ui, sans-serif, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", "Noto Color Emoji"',
  serif: 'ui-serif, Georgia, Cambria, "Times New Roman", Times, serif',
  mono: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
};
const RADII: Record<string, string> = { none: '0px', sm: '0.125rem', '': '0.25rem', md: '0.375rem', lg: '0.5rem', xl: '0.75rem', '2xl': '1rem', '3xl': '1.5rem', full: '9999px' };
const MAX_WIDTHS: Record<string, string> = {
  none: 'none', xs: '20rem', sm: '24rem', md: '28rem', lg: '32rem', xl: '36rem', '2xl': '42rem', '3xl': '48rem', '4xl': '56rem', '5xl': '64rem', '6xl': '72rem', '7xl': '80rem',
  full: '100%', min: 'min-content', max: 'max-content', fit: 'fit-content', prose: '65ch',
};
const OPACITIES = new Set(Array.from({ length: 21 }, (_, i) => String(i * 5)));
const SCREENS: Record<string, string> = { sm: '640px', md: '768px', lg: '1024px', xl: '1280px', '2xl': '1536px' };
const PSEUDOS: Record<string, string> = { first: ':first-child', last: ':last-child', odd: ':nth-child(odd)', even: ':nth-child(even)', hover: ':hover', focus: ':focus', active: ':active' };

const VARIANT_ORDER = [...Object.keys(PSEUDOS), ...Object.keys(SCREENS)];

/** Prefix to group and CSS properties for utilities that take a spacing value. */
const SPACED: Record<string, [Group, string[]]> = {
  p: ['p', ['padding']], px: ['px', ['padding-left', 'padding-right']], py: ['py', ['padding-top', 'padding-bottom']],
  ps: ['ps', ['padding-inline-start']], pe: ['pe', ['padding-inline-end']],
  pt: ['pt', ['padding-top']], pr: ['pr', ['padding-right']], pb: ['pb', ['padding-bottom']], pl: ['pl', ['padding-left']],
  m: ['m', ['margin']], mx: ['mx', ['margin-left', 'margin-right']], my: ['my', ['margin-top', 'margin-bottom']],
  ms: ['ms', ['margin-inline-start']], me: ['me', ['margin-inline-end']],
  mt: ['mt', ['margin-top']], mr: ['mr', ['margin-right']], mb: ['mb', ['margin-bottom']], ml: ['ml', ['margin-left']],
  inset: ['inset', ['inset']], 'inset-x': ['inset-x', ['left', 'right']], 'inset-y': ['inset-y', ['top', 'bottom']],
  start: ['start', ['inset-inline-start']], end: ['end', ['inset-inline-end']],
  top: ['top', ['top']], right: ['right', ['right']], bottom: ['bottom', ['bottom']], left: ['left', ['left']],
  gap: ['gap', ['gap']], 'gap-x': ['gap-x', ['column-gap']], 'gap-y': ['gap-y', ['row-gap']],
  w: ['width', ['width']], h: ['height', ['height']], size: ['size', ['width', 'height']],
  'min-w': ['min-width', ['min-width']], 'min-h': ['min-height', ['min-height']], 'max-w': ['max-width', ['max-width']], 'max-h': ['max-height', ['max-height']],
  'space-x': ['space-x', ['margin-left']], 'space-y': ['space-y', ['margin-top']],
  'translate-x': ['translate-x', ['--x']], 'translate-y': ['translate-y', ['--y']],
};
const SPACED_NAMES = Object.keys(SPACED).sort((a, b) => b.length - a.length);
const CAN_BE_NEGATIVE = /^(m[xysetrbl]?|inset(-[xy])?|start|end|top|right|bottom|left|space-[xy]|translate-[xy]|z|rotate|scale)-/;
/** Values of size utilities; other words, such as in "my-card", are names of the user. */
const IS_SIZE = /^(\[.+\]|\d[\d./]*|px|auto|full|screen|[sld]v[hw]|min|max|fit|none|prose|(screen-)?(xs|sm|md|lg|xl|\dxl))$/;
const IS_COLOR = /^\[(#|rgba?\(|hsla?\(|color:)/;
const IS_LENGTH = /^\[(length:)?-?[\d.]+(px|rem|em|%|vw|vh|ch|pt)\]$/;

export interface ParsedClass {
  variants: string[];
  important: boolean;
  negative: boolean;
  base: string;
}

/** Splits `md:hover:!-mt-2` into its parts; colons inside brackets belong to the value. */
export function parseClass(token: string): ParsedClass {
  const parts: string[] = [];
  let depth = 0;
  let from = 0;
  for (let i = 0; i < token.length; i++) {
    const ch = token[i];
    if (ch === '[' || ch === '(') depth++;
    else if (ch === ']' || ch === ')') depth--;
    else if (ch === ':' && depth <= 0) { parts.push(token.slice(from, i)); from = i + 1; }
  }
  let base = token.slice(from);
  const important = base.startsWith('!');
  if (important) base = base.slice(1);
  const negative = base.startsWith('-') && CAN_BE_NEGATIVE.test(base.slice(1));
  if (negative) base = base.slice(1);
  return { variants: parts, important, negative, base };
}

/** The property group of a class without variants, or null when it is not known or not alone in its property. */
export function classify(base: string): Group | null {
  const keyword = KEYWORD_INDEX.get(base);
  if (keyword) return keyword.group;
  for (const name of SPACED_NAMES) if (base.startsWith(`${name}-`) && IS_SIZE.test(base.slice(name.length + 1))) return SPACED[name][0];
  let m: RegExpExecArray | null;
  if (/^z-./.test(base)) return 'z-index';
  if (/^col-(span-.|auto$)/.test(base)) return 'col-span';
  if (/^grid-cols-./.test(base)) return 'grid-cols';
  if (/^opacity-./.test(base)) return 'opacity';
  if (/^will-change-./.test(base)) return 'will-change';
  if (/^leading-./.test(base)) return 'line-height';
  if (/^rotate-./.test(base)) return 'rotate';
  if (/^scale-(\d|\[)/.test(base)) return 'scale';
  if ((m = /^rounded(?:-([trbl]))?(?:-(none|sm|md|lg|xl|2xl|3xl|full|\[.+\]))?$/.exec(base))) return m[1] ? (`rounded-${m[1]}` as Group) : 'border-radius';
  if ((m = /^border(?:-([trbl]))?(?:-(0|2|4|8))?$/.exec(base))) return m[1] ? (`border-${m[1]}` as Group) : 'border-width';
  if ((m = /^(bg|text|border)-(.+)$/.exec(base))) {
    const [name] = m[2].split('/');
    if (PALETTE[name] || IS_COLOR.test(m[2])) return m[1] === 'bg' ? 'background-color' : m[1] === 'text' ? 'text-color' : 'border-color';
    if (m[1] === 'text' && (FONT_SIZES[name] || IS_LENGTH.test(m[2]))) return 'font-size';
    return null;
  }
  if ((m = /^font-(.+)$/.exec(base))) return WEIGHTS[m[1]] ? 'font-weight' : FONTS[m[1]] ? 'font-family' : null;
  return null;
}

const rank = (g: Group) => GROUPS.indexOf(SAME_RANK[g] ?? g);

/** Position of a class in Tailwind's stylesheet relative to classes with the same variants. */
function compareClasses(a: ParsedClass, b: ParsedClass): number {
  const ga = classify(a.base), gb = classify(b.base);
  if (!ga || !gb) return 0;
  if (rank(ga) !== rank(gb)) return rank(ga) - rank(gb);
  const ka = KEYWORD_INDEX.get(a.base), kb = KEYWORD_INDEX.get(b.base);
  if (ka && kb && ka.group === kb.group) return ka.order - kb.order;
  const name = (p: ParsedClass) => (p.important ? '!' : '') + (p.negative ? '-' : '') + p.base;
  const na = name(a), nb = name(b);
  return na < nb ? -1 : na > nb ? 1 : 0;
}

const SIDES = ['top', 'right', 'bottom', 'left', 'inline-start', 'inline-end'];
const LONGHANDS: Record<string, string[]> = {
  padding: SIDES.map((s) => `padding-${s}`),
  margin: SIDES.map((s) => `margin-${s}`),
  inset: ['top', 'right', 'bottom', 'left', 'inset-inline-start', 'inset-inline-end'],
  gap: ['column-gap', 'row-gap'],
  overflow: ['overflow-x', 'overflow-y'],
  'border-width': ['top', 'right', 'bottom', 'left'].map((s) => `border-${s}-width`),
  'border-radius': ['top-left', 'top-right', 'bottom-right', 'bottom-left'].map((c) => `border-${c}-radius`),
};

/** What a class sets, one entry per side or corner, or null when its value is not known here. */
function longhands(p: ParsedClass): Map<string, string> | null {
  const known = utilityDeclarations(p);
  if (!known) return null;
  const out = new Map<string, string>();
  for (const declaration of known.css.split('; ')) {
    const at = declaration.indexOf(': ');
    const value = declaration.slice(at + 2).replace(/^-0px$/, '0px');
    for (const prop of LONGHANDS[declaration.slice(0, at)] ?? [declaration.slice(0, at)]) out.set(prop, value);
  }
  return out;
}

/** True when class b already gives everything that class a gives. */
function repeats(a: ParsedClass, b: ParsedClass): boolean {
  const first = longhands(a), last = longhands(b);
  return first !== null && last !== null && [...first].every(([prop, value]) => last.get(prop) === value);
}

/** The line height that comes with a size such as text-2xl and not with one such as text-[14px]. */
function lineHeightLost(a: ParsedClass, b: ParsedClass): string | undefined {
  return classify(a.base) === 'font-size' && IS_LENGTH.test(b.base.slice(5)) ? longhands(a)?.get('line-height') : undefined;
}

export function analyzeTailwindClasses(classListString: string): { conflicts: TailwindConflict[]; cleaned: string } {
  const tokens = classListString.trim().split(/\s+/).filter(Boolean);
  const parsed = tokens.map((token) => {
    const p = parseClass(token);
    return { ...p, scope: `${[...p.variants].sort().join(':')}${p.important ? '!' : ''}`, group: classify(p.base) };
  });
  const ownLineHeight = new Set(parsed.filter((p) => p.group === 'line-height').map((p) => p.scope));
  /** For each scope: groups that a class further right already sets. */
  const setLater = new Map<string, Map<Group, number>>();
  const seen = new Map<string, number>();
  const conflicts: TailwindConflict[] = [];
  const kept: string[] = [];

  for (let i = tokens.length - 1; i >= 0; i--) {
    const { scope, group } = parsed[i];
    const later = setLater.get(scope) ?? new Map<Group, number>();
    setLater.set(scope, later);
    const winner = seen.get(tokens[i]) ?? (group ? later.get(group) : undefined);
    if (winner !== undefined) {
      const duplicate = tokens[winner] === tokens[i];
      const same = duplicate || repeats(parsed[i], parsed[winner]);
      const appliedNow = same || compareClasses(parsed[i], parsed[winner]) <= 0 ? tokens[winner] : tokens[i];
      const lineHeight = ownLineHeight.has(scope) ? undefined : lineHeightLost(parsed[i], parsed[winner]);
      conflicts.push({
        className: tokens[i],
        bucket: group ?? 'duplicate',
        overriddenBy: tokens[winner],
        appliedNow,
        changesLook: appliedNow === tokens[i] || lineHeight !== undefined,
        reason: duplicate
          ? `Duplicate class "${tokens[i]}"`
          : same
            ? `"${tokens[winner]}" sets the same value, so "${tokens[i]}" adds nothing`
            : appliedNow === tokens[i]
              ? `Both set ${group}. Tailwind's stylesheet applies "${tokens[i]}" today; keeping the last class "${tokens[winner]}" changes the look`
              : lineHeight !== undefined
                ? `Both set ${group}. "${tokens[winner]}" already applies, but "${tokens[i]}" also sets the line height ${lineHeight}, which goes with it`
                : `Both set ${group}. "${tokens[winner]}" already applies, so "${tokens[i]}" has no effect`,
      });
      continue;
    }
    kept.unshift(tokens[i]);
    seen.set(tokens[i], i);
    if (group) for (const g of [group, ...(COVERS[group] ?? [])]) if (!later.has(g)) later.set(g, i);
  }
  return { conflicts: conflicts.reverse(), cleaned: kept.join(' ') };
}

/** Template code of Svelte, Vue, Jinja, ERB, PHP and Blade: such a value is not a plain list of classes. */
const TEMPLATE_CODE = /[{}]|<[%?]|(?:^|\s)@(?:if|else|elseif|endif|unless|endunless|isset|empty|auth|guest|for|foreach|switch|case|php)\b/;

/** Text ranges of the values of quoted class and className attributes inside tags, for HTML and JSX. */
export function classAttributeRanges(markup: string, withTemplateCode = false): [number, number][] {
  const ranges: [number, number][] = [];
  const n = markup.length;
  let i = 0;
  while (i < n) {
    const open = markup.indexOf('<', i);
    if (open < 0) break;
    if (markup.startsWith('<!--', open)) {
      const end = markup.indexOf('-->', open + 4);
      i = end < 0 ? n : end + 3;
      continue;
    }
    const tag = /^<([a-zA-Z][^\s/>]*)/.exec(markup.slice(open, open + 80));
    if (!tag) { i = open + 1; continue; }
    i = open + tag[0].length;
    while (i < n && markup[i] !== '>') {
      const ch = markup[i];
      if (ch === '{') { i = skipBraces(markup, i); continue; }
      if (/[\s/]/.test(ch)) { i++; continue; }
      const nameFrom = i;
      while (i < n && !/[\s/>={]/.test(markup[i])) i++;
      const name = markup.slice(nameFrom, i);
      if (i === nameFrom) i++; // a stray "="
      let j = i;
      while (j < n && /\s/.test(markup[j])) j++;
      if (markup[j] !== '=') continue;
      j++;
      while (j < n && /\s/.test(markup[j])) j++;
      const quote = markup[j];
      if (quote === '"' || quote === "'") {
        const end = markup.indexOf(quote, j + 1);
        if (end < 0) return ranges;
        const lower = name.toLowerCase();
        if ((lower === 'class' || lower === 'classname') && (withTemplateCode || !TEMPLATE_CODE.test(markup.slice(j + 1, end)))) ranges.push([j + 1, end]);
        i = end + 1;
      } else if (quote === '{') i = skipBraces(markup, j);
      else { i = j; while (i < n && !/[\s>]/.test(markup[i])) i++; }
    }
    const raw = /^(script|style|textarea|title)$/i.exec(tag[1]);
    if (raw) {
      const close = new RegExp(`</${raw[1]}`, 'gi');
      close.lastIndex = i;
      const m = close.exec(markup);
      i = m ? m.index + 2 : n;
    }
  }
  return ranges;
}

function skipBraces(text: string, from: number): number {
  let depth = 0;
  for (let i = from; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"' || ch === "'" || ch === '`') {
      for (i++; i < text.length && text[i] !== ch; i++) if (text[i] === '\\') i++;
    } else if (ch === '/' && (text[i + 1] === '/' || text[i + 1] === '*')) {
      // An apostrophe in a comment does not open a string.
      const line = text[i + 1] === '/';
      const end = text.indexOf(line ? '\n' : '*/', i + 2);
      if (end < 0) return text.length;
      i = line ? end : end + 1;
    } else if (ch === '{') depth++;
    else if (ch === '}' && --depth === 0) return i + 1;
  }
  return text.length;
}

export function cleanTailwindMarkup(markup: string): { cleanedMarkup: string; totalRemoved: number; allConflicts: TailwindConflict[] } {
  const allConflicts: TailwindConflict[] = [];
  let cleanedMarkup = '';
  let from = 0;
  for (const [a, b] of classAttributeRanges(markup)) {
    const { conflicts, cleaned } = analyzeTailwindClasses(markup.slice(a, b));
    if (conflicts.length === 0) continue;
    allConflicts.push(...conflicts);
    cleanedMarkup += markup.slice(from, a) + cleaned;
    from = b;
  }
  return { cleanedMarkup: cleanedMarkup + markup.slice(from), totalRemoved: allConflicts.length, allConflicts };
}

function spacingValue(name: string, value: string): string | null {
  const arbitrary = /^\[([-\w.%+*/(),# ]+)\]$/.exec(value);
  if (arbitrary) return arbitrary[1].replace(/_/g, ' ');
  if (name === 'max-w' && MAX_WIDTHS[value]) return MAX_WIDTHS[value];
  if (SPACING.has(value)) return value === 'px' ? '1px' : value === '0' ? '0px' : `${Number(value) * 0.25}rem`;
  const sized = /^(w|h|size|(min|max)-[wh])$/.test(name);
  if (value === 'auto' && (/^(w|h|size|m[xysetrbl]?|inset(-[xy])?|start|end|top|right|bottom|left)$/.test(name))) return 'auto';
  if (value === 'full' && (sized || /^(inset|start|end|top|right|bottom|left|translate)/.test(name))) return '100%';
  if (sized && (value === 'min' || value === 'max' || value === 'fit')) return `${value}-content`;
  if (value === 'screen' && /^(min-|max-)?[wh]$/.test(name)) return name === 'max-w' || name === 'min-w' ? null : name.endsWith('w') ? '100vw' : '100vh';
  const fraction = /^(\d+)\/(\d+)$/.exec(value);
  if (fraction && /^(w|h|size|inset(-[xy])?|start|end|top|right|bottom|left|translate-[xy])$/.test(name)) {
    const [a, b] = [Number(fraction[1]), Number(fraction[2])];
    const allowed = /^(w|size)$/.test(name) ? [2, 3, 4, 5, 6, 12] : name === 'h' ? [2, 3, 4, 5, 6] : [2, 3, 4];
    if (a > 0 && a < b && allowed.includes(b)) return `${((a / b) * 100).toFixed(6).replace(/\.?0+$/, '')}%`;
  }
  return null;
}

/** Declarations of one utility of Tailwind's default theme, or null when the preview does not know it. */
export function utilityDeclarations(p: ParsedClass): { css: string; children?: boolean } | null {
  const { base, negative } = p;
  const minus = (v: string) => (!negative ? v : v === '0px' ? '-0px' : /^[\d.]/.test(v) ? `-${v}` : `calc(${v} * -1)`);
  const keyword = KEYWORD_INDEX.get(base);
  if (keyword) return { css: keyword.css };
  const group = classify(base);
  if (!group) return null;
  const spaced = SPACED_NAMES.find((name) => base.startsWith(`${name}-`));
  if (spaced) {
    const value = spacingValue(spaced, base.slice(spaced.length + 1));
    if (value === null || (negative && value === 'auto')) return null;
    if (group === 'translate-x' || group === 'translate-y') return { css: `${SPACED[spaced][1][0]}: ${minus(value)}; translate: var(--x) var(--y)` };
    return { css: SPACED[spaced][1].map((prop) => `${prop}: ${minus(value)}`).join('; '), children: spaced.startsWith('space-') };
  }
  const value = base.slice(base.lastIndexOf('-') + 1);
  switch (group) {
    case 'z-index': {
      const raw = /^z-(?:\[(-?\d+)\]|(0|10|20|30|40|50|auto))$/.exec(base);
      return raw && !(negative && raw[2] === 'auto') ? { css: `z-index: ${negative && Number(raw[1] ?? raw[2]) !== 0 ? '-' : ''}${raw[1] ?? raw[2]}` } : null;
    }
    case 'col-span':
      if (base === 'col-auto') return { css: 'grid-column: auto' };
      if (base === 'col-span-full') return { css: 'grid-column: 1 / -1' };
      return /^col-span-([1-9]|1[0-2])$/.test(base) ? { css: `grid-column: span ${value} / span ${value}` } : null;
    case 'grid-cols':
      if (base === 'grid-cols-none') return { css: 'grid-template-columns: none' };
      return /^grid-cols-([1-9]|1[0-2])$/.test(base) ? { css: `grid-template-columns: repeat(${value}, minmax(0, 1fr))` } : null;
    case 'opacity': return OPACITIES.has(value) ? { css: `opacity: ${Number(value) / 100}` } : null;
    case 'will-change': return /^(auto|scroll|contents|transform)$/.test(value) ? { css: `will-change: ${value === 'scroll' ? 'scroll-position' : value}` } : null;
    case 'rotate': return /^rotate-(0|1|2|3|6|12|45|90|180)$/.test(base) ? { css: `rotate: ${negative ? '-' : ''}${value}deg` } : null;
    case 'scale': return /^scale-(0|50|75|90|95|100|105|110|125|150)$/.test(base) ? { css: `scale: ${(negative ? -1 : 1) * (Number(value) / 100)}` } : null;
    case 'font-size': {
      const size = FONT_SIZES[base.slice(5)];
      if (size) return { css: `font-size: ${size.split('/')[0]}; line-height: ${size.split('/')[1]}` };
      return IS_LENGTH.test(base.slice(5)) ? { css: `font-size: ${base.slice(6, -1).replace('length:', '')}` } : null;
    }
    case 'font-weight': return { css: `font-weight: ${WEIGHTS[base.slice(5)]}` };
    case 'font-family': return { css: `font-family: ${FONTS[base.slice(5)]}` };
    case 'background-color': case 'text-color': case 'border-color': {
      const [name, alpha] = base.slice(base.indexOf('-') + 1).split('/');
      const prop = group === 'background-color' ? 'background-color' : group === 'text-color' ? 'color' : 'border-color';
      const color = PALETTE[name];
      if (alpha === undefined) {
        const own = /^\[(#[0-9a-f]{3,8})\]$/i.exec(name)?.[1];
        return color ?? own ? { css: `${prop}: ${color ?? own}` } : null;
      }
      return color?.startsWith('#') && OPACITIES.has(alpha) ? { css: `${prop}: color-mix(in srgb, ${color} ${alpha}%, transparent)` } : null;
    }
    default: break;
  }
  const side = /^(rounded|border)-([trbl])(?:-|$)/.exec(base);
  if (base.startsWith('rounded')) {
    const size = RADII[base.slice(side ? 9 : 7).replace(/^-/, '')];
    if (size === undefined) return null;
    const corners: Record<string, string[]> = { t: ['top-left', 'top-right'], r: ['top-right', 'bottom-right'], b: ['bottom-right', 'bottom-left'], l: ['top-left', 'bottom-left'] };
    return { css: side ? corners[side[2]].map((c) => `border-${c}-radius: ${size}`).join('; ') : `border-radius: ${size}` };
  }
  if (base.startsWith('border')) {
    const width = `${/\d$/.test(base) ? value : 1}px`;
    const names: Record<string, string> = { t: 'top-', r: 'right-', b: 'bottom-', l: 'left-' };
    return { css: `border-${side ? names[side[2]] : ''}width: ${width}` };
  }
  return null;
}

/** The class name as a CSS identifier. */
function escapeClass(cls: string): string {
  return [...cls]
    .map((ch, i) => (/\d/.test(ch) && (i === 0 || (i === 1 && cls[0] === '-')) ? `\\${ch.charCodeAt(0).toString(16)} ` : /[\w-]/.test(ch) || ch > '\x7f' ? ch : `\\${ch}`))
    .join('');
}

/**
 * CSS for the utilities found in the markup, in the order of Tailwind's own stylesheet, and the
 * classes that look like utilities but have no CSS here, so that the page can name them.
 */
export function compilePreviewCss(markup: string): { css: string; unsupported: string[] } {
  const classes = new Set<string>();
  for (const [a, b] of classAttributeRanges(markup, true)) for (const token of markup.slice(a, b).split(/\s+/)) if (token) classes.add(token);
  const rules: { parsed: ParsedClass; layer: number; text: string }[] = [];
  const unsupported: string[] = [];
  for (const cls of classes) {
    const parsed = parseClass(cls);
    const decl = utilityDeclarations(parsed);
    const screens = parsed.variants.filter((v) => SCREENS[v]);
    const pseudos = parsed.variants.filter((v) => PSEUDOS[v]);
    if (!decl || screens.length > 1 || screens.length + pseudos.length !== parsed.variants.length) {
      if (looksLikeUtility(parsed)) unsupported.push(cls);
      continue;
    }
    const body = parsed.important ? decl.css.split('; ').map((d) => `${d} !important`).join('; ') : decl.css;
    const selector = `.${escapeClass(cls)}${pseudos.map((v) => PSEUDOS[v]).join('')}${decl.children ? ' > :not([hidden]) ~ :not([hidden])' : ''}`;
    const rule = `${selector} { ${body}; }`;
    rules.push({
      parsed,
      // As in Tailwind, every variant has a bit, and screens come above all pseudo-classes.
      layer: [...new Set(parsed.variants)].reduce((sum, v) => sum + 2 ** VARIANT_ORDER.indexOf(v), 0),
      text: screens.length ? `@media (min-width: ${SCREENS[screens[0]]}) { ${rule} }` : rule,
    });
  }
  rules.sort((a, b) => a.layer - b.layer || compareClasses(a.parsed, b.parsed));
  return {
    css: [
      '*, ::before, ::after { box-sizing: border-box; border: 0 solid #334155; --x: 0px; --y: 0px; }',
      'body { margin: 0; padding: 14px; font-family: ui-sans-serif, system-ui, sans-serif; background: #0f172a; color: #f8fafc; font-size: 13px; }',
      ...rules.map((r) => r.text),
    ].join('\n'),
    unsupported,
  };
}

/** Class names of Tailwind that the preview has no CSS for, as opposed to names of the user's own rules. */
function looksLikeUtility(p: ParsedClass): boolean {
  if (p.variants.length > 0 || p.important || classify(p.base)) return true;
  return /^(bg|text|font|border|rounded|shadow|ring|outline|divide|from|via|to|fill|stroke|tracking|leading|line-clamp|list|align|break|cursor|pointer-events|select|resize|object|aspect|columns|order|basis|grid-rows|grid-flow|row|col|auto-rows|auto-cols|place|content|origin|skew|transition|duration|delay|ease|animate|blur|brightness|contrast|drop-shadow|grayscale|hue-rotate|invert|saturate|sepia|backdrop|accent|caret|decoration|underline-offset|indent)-[\w[]/.test(p.base)
    || /^(uppercase|lowercase|capitalize|underline|italic|antialiased|shadow|ring|blur|filter|transform|transition|container|visible|invisible|sr-only)$/.test(p.base);
}

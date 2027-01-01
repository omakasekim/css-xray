import { describe, expect, it } from 'vitest';
import { computeCssSpecificity, listRuleSpecificities } from '../src/core/analyzer.ts';
import { explainStackingContext, paintBoxes, paintsOver, type StackingStyle } from '../src/core/stacking.ts';

const base: StackingStyle = { tag: 'div', position: 'static', zIndex: 'auto', opacity: '1', transform: 'none', display: 'block' };
const creates = (s: Partial<StackingStyle>) => explainStackingContext({ ...base, ...s }).createsContext;

describe('stacking contexts', () => {
  it('body is an ordinary element', () => {
    expect(creates({ tag: 'BODY' })).toBe(false);
    expect(creates({ tag: 'HTML' })).toBe(true);
  });
  it('z-index works on flex and grid items without a position, and not on other static elements', () => {
    expect(creates({ zIndex: '1', parentDisplay: 'flex' })).toBe(true);
    expect(creates({ zIndex: '0', parentDisplay: 'inline-grid' })).toBe(true);
    expect(creates({ zIndex: '1', parentDisplay: 'block' })).toBe(false);
  });
  it('knows the other triggers', () => {
    for (const s of [
      { filter: 'blur(1px)' }, { backdropFilter: 'blur(1px)' }, { perspective: '10px' }, { clipPath: 'circle(50%)' }, { maskImage: 'linear-gradient(#000, #000)' }, { mixBlendMode: 'multiply' },
      { willChange: 'transform' }, { willChange: 'top, opacity' }, { contain: 'paint' }, { contain: 'content' }, { translate: '1px' }, { rotate: '1deg' }, { scale: '2' }, { transformStyle: 'preserve-3d' },
      { contentVisibility: 'auto' }, { contentVisibility: 'hidden' }, { viewTransitionName: 'card' },
    ]) expect(creates(s), JSON.stringify(s)).toBe(true);
    expect(creates({ position: 'relative', willChange: 'z-index' })).toBe(true);
    for (const s of [{ willChange: 'z-index' }, { contain: 'size' }, { willChange: 'top' }, { willChange: 'auto' }, { mixBlendMode: 'normal' }, { contentVisibility: 'visible' }, { viewTransitionName: 'none' }]) expect(creates(s), JSON.stringify(s)).toBe(false);
  });
  it('transforms have no effect on inline boxes', () => {
    expect(creates({ tag: 'span', display: 'inline', transform: 'matrix(1, 0, 0, 1, 0, 0)' })).toBe(false);
    expect(creates({ tag: 'img', display: 'inline', transform: 'matrix(1, 0, 0, 1, 0, 0)' })).toBe(true);
    expect(creates({ tag: 'span', display: 'inline', opacity: '0.5' })).toBe(true);
  });
  it('compares layers in their common context', () => {
    // html > a (z 1) > modal (z 9999), and html > banner (z 10)
    const styles = [{ ...base, tag: 'html' }, ...['1', '9999', '10'].map((zIndex) => ({ ...base, position: 'relative', zIndex }))];
    const nodes = styles.map((s, i) => ({ id: String(i), parentId: [null, '0', '1', '0'][i], stacking: explainStackingContext(s) }));
    const [html, card, modal, banner] = paintBoxes(nodes, styles).map((b) => b!);
    expect(paintsOver(banner, modal)).toBe(true);
    expect(paintsOver(modal, card)).toBe(true);
    expect(paintsOver(html, modal)).toBe(false);
  });
});

describe('specificity', () => {
  const spec = (s: string) => computeCssSpecificity(s).formatted;
  it('reads hexadecimal escapes, comments, ::slotted and :host()', () => {
    expect(spec('.\\31 23')).toBe('(0, 1, 0)');
    expect(spec('#\\31 0.a')).toBe('(1, 1, 0)');
    expect(spec('a/* #b .c */b')).toBe('(0, 0, 1)');
    expect(spec('[title="/* x"] .a')).toBe('(0, 2, 0)');
    expect(spec('li:nth-child(2n of.a#b)')).toBe('(1, 2, 1)');
    expect(spec('::slotted(.a)')).toBe('(0, 1, 1)');
    expect(spec(':host(.a.b)')).toBe('(0, 3, 0)');
    expect(spec('::part(x)')).toBe('(0, 0, 1)');
  });
  it('lists every selector, also inside @media and nested rules, without keyframes', () => {
    const rules = [
      { selectorText: '#a, .b', cssRules: [{ selectorText: '& .c' }, { cssRules: [{ selectorText: '.d &' }] }] },
      { cssRules: [{ selectorText: 'p' }] },
      { cssRules: [{ keyText: '0%', cssRules: [] }] },
    ];
    expect(listRuleSpecificities(rules).map((r) => `${r.selector} ${r.specificity.formatted}`)).toEqual([
      '#a (1, 0, 0)', '.b (0, 1, 0)', '& .c (1, 1, 0)', '.d & (1, 1, 0)', 'p (0, 0, 1)',
    ]);
  });
});

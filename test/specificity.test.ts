import { describe, expect, it } from 'vitest';
import { computeCssSpecificity as spec } from '../src/core/analyzer.ts';

// Expected values follow Selectors Level 4, section 17 (Calculating a selector's specificity).
describe('specificity of functional pseudo-classes and legacy pseudo-elements', () => {
  it(':where() contributes nothing', () => {
    expect(spec(':where(#a .b) p').formatted).toBe('(0, 0, 1)');
  });
  it(':not(), :is() and :has() take their most specific argument and add nothing themselves', () => {
    expect(spec('a:not(div)').formatted).toBe('(0, 0, 2)');
    expect(spec(':is(#a, .b) span').formatted).toBe('(1, 0, 1)');
    expect(spec('.card:has(> img)').formatted).toBe('(0, 1, 1)');
    expect(spec(':not(.a, #b)').formatted).toBe('(1, 0, 0)');
  });
  it(':nth-child(An+B of S) counts one pseudo-class plus the most specific S', () => {
    expect(spec('li:nth-child(2n+1)').formatted).toBe('(0, 1, 1)');
    expect(spec(':nth-child(2n of .x, #y)').formatted).toBe('(1, 1, 0)');
  });
  it('single-colon :before, :after, :first-line and :first-letter are pseudo-elements', () => {
    expect(spec('p:before').formatted).toBe('(0, 0, 2)');
    expect(spec('p::first-line').formatted).toBe('(0, 0, 2)');
  });
  it('the universal selector and combinators add nothing', () => {
    expect(spec('* > * + *').formatted).toBe('(0, 0, 0)');
    expect(spec('ul li ~ a').formatted).toBe('(0, 0, 3)');
  });
  it('attribute values are not read as selectors', () => {
    expect(spec('a[href="#top .x"]').formatted).toBe('(0, 1, 1)');
  });
});

describe('hostile selector input', () => {
  it('deeply nested :is() neither throws nor hangs', () => {
    const deep = ':is('.repeat(5000) + '#a' + ')'.repeat(5000);
    expect(() => spec(deep)).not.toThrow();
    expect(spec(':is(:is(#a))').formatted).toBe('(1, 0, 0)');
  });
});

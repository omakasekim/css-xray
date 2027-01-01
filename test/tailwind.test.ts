import { describe, expect, it } from 'vitest';
import postcss, { type AtRule, type Rule } from 'postcss';
import tailwind from 'tailwindcss';
import resolveConfig from 'tailwindcss/resolveConfig';
import { PALETTE } from '../src/core/palette.ts';
import { analyzeTailwindClasses, classAttributeRanges, cleanTailwindMarkup, compilePreviewCss } from '../src/core/tailwind.ts';

const clean = (s: string) => analyzeTailwindClasses(s).cleaned;

/** Rules of the real Tailwind CSS 3, in order: selector -> declarations. */
async function real(classes: string[]) {
  const { root } = await postcss([tailwind({ content: [{ raw: classes.join(' ') }], corePlugins: { preflight: false } })]).process('@tailwind utilities;', { from: undefined });
  return rulesOf(root as unknown as postcss.Root);
}
function rulesOf(root: postcss.Root) {
  const out: { selector: string; media: string; css: Record<string, string> }[] = [];
  root.walkRules((r: Rule) => {
    const css: Record<string, string> = {};
    r.walkDecls((d) => {
      if (!d.prop.startsWith('--')) css[d.prop] = color(d.value).replace(/calc\(([^()]+) \* -1\)/, '-$1');
    });
    out.push({ selector: unescape(r.selector), media: r.parent?.type === 'atrule' ? (r.parent as AtRule).params : '', css });
  });
  return out;
}
const unescape = (s: string) => s.replace(/\\([0-9a-f]{1,2}) |\\(.)/gi, (_, hex, ch) => (hex ? String.fromCharCode(parseInt(hex, 16)) : ch));
/** rgb(15 23 42 / var(--tw-bg-opacity, 1)) and #0f172a in one form */
const color = (v: string) =>
  v.replace(/rgb\((\d+) (\d+) (\d+) \/ var\([^)]*\)\)/, (_, r, g, b) => `#${[r, g, b].map((x) => Number(x).toString(16).padStart(2, '0')).join('')}`).replace(/^#(.)(.)(.)$/, '#$1$1$2$2$3$3');

const spacing = ['0', 'px', '0.5', '1', '1.5', '2', '4', '10', '12', '64', '96', '[3px]'];
const CANDIDATES = [
  ...['p', 'px', 'py', 'pt', 'pr', 'pb', 'pl', 'ps', 'pe', 'm', 'mx', 'my', 'mt', 'mr', 'mb', 'ml', 'gap', 'gap-x', 'gap-y', 'w', 'h', 'size', 'inset', 'inset-x', 'top', 'left', 'min-w', 'max-w', 'min-h', 'max-h']
    .flatMap((p) => spacing.map((v) => `${p}-${v}`)),
  '-m-2', '-mt-4', '-mx-px', '-top-1', '-inset-2', 'mx-auto', 'm-auto', 'w-full', 'w-auto', 'w-1/2', 'w-2/3', 'w-11/12', 'h-1/3', 'h-full', 'h-screen', 'w-screen', 'w-min', 'w-fit', 'min-w-full', 'max-w-sm', 'max-w-prose', 'max-w-none', 'inset-1/2', 'top-full',
  ...'static fixed absolute relative sticky isolate isolation-auto block inline-block inline flex inline-flex table flow-root grid inline-grid contents list-item hidden'.split(' '),
  ...'z-0 z-10 z-50 z-auto z-[9999] z-[-1] -z-10 col-span-1 col-span-3 col-span-12 col-span-full col-auto grid-cols-1 grid-cols-3 grid-cols-12 grid-cols-none'.split(' '),
  ...'flex-1 flex-auto flex-none flex-initial shrink shrink-0 grow grow-0 flex-row flex-col flex-row-reverse flex-col-reverse flex-wrap flex-nowrap flex-wrap-reverse'.split(' '),
  ...'items-start items-end items-center items-baseline items-stretch justify-normal justify-start justify-end justify-center justify-between justify-around justify-evenly justify-stretch justify-items-center self-start self-center justify-self-end'.split(' '),
  ...'overflow-auto overflow-hidden overflow-clip overflow-visible overflow-scroll overflow-x-auto overflow-y-hidden truncate whitespace-nowrap whitespace-pre'.split(' '),
  ...'rounded rounded-none rounded-sm rounded-md rounded-lg rounded-xl rounded-2xl rounded-3xl rounded-full rounded-t rounded-t-lg rounded-b-xl rounded-l-md rounded-r-full border border-0 border-2 border-8 border-t border-b-4'.split(' '),
  ...'bg-slate-900 bg-slate-50 bg-red-500 bg-white bg-black bg-transparent bg-current text-slate-100 text-white text-amber-300 border-rose-500 border-slate-700'.split(' '),
  ...'text-xs text-sm text-base text-lg text-xl text-2xl text-5xl text-9xl text-[14px] text-left text-center text-right text-justify font-thin font-normal font-bold font-black font-mono font-sans font-serif'.split(' '),
  ...'opacity-0 opacity-5 opacity-50 opacity-95 opacity-100 mix-blend-multiply mix-blend-normal will-change-transform will-change-scroll'.split(' '),
  ...'hover:p-2 focus:bg-red-500 md:p-4 lg:hidden sm:flex md:hover:underline-x !p-2 first:mt-0'.split(' ').filter((c) => !c.endsWith('-x')),
];

describe('preview CSS against the real Tailwind CSS 3', () => {
  it('has the same declarations for every supported utility', async () => {
    const want = new Map((await real(CANDIDATES)).map((r) => [`${r.media}|${r.selector}`, r.css]));
    const { css, unsupported } = compilePreviewCss(`<i class="${CANDIDATES.join(' ')}">`);
    const got = rulesOf(postcss.parse(css)).filter((r) => r.selector.startsWith('.'));
    expect(unsupported.filter((c) => [...want.keys()].some((k) => k.endsWith(`|.${c}`)))).toEqual([]);
    expect(got.length).toBeGreaterThan(400);
    for (const r of got) {
      const w = want.get(`${r.media}|${r.selector}`);
      expect(w, r.selector).toBeDefined();
      const flat = (o: Record<string, string>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v.replace(/\.(\d{4})\d*%/, '.$1%').replace(/^-0px$/, '0px')]));
      const g = flat(r.css), e = flat(w!);
      for (const [k, v] of Object.entries(g)) expect(e[k], `${r.selector} ${k}`).toBe(v);
      for (const k of Object.keys(e)) if (!/^(-moz-|-webkit-)/.test(k)) expect(Object.keys(g), r.selector).toContain(k);
    }
  });

  it('has the same rule order', async () => {
    const order = (await real(CANDIDATES)).map((r) => `${r.media}|${r.selector}`);
    const mine = rulesOf(postcss.parse(compilePreviewCss(`<i class="${CANDIDATES.join(' ')}">`).css)).filter((r) => r.selector.startsWith('.')).map((r) => `${r.media}|${r.selector}`);
    const known = new Set(mine);
    expect(mine).toEqual(order.filter((s) => known.has(s)));
  });

  it('has the same order for combined variants', async () => {
    const classes = ['first', 'last', 'odd', 'hover', 'focus', 'active', 'last:hover', 'first:hover', 'hover:focus', 'md', 'lg', 'md:hover', 'md:last:hover', 'lg:focus'].map((v) => `${v}:p-2`);
    const order = (await real(classes)).map((r) => `${r.media}|${r.selector}`);
    const mine = rulesOf(postcss.parse(compilePreviewCss(`<i class="${classes.join(' ')}">`).css)).filter((r) => r.selector.startsWith('.')).map((r) => `${r.media}|${r.selector}`);
    expect(mine.map((s) => s.split(':p-2')[0])).toEqual(order.map((s) => s.split(':p-2')[0]));
  });

  it('does not pass over classes in silence', () => {
    expect(compilePreviewCss('<i class="p-13 shadow-lg dark:p-2 my-card grid-cols-99">').unsupported).toEqual(['p-13', 'shadow-lg', 'dark:p-2', 'grid-cols-99']);
  });

  it('palette equals the default colours', () => {
    const theme = resolveConfig({ content: [] }).theme.colors as unknown as Record<string, Record<string, string>>;
    for (const [name, value] of Object.entries(PALETTE)) {
      const [hue, shade] = name.split('-');
      expect(value, name).toBe(shade ? theme[hue][shade] : theme[hue]);
    }
  });
});

describe('conflicts', () => {
  it('keeps classes that set different properties', () => {
    for (const s of [
      'rounded-lg rounded-t', 'overflow-x-auto overflow-y-hidden', 'gap-x-2 gap-y-4', 'bg-cover bg-center bg-no-repeat bg-slate-900', 'bg-gradient-to-r bg-slate-900',
      'text-ellipsis text-sm text-white text-center', 'justify-center justify-items-center justify-self-end', 'p-2 px-4 pt-1', 'border border-red-500 border-t-2', 'font-mono font-black',
      'bg-[url(https://x.y/a.png)] bg-red-500', 'data-[a:b]:p-2 p-4', '!p-2 p-4', 'text-[14px] text-[#fff]',
    ]) expect(clean(s)).toBe(s);
  });

  it('finds conflicts it missed before', () => {
    expect(clean('text-5xl text-sm')).toBe('text-sm');
    expect(clean('pl-2 px-4')).toBe('px-4');
    expect(clean('mt-2 -mt-4')).toBe('-mt-4');
    expect(clean('mt-2 m-4')).toBe('m-4');
    expect(clean('font-black font-thin')).toBe('font-thin');
    expect(clean('w-4 h-4 size-6')).toBe('size-6');
    expect(clean('hover:focus:p-2 focus:hover:p-4')).toBe('focus:hover:p-4');
  });

  it('names the class that applies now, as the real stylesheet decides', async () => {
    for (const [first, last] of [['p-4', 'p-2'], ['p-10', 'p-2'], ['flex', 'block'], ['bg-slate-800', 'bg-slate-900'], ['px-6', 'p-2'], ['text-sm', 'text-base'], ['w-40', 'w-full'], ['bg-red-500', 'bg-blue-500'], ['items-center', 'items-start']]) {
      const order = (await real([first, last])).map((r) => r.selector.slice(1));
      expect(analyzeTailwindClasses(`${first} ${last}`).conflicts[0].appliedNow, `${first} ${last}`).toBe(order[order.length - 1]);
    }
  });

  it('says that the look changes only when it does', async () => {
    const reason = (s: string) => analyzeTailwindClasses(s).conflicts[0];
    for (const s of ['px-4 p-4', 'pt-0 p-0', '-mt-0 m-0', 'w-1/2 w-2/4', 'max-w-sm max-w-96', 'rounded-t-lg rounded-lg', 'overflow-x-auto overflow-auto', 'w-4 size-4', 'ps-2 p-2']) {
      expect(reason(s), s).toMatchObject({ changesLook: false, reason: expect.stringContaining('adds nothing') });
    }
    // The size in brackets has no line height of its own, unlike text-2xl.
    const [big, own] = await real(['text-2xl', 'text-[1.5rem]']);
    expect([big.css['line-height'], own.css['line-height']]).toEqual(['2rem', undefined]);
    expect(reason('text-2xl text-[1.5rem]')).toMatchObject({ changesLook: true, reason: expect.stringContaining('line height 2rem') });
    expect(reason('text-2xl leading-6 text-[1.5rem]')).toMatchObject({ changesLook: false });
    expect(reason('p-4 p-2')).toMatchObject({ changesLook: true });
    expect(reason('p-2 p-4')).toMatchObject({ changesLook: false });
  });

  it('leaves template code in a class attribute alone', () => {
    for (const m of [
      `<i class="{a ? 'x' : ''} {b ? 'y' : ''}">`, '<i class="p-2 {cond} p-4 {cond}">', '<i class="@if(a) p-2 @else p-4 @endif">', '<i class="<?= $a ?> p-2 <?= $a ?>">',
    ]) expect(cleanTailwindMarkup(m)).toMatchObject({ cleanedMarkup: m, totalRemoved: 0 });
    expect(clean('@lg:p-2 @lg:p-4')).toBe('@lg:p-4');
    expect(compilePreviewCss('<i class="p-2 {cond}">').css).toContain('.p-2 {');
  });

  it('reads on after an apostrophe in a comment', () => {
    expect(cleanTailwindMarkup('<a onClick={() => { // don\'t\n go(); }} className="p-2 p-4">').cleanedMarkup).toContain('className="p-4"');
  });

  it('changes only class attributes', () => {
    const same = [
      '<div data-class="p-2 p-4">', '<!-- <i class="p-2 p-4"> -->', '<script>x = \'<i class="p-2 p-4">\'</script>', 'text class="p-2 p-4"', '<i title=\'class="p-2 p-4"\'>',
      '<i class="{{ on ? \'p-2 p-2\' : \'\' }}">', '<i className={cn("p-2 p-4")}>', '<i class="a\n   b">', '<i class="p-2 p-4',
    ];
    for (const m of same) expect(cleanTailwindMarkup(m).cleanedMarkup).toBe(m);
    expect(cleanTailwindMarkup('<A onClick={() => a > b} className = \'p-2 p-4\'>').cleanedMarkup).toBe('<A onClick={() => a > b} className = \'p-4\'>');
    expect(cleanTailwindMarkup('<i class="font-[\'Inter\'] p-2 p-4">').cleanedMarkup).toBe('<i class="font-[\'Inter\'] p-4">');
  });

  it('stays fast on hostile input', () => {
    const start = Date.now();
    for (const m of ['<a '.repeat(50_000), '<!--'.repeat(50_000), '<i class="'.repeat(20_000), '<script>'.repeat(20_000), `<i a={${'{'.repeat(100_000)}`, `<i class="${'p-2 '.repeat(50_000)}">`, '<'.repeat(200_000)]) {
      classAttributeRanges(m);
      cleanTailwindMarkup(m);
      compilePreviewCss(m);
    }
    expect(Date.now() - start).toBeLessThan(3000);
  });
});

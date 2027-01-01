import type { LayoutNodeSnapshot, StackingContextInfo } from './types.ts';

export interface StackingStyle {
  tag: string;
  position: string;
  zIndex: string;
  opacity: string;
  transform: string;
  isolation?: string;
  display?: string;
  /** Display of the box around the element: z-index also works on flex and grid items. */
  parentDisplay?: string;
  translate?: string;
  rotate?: string;
  scale?: string;
  filter?: string;
  backdropFilter?: string;
  perspective?: string;
  clipPath?: string;
  maskImage?: string;
  mixBlendMode?: string;
  willChange?: string;
  contain?: string;
  contentVisibility?: string;
  viewTransitionName?: string;
  transformStyle?: string;
  offsetPath?: string;
}

export const isFlexOrGrid = (display = '') => /^(inline-)?(flex|grid)$/.test(display);

/** Properties for which will-change alone creates a stacking context. */
const WILL_CHANGE = new Set([
  'transform', 'translate', 'rotate', 'scale', 'opacity', 'filter', 'backdrop-filter', 'perspective', 'clip-path', 'mask', 'mask-image', 'isolation',
  'mix-blend-mode', 'position', 'z-index', 'contain', 'transform-style', 'offset-path', 'view-transition-name',
]);
const REPLACED = new Set(['img', 'video', 'canvas', 'svg', 'iframe', 'object', 'embed', 'input', 'select', 'textarea', 'button']);

const isSet = (value: string | undefined, initial = 'none') => value !== undefined && value !== '' && value !== initial;

/** True when the z-index of the element has an effect. */
const zIndexApplies = (s: StackingStyle) => (s.position !== '' && s.position !== 'static') || isFlexOrGrid(s.parentDisplay);

export function explainStackingContext(style: StackingStyle): StackingContextInfo {
  const zIndex = style.zIndex || 'auto';
  const yes = (reason: string): StackingContextInfo => ({ createsContext: true, reason, zIndex });
  const tag = style.tag.toLowerCase();
  if (tag === 'html') return yes('Root stacking context of the page');
  if (style.position === 'fixed' || style.position === 'sticky') return yes(`position: ${style.position}`);
  if (zIndex !== 'auto' && zIndexApplies(style)) {
    return yes(style.position !== 'static' && style.position !== '' ? `position: ${style.position} + z-index: ${zIndex}` : `flex or grid item with z-index: ${zIndex}`);
  }
  const opacity = Number(style.opacity);
  if (style.opacity !== '' && opacity < 1) return yes(`opacity: ${style.opacity} (below 1)`);
  // Transforms and containment have no effect on inline boxes, except replaced elements.
  if (style.display !== 'inline' || REPLACED.has(tag)) {
    if (isSet(style.transform)) return yes(`transform: ${style.transform}`);
    for (const prop of ['translate', 'rotate', 'scale', 'perspective'] as const) if (isSet(style[prop])) return yes(`${prop}: ${style[prop]}`);
    if (isSet(style.offsetPath)) return yes('offset-path');
    if (style.transformStyle === 'preserve-3d') return yes('transform-style: preserve-3d');
    if (/\b(paint|layout|strict|content)\b/.test(style.contain ?? '')) return yes(`contain: ${style.contain}`);
    // Brings layout and paint containment, which the computed value of contain does not show.
    if (isSet(style.contentVisibility, 'visible')) return yes(`content-visibility: ${style.contentVisibility}`);
  }
  if (isSet(style.filter)) return yes(`filter: ${style.filter}`);
  if (isSet(style.backdropFilter)) return yes(`backdrop-filter: ${style.backdropFilter}`);
  if (isSet(style.clipPath)) return yes('clip-path');
  if (isSet(style.maskImage)) return yes('mask-image');
  if (isSet(style.mixBlendMode, 'normal')) return yes(`mix-blend-mode: ${style.mixBlendMode}`);
  if (style.isolation === 'isolate') return yes('isolation: isolate');
  if (isSet(style.viewTransitionName)) return yes(`view-transition-name: ${style.viewTransitionName}`);
  const announced = (style.willChange ?? '').split(',').map((v) => v.trim()).find((v) => WILL_CHANGE.has(v) && (v !== 'z-index' || zIndexApplies(style)));
  if (announced) return yes(`will-change: ${announced}`);
  return { createsContext: false, reason: 'Belongs to the stacking context around it', zIndex };
}

export interface PaintBox {
  /** Position in document order. */
  index: number;
  /** Box that forms the stacking context around this one; null for the root. */
  context: PaintBox | null;
  creates: boolean;
  z: number;
}

/** Boxes that are painted as layers of their own: stacking contexts and positioned elements. */
export function paintBoxes(nodes: Pick<LayoutNodeSnapshot, 'id' | 'parentId' | 'stacking'>[], styles: StackingStyle[]): (PaintBox | null)[] {
  const boxes: (PaintBox | null)[] = [];
  const contextOf = new Map<string, PaintBox | null>(); // context that a node offers to its children
  nodes.forEach((n, index) => {
    const context = n.parentId === null ? null : contextOf.get(n.parentId) ?? null;
    const s = styles[index];
    const creates = n.stacking.createsContext;
    const own: PaintBox | null = creates || (s.position !== 'static' && s.position !== '')
      ? { index, context, creates, z: zIndexApplies(s) && s.zIndex !== 'auto' ? Number(s.zIndex) || 0 : 0 }
      : null;
    boxes.push(own);
    contextOf.set(n.id, creates ? own : context);
  });
  return boxes;
}

/** True when box a is painted over box b. A context lies below everything inside it. */
export function paintsOver(a: PaintBox, b: PaintBox): boolean {
  const chain = (box: PaintBox) => {
    const out: PaintBox[] = [];
    for (let p: PaintBox | null = box; p; p = p.context) out.unshift(p);
    return out;
  };
  const ca = chain(a), cb = chain(b);
  let i = 0;
  while (i < ca.length && i < cb.length && ca[i] === cb[i]) i++;
  if (i === ca.length || i === cb.length) return ca.length > cb.length;
  return ca[i].z !== cb[i].z ? ca[i].z > cb[i].z : ca[i].index > cb[i].index;
}

/**
 * Marks elements whose z-index does not do what it says: an element with a lower z-index in
 * another stacking context is painted over them.
 */
export function findTraps(nodes: LayoutNodeSnapshot[], styles: StackingStyle[]): void {
  const boxes = paintBoxes(nodes, styles);
  const layers = boxes.filter((b): b is PaintBox => b !== null);
  const label = (i: number) => `<${nodes[i].tag}${nodes[i].classes[0] ? `.${nodes[i].classes[0]}` : ''}>`;
  const overlap = (a: LayoutNodeSnapshot['rect'], b: LayoutNodeSnapshot['rect']) =>
    a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
  for (const box of layers) {
    // Only a z-index inside a context below the root can be trapped.
    if (box.z <= 0 || !box.context || !box.context.context) continue;
    const above = layers.filter((other) => {
      for (let p: PaintBox | null = box; p; p = p.context) if (p === other) return false;
      return other.context !== box.context && other.z < box.z && paintsOver(other, box) && !isInside(other, box);
    });
    const worst = above.find((o) => overlap(nodes[o.index].rect, nodes[box.index].rect)) ?? above[0];
    if (!worst) continue;
    const context = nodes[box.context.index];
    nodes[box.index].stacking.parentTrapWarning =
      `z-index ${box.z} counts only inside ${label(box.context.index)} (z-index ${context.zIndex}, ${context.stacking.reason}). ` +
      `${label(worst.index)} with z-index ${nodes[worst.index].zIndex} is painted over it.`;
  }
}

function isInside(box: PaintBox, outer: PaintBox): boolean {
  for (let p = box.context; p; p = p.context) if (p === outer) return true;
  return false;
}

export interface SpecificityTuple {
  ids: number;
  classes: number;
  elements: number;
  formatted: string;
}

export interface TailwindConflict {
  className: string;
  bucket: string;
  /** The class that is kept: the last one in the attribute. */
  overriddenBy: string;
  /** The class that applies now, by the order of Tailwind's stylesheet. */
  appliedNow: string;
  /** True when removing the class changes what the page looks like now. */
  changesLook: boolean;
  reason: string;
}

export interface StackingContextInfo {
  createsContext: boolean;
  reason: string;
  zIndex: string;
  parentTrapWarning?: string;
}

export interface LayoutNodeSnapshot {
  id: string;
  parentId: string | null;
  tag: string;
  idAttr?: string;
  classes: string[];
  depth: number;
  rect: { x: number; y: number; width: number; height: number };
  boxModel: {
    margin: [number, number, number, number];
    border: [number, number, number, number];
    padding: [number, number, number, number];
  };
  display: string;
  position: string;
  zIndex: string;
  opacity: string;
  transform: string;
  gap: string;
  gridTemplateColumns: string;
  overflowBug: boolean;
  /** What to change, when the content is wider than the box. */
  overflowAdvice?: string;
  stacking: StackingContextInfo;
  textPreview: string;
}

export interface RuleSpecificity {
  selector: string;
  specificity: SpecificityTuple;
}

export interface CssXrayPreset {
  id: string;
  name: string;
  tag: string;
  description: string;
  html: string;
  css: string;
}

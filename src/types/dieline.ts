export type BoxStyle = 'telescoping' | 'shoulder' | 'magnetic' | 'drawer';

export type CreaseMethod = 'v-groove' | 'double-crease';

export type Unit = 'mm' | 'in';

export type PartScope = 'all' | 'primary' | 'secondary' | 'tertiary';

export type LayerName =
  | 'CUT'
  | 'CREASE'
  | 'V_GROOVE'
  | 'WRAP_CUT'
  | 'ADVERT_ZONE'
  | 'BLEED'
  | 'DIMENSIONS'
  | 'TITLE_BLOCK';

export interface BoxParams {
  style: BoxStyle;
  unit: Unit;
  // Target internal usable cavity dimensions (stored internally in mm)
  length: number;
  width: number;
  height: number;
  // Style-specific dimensions (mm)
  lidHeight: number;
  shoulderReveal: number;
  magneticFlap: number;
  thumbNotchRadius: number;
  // Material & thickness compensation (mm)
  boardThickness: number;
  creaseMethod: CreaseMethod;
  vGrooveAngle: number; // degrees, standard 90 or 120
  vGrooveWeb: number; // remaining outer web thickness in mm (e.g. 0.35)
  kFactor: number; // neutral axis factor for double-crease (0.35 - 0.5)
  glueFlapLength: number; // corner glue flap / sleeve lap extent in mm
  // Overwrap & tolerances (mm)
  wrapThickness: number;
  wrapTurnIn: number;
  fitClearance: number; // radial clearance per side
  bleed: number;
  includeWrap: boolean;
  // Drawing metadata
  partName: string;
  partNumber: string;
  materialLabel: string;
}

export interface Point2D {
  x: number;
  y: number;
}

export interface CadLine {
  kind: 'line';
  layer: LayerName;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface CadArc {
  kind: 'arc';
  layer: LayerName;
  cx: number;
  cy: number;
  r: number;
  startAngle: number; // radians, standard screen/SVG clockwise or math CCW handled consistently
  endAngle: number;
  counterClockwise?: boolean;
}

export interface CadCircle {
  kind: 'circle';
  layer: LayerName;
  cx: number;
  cy: number;
  r: number;
}

export interface CadText {
  kind: 'text';
  layer: LayerName;
  x: number;
  y: number;
  text: string;
  size: number;
  align?: 'left' | 'center' | 'right';
  rotation?: number; // degrees
}

export interface CadDimension {
  kind: 'dimension';
  layer: 'DIMENSIONS';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  offset: number; // perpendicular offset from feature to dimension line
  label: string;
}

export type CadEntity = CadLine | CadArc | CadCircle | CadText | CadDimension;

export interface ComponentSummary {
  id: string;
  code: string;
  name: string;
  innerDimensions: { l: number; w: number; h: number };
  outerDimensions: { l: number; w: number; h: number };
  flatBlankWidth: number;
  flatBlankHeight: number;
  wrapSheetWidth?: number;
  wrapSheetHeight?: number;
  creaseOffset: number;
  vGrooveKerf: number;
  cutLengthMm: number;
  creaseLengthMm: number;
  areaSqM: number;
  notes: string;
}

export interface GeneratedDieline {
  entities: CadEntity[];
  bounds: {
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
    width: number;
    height: number;
  };
  sheetBounds: {
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
    width: number;
    height: number;
  };
  components: ComponentSummary[];
  compensationSummary: {
    method: CreaseMethod;
    boardThickness: number;
    vGrooveDepth: number;
    vGrooveKerf: number;
    bendAllowance: number;
    doubleCreaseGap: number;
    hingeGutter: number;
    lidInnerOffset: number;
  };
}

export interface SavedPreset {
  id: string;
  name: string;
  description: string;
  params: BoxParams;
  createdAt: string;
}

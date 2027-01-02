export type BoxStyle =
  | 'telescoping'
  | 'shoulder'
  | 'magnetic'
  | 'drawer'
  | 'rte'
  | 'ste'
  | 'crashlock'
  | 'rsc'
  | 'reft'
  | 'bag'
  | 'gable'
  | 'cylinder'
  | 'pillow'
  | 'polygon'
  | 'pizza';

export type CreaseMethod = 'v-groove' | 'double-crease';

export type Unit = 'mm' | 'in';

export type PartScope = 'all' | 'primary' | 'secondary' | 'tertiary';

export type LayerName =
  | 'CUT'
  | 'CREASE'
  | 'FOLD'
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
  rteBottomSeal?: 'tuck' | 'glued';
  reftLockType?: 'tabs' | 'cherry';
  crashlockHangTab?: boolean;
  crashlockHangTabHeight?: number;
  crashlockHangSlotShape?: 'round' | 'euro';
  gablePeakHeight?: number;
  gableHandleHeight?: number;
  gableHandleHoleWidth?: number;
  gableHandleHoleHeight?: number;
  drawerCount?: number;
  drawerLayout?: 'vertical' | 'horizontal';
  polygonSides?: 6 | 8;
  pillowArcRadius?: number;
  pizzaVariant?: 'standard' | 'self-locking';
  pizzaVentHoles?: boolean;
  // Paper bag parameters (mm)
  bagHandleDrop?: number;
  bagHandleSpacing?: number;
  bagHandleHoleRadius?: number;
  bagBottomOverlap?: number;
  bagHandleColor?: string;
  // Optional preview window cutout (mm)
  windowEnabled?: boolean;
  windowShape?: 'rect' | 'circle';
  windowPanel?: 'top' | 'front';
  windowLength?: number;
  windowWidth?: number;
  windowOffsetX?: number;
  windowOffsetY?: number;
  windowFilm?: boolean;
  // FEFCO 0201 (RSC) two-hand carry slots & long-face bottom corner slots (mm)
  rscHandHoldsEnabled?: boolean;
  rscFlapHandlesEnabled?: boolean;
  rscHandleWidth?: number;
  rscHandleHeight?: number;
  rscHandleOffsetY?: number; // offset from body vertical center (negative = up)
  rscCornerSlotsEnabled?: boolean;
  rscCornerSlotWidth?: number;
  rscCornerSlotHeight?: number;
  rscCornerSlotInsetX?: number; // distance from side crease edge to slot center
  rscCornerSlotInsetY?: number; // distance from bottom crease edge to slot center
  // Material & thickness compensation (mm)
  boardThickness: number;
  creaseMethod: CreaseMethod;
  vGrooveAngle: number; // degrees, standard 90 or 120
  vGrooveWeb: number; // remaining outer web thickness in mm (e.g. 0.35)
  kFactor: number; // neutral axis factor for double-crease (0.35 - 0.5)
  glueFlapLength: number; // corner glue flap / sleeve lap extent in mm
  includeGlueFlaps?: boolean; // toggle corner/sleeve/side glue flaps across all box types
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
  /** True for fold/crease registration lines on the overwrap sheet (rendered at minimal visibility) */
  isWrapCrease?: boolean;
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

export interface WrapPlacement {
  targetId: WrapTargetId;
  centerX: number;
  centerY: number;
  width: number;
  height: number;
  outline: Array<[number, number]>;
}

export interface WindowGizmoAnchor {
  shape: 'rect' | 'circle';
  panelCx: number;
  panelCy: number;
  panelW: number;
  panelH: number;
  cx: number;
  cy: number;
  length: number;
  width: number;
  radius: number;
  maxLength: number;
  maxWidth: number;
  maxOffX: number;
  maxOffY: number;
  cornerRadius: number;
}

export interface DimensionGizmoAnchor {
  id: 'length' | 'width' | 'height';
  label: string;
  axis: 'x' | 'y';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  offset: number;
  sign: 1 | -1;
  scale: 1 | 2;
  min: number;
  max: number;
}

export interface RscHandleGizmoAnchor {
  panelCx: number;
  panelCy: number;
  panelW: number;
  panelH: number;
  cx: number;
  cy: number;
  width: number;
  height: number;
  cornerRadius: number;
  offsetY: number;
  maxWidth: number;
  maxHeight: number;
  minOffsetY: number;
  maxOffsetY: number;
}

export interface RscCornerSlotGizmoAnchor {
  panelCx: number;
  panelCy: number;
  panelW: number;
  panelH: number;
  cx: number;
  cy: number;
  width: number;
  height: number;
  cornerRadius: number;
  insetX: number;
  insetY: number;
  maxWidth: number;
  maxHeight: number;
  minInsetX: number;
  maxInsetX: number;
  minInsetY: number;
  maxInsetY: number;
}

export interface DielineGizmoAnchors {
  window?: WindowGizmoAnchor;
  rscHandles?: RscHandleGizmoAnchor;
  rscCornerSlots?: RscCornerSlotGizmoAnchor;
  dimensions: DimensionGizmoAnchor[];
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
  wrapPlacements: WrapPlacement[];
  gizmos?: DielineGizmoAnchors;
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

export type WrapTargetId = 'lid' | 'base' | 'neck' | 'case' | 'sleeve' | 'carton' | 'bag';

export type WrapElementKind = 'text' | 'image' | 'rect' | 'ellipse' | 'line';

export interface WrapImageAdjustments {
  brightness: number; // -100 to +100 (0 = neutral)
  contrast: number; // -100 to +100 (0 = neutral)
  highlights: number; // -100 to +100 (0 = neutral)
  shadows: number; // -100 to +100 (0 = neutral)
  saturation: number; // -100 to +100 (0 = neutral)
  warmth: number; // -100 to +100 (0 = neutral)
  hueRotate: number; // -180 to +180 degrees (0 = neutral)
}

export type WrapFillMode = 'solid' | 'gradient' | 'progressive';

export interface WrapGradientStop {
  id: string;
  offset: number; // 0..1
  color: string;
}

export interface WrapProgressivePoint {
  id: string;
  /** Normalized coordinates (0..1) inside the stock sheet or shape bounds */
  x: number;
  y: number;
  /** Optional cubic Bezier outgoing/incoming handle offsets in normalized coords */
  hxOut?: number;
  hyOut?: number;
  hxIn?: number;
  hyIn?: number;
  color: string;
  weight?: number;
}

export interface WrapFillSpec {
  mode: WrapFillMode;
  solidColor: string;
  gradientKind?: 'linear' | 'radial';
  gradientAngle?: number; // degrees
  gradientStops?: WrapGradientStop[];
  progressivePoints?: WrapProgressivePoint[];
  progressiveSmoothness?: number; // 0.25..1.5
}

export type WrapBarcodeFormat = 'CODE128' | 'EAN13' | 'UPC' | 'CODE39';

export interface WrapCodeMeta {
  kind: 'qr' | 'barcode';
  payload: string;
  format?: WrapBarcodeFormat;
  fgColor: string;
  bgColor: string;
  fgFill?: WrapFillSpec;
  bgFill?: WrapFillSpec;
}

export interface WrapIngredientRow {
  id: string;
  name: string;
  amount: string;
}

export type WrapContentBlockKind = 'ingredients' | 'directions' | 'about';

export interface WrapContentBlock {
  kind: WrapContentBlockKind;
  heading: string;
  bodyText?: string;
  rows?: WrapIngredientRow[];
  textColor: string;
  textFill?: WrapFillSpec;
  fontSize?: number; // base body font size in mm
  fontFamily?: string;
}

export interface WrapElement {
  id: string;
  kind: WrapElementKind;
  /** Center X in mm relative to the wrap sheet center (0, 0) */
  x: number;
  /** Center Y in mm relative to the wrap sheet center (0, 0) */
  y: number;
  /** Width in mm (for rect & image, or wrap box for text) */
  width: number;
  /** Height in mm (for rect & image) */
  height: number;
  /** Rotation in degrees clockwise */
  rotation: number;
  /** Mirror horizontally across the element's local Y axis */
  flipX?: boolean;
  /** Mirror vertically across the element's local X axis */
  flipY?: boolean;
  opacity: number;
  color: string;
  /** Optional advanced fill (gradient or progressive Bezier spline) for shapes, text, and lines */
  fill?: WrapFillSpec;
  /** Optional metadata for live editable QR codes and barcodes */
  codeMeta?: WrapCodeMeta;
  /** Optional structured packaging content (Ingredient Table / Directions / About box) inside rect container */
  contentBlock?: WrapContentBlock;
  text?: string;
  fontSize?: number; // mm
  fontFamily?: string;
  fontWeight?: '400' | '500' | '600' | '700';
  letterSpacing?: number; // mm
  textAlign?: 'left' | 'center' | 'right';
  lineHeight?: number;
  textTransform?: 'none' | 'uppercase' | 'lowercase' | 'capitalize';
  imageDataUrl?: string;
  imageAspect?: number;
  isSvg?: boolean;
  svgOriginalUrl?: string;
  svgTint?: string;
  svgTintFill?: WrapFillSpec;
  imageAdjustments?: WrapImageAdjustments;
  borderRadius?: number; // mm
  strokeColor?: string;
  strokeFill?: WrapFillSpec;
  strokeWidth?: number; // mm
  strokeOpacity?: number;
  linkDimensions?: boolean;
  hidden?: boolean;
  locked?: boolean;
  label?: string;
}

export type PaperFinish =
  | 'matte'
  | 'laminated'
  | 'satin'
  | 'rough-paper'
  | 'cardboard'
  | 'kraft'
  | 'linen'
  | 'canvas'
  | 'jute'
  | 'polyester'
  | 'nylon';

export interface WrapSurfaceDesign {
  paperColor: string;
  /** Optional stock background gradient / progressive Bezier spline fill */
  paperFill?: WrapFillSpec;
  paperFinish: PaperFinish;
  elements: WrapElement[];
}

export type WrapDesignMap = Record<WrapTargetId, WrapSurfaceDesign>;

export type CompartmentMode = 'paper' | 'foam';

export type CompartmentTool =
  | 'select'
  | 'loop-cut'
  | 'move'
  | 'scale'
  | 'extrude-face'
  | 'extrude-edge'
  | 'cut-edge'
  | 'circle-cut'
  | 'rect-cut'
  | 'slot-cut'
  | 'chasm'
  | 'corner-relief'
  | 'corner-fillet'
  | 'symmetrize';

export interface CompartmentVertex {
  id: string;
  x: number; // mm, centered at 0
  y: number; // mm, 0 = box floor, +Y up
  z: number; // mm, centered at 0
}

export interface CompartmentEdge {
  id: string;
  v0: string;
  v1: string;
  /** true = "Cut Here" slit or outer cut boundary; false = fold/crease hinge */
  isCut: boolean;
  faceIds: string[];
}

export interface CompartmentFace {
  id: string;
  /** Ordered vertex IDs (typically 4 for quad) */
  vertexIds: string[];
  isRootDeck?: boolean;
  label?: string;
}

export interface CircleCutout {
  id: string;
  cx: number; // mm in XZ plane (or 3D center.x when projected)
  cz: number; // mm in XZ plane (or 3D center.z when projected)
  radius: number; // mm
  label?: string;
  /** Optional 3D projection frame (supports any face normal, camera ray, or fold-edge bisector) */
  center?: [number, number, number];
  normal?: [number, number, number];
  uAxis?: [number, number, number];
  vAxis?: [number, number, number];
  throughAll?: boolean;
  projectionRangeMm?: number;
  foldEdgeId?: string;
  arrayRepeat?: FoamArrayModifier;
}

export interface PaperRectCutout {
  id: string;
  cx: number; // mm in XZ plane (or 3D center.x when projected)
  cz: number; // mm in XZ plane (or 3D center.z when projected)
  width: number; // mm along uAxis
  depth: number; // mm along vAxis
  cornerRadius: number; // mm fillet radius
  label?: string;
  /** Optional 3D projection frame (supports any face normal, camera ray, or fold-edge bisector) */
  center?: [number, number, number];
  normal?: [number, number, number];
  uAxis?: [number, number, number];
  vAxis?: [number, number, number];
  throughAll?: boolean;
  projectionRangeMm?: number;
  foldEdgeId?: string;
  arrayRepeat?: FoamArrayModifier;
}

export interface PaperEdgeSlot {
  id: string;
  edgeId: string;
  faceId: string;
  /** Normalized position [0.02..0.98] along edge v0 -> v1 */
  tAlongEdge: number;
  /** Slot depth extending inward into faceId (mm) */
  depthMm: number;
  /** 'self' = caliper of current body; otherwise ID of referenced PaperCompartmentBody */
  thicknessSourceBodyId: 'self' | string;
  /** Fallback caliper snapshot (mm) if referenced body is unavailable */
  fallbackThicknessMm: number;
  label?: string;
}

export interface MeshPolygonCutout {
  id: string;
  sourceMeshId: string;
  label: string;
  toleranceMm: number;
  mode: 'silhouette' | 'slice';
  planeY?: number;
  contours: Array<Array<[number, number]>>;
}

export interface CornerReliefCut {
  id: string;
  vertexId: string;
  radius: number; // mm circular relief punch centered on the corner vertex
  label?: string;
}

export interface CompartmentMeshState {
  vertices: Record<string, CompartmentVertex>;
  edges: Record<string, CompartmentEdge>;
  faces: Record<string, CompartmentFace>;
  cutouts: CircleCutout[];
  rectCutouts?: PaperRectCutout[];
  slots?: PaperEdgeSlot[];
  cornerReliefs?: CornerReliefCut[];
  meshCutouts: MeshPolygonCutout[];
  deckHeight: number;
  clearance: number;
  /** Variable paperboard/chipboard thickness & seam calculation overrides */
  paperThicknessMm?: number;
  /** True once user applies Solidify w.r.t. paperThicknessMm; false = 0-thickness construction plane */
  isSolidified?: boolean;
  creaseMethod?: CreaseMethod;
  vGrooveAngleDeg?: number;
  vGrooveWebMm?: number;
  kFactor?: number;
  isConfirmed: boolean;
  nextId: number;
}

export interface ImportedMeshMeta {
  id: string;
  name: string;
  /** Position in mm relative to box interior center & floor (y=0) */
  position: [number, number, number];
  /** Euler rotation in degrees [rx, ry, rz] */
  rotationDeg: [number, number, number];
  /** Uniform scale multiplier */
  scale: number;
  /** Raw bounding box size in mm before transform scale */
  rawSizeMm: [number, number, number];
}

export interface FoamArrayModifier {
  countX: number;
  countZ: number;
  offsetX: number;
  offsetZ: number;
  offsetScale: number;
  centered?: boolean;
}

export type FoamCutout =
  | {
      id: string;
      kind: 'rect';
      cx: number;
      cz: number;
      width: number;
      depth: number;
      cornerRadius: number;
      cutDepth: number;
      label: string;
      arrayRepeat?: FoamArrayModifier;
    }
  | {
      id: string;
      kind: 'circle';
      cx: number;
      cz: number;
      radius: number;
      cutDepth: number;
      label: string;
      arrayRepeat?: FoamArrayModifier;
    }
  | {
      id: string;
      kind: 'sdf';
      sourceMeshId: string;
      label: string;
      toleranceMm: number;
      cutDepth: number;
      /** Closed 2D contour polygons in XZ (mm) extracted from convex hull / contour extraction */
      contours: Array<Array<[number, number]>>;
      arrayRepeat?: FoamArrayModifier;
    };

export interface FoamDesignState {
  foamHeight: number;
  clearance: number;
  sdfToleranceMm: number;
  sdfResolution: number;
  cutouts: FoamCutout[];
}

export interface CompartmentUnfoldResult {
  dieline: GeneratedDieline;
  uncutLoopEdgeIds: string[];
  overlapCount: number;
  islandCount: number;
  unfoldedFacePolygons: Array<{
    faceId: string;
    points: Array<[number, number]>;
    holes: Array<Array<[number, number]>>;
  }>;
}

export interface PaperCompartmentBody {
  id: string;
  name: string;
  colorHex: string;
  visible: boolean;
  mesh: CompartmentMeshState;
}

export interface SubContainerConfig {
  id: string;
  name: string;
  visible: boolean;
  colorHex?: string;
  /** Straight Tuck End (STE) internal dimensions in mm */
  length: number;
  width: number;
  height: number;
  boardThickness: number;
  /** Position in mm relative to box interior center & floor (y = 0) */
  posX: number;
  posY: number;
  posZ: number;
  rotationYDeg: number;
  rotationXDeg?: number;
  rotationZDeg?: number;
  /** Lid/tuck preview fold progress (0 = open flat, 100 = fully closed) */
  foldProgress: number;
}

export interface PaperTrayConfig {
  id: string;
  name: string;
  visible: boolean;
  colorHex?: string;
  /** Linked rectangular cutout id (strictly rectangular only; never circular) */
  sourceRectCutoutId?: string;
  /** Sync dimensions, center, and optionally array with the linked rectangular cutout */
  syncWithCutoutArray?: boolean;
  /** Inner opening dimensions in mm (sized to fit rectangular cutout minus clearance) */
  innerWidth: number;
  innerDepth: number;
  /** Cup drop depth below the insert deck in mm */
  cupHeight: number;
  /** Mandatory extended outer rim flap width in mm (>= 4mm so cup hangs by rim) */
  rimWidth: number;
  /** Fit clearance inside cutout in mm */
  clearanceMm: number;
  boardThickness: number;
  /** Base center in mm (relative to box interior center XZ) */
  cx: number;
  cz: number;
  /** Array repeat modifier (countX, countZ, offsetX, offsetZ, offsetScale, centered) */
  arrayRepeat?: FoamArrayModifier;
}

export interface DrawerCompartmentConfig {
  mode: CompartmentMode;
  paperBodies: PaperCompartmentBody[];
  activePaperBodyId: string;
  foamState: FoamDesignState;
  importedMeshes: ImportedMeshMeta[];
  subContainers?: SubContainerConfig[];
  paperTrays?: PaperTrayConfig[];
}

export type CompartmentSelectionSnapshot =
  | { kind: 'face'; ids: string[] }
  | { kind: 'edge'; ids: string[] }
  | { kind: 'circle'; id: string }
  | { kind: 'rect'; id: string }
  | { kind: 'slot'; id: string }
  | { kind: 'foam-cutout'; ids: string[] }
  | { kind: 'mesh'; id: string }
  | { kind: 'subcontainer'; id: string }
  | null;

export interface CompartmentHistorySnapshot {
  paperBodies: PaperCompartmentBody[];
  activePaperBodyId: string;
  foamState: FoamDesignState;
  importedMeshes: ImportedMeshMeta[];
  subContainers?: SubContainerConfig[];
  paperTrays?: PaperTrayConfig[];
  selection?: CompartmentSelectionSnapshot;
}

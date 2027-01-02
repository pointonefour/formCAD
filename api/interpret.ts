import { GoogleGenAI } from '@google/genai';

const MAX_BODY_BYTES = 16_384;
const MAX_PROMPT_CHARS = 600;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_PER_MIN = 15;
const HOUR_WINDOW_MS = 3_600_000;
const RATE_LIMIT_MAX_PER_HOUR = 60;

const VALID_STYLES = new Set([
  'telescoping',
  'shoulder',
  'magnetic',
  'drawer',
  'rte',
  'ste',
  'crashlock',
  'rsc',
  'reft',
  'bag',
  'gable',
  'cylinder',
  'pillow',
  'polygon',
  'pizza',
]);

const VALID_UNITS = new Set(['mm', 'in']);
const VALID_CREASE_METHODS = new Set(['v-groove', 'double-crease']);
const VALID_RTE_SEALS = new Set(['tuck', 'glued']);
const VALID_REFT_LOCKS = new Set(['tabs', 'cherry']);
const VALID_SLOT_SHAPES = new Set(['round', 'euro']);
const VALID_DRAWER_LAYOUTS = new Set(['vertical', 'horizontal']);
const VALID_WINDOW_SHAPES = new Set(['rect', 'circle']);
const VALID_WINDOW_PANELS = new Set(['top', 'front']);
const VALID_PIZZA_VARIANTS = new Set(['standard', 'self-locking']);

const VALID_ACTIONS = new Set([
  'export:print',
  'export:cutter',
  'export:cad',
  'export:open',
  'view:dieline',
  'view:3d',
  'view:wrap',
  'view:inserts',
  'view:spec',
  'stage:define',
  'stage:engineer',
  'stage:check',
  'undo',
  'redo',
  'fit',
  'toggle:crease',
  'toggle:labels',
  'toggle:measure',
  'toggle:grid',
]);

const ipHits = new Map<string, number[]>();

function checkRateLimit(ip: string): { allowed: boolean; retryAfterSec?: number } {
  const now = Date.now();
  const prev = ipHits.get(ip) ?? [];
  const recentHour = prev.filter((ts) => now - ts < HOUR_WINDOW_MS);
  const recentMin = recentHour.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);

  if (recentMin.length >= RATE_LIMIT_MAX_PER_MIN) {
    const oldest = recentMin[0];
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((RATE_LIMIT_WINDOW_MS - (now - oldest)) / 1000)),
    };
  }
  if (recentHour.length >= RATE_LIMIT_MAX_PER_HOUR) {
    const oldest = recentHour[0];
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((HOUR_WINDOW_MS - (now - oldest)) / 1000)),
    };
  }

  recentHour.push(now);
  ipHits.set(ip, recentHour);

  // Opportunistic cleanup so memory stays bounded on warm serverless instances
  if (ipHits.size > 500) {
    for (const [key, timestamps] of ipHits.entries()) {
      const alive = timestamps.filter((ts) => now - ts < HOUR_WINDOW_MS);
      if (alive.length === 0) ipHits.delete(key);
      else ipHits.set(key, alive);
    }
  }
  return { allowed: true };
}

function getClientIp(req: Request): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  const realIp = req.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp.slice(0, 64);
  return 'unknown';
}

function getCorsHeaders(req: Request): Headers {
  const headers = new Headers({
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    'Cache-Control': 'no-store',
  });
  const origin = req.headers.get('origin');
  if (!origin) return headers;

  const appUrl = (process.env.APP_URL || '').replace(/\/+$/, '');
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host');
  const isAllowed =
    (appUrl && origin === appUrl) ||
    Boolean(host && (origin === `https://${host}` || origin === `http://${host}`)) ||
    /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(origin) ||
    /^http:\/\/localhost(:\d+)?$/i.test(origin);

  if (isAllowed) {
    headers.set('Access-Control-Allow-Origin', origin);
    headers.append('Vary', 'Origin');
  }
  return headers;
}

function jsonResponse(
  req: Request,
  body: unknown,
  status = 200,
  extraHeaders?: Record<string, string>
): Response {
  const headers = getCorsHeaders(req);
  headers.set('Content-Type', 'application/json; charset=utf-8');
  if (extraHeaders) {
    for (const [k, v] of Object.entries(extraHeaders)) headers.set(k, v);
  }
  return new Response(JSON.stringify(body), { status, headers });
}

function clampNum(value: unknown, min: number, max: number): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined;
  return Math.round(Math.min(max, Math.max(min, value)) * 100) / 100;
}

function sanitizePatch(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== 'object') return {};
  const src = raw as Record<string, unknown>;
  const out: Record<string, unknown> = {};

  if (typeof src.style === 'string' && VALID_STYLES.has(src.style)) out.style = src.style;
  if (typeof src.unit === 'string' && VALID_UNITS.has(src.unit)) out.unit = src.unit;
  if (typeof src.creaseMethod === 'string' && VALID_CREASE_METHODS.has(src.creaseMethod)) {
    out.creaseMethod = src.creaseMethod;
  }
  if (typeof src.rteBottomSeal === 'string' && VALID_RTE_SEALS.has(src.rteBottomSeal)) {
    out.rteBottomSeal = src.rteBottomSeal;
  }
  if (typeof src.reftLockType === 'string' && VALID_REFT_LOCKS.has(src.reftLockType)) {
    out.reftLockType = src.reftLockType;
  }
  if (typeof src.crashlockHangSlotShape === 'string' && VALID_SLOT_SHAPES.has(src.crashlockHangSlotShape)) {
    out.crashlockHangSlotShape = src.crashlockHangSlotShape;
  }
  if (typeof src.drawerLayout === 'string' && VALID_DRAWER_LAYOUTS.has(src.drawerLayout)) {
    out.drawerLayout = src.drawerLayout;
  }
  if (typeof src.windowShape === 'string' && VALID_WINDOW_SHAPES.has(src.windowShape)) {
    out.windowShape = src.windowShape;
  }
  if (typeof src.windowPanel === 'string' && VALID_WINDOW_PANELS.has(src.windowPanel)) {
    out.windowPanel = src.windowPanel;
  }

  const length = clampNum(src.length, 15, 1200);
  const width = clampNum(src.width, 15, 1200);
  const height = clampNum(src.height, 10, 1000);
  const lidHeight = clampNum(src.lidHeight, 8, 400);
  const shoulderReveal = clampNum(src.shoulderReveal, 2, 120);
  const magneticFlap = clampNum(src.magneticFlap, 15, 300);
  const thumbNotchRadius = clampNum(src.thumbNotchRadius, 0, 30);
  const boardThickness = clampNum(src.boardThickness, 0.15, 8);
  const vGrooveAngle = clampNum(src.vGrooveAngle, 60, 135);
  const vGrooveWeb = clampNum(src.vGrooveWeb, 0.1, 2);
  const kFactor = clampNum(src.kFactor, 0.25, 0.6);
  const glueFlapLength = clampNum(src.glueFlapLength, 6, 80);
  const wrapTurnIn = clampNum(src.wrapTurnIn, 6, 60);
  const fitClearance = clampNum(src.fitClearance, 0, 6);
  const bleed = clampNum(src.bleed, 0, 15);
  const drawerCount = clampNum(src.drawerCount, 1, 6);
  const windowLength = clampNum(src.windowLength, 10, 600);
  const windowWidth = clampNum(src.windowWidth, 10, 600);
  const gablePeakHeight = clampNum(src.gablePeakHeight, 15, 150);
  const crashlockHangTabHeight = clampNum(src.crashlockHangTabHeight, 12, 60);

  if (length !== undefined) out.length = length;
  if (width !== undefined) out.width = width;
  if (height !== undefined) out.height = height;
  if (lidHeight !== undefined) out.lidHeight = lidHeight;
  if (shoulderReveal !== undefined) out.shoulderReveal = shoulderReveal;
  if (magneticFlap !== undefined) out.magneticFlap = magneticFlap;
  if (thumbNotchRadius !== undefined) out.thumbNotchRadius = thumbNotchRadius;
  if (boardThickness !== undefined) out.boardThickness = boardThickness;
  if (vGrooveAngle !== undefined) out.vGrooveAngle = vGrooveAngle;
  if (vGrooveWeb !== undefined) out.vGrooveWeb = vGrooveWeb;
  if (kFactor !== undefined) out.kFactor = kFactor;
  if (glueFlapLength !== undefined) out.glueFlapLength = glueFlapLength;
  if (wrapTurnIn !== undefined) out.wrapTurnIn = wrapTurnIn;
  if (fitClearance !== undefined) out.fitClearance = fitClearance;
  if (bleed !== undefined) out.bleed = bleed;
  if (drawerCount !== undefined) out.drawerCount = Math.round(drawerCount);
  if (windowLength !== undefined) out.windowLength = windowLength;
  if (windowWidth !== undefined) out.windowWidth = windowWidth;
  if (gablePeakHeight !== undefined) out.gablePeakHeight = gablePeakHeight;
  if (crashlockHangTabHeight !== undefined) out.crashlockHangTabHeight = crashlockHangTabHeight;
  if (src.polygonSides === 6 || src.polygonSides === 8) out.polygonSides = src.polygonSides;
  const pillowArcRadius = clampNum(src.pillowArcRadius, 20, 800);
  if (pillowArcRadius !== undefined) out.pillowArcRadius = pillowArcRadius;
  if (typeof src.pizzaVariant === 'string' && VALID_PIZZA_VARIANTS.has(src.pizzaVariant)) {
    out.pizzaVariant = src.pizzaVariant;
  }
  if (typeof src.pizzaVentHoles === 'boolean') out.pizzaVentHoles = src.pizzaVentHoles;

  if (typeof src.includeGlueFlaps === 'boolean') out.includeGlueFlaps = src.includeGlueFlaps;
  if (typeof src.includeWrap === 'boolean') out.includeWrap = src.includeWrap;
  if (typeof src.windowEnabled === 'boolean') out.windowEnabled = src.windowEnabled;
  if (typeof src.windowFilm === 'boolean') out.windowFilm = src.windowFilm;
  if (typeof src.crashlockHangTab === 'boolean') out.crashlockHangTab = src.crashlockHangTab;
  if (typeof src.rscHandHoldsEnabled === 'boolean') out.rscHandHoldsEnabled = src.rscHandHoldsEnabled;
  if (typeof src.rscCornerSlotsEnabled === 'boolean') out.rscCornerSlotsEnabled = src.rscCornerSlotsEnabled;

  if (typeof src.materialLabel === 'string') {
    const label = src.materialLabel.trim().slice(0, 80);
    if (label) out.materialLabel = label;
  }
  if (typeof src.partName === 'string') {
    const name = src.partName.trim().slice(0, 60);
    if (name) out.partName = name;
  }

  return out;
}

function summarizeCurrentParams(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== 'object') return {};
  const src = raw as Record<string, unknown>;
  return {
    style: typeof src.style === 'string' && VALID_STYLES.has(src.style) ? src.style : 'telescoping',
    unit: typeof src.unit === 'string' && VALID_UNITS.has(src.unit) ? src.unit : 'mm',
    length: clampNum(src.length, 15, 1200) ?? 120,
    width: clampNum(src.width, 15, 1200) ?? 80,
    height: clampNum(src.height, 10, 1000) ?? 40,
    boardThickness: clampNum(src.boardThickness, 0.15, 8) ?? 2,
    creaseMethod:
      typeof src.creaseMethod === 'string' && VALID_CREASE_METHODS.has(src.creaseMethod)
        ? src.creaseMethod
        : 'v-groove',
    rteBottomSeal:
      typeof src.rteBottomSeal === 'string' && VALID_RTE_SEALS.has(src.rteBottomSeal)
        ? src.rteBottomSeal
        : undefined,
    reftLockType:
      typeof src.reftLockType === 'string' && VALID_REFT_LOCKS.has(src.reftLockType)
        ? src.reftLockType
        : undefined,
    windowEnabled: typeof src.windowEnabled === 'boolean' ? src.windowEnabled : false,
    includeGlueFlaps: typeof src.includeGlueFlaps === 'boolean' ? src.includeGlueFlaps : true,
  };
}

const PATCH_SCHEMA = {
  type: 'object',
  properties: {
    style: { type: 'string', enum: Array.from(VALID_STYLES) },
    unit: { type: 'string', enum: Array.from(VALID_UNITS) },
    length: { type: 'number', description: 'Internal usable length in mm (15-1200).' },
    width: { type: 'number', description: 'Internal usable width in mm (15-1200).' },
    height: { type: 'number', description: 'Internal usable height in mm (10-1000).' },
    lidHeight: { type: 'number', description: 'Lid skirt height in mm for telescoping boxes.' },
    shoulderReveal: { type: 'number', description: 'Exposed neck reveal in mm for shoulder boxes.' },
    magneticFlap: { type: 'number', description: 'Front flap height in mm for magnetic clamshells.' },
    thumbNotchRadius: { type: 'number', description: 'Thumb notch radius in mm.' },
    boardThickness: { type: 'number', description: 'Board/stock thickness in mm (0.15-8).' },
    creaseMethod: { type: 'string', enum: Array.from(VALID_CREASE_METHODS) },
    rteBottomSeal: { type: 'string', enum: Array.from(VALID_RTE_SEALS) },
    reftLockType: { type: 'string', enum: Array.from(VALID_REFT_LOCKS) },
    crashlockHangTab: { type: 'boolean' },
    crashlockHangTabHeight: { type: 'number' },
    crashlockHangSlotShape: { type: 'string', enum: Array.from(VALID_SLOT_SHAPES) },
    gablePeakHeight: { type: 'number' },
    polygonSides: { type: 'integer', enum: [6, 8], description: 'Number of sides for polygon boxes (6=hexagon, 8=octagon).' },
    pillowArcRadius: { type: 'number', description: 'End crease arc radius in mm for pillow boxes.' },
    pizzaVariant: { type: 'string', enum: ['standard', 'self-locking'] },
    pizzaVentHoles: { type: 'boolean' },
    drawerCount: { type: 'integer' },
    drawerLayout: { type: 'string', enum: Array.from(VALID_DRAWER_LAYOUTS) },
    windowEnabled: { type: 'boolean' },
    windowShape: { type: 'string', enum: Array.from(VALID_WINDOW_SHAPES) },
    windowPanel: { type: 'string', enum: Array.from(VALID_WINDOW_PANELS) },
    windowLength: { type: 'number' },
    windowWidth: { type: 'number' },
    windowFilm: { type: 'boolean' },
    rscHandHoldsEnabled: { type: 'boolean' },
    rscCornerSlotsEnabled: { type: 'boolean' },
    includeGlueFlaps: { type: 'boolean' },
    includeWrap: { type: 'boolean' },
    materialLabel: { type: 'string' },
    partName: { type: 'string' },
  },
};

const INTERPRET_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    kind: { type: 'string', enum: ['proposal', 'clarify', 'action', 'error'] },
    summary: { type: 'string', description: 'Short 4-10 word summary of the result.' },
    note: { type: 'string', description: 'Optional concise manufacturing note or why you chose those dimensions.' },
    patch: PATCH_SCHEMA,
    action: { type: 'string', enum: Array.from(VALID_ACTIONS) },
    question: { type: 'string', description: 'Single concise clarifying question when kind=clarify.' },
    reason: { type: 'string', description: 'Why this choice matters structurally.' },
    options: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          label: { type: 'string' },
          detail: { type: 'string' },
          patch: PATCH_SCHEMA,
        },
        required: ['label', 'detail', 'patch'],
      },
    },
    error: { type: 'string', description: 'Clear plain-language message when kind=error.' },
    suggestion: { type: 'string', description: 'Concrete next example the user can try.' },
  },
  required: ['kind', 'summary'],
};

const SYSTEM_INSTRUCTION = `You are Creaser's structural packaging CAD assistant.
Your ONLY job is to translate a user's natural-language packaging request into valid JSON matching the schema.

Available box styles (exact enum strings):
- telescoping: Rigid 2-piece lid & base (shoe box, gift box, candle/perfume rigid box). Typical greyboard: 1.5–2.5 mm, v-groove.
- shoulder: Rigid neck & shoulder presentation box (watch, jewelry, luxury cosmetics). Typical greyboard: 2.0 mm, v-groove.
- magnetic: Rigid hinged magnetic clamshell / book box (electronics, kit, PR mailer). Typical greyboard: 2.0–2.5 mm, v-groove.
- drawer: Rigid sliding drawer & sleeve / matchbox. Supports drawerCount (1–6) and drawerLayout ('vertical'|'horizontal').
- rte: Reverse Tuck End folding carton (cosmetics, skincare, pharma, retail). Typical FBB: 0.35–0.55 mm, double-crease. Option: rteBottomSeal ('tuck'|'glued').
- ste: Straight Tuck End folding carton. Typical FBB: 0.35–0.55 mm, double-crease.
- crashlock: Crash-lock / auto-lock bottom folding carton for heavier retail items. Options: crashlockHangTab (bool), crashlockHangSlotShape ('round'|'euro').
- rsc: FEFCO 0201 regular slotted shipping carton. Typical corrugated: 3.0 mm B-flute or 4.0 mm C-flute. Options: rscHandHoldsEnabled, rscCornerSlotsEnabled.
- reft: FEFCO 0427 roll-end front-tuck e-commerce mailer. Typical corrugated: 1.2 mm F-flute, 1.5 mm E-flute, 3.0 mm B-flute. Option: reftLockType ('tabs'|'cherry').
- bag: Gusseted paper shopping/gift bag. Typical kraft: 0.25–0.45 mm.
- gable: Gable-top carry/bakery/lunch box with built-in handle horns. Typical FBB/kraft: 0.45–0.65 mm.
- cylinder: Round / cylinder 2-piece telescoping rigid tube (candle jars, whiskey/wine bottles, cosmetics, hat boxes, poster tubes). Set BOTH length and width to the outer diameter in mm (if user gives radius R, set length = width = 2 * R). Typical rigid greyboard: 2.0–2.5 mm.
- pillow: Curved 1-piece pillow gift box with arc creases & thumb notches (jewelry, soap, scarf, favors). Typical FBB/kraft: 0.35–0.45 mm.
- polygon: Hexagon or octagon prism folding box. Set polygonSides to 6 (hexagon) or 8 (octagon), and length = width = outer diameter in mm (if user gives radius R, set length = width = 2 * R). Typical FBB: 0.40–0.55 mm.
- pizza: Flat hinged corrugated box (FEFCO 0426) for pizza, bakery, vinyl records, apparel kits, or flat mailers. Typical E-flute: 1.5 mm or B-flute: 3.0 mm.

Strict rules:
1. ALL numeric dimensions in patch MUST be in millimetres (mm). If the user uses inches, multiply by 25.4 and set unit: "in". If cm, multiply by 10.
2. When isNewBox=true and the user describes a product without exact dimensions (e.g., "box for a candle jar", "box to ship a ceramic mug", "skincare serum box"), CHOOSE realistic, sensible packaging dimensions and stock thickness for that product and return kind="proposal" with a brief note explaining the assumed size so they can tweak it immediately! Never reject product-based requests just because exact numbers are missing.
3. For cylinder or polygon requests giving a radius R, convert to diameter (length = 2*R, width = 2*R) and mention that conversion in note.
4. For a new box (isNewBox=true), return a clean partName (2–4 words, e.g., "Candle Rigid Box") and appropriate materialLabel.
5. Only return kind="clarify" (with 2–3 distinct options) when the structural choice is genuinely ambiguous and changes the cut die dramatically.
6. Only return kind="action" if the user explicitly asks to switch views, export, undo/redo, fit view, or toggle overlays (and isNewBox=false).
7. Only return kind="error" if the request is completely unrelated to packaging/boxes or impossible in Creaser (e.g., flexible pouches, blister packs, non-packaging trivia). Keep error + suggestion friendly and short.
8. Include ONLY fields that should be set or changed inside patch. Never invent extra keys.`;

export async function OPTIONS(req: Request): Promise<Response> {
  return new Response(null, { status: 204, headers: getCorsHeaders(req) });
}

export async function POST(req: Request): Promise<Response> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return jsonResponse(
      req,
      {
        error: 'AI assistant is not configured yet.',
        suggestion: 'Set GEMINI_API_KEY in server environment variables, or specify style and L×W×H directly (e.g., "120×80×40 mm magnetic box").',
      },
      503
    );
  }

  const ip = getClientIp(req);
  const limit = checkRateLimit(ip);
  if (!limit.allowed) {
    return jsonResponse(
      req,
      {
        error: 'Too many requests in a short time.',
        suggestion: `Please wait ${limit.retryAfterSec ?? 15}s and try again, or enter dimensions directly (e.g., "90×60×25 mm lid-and-base").`,
      },
      429,
      { 'Retry-After': String(limit.retryAfterSec ?? 15) }
    );
  }

  const contentLength = Number(req.headers.get('content-length') || '0');
  if (contentLength > MAX_BODY_BYTES) {
    return jsonResponse(req, { error: 'Request is too large.' }, 413);
  }

  let bodyText = '';
  try {
    bodyText = await req.text();
  } catch {
    return jsonResponse(req, { error: 'Could not read request body.' }, 400);
  }

  if (new TextEncoder().encode(bodyText).byteLength > MAX_BODY_BYTES) {
    return jsonResponse(req, { error: 'Request is too large.' }, 413);
  }

  let payload: { prompt?: unknown; currentParams?: unknown; isNewBox?: unknown };
  try {
    payload = JSON.parse(bodyText) as typeof payload;
  } catch {
    return jsonResponse(req, { error: 'Invalid JSON request body.' }, 400);
  }

  const rawPrompt = typeof payload.prompt === 'string' ? payload.prompt.trim() : '';
  if (!rawPrompt) {
    return jsonResponse(
      req,
      {
        error: 'Please describe the box you want to build.',
        suggestion: 'Try "box for a 30ml dropper bottle" or "180×120×60 mm E-flute mailer".',
      },
      400
    );
  }
  const prompt = rawPrompt.slice(0, MAX_PROMPT_CHARS);
  const isNewBox = payload.isNewBox === true;
  const currentSummary = summarizeCurrentParams(payload.currentParams);

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: SYSTEM_INSTRUCTION,
      input: JSON.stringify({
        isNewBox,
        currentBox: currentSummary,
        userRequest: prompt,
      }),
      generation_config: {
        thinking_level: 'low',
      },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: INTERPRET_RESPONSE_SCHEMA,
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      return jsonResponse(
        req,
        {
          error: 'Could not interpret that request right now.',
          suggestion: 'Try specifying style and dimensions like "100×70×40 mm reverse tuck carton".',
        },
        502
      );
    }

    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(rawText) as Record<string, unknown>;
    } catch {
      return jsonResponse(
        req,
        {
          error: 'Received an unexpected response format.',
          suggestion: 'Try rephrasing with box style and dimensions.',
        },
        502
      );
    }

    const kind = parsed.kind;
    const summary = typeof parsed.summary === 'string' ? parsed.summary.trim().slice(0, 140) : '';
    const note = typeof parsed.note === 'string' ? parsed.note.trim().slice(0, 260) : undefined;

    if (kind === 'action' && typeof parsed.action === 'string' && VALID_ACTIONS.has(parsed.action)) {
      return jsonResponse(req, {
        kind: 'action',
        summary: summary || 'Run workspace action',
        action: parsed.action,
      });
    }

    if (kind === 'clarify' && Array.isArray(parsed.options) && parsed.options.length >= 2) {
      const options = parsed.options
        .slice(0, 3)
        .map((opt) => {
          if (!opt || typeof opt !== 'object') return null;
          const o = opt as Record<string, unknown>;
          const label = typeof o.label === 'string' ? o.label.trim().slice(0, 48) : '';
          const detail = typeof o.detail === 'string' ? o.detail.trim().slice(0, 100) : '';
          if (!label) return null;
          return {
            label,
            detail,
            patch: sanitizePatch(o.patch),
          };
        })
        .filter((x): x is { label: string; detail: string; patch: Record<string, unknown> } => x !== null);

      if (options.length >= 2) {
        return jsonResponse(req, {
          kind: 'clarify',
          summary: summary || 'Quick confirmation needed',
          question:
            typeof parsed.question === 'string' && parsed.question.trim()
              ? parsed.question.trim().slice(0, 160)
              : 'Which option matches your packaging?',
          reason:
            typeof parsed.reason === 'string' && parsed.reason.trim()
              ? parsed.reason.trim().slice(0, 180)
              : 'This choice changes the generated dieline geometry.',
          pendingPatch: sanitizePatch(parsed.patch),
          pendingNote: note,
          options,
        });
      }
    }

    if (kind === 'proposal') {
      const patch = sanitizePatch(parsed.patch);
      if (Object.keys(patch).length > 0) {
        return jsonResponse(req, {
          kind: 'proposal',
          summary: summary || 'Custom dieline specification',
          ...(note ? { note } : {}),
          patch,
        });
      }
    }

    return jsonResponse(req, {
      kind: 'error',
      error:
        typeof parsed.error === 'string' && parsed.error.trim()
          ? parsed.error.trim().slice(0, 200)
          : 'Could not turn that into a box dieline.',
      suggestion:
        typeof parsed.suggestion === 'string' && parsed.suggestion.trim()
          ? parsed.suggestion.trim().slice(0, 220)
          : 'Describe what goes inside (e.g., "box for a candle jar") or enter style + L×W×H.',
    });
  } catch (err: unknown) {
    const status =
      typeof err === 'object' && err !== null && 'status' in err && typeof err.status === 'number'
        ? err.status
        : 500;
    if (status === 429) {
      return jsonResponse(
        req,
        {
          error: 'AI quota reached temporarily.',
          suggestion: 'Please try again in a moment, or specify dimensions directly (e.g., "120×80×40 mm magnetic box").',
        },
        429
      );
    }
    if (status === 401 || status === 403) {
      return jsonResponse(
        req,
        {
          error: 'AI service credentials need attention.',
          suggestion: 'Check GEMINI_API_KEY in Settings > Secrets, or specify style and dimensions directly.',
        },
        503
      );
    }
    return jsonResponse(
      req,
      {
        error: 'The AI interpreter is temporarily unavailable.',
        suggestion: 'Try again shortly or enter style + L×W×H (e.g., "220×150×65 mm E-flute mailer").',
      },
      502
    );
  }
}

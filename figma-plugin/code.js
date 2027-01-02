(() => {
  var __defProp = Object.defineProperty;
  var __defProps = Object.defineProperties;
  var __getOwnPropDescs = Object.getOwnPropertyDescriptors;
  var __getOwnPropSymbols = Object.getOwnPropertySymbols;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __propIsEnum = Object.prototype.propertyIsEnumerable;
  var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
  var __spreadValues = (a2, b) => {
    for (var prop in b || (b = {}))
      if (__hasOwnProp.call(b, prop))
        __defNormalProp(a2, prop, b[prop]);
    if (__getOwnPropSymbols)
      for (var prop of __getOwnPropSymbols(b)) {
        if (__propIsEnum.call(b, prop))
          __defNormalProp(a2, prop, b[prop]);
      }
    return a2;
  };
  var __spreadProps = (a2, b) => __defProps(a2, __getOwnPropDescs(b));

  // src/engine/presets.ts
  var DEFAULT_BOX_PARAMS = {
    style: "telescoping",
    unit: "mm",
    length: 180,
    width: 120,
    height: 55,
    lidHeight: 35,
    shoulderReveal: 12,
    magneticFlap: 45,
    thumbNotchRadius: 10,
    rteBottomSeal: "tuck",
    reftLockType: "tabs",
    crashlockHangTab: true,
    crashlockHangTabHeight: 28,
    crashlockHangSlotShape: "round",
    drawerCount: 1,
    drawerLayout: "vertical",
    bagHandleDrop: 22,
    bagHandleSpacing: 110,
    bagHandleHoleRadius: 3,
    bagBottomOverlap: 20,
    bagHandleColor: "#7c2d12",
    windowEnabled: false,
    windowShape: "rect",
    windowPanel: "top",
    windowLength: 75,
    windowWidth: 45,
    windowOffsetX: 0,
    windowOffsetY: 0,
    windowFilm: true,
    boardThickness: 2,
    creaseMethod: "v-groove",
    vGrooveAngle: 90,
    vGrooveWeb: 0.35,
    kFactor: 0.45,
    glueFlapLength: 15,
    includeGlueFlaps: true,
    wrapThickness: 0.15,
    wrapTurnIn: 16,
    fitClearance: 0.6,
    bleed: 3,
    includeWrap: true,
    partName: "Luxury Fragrance Rigid Box",
    partNumber: "FC-RB-101",
    materialLabel: "1200gsm Greyboard (2.0mm) + 157gsm Coated Art Wrap"
  };
  var BUILTIN_PRESETS = [
    {
      id: "preset-fragrance-tele",
      name: "Luxury Fragrance Telescoping",
      description: "180 \xD7 120 \xD7 55 mm \xB7 2.0mm Greyboard \xB7 90\xB0 V-Groove",
      createdAt: "2026-01-15",
      params: __spreadValues({}, DEFAULT_BOX_PARAMS)
    },
    {
      id: "preset-watch-shoulder",
      name: "Chronograph Shoulder Box",
      description: "115 \xD7 115 \xD7 72 mm \xB7 2.5mm Greyboard \xB7 14mm Neck Reveal",
      createdAt: "2026-01-15",
      params: __spreadProps(__spreadValues({}, DEFAULT_BOX_PARAMS), {
        style: "shoulder",
        length: 115,
        width: 115,
        height: 52,
        lidHeight: 36,
        shoulderReveal: 14,
        boardThickness: 2.5,
        vGrooveWeb: 0.4,
        fitClearance: 0.5,
        partName: "Chronograph Neck & Shoulder Box",
        partNumber: "FC-SH-204",
        materialLabel: "1550gsm Greyboard (2.5mm) + Linen Textured Wrap"
      })
    },
    {
      id: "preset-tech-magnetic",
      name: "Device Magnetic Clamshell",
      description: "210 \xD7 140 \xD7 44 mm \xB7 2.0mm Greyboard \xB7 Hinged Spine",
      createdAt: "2026-01-15",
      params: __spreadProps(__spreadValues({}, DEFAULT_BOX_PARAMS), {
        style: "magnetic",
        length: 210,
        width: 140,
        height: 44,
        magneticFlap: 48,
        boardThickness: 2,
        vGrooveAngle: 90,
        partName: "Electronic Device Magnetic Clamshell",
        partNumber: "FC-MG-308",
        materialLabel: "1200gsm Greyboard (2.0mm) + Matte Laminate Wrap"
      })
    },
    {
      id: "preset-jewelry-drawer",
      name: "Jewelry Drawer & Sleeve",
      description: "100 \xD7 90 \xD7 32 mm \xB7 1.5mm Greyboard \xB7 Double-Crease",
      createdAt: "2026-01-15",
      params: __spreadProps(__spreadValues({}, DEFAULT_BOX_PARAMS), {
        style: "drawer",
        length: 100,
        width: 90,
        height: 32,
        thumbNotchRadius: 9,
        boardThickness: 1.5,
        creaseMethod: "double-crease",
        kFactor: 0.45,
        fitClearance: 0.65,
        partName: "Jewelry Slide Drawer & Rigid Sleeve",
        partNumber: "FC-DR-412",
        materialLabel: "950gsm Greyboard (1.5mm) + Soft-Touch Wrap"
      })
    },
    {
      id: "preset-cosmetic-rte",
      name: "Serum Reverse Tuck Carton (RTE)",
      description: "70 \xD7 45 \xD7 125 mm \xB7 0.45mm FBB Carton \xB7 Friction-Lock Tuck",
      createdAt: "2026-01-15",
      params: __spreadProps(__spreadValues({}, DEFAULT_BOX_PARAMS), {
        style: "rte",
        length: 70,
        width: 45,
        height: 125,
        thumbNotchRadius: 8,
        rteBottomSeal: "tuck",
        boardThickness: 0.45,
        creaseMethod: "double-crease",
        glueFlapLength: 14,
        wrapThickness: 0,
        wrapTurnIn: 0,
        fitClearance: 0.3,
        bleed: 3,
        includeWrap: false,
        partName: "Botanical Serum Carton (RTE)",
        partNumber: "FC-RTE-501",
        materialLabel: "350gsm FBB Folding Carton (0.45mm) \xB7 Direct Print"
      })
    },
    {
      id: "preset-luxury-bag",
      name: "Luxury Boutique Paper Bag",
      description: "300 \xD7 130 \xD7 420 mm \xB7 0.35mm Art Paper \xB7 Gusseted Tote & Cord Handles",
      createdAt: "2026-01-15",
      params: __spreadProps(__spreadValues({}, DEFAULT_BOX_PARAMS), {
        style: "bag",
        length: 300,
        width: 130,
        height: 420,
        bagHandleDrop: 22,
        bagHandleSpacing: 110,
        bagHandleHoleRadius: 3,
        bagBottomOverlap: 20,
        bagHandleColor: "#7c2d12",
        boardThickness: 0.35,
        creaseMethod: "double-crease",
        glueFlapLength: 24,
        includeGlueFlaps: true,
        wrapThickness: 0.08,
        wrapTurnIn: 42,
        fitClearance: 0.25,
        bleed: 3,
        includeWrap: true,
        partName: "Luxury Boutique Paper Shopping Bag",
        partNumber: "FC-BAG-601",
        materialLabel: "270gsm Coated Kraft Paper (0.35mm) + Twisted Cord Handles"
      })
    },
    {
      id: "preset-mailer-reft",
      name: "Roll-End Front Tuck Mailer",
      description: "220 \xD7 150 \xD7 65 mm \xB7 1.5mm E-Flute Mailer \xB7 Front Lock Tabs or Cherry Locks",
      createdAt: "2026-01-15",
      params: __spreadProps(__spreadValues({}, DEFAULT_BOX_PARAMS), {
        style: "reft",
        reftLockType: "tabs",
        length: 220,
        width: 150,
        height: 65,
        windowEnabled: false,
        windowShape: "rect",
        windowPanel: "top",
        windowLength: 110,
        windowWidth: 65,
        windowOffsetX: 0,
        windowOffsetY: 0,
        windowFilm: true,
        boardThickness: 1.5,
        creaseMethod: "double-crease",
        glueFlapLength: 16,
        wrapThickness: 0,
        wrapTurnIn: 0,
        fitClearance: 0.4,
        bleed: 3,
        includeWrap: false,
        partName: "E-Flute Roll-End Front Tuck Mailer",
        partNumber: "FC-REFT-701",
        materialLabel: "1.5mm E-Flute Corrugated Board \xB7 Direct Print"
      })
    },
    {
      id: "preset-bakery-gable",
      name: "Bakery & Gift Gable Box",
      description: "180 \xD7 110 \xD7 135 mm \xB7 0.45mm FBB Gable Carry Box \xB7 Die-Cut Window",
      createdAt: "2026-01-15",
      params: __spreadProps(__spreadValues({}, DEFAULT_BOX_PARAMS), {
        style: "gable",
        length: 180,
        width: 110,
        height: 135,
        gablePeakHeight: 52,
        gableHandleHeight: 52,
        gableHandleHoleWidth: 92,
        gableHandleHoleHeight: 24,
        windowEnabled: true,
        windowShape: "rect",
        windowPanel: "front",
        windowLength: 108,
        windowWidth: 68,
        windowOffsetX: 0,
        windowOffsetY: 0,
        windowFilm: true,
        boardThickness: 0.45,
        creaseMethod: "double-crease",
        glueFlapLength: 16,
        includeGlueFlaps: true,
        wrapThickness: 0,
        wrapTurnIn: 0,
        fitClearance: 0.35,
        bleed: 3,
        includeWrap: false,
        partName: "Bakery & Gift Carry Gable Box",
        partNumber: "FC-GBL-801",
        materialLabel: "350gsm FBB Folding Carton (0.45mm) + Clear PET Window"
      })
    },
    {
      id: "preset-shipping-rsc",
      name: "RSC Shipping Carton (FEFCO 0201)",
      description: "300 \xD7 200 \xD7 180 mm \xB7 3.0mm B-Flute Corrugated \xB7 Regular Slotted",
      createdAt: "2026-01-15",
      params: __spreadProps(__spreadValues({}, DEFAULT_BOX_PARAMS), {
        style: "rsc",
        length: 300,
        width: 200,
        height: 180,
        boardThickness: 3,
        creaseMethod: "double-crease",
        glueFlapLength: 32,
        includeGlueFlaps: true,
        wrapThickness: 0,
        wrapTurnIn: 0,
        fitClearance: 0.5,
        bleed: 3,
        includeWrap: false,
        partName: "RSC Shipping Carton (FEFCO 0201)",
        partNumber: "FC-RSC-0201",
        materialLabel: "3.0mm B-Flute Corrugated Board \xB7 Direct Print"
      })
    },
    {
      id: "preset-retail-ste",
      name: "Straight Tuck End Carton (STE)",
      description: "85 \xD7 50 \xD7 135 mm \xB7 0.45mm FBB Carton \xB7 Same-Side Tuck Flaps",
      createdAt: "2026-01-15",
      params: __spreadProps(__spreadValues({}, DEFAULT_BOX_PARAMS), {
        style: "ste",
        length: 85,
        width: 50,
        height: 135,
        thumbNotchRadius: 8,
        boardThickness: 0.45,
        creaseMethod: "double-crease",
        glueFlapLength: 14,
        includeGlueFlaps: true,
        wrapThickness: 0,
        wrapTurnIn: 0,
        fitClearance: 0.3,
        bleed: 3,
        includeWrap: false,
        partName: "Straight Tuck End Carton (STE)",
        partNumber: "FC-STE-502",
        materialLabel: "350gsm FBB Folding Carton (0.45mm) \xB7 Direct Print"
      })
    },
    {
      id: "preset-retail-crashlock",
      name: "Crash-Lock Bottom Retail Carton",
      description: "95 \xD7 55 \xD7 130 mm \xB7 0.45mm FBB \xB7 Auto-Lock Base & Hang Slot",
      createdAt: "2026-01-15",
      params: __spreadProps(__spreadValues({}, DEFAULT_BOX_PARAMS), {
        style: "crashlock",
        length: 95,
        width: 55,
        height: 130,
        thumbNotchRadius: 8,
        crashlockHangTab: true,
        crashlockHangTabHeight: 28,
        crashlockHangSlotShape: "round",
        boardThickness: 0.45,
        creaseMethod: "double-crease",
        glueFlapLength: 15,
        includeGlueFlaps: true,
        wrapThickness: 0,
        wrapTurnIn: 0,
        fitClearance: 0.3,
        bleed: 3,
        includeWrap: false,
        partName: "Crash-Lock Bottom Retail Carton",
        partNumber: "FC-CLB-503",
        materialLabel: "350gsm FBB Folding Carton (0.45mm) \xB7 Auto-Lock Base"
      })
    },
    {
      id: "preset-cylinder-tube",
      name: "Round / Cylinder Rigid Tube",
      description: "\xD8100 \xD7 140 mm \xB7 2.0mm Spiral-Wound Board \xB7 Telescoping Lid",
      createdAt: "2026-01-15",
      params: __spreadProps(__spreadValues({}, DEFAULT_BOX_PARAMS), {
        style: "cylinder",
        length: 100,
        width: 100,
        height: 140,
        lidHeight: 50,
        boardThickness: 2,
        creaseMethod: "double-crease",
        glueFlapLength: 16,
        includeGlueFlaps: true,
        wrapThickness: 0.15,
        wrapTurnIn: 14,
        fitClearance: 0.4,
        bleed: 3,
        includeWrap: true,
        partName: "Round Rigid Cylinder Tube",
        partNumber: "FC-CYL-901",
        materialLabel: "2.0mm Spiral-Wound Rigid Tube + 120gsm Art Wrap"
      })
    },
    {
      id: "preset-pillow-box",
      name: "Pillow Gift Box",
      description: "140 \xD7 90 \xD7 32 mm \xB7 0.40mm FBB \xB7 Curved End Tuck Flaps",
      createdAt: "2026-01-15",
      params: __spreadProps(__spreadValues({}, DEFAULT_BOX_PARAMS), {
        style: "pillow",
        length: 140,
        width: 90,
        height: 32,
        thumbNotchRadius: 9,
        boardThickness: 0.4,
        creaseMethod: "double-crease",
        glueFlapLength: 12,
        includeGlueFlaps: true,
        wrapThickness: 0,
        wrapTurnIn: 0,
        fitClearance: 0.2,
        bleed: 3,
        includeWrap: false,
        partName: "Curved Pillow Gift Box",
        partNumber: "FC-PLW-902",
        materialLabel: "300gsm FBB Folding Carton (0.40mm) \xB7 Direct Print"
      })
    },
    {
      id: "preset-polygon-hex",
      name: "Hexagon Gift Box",
      description: "\xD8100 \xD7 75 mm \xB7 6-Sided Folding Carton \xB7 Hinged Lid",
      createdAt: "2026-01-15",
      params: __spreadProps(__spreadValues({}, DEFAULT_BOX_PARAMS), {
        style: "polygon",
        polygonSides: 6,
        length: 100,
        width: 100,
        height: 75,
        boardThickness: 0.45,
        creaseMethod: "double-crease",
        glueFlapLength: 12,
        includeGlueFlaps: true,
        wrapThickness: 0,
        wrapTurnIn: 0,
        fitClearance: 0.3,
        bleed: 3,
        includeWrap: false,
        partName: "Hexagon Candle & Gift Box",
        partNumber: "FC-HEX-903",
        materialLabel: "350gsm FBB Folding Carton (0.45mm) \xB7 Direct Print"
      })
    },
    {
      id: "preset-pizza-0426",
      name: "Pizza / Flat Hinged Box (0426)",
      description: "260 \xD7 260 \xD7 42 mm \xB7 1.5mm E-Flute \xB7 Self-Locking Hinged Lid",
      createdAt: "2026-01-15",
      params: __spreadProps(__spreadValues({}, DEFAULT_BOX_PARAMS), {
        style: "pizza",
        length: 260,
        width: 260,
        height: 42,
        thumbNotchRadius: 12,
        boardThickness: 1.5,
        creaseMethod: "double-crease",
        glueFlapLength: 15,
        includeGlueFlaps: true,
        wrapThickness: 0,
        wrapTurnIn: 0,
        fitClearance: 0.4,
        bleed: 3,
        includeWrap: false,
        partName: "Flat Hinged Pizza Box (FEFCO 0426)",
        partNumber: "FC-PZZ-904",
        materialLabel: "1.5mm E-Flute Corrugated Board \xB7 Direct Print"
      })
    }
  ];
  function computeRteMetrics(params) {
    const innerL = params.length;
    const innerW = params.width;
    const innerH = params.height;
    const T = params.boardThickness;
    const isBottomGlued = params.rteBottomSeal === "glued";
    const pMain = innerL + T;
    const pSide = innerW + T;
    const bodyH = innerH + 2 * T;
    const hasGlueFlaps = params.includeGlueFlaps !== false;
    const glueLap = hasGlueFlaps ? Math.max(8, Math.min(params.glueFlapLength, innerW * 0.85)) : 0;
    const glueTaper = hasGlueFlaps ? Math.min(4, glueLap * 0.3) : 0;
    const dustH = Math.max(10, Math.min(innerW * 0.58, 45));
    const dustRelief = Math.max(1.2, T * 2.5);
    const dustTaper = Math.min(6, dustH * 0.25);
    const tuckCoverH = innerW + T;
    const tongueH = Math.max(10, Math.min(22, innerW * 0.38, innerH * 0.35));
    const tongueInset = Math.max(1, T * 2.5);
    const botGlueFlapH = isBottomGlued ? Math.max(10, Math.min(Math.max(params.glueFlapLength, 14), innerH * 0.45, innerW * 0.55)) : 0;
    const lockLen = Math.min(6, pMain * 0.08);
    const notchR = params.thumbNotchRadius > 1 ? Math.min(params.thumbNotchRadius, pMain * 0.16, bodyH * 0.18) : 0;
    const totalW = glueLap + pSide + pMain + pSide + pMain;
    const x0 = -totalW / 2;
    const x1 = x0 + glueLap;
    const x2 = x1 + pSide;
    const x3 = x2 + pMain;
    const x4 = x3 + pSide;
    const x5 = x4 + pMain;
    const rawTopTip = -bodyH / 2 - tuckCoverH - tongueH;
    const rawBotTip = bodyH / 2 + tuckCoverH + (isBottomGlued ? botGlueFlapH : tongueH);
    const sheetMidY = (rawTopTip + rawBotTip) / 2;
    const y0 = -bodyH / 2 - sheetMidY;
    const y1 = bodyH / 2 - sheetMidY;
    const yTopDust = y0 - dustH;
    const yTopCover = y0 - tuckCoverH;
    const yTopTip = yTopCover - tongueH;
    const yBotDust = y1 + dustH;
    const yBotCover = y1 + tuckCoverH;
    const yBotGlue = yBotCover + botGlueFlapH;
    const yBotTip = isBottomGlued ? yBotGlue : yBotCover + tongueH;
    const totalH = yBotTip - yTopTip;
    return {
      innerL,
      innerW,
      innerH,
      T,
      isBottomGlued,
      pMain,
      pSide,
      bodyH,
      glueLap,
      glueTaper,
      dustH,
      dustRelief,
      dustTaper,
      tuckCoverH,
      tongueH,
      tongueInset,
      botGlueFlapH,
      lockLen,
      notchR,
      totalW,
      totalH,
      x0,
      x1,
      x2,
      x3,
      x4,
      x5,
      y0,
      y1,
      yTopDust,
      yTopCover,
      yTopTip,
      yBotDust,
      yBotCover,
      yBotGlue,
      yBotTip
    };
  }
  function computeRscMetrics(params) {
    const innerL = params.length;
    const innerW = params.width;
    const innerH = params.height;
    const T = Math.max(0.4, params.boardThickness);
    const pMain = innerL + T;
    const pSide = innerW + T;
    const bodyH = innerH + T;
    const flapH = pSide / 2;
    const slotW = Math.max(2, Math.min(8, T * 1.4));
    const hasGlueFlaps = params.includeGlueFlaps !== false;
    const glueLap = hasGlueFlaps ? Math.max(18, Math.min(Math.max(params.glueFlapLength || 32, 28), innerW * 0.65, 50)) : 0;
    const glueTaper = hasGlueFlaps ? Math.min(6, glueLap * 0.22) : 0;
    const totalW = glueLap + pSide + pMain + pSide + pMain;
    const x0 = -totalW / 2;
    const x1 = x0 + glueLap;
    const x2 = x1 + pSide;
    const x3 = x2 + pMain;
    const x4 = x3 + pSide;
    const x5 = x4 + pMain;
    const totalH = bodyH + 2 * flapH;
    const yTopEdge = -totalH / 2;
    const y0 = yTopEdge + flapH;
    const y1 = y0 + bodyH;
    const yBotEdge = y1 + flapH;
    return {
      innerL,
      innerW,
      innerH,
      T,
      pMain,
      pSide,
      bodyH,
      flapH,
      slotW,
      glueLap,
      glueTaper,
      totalW,
      totalH,
      x0,
      x1,
      x2,
      x3,
      x4,
      x5,
      yTopEdge,
      y0,
      y1,
      yBotEdge
    };
  }
  function computeRscSlotSpecs(params, metrics) {
    var _a, _b, _c, _d, _e, _f, _g;
    const m = metrics != null ? metrics : computeRscMetrics(params);
    const handHoldsEnabled = params.rscHandHoldsEnabled !== false;
    const flapHandlesEnabled = params.rscFlapHandlesEnabled !== false;
    const cornerSlotsEnabled = params.rscCornerSlotsEnabled !== false;
    const sideMargin = Math.max(8, Math.min(18, m.pSide * 0.12));
    const vertMargin = Math.max(8, Math.min(18, m.bodyH * 0.1));
    const maxHandleW = Math.max(20, m.pSide - sideMargin * 2);
    const maxHandleH = Math.max(10, Math.min(54, m.bodyH - vertMargin * 2));
    const defaultHandleW = Math.max(20, Math.min(maxHandleW, Math.min(72, m.pSide * 0.36)));
    const defaultHandleH = Math.max(10, Math.min(maxHandleH, Math.min(24, m.bodyH * 0.14)));
    const handleW = Math.max(20, Math.min(maxHandleW, (_a = params.rscHandleWidth) != null ? _a : defaultHandleW));
    const handleH = Math.max(10, Math.min(maxHandleH, (_b = params.rscHandleHeight) != null ? _b : defaultHandleH));
    const handleR = Math.min(handleH * 0.44, handleW * 0.25);
    const minHandleOffsetY = Math.min(0, -(m.bodyH / 2 - handleH / 2 - vertMargin));
    const maxHandleOffsetY = Math.max(0, m.bodyH / 2 - handleH / 2 - vertMargin);
    const defaultOffsetY = -m.bodyH * 0.14;
    const handleOffsetY = Math.max(
      minHandleOffsetY,
      Math.min(maxHandleOffsetY, (_c = params.rscHandleOffsetY) != null ? _c : defaultOffsetY)
    );
    const flapUsableW = m.pSide - m.slotW;
    const flapMargin = Math.max(6, Math.min(14, m.flapH * 0.16));
    const flapHandleFits = flapUsableW >= 30 && m.flapH >= 24;
    const flapHandleW = flapHandleFits ? Math.max(18, Math.min(handleW, flapUsableW - 14)) : 0;
    const flapHandleH = flapHandleFits ? Math.max(10, Math.min(handleH, m.flapH - flapMargin * 2)) : 0;
    const flapHandleR = Math.min(flapHandleH * 0.44, flapHandleW * 0.25);
    const cornerMargin = Math.max(6, Math.min(12, m.pMain * 0.04, m.bodyH * 0.06));
    const maxCornerW = Math.max(14, Math.min(100, m.pMain * 0.34));
    const maxCornerH = Math.max(8, Math.min(44, m.bodyH * 0.28));
    const defaultCornerW = Math.max(14, Math.min(maxCornerW, Math.min(34, m.pMain * 0.12)));
    const defaultCornerH = Math.max(8, Math.min(maxCornerH, Math.min(14, m.bodyH * 0.09)));
    const cornerW = Math.max(14, Math.min(maxCornerW, (_d = params.rscCornerSlotWidth) != null ? _d : defaultCornerW));
    const cornerH = Math.max(8, Math.min(maxCornerH, (_e = params.rscCornerSlotHeight) != null ? _e : defaultCornerH));
    const cornerR = Math.min(cornerH * 0.42, cornerW * 0.25);
    const minCornerInsetX = cornerW / 2 + cornerMargin;
    const maxCornerInsetX = Math.max(minCornerInsetX, m.pMain / 2 - cornerW / 2 - 8);
    const minCornerInsetY = cornerH / 2 + cornerMargin;
    const maxCornerInsetY = Math.max(minCornerInsetY, m.bodyH - cornerH / 2 - cornerMargin);
    const defaultInsetX = Math.max(minCornerInsetX, Math.min(maxCornerInsetX, cornerW / 2 + 18));
    const defaultInsetY = Math.max(minCornerInsetY, Math.min(maxCornerInsetY, cornerH / 2 + 18));
    const cornerInsetX = Math.max(
      minCornerInsetX,
      Math.min(maxCornerInsetX, (_f = params.rscCornerSlotInsetX) != null ? _f : defaultInsetX)
    );
    const cornerInsetY = Math.max(
      minCornerInsetY,
      Math.min(maxCornerInsetY, (_g = params.rscCornerSlotInsetY) != null ? _g : defaultInsetY)
    );
    return {
      handHoldsEnabled,
      flapHandlesEnabled,
      handleW,
      handleH,
      handleR,
      handleOffsetY,
      maxHandleW,
      maxHandleH,
      minHandleOffsetY,
      maxHandleOffsetY,
      flapHandleFits,
      flapHandleW,
      flapHandleH,
      flapHandleR,
      cornerSlotsEnabled,
      cornerW,
      cornerH,
      cornerR,
      cornerInsetX,
      cornerInsetY,
      maxCornerW,
      maxCornerH,
      minCornerInsetX,
      maxCornerInsetX,
      minCornerInsetY,
      maxCornerInsetY
    };
  }
  function computeSteMetrics(params) {
    const innerL = params.length;
    const innerW = params.width;
    const innerH = params.height;
    const T = Math.max(0.2, params.boardThickness);
    const pMain = innerL + T;
    const pSide = innerW + T;
    const bodyH = innerH + 2 * T;
    const hasGlueFlaps = params.includeGlueFlaps !== false;
    const glueLap = hasGlueFlaps ? Math.max(8, Math.min(params.glueFlapLength, innerW * 0.85)) : 0;
    const glueTaper = hasGlueFlaps ? Math.min(4, glueLap * 0.3) : 0;
    const dustH = Math.max(10, Math.min(innerW * 0.58, 45));
    const dustRelief = Math.max(1.2, T * 2.5);
    const dustTaper = Math.min(6, dustH * 0.25);
    const tuckCoverH = innerW + T;
    const tongueH = Math.max(10, Math.min(22, innerW * 0.38, innerH * 0.35));
    const tongueInset = Math.max(1, T * 2.5);
    const lockLen = Math.min(6, pMain * 0.08);
    const notchR = params.thumbNotchRadius > 1 ? Math.min(params.thumbNotchRadius, pMain * 0.16, bodyH * 0.18) : 0;
    const totalW = glueLap + pSide + pMain + pSide + pMain;
    const x0 = -totalW / 2;
    const x1 = x0 + glueLap;
    const x2 = x1 + pSide;
    const x3 = x2 + pMain;
    const x4 = x3 + pSide;
    const x5 = x4 + pMain;
    const totalH = bodyH + 2 * (tuckCoverH + tongueH);
    const yTopTip = -totalH / 2;
    const yTopCover = yTopTip + tongueH;
    const y0 = yTopCover + tuckCoverH;
    const yTopDust = y0 - dustH;
    const y1 = y0 + bodyH;
    const yBotDust = y1 + dustH;
    const yBotCover = y1 + tuckCoverH;
    const yBotTip = yBotCover + tongueH;
    return {
      innerL,
      innerW,
      innerH,
      T,
      pMain,
      pSide,
      bodyH,
      glueLap,
      glueTaper,
      dustH,
      dustRelief,
      dustTaper,
      tuckCoverH,
      tongueH,
      tongueInset,
      lockLen,
      notchR,
      totalW,
      totalH,
      x0,
      x1,
      x2,
      x3,
      x4,
      x5,
      y0,
      y1,
      yTopDust,
      yTopCover,
      yTopTip,
      yBotDust,
      yBotCover,
      yBotTip
    };
  }
  function computeCrashLockMetrics(params) {
    var _a;
    const innerL = params.length;
    const innerW = params.width;
    const innerH = params.height;
    const T = Math.max(0.2, params.boardThickness);
    const pMain = innerL + T;
    const pSide = innerW + T;
    const bodyH = innerH + 2 * T;
    const hasGlueFlaps = params.includeGlueFlaps !== false;
    const glueLap = hasGlueFlaps ? Math.max(8, Math.min(params.glueFlapLength, innerW * 0.85)) : 0;
    const glueTaper = hasGlueFlaps ? Math.min(4, glueLap * 0.3) : 0;
    const dustH = Math.max(10, Math.min(innerW * 0.58, 45));
    const dustRelief = Math.max(1.2, T * 2.5);
    const dustTaper = Math.min(6, dustH * 0.25);
    const tuckCoverH = innerW + T;
    const tongueH = Math.max(10, Math.min(22, innerW * 0.38, innerH * 0.35));
    const tongueInset = Math.max(1, T * 2.5);
    const lockLen = Math.min(6, pMain * 0.08);
    const notchR = params.thumbNotchRadius > 1 ? Math.min(params.thumbNotchRadius, pMain * 0.16, bodyH * 0.18) : 0;
    const hangTabEnabled = params.crashlockHangTab !== false;
    const hangTabH = hangTabEnabled ? Math.max(16, Math.min((_a = params.crashlockHangTabHeight) != null ? _a : 28, 65)) : 0;
    const hangTabCornerR = hangTabEnabled ? Math.min(8, hangTabH * 0.28, pMain * 0.12) : 0;
    const hangSlotShape = params.crashlockHangSlotShape === "euro" ? "euro" : "round";
    const hangHoleR = hangTabEnabled ? Math.max(3.5, Math.min(6.5, hangTabH * 0.2, pMain * 0.075)) : 0;
    const hangEuroW = hangTabEnabled ? Math.max(18, Math.min(34, pMain * 0.36)) : 0;
    const hangEuroBarH = hangTabEnabled ? Math.max(5.5, Math.min(8, hangTabH * 0.24)) : 0;
    const hangEuroArchR = hangTabEnabled ? Math.max(4, Math.min(6, hangTabH * 0.18)) : 0;
    const botMainH = Math.max(18, Math.min(pSide * 0.88, Math.max(pSide * 0.62, 22)));
    const botSideH = Math.max(14, Math.min(pSide * 0.56, pMain * 0.45));
    const botHookInset = Math.min(pMain * 0.16, Math.max(6, botMainH * 0.22));
    const botNotchDepth = Math.min(12, Math.max(4, botMainH * 0.2));
    const botNotchSpan = Math.min(pMain * 0.28, Math.max(14, botNotchDepth * 2.2));
    const botSideChamfer = Math.min(pSide * 0.5, botSideH * 0.85);
    const totalW = glueLap + pSide + pMain + pSide + pMain;
    const x0 = -totalW / 2;
    const x1 = x0 + glueLap;
    const x2 = x1 + pSide;
    const x3 = x2 + pMain;
    const x4 = x3 + pSide;
    const x5 = x4 + pMain;
    const topExtent = Math.max(tuckCoverH + tongueH, hangTabH);
    const rawTop = -bodyH / 2 - topExtent;
    const rawBot = bodyH / 2 + botMainH;
    const sheetMidY = (rawTop + rawBot) / 2;
    const y0 = -bodyH / 2 - sheetMidY;
    const y1 = bodyH / 2 - sheetMidY;
    const yTopDust = y0 - dustH;
    const yTopCover = y0 - tuckCoverH;
    const yTopTip = yTopCover - tongueH;
    const yHangTop = y0 - hangTabH;
    const hangHoleCy = hangTabEnabled ? y0 - hangTabH * 0.56 : y0;
    const yBotSide = y1 + botSideH;
    const yBotMain = y1 + botMainH;
    const totalH = yBotMain - Math.min(yTopTip, yHangTop);
    return {
      innerL,
      innerW,
      innerH,
      T,
      pMain,
      pSide,
      bodyH,
      glueLap,
      glueTaper,
      dustH,
      dustRelief,
      dustTaper,
      tuckCoverH,
      tongueH,
      tongueInset,
      lockLen,
      notchR,
      hangTabEnabled,
      hangTabH,
      hangTabCornerR,
      hangSlotShape,
      hangHoleR,
      hangHoleCy,
      hangEuroW,
      hangEuroBarH,
      hangEuroArchR,
      botMainH,
      botSideH,
      botHookInset,
      botNotchDepth,
      botNotchSpan,
      botSideChamfer,
      totalW,
      totalH,
      x0,
      x1,
      x2,
      x3,
      x4,
      x5,
      y0,
      y1,
      yTopDust,
      yTopCover,
      yTopTip,
      yHangTop,
      yBotSide,
      yBotMain
    };
  }
  function computeBagMetrics(params) {
    var _a, _b, _c, _d;
    const innerL = params.length;
    const innerW = params.width;
    const innerH = params.height;
    const T = Math.max(0.12, params.boardThickness);
    const pFront = innerL + T;
    const pGusset = innerW + T;
    const halfGusset = pGusset / 2;
    const bodyH = innerH + T;
    const hasGlueFlaps = params.includeGlueFlaps !== false;
    const glueLap = hasGlueFlaps ? Math.max(10, Math.min(params.glueFlapLength || 24, innerW * 0.85, 55)) : 0;
    const glueTaper = hasGlueFlaps ? Math.min(6, glueLap * 0.25) : 0;
    const rawCuff = params.wrapTurnIn > 5 ? params.wrapTurnIn : 42;
    const cuffH = Math.max(18, Math.min(rawCuff, bodyH * 0.35, 80));
    const rawOverlap = (_a = params.bagBottomOverlap) != null ? _a : 20;
    const botOverlap = hasGlueFlaps ? Math.max(8, Math.min(rawOverlap, halfGusset * 0.95, 45)) : Math.max(8, Math.min(16, halfGusset * 0.5));
    const botFlapH = halfGusset + botOverlap;
    const holeDrop = Math.max(8, Math.min((_b = params.bagHandleDrop) != null ? _b : 22, cuffH - 5, bodyH * 0.2));
    const holeSpan = Math.max(28, Math.min((_c = params.bagHandleSpacing) != null ? _c : Math.min(110, innerL * 0.42), pFront - 28));
    const holeR = Math.max(1.6, Math.min((_d = params.bagHandleHoleRadius) != null ? _d : 3, 6.5));
    const handleColor = params.bagHandleColor || "#7c2d12";
    const totalW = glueLap + pFront + pGusset + pFront + pGusset;
    const x0 = -totalW / 2;
    const x1 = x0 + glueLap;
    const x2 = x1 + pFront;
    const x3 = x2 + pGusset;
    const x4 = x3 + pFront;
    const x5 = x4 + pGusset;
    const xMidR = (x2 + x3) / 2;
    const xMidL = (x4 + x5) / 2;
    const totalH = cuffH + bodyH + botFlapH;
    const yTopEdge = -totalH / 2;
    const yTopCrease = yTopEdge + cuffH;
    const yBotCrease = yTopCrease + bodyH;
    const yGussetFlat = yBotCrease - halfGusset;
    const yBotEdge = yBotCrease + botFlapH;
    return {
      innerL,
      innerW,
      innerH,
      T,
      pFront,
      pGusset,
      halfGusset,
      bodyH,
      cuffH,
      botOverlap,
      botFlapH,
      glueLap,
      glueTaper,
      holeDrop,
      holeSpan,
      holeR,
      handleColor,
      totalW,
      totalH,
      x0,
      x1,
      x2,
      x3,
      x4,
      x5,
      xMidR,
      xMidL,
      yTopEdge,
      yTopCrease,
      yGussetFlat,
      yBotCrease,
      yBotEdge
    };
  }
  function getDrawerCount(params) {
    var _a;
    if (params.style !== "drawer") return 1;
    return Math.max(1, Math.min(6, Math.round((_a = params.drawerCount) != null ? _a : 1)));
  }
  function computeDrawerMetrics(params) {
    const count = getDrawerCount(params);
    const layout = params.drawerLayout === "horizontal" ? "horizontal" : "vertical";
    const T = params.boardThickness;
    const wT = params.wrapThickness;
    const clear = params.fitClearance;
    const trayOuterL = params.length + 2 * T;
    const trayOuterW = params.width + 2 * T;
    const trayOuterH = params.height + T;
    const trayWrappedL = trayOuterL + 2 * wT;
    const trayWrappedH = trayOuterH + 2 * wT;
    const dividerT = count > 1 ? T : 0;
    let sleeveInnerL;
    let sleeveInnerH;
    const sleeveLength = trayOuterW + 2 * wT + 1;
    const slotOffsets = [];
    const dividers = [];
    const hasGlueFlaps = params.includeGlueFlaps !== false;
    const sleeveLapT = hasGlueFlaps ? T : 0;
    if (layout === "horizontal") {
      sleeveInnerL = count * trayWrappedL + (count - 1) * dividerT + (count + 1) * clear;
      sleeveInnerH = trayWrappedH + sleeveLapT + 2 * clear;
      const pitchX = trayWrappedL + clear + dividerT;
      const startX = -sleeveInnerL / 2 + clear + trayWrappedL / 2;
      const slotY = T + wT + clear;
      for (let i2 = 0; i2 < count; i2++) {
        const cx = startX + i2 * pitchX;
        slotOffsets.push({ x: cx, y: slotY });
        if (i2 < count - 1) {
          const dx0 = cx + trayWrappedL / 2 + clear * 0.5;
          dividers.push({
            x0: dx0,
            x1: dx0 + dividerT,
            y0: T + 0.08,
            y1: T + sleeveInnerH - 0.08,
            z0: -sleeveLength / 2 + 1,
            z1: sleeveLength / 2 - 1,
            label: `DIVIDER_V_${i2 + 1}`
          });
        }
      }
    } else {
      sleeveInnerL = trayWrappedL + 2 * clear;
      sleeveInnerH = count * trayWrappedH + (count - 1) * dividerT + (count + 1) * clear + sleeveLapT;
      const pitchY = trayWrappedH + clear + dividerT;
      const startY = T + wT + clear;
      for (let i2 = 0; i2 < count; i2++) {
        const sy = startY + i2 * pitchY;
        slotOffsets.push({ x: 0, y: sy });
        if (i2 < count - 1) {
          const dy0 = T + clear + (i2 + 1) * trayWrappedH + i2 * (dividerT + clear) + clear * 0.5;
          dividers.push({
            x0: -sleeveInnerL / 2 + 0.3,
            x1: sleeveInnerL / 2 - 0.3,
            y0: dy0,
            y1: dy0 + dividerT,
            z0: -sleeveLength / 2 + 1,
            z1: sleeveLength / 2 - 1,
            label: `DIVIDER_H_${i2 + 1}`
          });
        }
      }
    }
    const panelTopOuter = sleeveInnerL + 2 * T;
    const panelSideOuter = sleeveInnerH + 2 * T;
    return {
      count,
      layout,
      T,
      wT,
      clear,
      trayOuterL,
      trayOuterW,
      trayOuterH,
      trayWrappedL,
      trayWrappedH,
      dividerT,
      sleeveInnerL,
      sleeveInnerH,
      sleeveLength,
      panelTopOuter,
      panelSideOuter,
      slotOffsets,
      dividers
    };
  }
  function computeReftMetrics(params) {
    const lockType = params.reftLockType === "cherry" ? "cherry" : "tabs";
    const innerL = params.length;
    const innerW = params.width;
    const innerH = params.height;
    const T = Math.max(0.25, params.boardThickness);
    const rollBridge = 3 * T + 0.4;
    const frontLockClear = lockType === "cherry" ? Math.max(3.5, T * 2) : Math.max(5.5, T * 3.2);
    const baseW = innerL + 2 * rollBridge;
    const baseD = innerW + 2 * T + frontLockClear;
    const baseHalfW = baseW / 2;
    const baseHalfD = baseD / 2;
    const wallH = innerH + T;
    const innerSideH = Math.max(8, innerH - 0.35);
    const maxSafeDustW = Math.max(6, (baseD - 2 * (T + 0.15) - 2) / 2);
    const dustW = Math.min(maxSafeDustW, Math.max(12, Math.min(innerW * 0.4, 50)));
    const dustInsetTop = Math.max(0.45, T * 0.45);
    const wallTrimZ = Math.max(0.6, T + 0.15);
    const innerWingTrimZ = Math.max(1.4, T + 0.7);
    const slotW = Math.max(1.3, T + 0.4);
    const tabDepth = Math.max(3.5, Math.min(8, T * 3.5));
    const slotLen = Math.max(10, Math.min(28, baseD * 0.22));
    const slotGapZ = Math.max(10, Math.min(44, (baseD - 2 * innerWingTrimZ - 2 * slotLen) * 0.42));
    const slot1Z0 = -slotGapZ / 2 - slotLen;
    const slot1Z1 = -slotGapZ / 2;
    const slot2Z0 = slotGapZ / 2;
    const slot2Z1 = slotGapZ / 2 + slotLen;
    const slotOffsetFromEdge = Math.max(0.8, rollBridge - T - 0.2);
    const lidDepth = baseD + T;
    const earW = Math.max(16, Math.min(innerH * 0.78, 42));
    const earShoulder = Math.max(5, Math.min(12, earW * 0.32));
    const earTopDrop = Math.max(4, Math.min(10, earW * 0.24));
    const frontSlotDistFromBottom = lockType === "cherry" ? Math.max(2.6, Math.min(5, wallH * 0.07)) : Math.max(10, Math.min(18, wallH * 0.28));
    const frontFlapH = Math.max(12, wallH + T - frontSlotDistFromBottom);
    const cherryInset = rollBridge + T + 0.7;
    const cherryHingeX = Math.max(12, baseHalfW - cherryInset);
    const cherryLockW = Math.max(14, Math.min(26, frontFlapH * 0.42, innerW * 0.28));
    const cherryTopClear = T + 2.2;
    const cherrySlotW = Math.max(1.4, T + 0.55);
    const cherrySlotTop = Math.max(frontSlotDistFromBottom + 4, wallH - 1.7);
    const cherrySlotBot = Math.max(1.8, frontSlotDistFromBottom - 0.5);
    const cherrySlotH = Math.max(6, cherrySlotTop - cherrySlotBot);
    const cherrySlotCenterZ = (cherrySlotTop + cherrySlotBot) / 2;
    const frontFlapInset = lockType === "cherry" ? cherryInset : Math.min(3.5, Math.max(0.8, T * 0.8));
    const frontLockTabW = Math.max(16, Math.min(46, (baseW - 2 * rollBridge) * 0.24));
    const frontLockTabDepth = lockType === "cherry" ? 0 : Math.max(5, Math.min(frontSlotDistFromBottom - 1.5, frontLockClear + T - 0.4));
    const frontSlotW = frontLockTabW + 2;
    const frontSlotH = Math.max(1.4, T + 0.5);
    const frontSlotCenterX = Math.max(
      frontLockTabW * 0.72,
      Math.min((baseW - 2 * rollBridge) * 0.25, baseHalfW - rollBridge - frontSlotW * 0.6 - 4)
    );
    const xBaseLeft = -baseHalfW;
    const xBaseRight = baseHalfW;
    const xLRoll1 = xBaseLeft - wallH;
    const xLRoll2 = xLRoll1 - rollBridge;
    const xLInnerEnd = xLRoll2 - innerSideH;
    const xLTab = xLInnerEnd - tabDepth;
    const xRRoll1 = xBaseRight + wallH;
    const xRRoll2 = xRRoll1 + rollBridge;
    const xRInnerEnd = xRRoll2 + innerSideH;
    const xRTab = xRInnerEnd + tabDepth;
    const totalW = Math.max(
      xRTab - xLTab,
      baseW + 2 * Math.max(dustW, earW),
      lockType === "cherry" ? (cherryHingeX + cherryLockW) * 2 : 0
    );
    const rawTop = -baseHalfD - wallH - lidDepth - frontFlapH - frontLockTabDepth;
    const rawBot = baseHalfD + wallH;
    const sheetMidY = (rawTop + rawBot) / 2;
    const yFrontLockEnd = rawTop - sheetMidY;
    const yFrontFlapEnd = -baseHalfD - wallH - lidDepth - frontFlapH - sheetMidY;
    const yLidEnd = -baseHalfD - wallH - lidDepth - sheetMidY;
    const yBackEnd = -baseHalfD - wallH - sheetMidY;
    const yBaseTop = -baseHalfD - sheetMidY;
    const yBaseBot = baseHalfD - sheetMidY;
    const yFrontEnd = rawBot - sheetMidY;
    const totalH = yFrontEnd - yFrontLockEnd;
    return {
      lockType,
      innerL,
      innerW,
      innerH,
      T,
      rollBridge,
      frontLockClear,
      baseW,
      baseD,
      baseHalfW,
      baseHalfD,
      wallH,
      innerSideH,
      dustW,
      dustInsetTop,
      wallTrimZ,
      innerWingTrimZ,
      slotW,
      slotLen,
      slotGapZ,
      slot1Z0,
      slot1Z1,
      slot2Z0,
      slot2Z1,
      slotOffsetFromEdge,
      tabDepth,
      lidDepth,
      earW,
      earShoulder,
      earTopDrop,
      frontSlotDistFromBottom,
      frontFlapH,
      frontFlapInset,
      frontLockTabW,
      frontLockTabDepth,
      frontSlotW,
      frontSlotH,
      frontSlotCenterX,
      cherryInset,
      cherryHingeX,
      cherryLockW,
      cherryTopClear,
      cherrySlotW,
      cherrySlotH,
      cherrySlotCenterZ,
      totalW,
      totalH,
      xLTab,
      xLInnerEnd,
      xLRoll2,
      xLRoll1,
      xBaseLeft,
      xBaseRight,
      xRRoll1,
      xRRoll2,
      xRInnerEnd,
      xRTab,
      yFrontLockEnd,
      yFrontFlapEnd,
      yLidEnd,
      yBackEnd,
      yBaseTop,
      yBaseBot,
      yFrontEnd
    };
  }
  function computeCherryWingShoulderR(m) {
    const yCherryTop = m.yLidEnd - m.cherryTopClear;
    const wingSpanH = Math.max(4, yCherryTop - m.yFrontFlapEnd);
    return Math.min(9.5, m.cherryLockW * 0.48, Math.max(2.5, wingSpanH * 0.36));
  }
  function computeGableMetrics(params) {
    var _a, _b, _c, _d;
    const innerL = params.length;
    const innerW = params.width;
    const innerH = params.height;
    const T = Math.max(0.25, params.boardThickness);
    const pMain = innerL + T;
    const pSide = innerW + T;
    const bodyH = innerH + T;
    const hasGlueFlaps = params.includeGlueFlaps !== false;
    const glueLap = hasGlueFlaps ? Math.max(10, Math.min(params.glueFlapLength || 15, innerW * 0.8, 36)) : 0;
    const glueTaper = hasGlueFlaps ? Math.min(6, glueLap * 0.35) : 0;
    const defaultRise = Math.round(Math.max(24, Math.min(innerW * 0.52, 65)));
    const gableRise = Math.max(
      18,
      Math.min((_a = params.gablePeakHeight) != null ? _a : defaultRise, Math.max(48, innerW * 1.1), 130)
    );
    const halfRun = Math.max(5, pSide / 2 - 0.15);
    const gableSlant = Math.hypot(halfRun, gableRise);
    const roofTiltRad = Math.atan2(halfRun, gableRise);
    const roofTaper = Math.min(Math.max(7, pMain * 0.115), pMain * 0.18, 28);
    const ridgeW = Math.max(24, pMain - 2 * roofTaper);
    const triSlant = Math.hypot(roofTaper, gableRise);
    const endTiltRad = Math.atan2(roofTaper, gableRise);
    const cosEnd = Math.max(0.25, Math.cos(endTiltRad));
    const defaultHandleH = Math.round(Math.max(36, Math.min(58, gableRise * 0.96, ridgeW * 0.42)));
    const handleH = Math.max(26, Math.min((_b = params.gableHandleHeight) != null ? _b : defaultHandleH, 90));
    const hornShoulderH = Math.min(handleH * 0.44, 28);
    const earStepOut = Math.min(
      Math.max(2.5, roofTaper - 2),
      Math.max(8.5, roofTaper * 0.62, pMain * 0.085)
    );
    const earTopDip = Math.max(4, Math.min(8.5, handleH * 0.14));
    const notchInset = Math.min(earStepOut * 0.65 + 3, ridgeW * 0.16);
    const triApexR = Math.min(7.5, Math.max(3.5, pSide * 0.068));
    const slotBotDist = Math.max(4, triSlant - 1.5);
    const slotTopDist = triSlant + Math.max(8, handleH - earTopDip * 0.7) / cosEnd;
    const triApexH = slotTopDist + Math.max(16, triApexR * 2.8);
    const triSlotW = Math.max(2, 2 * T + 1.4);
    const triSlotH = Math.max(12, slotTopDist - slotBotDist);
    const triSlotDistFromEaves = slotBotDist;
    const usableGripH = Math.max(14, handleH - earTopDip);
    const maxHandHoleW = Math.max(20, Math.round(ridgeW - 2 * Math.max(11, notchInset * 0.72)));
    const defaultHoleW = Math.round(Math.max(24, Math.min(maxHandHoleW, ridgeW * 0.68, 96)));
    const handHoleW = Math.max(18, Math.min((_c = params.gableHandleHoleWidth) != null ? _c : defaultHoleW, maxHandHoleW));
    const minTopStrap = Math.max(8, Math.min(11, usableGripH * 0.24));
    const minBotBridge = Math.max(5.5, Math.min(8, usableGripH * 0.16));
    const maxHandHoleH = Math.max(10, Math.floor(usableGripH - minTopStrap - minBotBridge));
    const defaultHoleH = Math.round(Math.max(10, Math.min(maxHandHoleH, usableGripH * 0.54, 28)));
    const handHoleH = Math.max(10, Math.min((_d = params.gableHandleHoleHeight) != null ? _d : defaultHoleH, maxHandHoleH));
    const handHoleR = handHoleH / 2;
    const extraGripH = Math.max(0, usableGripH - handHoleH);
    const handleTopStrap = Math.max(minTopStrap, extraGripH * 0.62);
    const handleBotBridge = Math.max(0, extraGripH - handleTopStrap);
    const handHoleCenterOffset = handleBotBridge + handHoleH / 2;
    const botNotchDepth = Math.min(14, Math.max(4, pSide * 0.08));
    const botMainH = Math.max(
      18,
      Math.min(pSide * 0.92, Math.max(pSide * 0.56 + botNotchDepth, pSide * 0.64))
    );
    const botSideH = Math.max(14, Math.min(pSide * 0.68, pMain * 0.48));
    const botNotchSpan = Math.min(pMain * 0.3, Math.max(16, botNotchDepth * 2.4));
    const botNotchApexOffsetFromRight = Math.min(pMain * 0.48, Math.max(botNotchSpan * 0.65, pMain * 0.32));
    const botSideChamfer = Math.min(pSide * 0.58, botSideH * 0.92);
    const totalW = glueLap + pMain + pSide + pMain + pSide;
    const x0 = -totalW / 2;
    const x1 = x0 + glueLap;
    const x2 = x1 + pMain;
    const x3 = x2 + pSide;
    const x4 = x3 + pMain;
    const x5 = x4 + pSide;
    const rawTop = -bodyH / 2 - Math.max(gableSlant + handleH, triApexH);
    const rawBot = bodyH / 2 + botMainH;
    const sheetMidY = (rawTop + rawBot) / 2;
    const yHandleTop = -bodyH / 2 - gableSlant - handleH - sheetMidY;
    const yHandleBar = yHandleTop + earTopDip;
    const yRidgeTop = yHandleTop + handleH;
    const yEavesTop = yRidgeTop + gableSlant;
    const yBotCrease = yEavesTop + bodyH;
    const yBotMainEdge = yBotCrease + botMainH;
    const yBotSideEdge = yBotCrease + botSideH;
    const totalH = Math.max(yBotMainEdge - yHandleTop, yBotMainEdge - (yEavesTop - triApexH));
    return {
      innerL,
      innerW,
      innerH,
      T,
      pMain,
      pSide,
      bodyH,
      glueLap,
      glueTaper,
      gableRise,
      halfRun,
      gableSlant,
      roofTiltRad,
      roofTaper,
      ridgeW,
      triSlant,
      triApexH,
      triApexR,
      endTiltRad,
      triSlotW,
      triSlotH,
      triSlotDistFromEaves,
      handleH,
      hornShoulderH,
      earStepOut,
      earTopDip,
      notchInset,
      handHoleW,
      handHoleH,
      handHoleR,
      handHoleCenterOffset,
      handleTopStrap,
      handleBotBridge,
      maxHandHoleW,
      maxHandHoleH,
      botMainH,
      botSideH,
      botNotchDepth,
      botNotchSpan,
      botNotchApexOffsetFromRight,
      botSideChamfer,
      totalW,
      totalH,
      x0,
      x1,
      x2,
      x3,
      x4,
      x5,
      yHandleTop,
      yHandleBar,
      yRidgeTop,
      yEavesTop,
      yBotCrease,
      yBotMainEdge,
      yBotSideEdge
    };
  }
  function computeGableHornRadii(m) {
    const legShoulder = Math.hypot(m.earStepOut, Math.max(1, m.handleH - m.hornShoulderH));
    const legTop = Math.hypot(m.earStepOut + m.notchInset, Math.max(1, m.yHandleBar - m.yHandleTop));
    const barHalf = Math.max(4, (m.ridgeW - 2 * m.notchInset) * 0.45);
    return {
      neckR: Math.min(5.2, m.hornShoulderH * 0.36, legShoulder * 0.28),
      tipR: Math.min(10, legShoulder * 0.4, legTop * 0.4),
      valleyR: Math.min(6, legTop * 0.32, barHalf * 0.45)
    };
  }
  function computeCylinderMetrics(params) {
    var _a;
    const T = Math.max(0.3, params.boardThickness || 2);
    const wT = params.includeWrap ? Math.max(0, params.wrapThickness || 0) : 0;
    const clear = Math.max(0.15, (_a = params.fitClearance) != null ? _a : 0.4);
    const diameter = Math.max(20, (params.length + params.width) / 2);
    const rIn = diameter / 2;
    const rBaseOut = rIn + T;
    const rLidIn = rBaseOut + wT + clear;
    const rLidOut = rLidIn + T;
    const bodyH = Math.max(20, params.height);
    const lidH = Math.max(15, Math.min(bodyH, params.lidHeight > 0 ? params.lidHeight : bodyH * 0.4));
    const circBase = 2 * Math.PI * (rIn + T * 0.5);
    const circLid = 2 * Math.PI * (rLidIn + T * 0.5);
    const glueLap = params.includeGlueFlaps !== false ? Math.max(8, Math.min(30, params.glueFlapLength || 16)) : 0;
    return {
      diameter,
      rIn,
      rBaseOut,
      rLidIn,
      rLidOut,
      T,
      wT,
      clear,
      bodyH,
      lidH,
      circBase,
      circLid,
      glueLap,
      baseSheetW: circBase + glueLap,
      lidSheetW: circLid + glueLap
    };
  }
  function computePillowMetrics(params) {
    var _a;
    const T = Math.max(0.2, Math.min(1.5, params.boardThickness || 0.4));
    const panelW = Math.max(30, params.width);
    const bodyL = Math.max(40, params.length);
    const depthH = Math.max(12, Math.min(panelW * 0.72, params.height || 30));
    const defaultSag = Math.max(8, Math.min(panelW * 0.34, depthH * 0.52));
    const minArcR = Math.round(panelW * 0.56);
    const maxArcR = Math.round(panelW * 3.5);
    const halfW = panelW / 2;
    let arcSag = defaultSag;
    let arcR = (halfW * halfW + defaultSag * defaultSag) / (2 * defaultSag);
    if (typeof params.pillowArcRadius === "number" && Number.isFinite(params.pillowArcRadius)) {
      const clampedR = Math.max(minArcR, Math.min(maxArcR, params.pillowArcRadius));
      const disc = Math.max(0, clampedR * clampedR - halfW * halfW);
      const rawSag = clampedR - Math.sqrt(disc);
      arcSag = Math.max(6, Math.min(panelW * 0.42, bodyL * 0.36, rawSag));
      arcR = (halfW * halfW + arcSag * arcSag) / (2 * arcSag);
    }
    const glueLap = params.includeGlueFlaps !== false ? Math.max(6, Math.min(24, params.glueFlapLength || 12)) : 0;
    const notchR = Math.max(0, Math.min(14, panelW * 0.14, arcSag * 0.72, (_a = params.thumbNotchRadius) != null ? _a : 9));
    return {
      bodyL,
      panelW,
      depthH,
      T,
      arcSag,
      arcR,
      minArcR,
      maxArcR,
      glueLap,
      notchR,
      totalBlankW: glueLap + panelW * 2,
      totalBlankH: bodyL + arcSag * 2
    };
  }
  function computePolygonMetrics(params) {
    const sides = params.polygonSides === 8 ? 8 : 6;
    const T = Math.max(0.2, Math.min(2.5, params.boardThickness || 0.45));
    const diameter = Math.max(36, (params.length + params.width) / 2);
    const circumR = diameter / 2;
    const apothem = circumR * Math.cos(Math.PI / sides);
    const faceW = 2 * circumR * Math.sin(Math.PI / sides);
    const bodyH = Math.max(20, params.height || 75);
    const glueLap = params.includeGlueFlaps !== false ? Math.max(7, Math.min(22, params.glueFlapLength || 12)) : 0;
    const tuckH = Math.max(10, Math.min(22, apothem * 0.34));
    const dustH = Math.max(8, Math.min(apothem * 0.55, faceW * 0.48));
    const centerIdx = Math.floor(sides / 2);
    return {
      sides,
      diameter,
      circumR,
      apothem,
      faceW,
      bodyH,
      T,
      glueLap,
      tuckH,
      dustH,
      centerIdx,
      totalStripW: glueLap + sides * faceW
    };
  }
  function computePizzaMetrics(params) {
    var _a;
    const variant = params.pizzaVariant === "self-locking" ? "self-locking" : "standard";
    const isSelfLock = variant === "self-locking";
    const T = Math.max(0.4, Math.min(5, params.boardThickness || 1.5));
    const L = Math.max(60, params.length || 260);
    const W = Math.max(60, params.width || 260);
    const H = Math.max(18, Math.min(120, params.height || 42));
    const rearH = H + T;
    const lidW = W + T;
    const wingW = Math.max(12, H - 1.5);
    const frontFlapH = Math.max(12, H - 1.5);
    const dustTabLen = Math.max(14, Math.min(H * 0.92, W * 0.32));
    const notchR = Math.max(0, Math.min(16, L * 0.1, H * 0.42, (_a = params.thumbNotchRadius) != null ? _a : 12));
    const ventHolesEnabled = params.pizzaVentHoles !== false;
    const ventR = Math.max(4, Math.min(13, rearH * 0.27, L * 0.045));
    const ventOffsetX = Math.max(ventR * 2.2, Math.min(L * 0.3, L * 0.24));
    const lockSlotW = Math.max(18, Math.min(54, L * 0.17));
    const lockSlotH = Math.max(3.5, Math.min(8, T * 2.5 + 1.5));
    const lockSlotOffsetX = Math.max(lockSlotW * 0.85, Math.min(L * 0.29, L * 0.24));
    const cornerChamfer = isSelfLock ? Math.max(14, Math.min(36, H * 0.78, L * 0.12)) : 0;
    const wingBumpR = Math.max(6, Math.min(14, wingW * 0.34));
    const rollBridge = isSelfLock ? Math.max(3.2, Math.min(8.5, T * 2.2 + 0.5)) : 0;
    const innerFrontH = isSelfLock ? Math.max(12, H - 1.5) : 0;
    const frontThumbR = isSelfLock ? Math.max(5.5, Math.min(13, H * 0.24, L * 0.045)) : 0;
    const frontTabH = isSelfLock ? Math.max(3.5, Math.min(7, lockSlotH * 0.8 + 1.8)) : 0;
    const lidTongueR = isSelfLock ? Math.max(4.5, Math.min(10, frontThumbR * 0.85)) : 0;
    const lidCornerR = isSelfLock ? Math.max(10, Math.min(24, frontFlapH * 0.45, H * 0.48)) : 0;
    return {
      variant,
      L,
      W,
      H,
      T,
      rearH,
      lidW,
      wingW,
      frontFlapH,
      dustTabLen,
      notchR,
      ventHolesEnabled,
      ventR,
      ventOffsetX,
      lockSlotW,
      lockSlotH,
      lockSlotOffsetX,
      cornerChamfer,
      wingBumpR,
      rollBridge,
      innerFrontH,
      frontThumbR,
      frontTabH,
      lidTongueR,
      lidCornerR,
      totalBlankW: L + H * 2,
      totalBlankH: frontFlapH + lidW + rearH + W + H + rollBridge + innerFrontH
    };
  }
  function getDefaultWindowPanel(style) {
    return style === "rte" || style === "ste" || style === "crashlock" || style === "rsc" || style === "bag" || style === "gable" ? "front" : "top";
  }
  function computePanelWindowCutout(params, panelW, panelH, marginMm = 5) {
    var _a, _b, _c, _d, _e;
    if (!params.windowEnabled) return null;
    const effMargin = Math.min(marginMm, panelW * 0.18, panelH * 0.18);
    const maxLen = Math.max(6, panelW - effMargin * 2);
    const maxWid = Math.max(6, panelH - effMargin * 2);
    const shape = params.windowShape === "circle" ? "circle" : "rect";
    const rawLen = Math.max(6, (_a = params.windowLength) != null ? _a : Math.min(75, maxLen * 0.6));
    const rawWid = Math.max(6, (_b = params.windowWidth) != null ? _b : Math.min(45, maxWid * 0.6));
    let length2 = Math.min(maxLen, rawLen);
    let width = Math.min(maxWid, rawWid);
    let r2 = 0;
    if (shape === "circle") {
      const dia = Math.max(6, Math.min(length2, width, maxLen, maxWid));
      length2 = dia;
      width = dia;
      r2 = dia / 2;
    }
    const maxOffX = Math.max(0, (panelW - length2) / 2 - effMargin);
    const maxOffY = Math.max(0, (panelH - width) / 2 - effMargin);
    const offsetX = Math.max(-maxOffX, Math.min(maxOffX, (_c = params.windowOffsetX) != null ? _c : 0));
    const offsetY = Math.max(-maxOffY, Math.min(maxOffY, (_d = params.windowOffsetY) != null ? _d : 0));
    const cornerRadius = shape === "rect" ? Math.min(3.5, length2 * 0.12, width * 0.12) : r2;
    return {
      shape,
      panel: (_e = params.windowPanel) != null ? _e : getDefaultWindowPanel(params.style),
      length: length2,
      width,
      offsetX,
      offsetY,
      r: r2,
      cornerRadius
    };
  }
  function formatDim(mm, unit, decimals) {
    if (unit === "in") {
      const val = mm / 25.4;
      return val.toFixed(decimals != null ? decimals : 3);
    }
    return mm.toFixed(decimals != null ? decimals : 2);
  }

  // src/engine/rigidBoxGenerator.ts
  var activeGizmoCollector = null;
  function addPreviewWindowEntity(entities, layer, params, panelCx, panelCy, panelW, panelH, rotate90 = false, showDimLabel = true) {
    const cutout = computePanelWindowCutout(params, panelW, panelH);
    if (!cutout) return;
    const cx = rotate90 ? panelCx + cutout.offsetY : panelCx + cutout.offsetX;
    const cy = rotate90 ? panelCy - cutout.offsetX : panelCy + cutout.offsetY;
    const unit = params.unit;
    if (activeGizmoCollector && layer === "CUT" && !rotate90) {
      const effMargin = Math.min(5, panelW * 0.18, panelH * 0.18);
      const maxLength = Math.max(6, panelW - effMargin * 2);
      const maxWidth = Math.max(6, panelH - effMargin * 2);
      const maxOffX = Math.max(0, (panelW - cutout.length) / 2 - effMargin);
      const maxOffY = Math.max(0, (panelH - cutout.width) / 2 - effMargin);
      activeGizmoCollector.window = {
        shape: cutout.shape,
        panelCx,
        panelCy,
        panelW,
        panelH,
        cx,
        cy,
        length: cutout.length,
        width: cutout.width,
        radius: cutout.r,
        maxLength,
        maxWidth,
        maxOffX,
        maxOffY,
        cornerRadius: cutout.cornerRadius
      };
    }
    if (cutout.shape === "circle") {
      entities.push({
        kind: "circle",
        layer,
        cx,
        cy,
        r: cutout.r
      });
      if (showDimLabel) {
        addText(
          entities,
          "DIMENSIONS",
          cx,
          cy + 1.2,
          `WIN \xD8${formatDim(cutout.r * 2, unit, 1)} ${unit}`,
          Math.max(2, Math.min(3.2, cutout.r * 0.24)),
          "center",
          rotate90 ? 90 : 0
        );
      }
    } else {
      const w = rotate90 ? cutout.width : cutout.length;
      const h = rotate90 ? cutout.length : cutout.width;
      const hw = w / 2;
      const hh = h / 2;
      addFilletedPolyline(
        entities,
        layer,
        [
          [cx - hw, cy - hh],
          [cx + hw, cy - hh],
          [cx + hw, cy + hh],
          [cx - hw, cy + hh]
        ],
        [cutout.cornerRadius, cutout.cornerRadius, cutout.cornerRadius, cutout.cornerRadius],
        true
      );
      if (showDimLabel) {
        addText(
          entities,
          "DIMENSIONS",
          cx,
          cy + 1.2,
          `WIN ${formatDim(cutout.length, unit, 1)} \xD7 ${formatDim(cutout.width, unit, 1)} ${unit}`,
          Math.max(2, Math.min(3.2, Math.min(cutout.length, cutout.width) * 0.16)),
          "center",
          rotate90 ? 90 : 0
        );
      }
    }
  }
  function addLine(entities, layer, x1, y1, x2, y2, isWrapCrease = false) {
    if (Math.hypot(x2 - x1, y2 - y1) < 1e-4) return;
    entities.push(
      isWrapCrease ? { kind: "line", layer, x1, y1, x2, y2, isWrapCrease: true } : { kind: "line", layer, x1, y1, x2, y2 }
    );
  }
  function addRect(entities, layer, x, y, w, h, isWrapCrease = false) {
    addLine(entities, layer, x, y, x + w, y, isWrapCrease);
    addLine(entities, layer, x + w, y, x + w, y + h, isWrapCrease);
    addLine(entities, layer, x + w, y + h, x, y + h, isWrapCrease);
    addLine(entities, layer, x, y + h, x, y, isWrapCrease);
  }
  function addPolyline(entities, layer, pts, closed = false) {
    for (let i2 = 0; i2 < pts.length - 1; i2++) {
      addLine(entities, layer, pts[i2][0], pts[i2][1], pts[i2 + 1][0], pts[i2 + 1][1]);
    }
    if (closed && pts.length > 2) {
      addLine(entities, layer, pts[pts.length - 1][0], pts[pts.length - 1][1], pts[0][0], pts[0][1]);
    }
  }
  function addFilletedPolyline(entities, layer, pts, radii, closed = false) {
    const n2 = pts.length;
    if (n2 < 2) return;
    const corners = pts.map((p2, i2) => {
      var _a;
      const r2 = (_a = radii[i2]) != null ? _a : 0;
      if (r2 <= 0.05 || !closed && (i2 === 0 || i2 === n2 - 1)) {
        return { t1: p2, t2: p2 };
      }
      const prev = pts[(i2 - 1 + n2) % n2];
      const next = pts[(i2 + 1) % n2];
      const v1x = prev[0] - p2[0];
      const v1y = prev[1] - p2[1];
      const v2x = next[0] - p2[0];
      const v2y = next[1] - p2[1];
      const l1 = Math.hypot(v1x, v1y);
      const l2 = Math.hypot(v2x, v2y);
      if (l1 < 1e-4 || l2 < 1e-4) return { t1: p2, t2: p2 };
      const u1x = v1x / l1;
      const u1y = v1y / l1;
      const u2x = v2x / l2;
      const u2y = v2y / l2;
      const dot = Math.max(-1, Math.min(1, u1x * u2x + u1y * u2y));
      const theta = Math.acos(dot);
      if (theta < 0.02 || theta > Math.PI - 0.02) {
        return { t1: p2, t2: p2 };
      }
      const halfTan = Math.tan(theta / 2);
      const maxD = 0.45 * Math.min(l1, l2);
      const d2 = Math.min(maxD, r2 / halfTan);
      const rEff = d2 * halfTan;
      const t1 = [p2[0] + u1x * d2, p2[1] + u1y * d2];
      const t2 = [p2[0] + u2x * d2, p2[1] + u2y * d2];
      const bx = u1x + u2x;
      const by = u1y + u2y;
      const bLen = Math.hypot(bx, by) || 1;
      const distC = rEff / Math.sin(theta / 2);
      const cx = p2[0] + bx / bLen * distC;
      const cy = p2[1] + by / bLen * distC;
      const a1 = Math.atan2(t1[1] - cy, t1[0] - cx);
      let diff = Math.atan2(t2[1] - cy, t2[0] - cx) - a1;
      while (diff <= -Math.PI) diff += 2 * Math.PI;
      while (diff > Math.PI) diff -= 2 * Math.PI;
      return {
        t1,
        t2,
        arc: { cx, cy, r: rEff, startAngle: a1, endAngle: a1 + diff }
      };
    });
    const segCount = closed ? n2 : n2 - 1;
    for (let i2 = 0; i2 < segCount; i2++) {
      const cur = corners[i2];
      const nxt = corners[(i2 + 1) % n2];
      addLine(entities, layer, cur.t2[0], cur.t2[1], nxt.t1[0], nxt.t1[1]);
      if (nxt.arc && (closed || i2 + 1 < n2 - 1)) {
        entities.push(__spreadValues({ kind: "arc", layer }, nxt.arc));
      }
    }
  }
  function addRoundedRectCut(entities, cx, cy, w, h, r2) {
    const hw = w / 2;
    const hh = h / 2;
    const rr = Math.max(0.2, Math.min(r2, hw * 0.9, hh * 0.9));
    addFilletedPolyline(
      entities,
      "CUT",
      [
        [cx - hw, cy - hh],
        [cx + hw, cy - hh],
        [cx + hw, cy + hh],
        [cx - hw, cy + hh]
      ],
      [rr, rr, rr, rr],
      true
    );
  }
  function addText(entities, layer, x, y, text, size, align = "left", rotation = 0) {
    entities.push({ kind: "text", layer, x, y, text, size, align, rotation });
  }
  function addDim(entities, x1, y1, x2, y2, offset, label) {
    const dim = {
      kind: "dimension",
      layer: "DIMENSIONS",
      x1,
      y1,
      x2,
      y2,
      offset,
      label
    };
    entities.push(dim);
  }
  function buildRigidTray(opts) {
    var _a, _b;
    const {
      originX,
      originY,
      innerL,
      innerW,
      innerH,
      params,
      partCode,
      partTitle,
      flapOrientation = "east-west",
      thumbNotch,
      magnetPockets
    } = opts;
    const entities = [];
    const T = params.boardThickness;
    const unit = params.unit;
    const isVGroove = params.creaseMethod === "v-groove";
    const isEW = flapOrientation === "east-west";
    const vGrooveDepth = Math.max(0.2, T - params.vGrooveWeb);
    const halfAngleRad = params.vGrooveAngle / 2 * Math.PI / 180;
    const vGrooveKerf = isVGroove ? 2 * vGrooveDepth * Math.tan(halfAngleRad) : 0;
    const bendAllowance = Math.PI / 2 * params.kFactor * T;
    const doubleCreaseGap = T;
    const outerL = innerL + 2 * T;
    const outerW = innerW + 2 * T;
    const wallH = innerH + T;
    const floorSpanX = isVGroove ? outerL : innerL + bendAllowance;
    const floorSpanY = isVGroove ? outerW : innerW + bendAllowance;
    const creaseStep = isVGroove ? 0 : doubleCreaseGap;
    const wallExtend = isVGroove ? wallH : innerH + T - bendAllowance * 0.5;
    const cx = originX + wallExtend + creaseStep + floorSpanX / 2;
    const cy = originY + wallExtend + creaseStep + floorSpanY / 2;
    const fx0 = cx - floorSpanX / 2;
    const fx1 = cx + floorSpanX / 2;
    const fy0 = cy - floorSpanY / 2;
    const fy1 = cy + floorSpanY / 2;
    const ox0 = fx0 - creaseStep;
    const ox1 = fx1 + creaseStep;
    const oy0 = fy0 - creaseStep;
    const oy1 = fy1 + creaseStep;
    const bx0 = ox0 - wallExtend;
    const bx1 = ox1 + wallExtend;
    const by0 = oy0 - wallExtend;
    const by1 = oy1 + wallExtend;
    const flatBlankWidth = bx1 - bx0;
    const flatBlankHeight = by1 - by0;
    const hasGlueFlaps = params.includeGlueFlaps !== false;
    const receivingSpan = isEW ? innerL : innerW;
    const tabLen = hasGlueFlaps ? Math.max(4, Math.min(params.glueFlapLength, (receivingSpan - 2 * T - 2) * 0.45)) : 0;
    const tabSetback = T;
    const taper = hasGlueFlaps ? Math.min(4, wallExtend * 0.15, tabLen * 0.3) : 0;
    const tabTipR = hasGlueFlaps ? Math.min(4, Math.max(1.5, tabLen * 0.35)) : 0;
    const wallCornerR = Math.min(3.5, Math.max(1.5, wallExtend * 0.12));
    const notchR = thumbNotch ? Math.min(params.thumbNotchRadius, outerL * 0.25, wallExtend * 0.65) : 0;
    if (isVGroove) {
      const halfK = vGrooveKerf / 2;
      if (isEW) {
        addPolyline(entities, "CUT", [
          [fx0, fy0],
          [fx0, by0],
          [fx1, by0],
          [fx1, fy0]
        ]);
        if (thumbNotch && notchR > 1) {
          addPolyline(entities, "CUT", [
            [fx1, fy1],
            [fx1, by1],
            [cx + notchR, by1]
          ]);
          entities.push({
            kind: "arc",
            layer: "CUT",
            cx,
            cy: by1,
            r: notchR,
            startAngle: Math.PI,
            endAngle: 2 * Math.PI
          });
          addPolyline(entities, "CUT", [
            [cx - notchR, by1],
            [fx0, by1],
            [fx0, fy1]
          ]);
        } else {
          addPolyline(entities, "CUT", [
            [fx1, fy1],
            [fx1, by1],
            [fx0, by1],
            [fx0, fy1]
          ]);
        }
        if (hasGlueFlaps) {
          addFilletedPolyline(
            entities,
            "CUT",
            [
              [fx0, fy0],
              [fx0, fy0 + tabSetback],
              [fx0 - tabSetback, fy0 + tabSetback],
              [fx0 - tabSetback, fy0 + tabSetback - tabLen],
              [bx0 + taper, fy0 + tabSetback - tabLen],
              [bx0, fy0 + tabSetback],
              [bx0, fy1 - tabSetback],
              [bx0 + taper, fy1 - tabSetback + tabLen],
              [fx0 - tabSetback, fy1 - tabSetback + tabLen],
              [fx0 - tabSetback, fy1 - tabSetback],
              [fx0, fy1 - tabSetback],
              [fx0, fy1]
            ],
            [0, 0, 0, tabTipR, tabTipR, 0, 0, tabTipR, tabTipR, 0, 0, 0],
            false
          );
          addFilletedPolyline(
            entities,
            "CUT",
            [
              [fx1, fy0],
              [fx1, fy0 + tabSetback],
              [fx1 + tabSetback, fy0 + tabSetback],
              [fx1 + tabSetback, fy0 + tabSetback - tabLen],
              [bx1 - taper, fy0 + tabSetback - tabLen],
              [bx1, fy0 + tabSetback],
              [bx1, fy1 - tabSetback],
              [bx1 - taper, fy1 - tabSetback + tabLen],
              [fx1 + tabSetback, fy1 - tabSetback + tabLen],
              [fx1 + tabSetback, fy1 - tabSetback],
              [fx1, fy1 - tabSetback],
              [fx1, fy1]
            ],
            [0, 0, 0, tabTipR, tabTipR, 0, 0, tabTipR, tabTipR, 0, 0, 0],
            false
          );
        } else {
          addPolyline(entities, "CUT", [
            [fx0, fy0],
            [fx0, fy0 + tabSetback],
            [bx0, fy0 + tabSetback],
            [bx0, fy1 - tabSetback],
            [fx0, fy1 - tabSetback],
            [fx0, fy1]
          ]);
          addPolyline(entities, "CUT", [
            [fx1, fy0],
            [fx1, fy0 + tabSetback],
            [bx1, fy0 + tabSetback],
            [bx1, fy1 - tabSetback],
            [fx1, fy1 - tabSetback],
            [fx1, fy1]
          ]);
        }
        addLine(entities, "CREASE", fx0, fy0, fx1, fy0);
        addLine(entities, "V_GROOVE", fx0, fy0 - halfK, fx1, fy0 - halfK);
        addLine(entities, "V_GROOVE", fx0, fy0 + halfK, fx1, fy0 + halfK);
        addLine(entities, "CREASE", fx0, fy1, fx1, fy1);
        addLine(entities, "V_GROOVE", fx0, fy1 - halfK, fx1, fy1 - halfK);
        addLine(entities, "V_GROOVE", fx0, fy1 + halfK, fx1, fy1 + halfK);
        addLine(entities, "CREASE", fx0, fy0 + tabSetback, fx0, fy1 - tabSetback);
        addLine(entities, "V_GROOVE", fx0 - halfK, fy0 + tabSetback, fx0 - halfK, fy1 - tabSetback);
        addLine(entities, "V_GROOVE", fx0 + halfK, fy0 + tabSetback, fx0 + halfK, fy1 - tabSetback);
        addLine(entities, "CREASE", fx1, fy0 + tabSetback, fx1, fy1 - tabSetback);
        addLine(entities, "V_GROOVE", fx1 - halfK, fy0 + tabSetback, fx1 - halfK, fy1 - tabSetback);
        addLine(entities, "V_GROOVE", fx1 + halfK, fy0 + tabSetback, fx1 + halfK, fy1 - tabSetback);
        if (hasGlueFlaps) {
          const flapScores = [
            [bx0, fx0 - tabSetback, fy0 + tabSetback],
            [bx0, fx0 - tabSetback, fy1 - tabSetback],
            [fx1 + tabSetback, bx1, fy0 + tabSetback],
            [fx1 + tabSetback, bx1, fy1 - tabSetback]
          ];
          for (const [sx0, sx1, sy] of flapScores) {
            addLine(entities, "CREASE", sx0, sy, sx1, sy);
            addLine(entities, "V_GROOVE", sx0, sy - halfK, sx1, sy - halfK);
            addLine(entities, "V_GROOVE", sx0, sy + halfK, sx1, sy + halfK);
          }
        }
      } else {
        addPolyline(entities, "CUT", [
          [fx0, fy0],
          [bx0, fy0],
          [bx0, fy1],
          [fx0, fy1]
        ]);
        addPolyline(entities, "CUT", [
          [fx1, fy0],
          [bx1, fy0],
          [bx1, fy1],
          [fx1, fy1]
        ]);
        if (hasGlueFlaps) {
          addFilletedPolyline(
            entities,
            "CUT",
            [
              [fx0, fy0],
              [fx0 + tabSetback, fy0],
              [fx0 + tabSetback, fy0 - tabSetback],
              [fx0 + tabSetback - tabLen, fy0 - tabSetback],
              [fx0 + tabSetback - tabLen, by0 + taper],
              [fx0 + tabSetback, by0],
              [fx1 - tabSetback, by0],
              [fx1 - tabSetback + tabLen, by0 + taper],
              [fx1 - tabSetback + tabLen, fy0 - tabSetback],
              [fx1 - tabSetback, fy0 - tabSetback],
              [fx1 - tabSetback, fy0],
              [fx1, fy0]
            ],
            [0, 0, 0, tabTipR, tabTipR, 0, 0, tabTipR, tabTipR, 0, 0, 0],
            false
          );
        } else {
          addPolyline(entities, "CUT", [
            [fx0, fy0],
            [fx0 + tabSetback, fy0],
            [fx0 + tabSetback, by0],
            [fx1 - tabSetback, by0],
            [fx1 - tabSetback, fy0],
            [fx1, fy0]
          ]);
        }
        if (thumbNotch && notchR > 1) {
          if (hasGlueFlaps) {
            addFilletedPolyline(
              entities,
              "CUT",
              [
                [fx1, fy1],
                [fx1 - tabSetback, fy1],
                [fx1 - tabSetback, fy1 + tabSetback],
                [fx1 - tabSetback + tabLen, fy1 + tabSetback],
                [fx1 - tabSetback + tabLen, by1 - taper],
                [fx1 - tabSetback, by1],
                [cx + notchR, by1]
              ],
              [0, 0, 0, tabTipR, tabTipR, 0, 0],
              false
            );
            entities.push({
              kind: "arc",
              layer: "CUT",
              cx,
              cy: by1,
              r: notchR,
              startAngle: Math.PI,
              endAngle: 2 * Math.PI
            });
            addFilletedPolyline(
              entities,
              "CUT",
              [
                [cx - notchR, by1],
                [fx0 + tabSetback, by1],
                [fx0 + tabSetback - tabLen, by1 - taper],
                [fx0 + tabSetback - tabLen, fy1 + tabSetback],
                [fx0 + tabSetback, fy1 + tabSetback],
                [fx0 + tabSetback, fy1],
                [fx0, fy1]
              ],
              [0, 0, tabTipR, tabTipR, 0, 0, 0],
              false
            );
          } else {
            addPolyline(entities, "CUT", [
              [fx1, fy1],
              [fx1 - tabSetback, fy1],
              [fx1 - tabSetback, by1],
              [cx + notchR, by1]
            ]);
            entities.push({
              kind: "arc",
              layer: "CUT",
              cx,
              cy: by1,
              r: notchR,
              startAngle: Math.PI,
              endAngle: 2 * Math.PI
            });
            addPolyline(entities, "CUT", [
              [cx - notchR, by1],
              [fx0 + tabSetback, by1],
              [fx0 + tabSetback, fy1],
              [fx0, fy1]
            ]);
          }
        } else if (hasGlueFlaps) {
          addFilletedPolyline(
            entities,
            "CUT",
            [
              [fx1, fy1],
              [fx1 - tabSetback, fy1],
              [fx1 - tabSetback, fy1 + tabSetback],
              [fx1 - tabSetback + tabLen, fy1 + tabSetback],
              [fx1 - tabSetback + tabLen, by1 - taper],
              [fx1 - tabSetback, by1],
              [fx0 + tabSetback, by1],
              [fx0 + tabSetback - tabLen, by1 - taper],
              [fx0 + tabSetback - tabLen, fy1 + tabSetback],
              [fx0 + tabSetback, fy1 + tabSetback],
              [fx0 + tabSetback, fy1],
              [fx0, fy1]
            ],
            [0, 0, 0, tabTipR, tabTipR, 0, 0, tabTipR, tabTipR, 0, 0, 0],
            false
          );
        } else {
          addPolyline(entities, "CUT", [
            [fx1, fy1],
            [fx1 - tabSetback, fy1],
            [fx1 - tabSetback, by1],
            [fx0 + tabSetback, by1],
            [fx0 + tabSetback, fy1],
            [fx0, fy1]
          ]);
        }
        addLine(entities, "CREASE", fx0 + tabSetback, fy0, fx1 - tabSetback, fy0);
        addLine(entities, "V_GROOVE", fx0 + tabSetback, fy0 - halfK, fx1 - tabSetback, fy0 - halfK);
        addLine(entities, "V_GROOVE", fx0 + tabSetback, fy0 + halfK, fx1 - tabSetback, fy0 + halfK);
        addLine(entities, "CREASE", fx0 + tabSetback, fy1, fx1 - tabSetback, fy1);
        addLine(entities, "V_GROOVE", fx0 + tabSetback, fy1 - halfK, fx1 - tabSetback, fy1 - halfK);
        addLine(entities, "V_GROOVE", fx0 + tabSetback, fy1 + halfK, fx1 - tabSetback, fy1 + halfK);
        addLine(entities, "CREASE", fx0, fy0, fx0, fy1);
        addLine(entities, "V_GROOVE", fx0 - halfK, fy0, fx0 - halfK, fy1);
        addLine(entities, "V_GROOVE", fx0 + halfK, fy0, fx0 + halfK, fy1);
        addLine(entities, "CREASE", fx1, fy0, fx1, fy1);
        addLine(entities, "V_GROOVE", fx1 - halfK, fy0, fx1 - halfK, fy1);
        addLine(entities, "V_GROOVE", fx1 + halfK, fy0, fx1 + halfK, fy1);
        if (hasGlueFlaps) {
          const vFlapScores = [
            [fx0 + tabSetback, by0, fy0 - tabSetback],
            [fx1 - tabSetback, by0, fy0 - tabSetback],
            [fx0 + tabSetback, fy1 + tabSetback, by1],
            [fx1 - tabSetback, fy1 + tabSetback, by1]
          ];
          for (const [sx, sy0, sy1] of vFlapScores) {
            addLine(entities, "CREASE", sx, sy0, sx, sy1);
            addLine(entities, "V_GROOVE", sx - halfK, sy0, sx - halfK, sy1);
            addLine(entities, "V_GROOVE", sx + halfK, sy0, sx + halfK, sy1);
          }
        }
      }
    } else {
      if (isEW) {
        addFilletedPolyline(
          entities,
          "CUT",
          [
            [ox0, fy0],
            [ox0, by0],
            [ox1, by0],
            [ox1, fy0]
          ],
          [0, wallCornerR, wallCornerR, 0],
          false
        );
        if (thumbNotch && notchR > 1) {
          addFilletedPolyline(
            entities,
            "CUT",
            [
              [ox1, fy1],
              [ox1, by1],
              [cx + notchR, by1]
            ],
            [0, wallCornerR, 0],
            false
          );
          entities.push({
            kind: "arc",
            layer: "CUT",
            cx,
            cy: by1,
            r: notchR,
            startAngle: Math.PI,
            endAngle: 2 * Math.PI
          });
          addFilletedPolyline(
            entities,
            "CUT",
            [
              [cx - notchR, by1],
              [ox0, by1],
              [ox0, fy1]
            ],
            [0, wallCornerR, 0],
            false
          );
        } else {
          addFilletedPolyline(
            entities,
            "CUT",
            [
              [ox1, fy1],
              [ox1, by1],
              [ox0, by1],
              [ox0, fy1]
            ],
            [0, wallCornerR, wallCornerR, 0],
            false
          );
        }
        if (hasGlueFlaps) {
          addFilletedPolyline(
            entities,
            "CUT",
            [
              [ox0, fy0],
              [ox0 - tabSetback, fy0],
              [ox0 - tabSetback, fy0 - tabLen],
              [bx0 + taper, fy0 - tabLen],
              [bx0, fy0],
              [bx0, fy1],
              [bx0 + taper, fy1 + tabLen],
              [ox0 - tabSetback, fy1 + tabLen],
              [ox0 - tabSetback, fy1],
              [ox0, fy1]
            ],
            [0, 0, tabTipR, tabTipR, 0, 0, tabTipR, tabTipR, 0, 0],
            false
          );
          addFilletedPolyline(
            entities,
            "CUT",
            [
              [ox1, fy0],
              [ox1 + tabSetback, fy0],
              [ox1 + tabSetback, fy0 - tabLen],
              [bx1 - taper, fy0 - tabLen],
              [bx1, fy0],
              [bx1, fy1],
              [bx1 - taper, fy1 + tabLen],
              [ox1 + tabSetback, fy1 + tabLen],
              [ox1 + tabSetback, fy1],
              [ox1, fy1]
            ],
            [0, 0, tabTipR, tabTipR, 0, 0, tabTipR, tabTipR, 0, 0],
            false
          );
          addLine(entities, "CREASE", bx0, fy0, ox0 - tabSetback, fy0);
          addLine(entities, "CREASE", bx0, fy1, ox0 - tabSetback, fy1);
          addLine(entities, "CREASE", ox1 + tabSetback, fy0, bx1, fy0);
          addLine(entities, "CREASE", ox1 + tabSetback, fy1, bx1, fy1);
        } else {
          addFilletedPolyline(
            entities,
            "CUT",
            [
              [ox0, fy0],
              [bx0, fy0],
              [bx0, fy1],
              [ox0, fy1]
            ],
            [0, wallCornerR, wallCornerR, 0],
            false
          );
          addFilletedPolyline(
            entities,
            "CUT",
            [
              [ox1, fy0],
              [bx1, fy0],
              [bx1, fy1],
              [ox1, fy1]
            ],
            [0, wallCornerR, wallCornerR, 0],
            false
          );
        }
        addLine(entities, "CREASE", ox0, fy0, ox1, fy0);
        addLine(entities, "CREASE", ox0, oy0, ox1, oy0);
        addLine(entities, "CREASE", ox0, fy1, ox1, fy1);
        addLine(entities, "CREASE", ox0, oy1, ox1, oy1);
        addLine(entities, "CREASE", fx0, fy0, fx0, fy1);
        addLine(entities, "CREASE", ox0, fy0, ox0, fy1);
        addLine(entities, "CREASE", fx1, fy0, fx1, fy1);
        addLine(entities, "CREASE", ox1, fy0, ox1, fy1);
      } else {
        addFilletedPolyline(
          entities,
          "CUT",
          [
            [fx0, oy0],
            [bx0, oy0],
            [bx0, oy1],
            [fx0, oy1]
          ],
          [0, wallCornerR, wallCornerR, 0],
          false
        );
        addFilletedPolyline(
          entities,
          "CUT",
          [
            [fx1, oy0],
            [bx1, oy0],
            [bx1, oy1],
            [fx1, oy1]
          ],
          [0, wallCornerR, wallCornerR, 0],
          false
        );
        if (hasGlueFlaps) {
          addFilletedPolyline(
            entities,
            "CUT",
            [
              [fx0, oy0],
              [fx0, oy0 - tabSetback],
              [fx0 - tabLen, oy0 - tabSetback],
              [fx0 - tabLen, by0 + taper],
              [fx0, by0],
              [fx1, by0],
              [fx1 + tabLen, by0 + taper],
              [fx1 + tabLen, oy0 - tabSetback],
              [fx1, oy0 - tabSetback],
              [fx1, oy0]
            ],
            [0, 0, tabTipR, tabTipR, 0, 0, tabTipR, tabTipR, 0, 0],
            false
          );
        } else {
          addFilletedPolyline(
            entities,
            "CUT",
            [
              [fx0, oy0],
              [fx0, by0],
              [fx1, by0],
              [fx1, oy0]
            ],
            [0, wallCornerR, wallCornerR, 0],
            false
          );
        }
        if (thumbNotch && notchR > 1) {
          if (hasGlueFlaps) {
            addFilletedPolyline(
              entities,
              "CUT",
              [
                [fx1, oy1],
                [fx1, oy1 + tabSetback],
                [fx1 + tabLen, oy1 + tabSetback],
                [fx1 + tabLen, by1 - taper],
                [fx1, by1],
                [cx + notchR, by1]
              ],
              [0, 0, tabTipR, tabTipR, 0, 0],
              false
            );
            entities.push({
              kind: "arc",
              layer: "CUT",
              cx,
              cy: by1,
              r: notchR,
              startAngle: Math.PI,
              endAngle: 2 * Math.PI
            });
            addFilletedPolyline(
              entities,
              "CUT",
              [
                [cx - notchR, by1],
                [fx0, by1],
                [fx0 - tabLen, by1 - taper],
                [fx0 - tabLen, oy1 + tabSetback],
                [fx0, oy1 + tabSetback],
                [fx0, oy1]
              ],
              [0, 0, tabTipR, tabTipR, 0, 0],
              false
            );
          } else {
            addFilletedPolyline(
              entities,
              "CUT",
              [
                [fx1, oy1],
                [fx1, by1],
                [cx + notchR, by1]
              ],
              [0, wallCornerR, 0],
              false
            );
            entities.push({
              kind: "arc",
              layer: "CUT",
              cx,
              cy: by1,
              r: notchR,
              startAngle: Math.PI,
              endAngle: 2 * Math.PI
            });
            addFilletedPolyline(
              entities,
              "CUT",
              [
                [cx - notchR, by1],
                [fx0, by1],
                [fx0, oy1]
              ],
              [0, wallCornerR, 0],
              false
            );
          }
        } else if (hasGlueFlaps) {
          addFilletedPolyline(
            entities,
            "CUT",
            [
              [fx1, oy1],
              [fx1, oy1 + tabSetback],
              [fx1 + tabLen, oy1 + tabSetback],
              [fx1 + tabLen, by1 - taper],
              [fx1, by1],
              [fx0, by1],
              [fx0 - tabLen, by1 - taper],
              [fx0 - tabLen, oy1 + tabSetback],
              [fx0, oy1 + tabSetback],
              [fx0, oy1]
            ],
            [0, 0, tabTipR, tabTipR, 0, 0, tabTipR, tabTipR, 0, 0],
            false
          );
        } else {
          addFilletedPolyline(
            entities,
            "CUT",
            [
              [fx1, oy1],
              [fx1, by1],
              [fx0, by1],
              [fx0, oy1]
            ],
            [0, wallCornerR, wallCornerR, 0],
            false
          );
        }
        if (hasGlueFlaps) {
          addLine(entities, "CREASE", fx0, by0, fx0, oy0 - tabSetback);
          addLine(entities, "CREASE", fx1, by0, fx1, oy0 - tabSetback);
          addLine(entities, "CREASE", fx0, oy1 + tabSetback, fx0, by1);
          addLine(entities, "CREASE", fx1, oy1 + tabSetback, fx1, by1);
        }
        addLine(entities, "CREASE", fx0, fy0, fx1, fy0);
        addLine(entities, "CREASE", fx0, oy0, fx1, oy0);
        addLine(entities, "CREASE", fx0, fy1, fx1, fy1);
        addLine(entities, "CREASE", fx0, oy1, fx1, oy1);
        addLine(entities, "CREASE", fx0, oy0, fx0, oy1);
        addLine(entities, "CREASE", ox0, oy0, ox0, oy1);
        addLine(entities, "CREASE", fx1, oy0, fx1, oy1);
        addLine(entities, "CREASE", ox1, oy0, ox1, oy1);
      }
    }
    if (magnetPockets) {
      const mRadius = 5;
      const mY = by1 - Math.min(12, wallExtend * 0.35);
      const mOffset = Math.min(28, outerL * 0.22);
      entities.push({ kind: "circle", layer: "CUT", cx: cx - outerL / 2 + mOffset, cy: mY, r: mRadius });
      entities.push({ kind: "circle", layer: "CUT", cx: cx + outerL / 2 - mOffset, cy: mY, r: mRadius });
    }
    const isRigidLid = partCode === "LID-01" && (params.style === "telescoping" || params.style === "shoulder");
    if (isRigidLid && params.windowEnabled) {
      const activePanel = (_a = params.windowPanel) != null ? _a : getDefaultWindowPanel(params.style);
      if (activePanel === "top") {
        addPreviewWindowEntity(entities, "CUT", params, cx, cy, outerL, outerW, false, true);
      } else {
        addPreviewWindowEntity(
          entities,
          "CUT",
          params,
          cx,
          (oy1 + by1) / 2,
          outerL,
          wallH,
          false,
          true
        );
      }
    }
    addText(entities, "DIMENSIONS", cx, cy - 5, `${partCode} \xB7 ${partTitle}`, 4.5, "center");
    addText(
      entities,
      "DIMENSIONS",
      cx,
      cy + 2,
      `INNER ${formatDim(innerL, unit, 1)} \xD7 ${formatDim(innerW, unit, 1)} \xD7 ${formatDim(innerH, unit, 1)} ${unit}`,
      3.2,
      "center"
    );
    addText(
      entities,
      "DIMENSIONS",
      cx,
      cy + 7.5,
      isVGroove ? `V-GROOVE ${params.vGrooveAngle}\xB0 \xB7 KERF ${formatDim(vGrooveKerf, unit, 2)} ${unit} \xB7 T=${formatDim(T, unit, 2)}${unit}` : `2X CREASE GAP \u0394=${formatDim(doubleCreaseGap, unit, 2)} ${unit} \xB7 K=${params.kFactor.toFixed(2)}`,
      2.7,
      "center"
    );
    addDim(entities, bx0, by0, bx1, by0, -14, `BLANK W: ${formatDim(flatBlankWidth, unit, 1)} ${unit}`);
    addDim(entities, bx1, by0, bx1, by1, 14, `BLANK H: ${formatDim(flatBlankHeight, unit, 1)} ${unit}`);
    addDim(entities, fx0, by0, fx1, by0, -6, `FLOOR: ${formatDim(floorSpanX, unit, 1)} ${unit}`);
    addDim(entities, bx0, fy0, fx0, fy0, -5, `WALL: ${formatDim(wallExtend, unit, 1)} ${unit}`);
    if (activeGizmoCollector && activeGizmoCollector.dimensions.length === 0 && (partCode === "BASE-01" || partCode === "TRAY-01" || partCode === "DRAWER-01")) {
      activeGizmoCollector.dimensions.push(
        {
          id: "length",
          label: "L",
          axis: "x",
          x1: fx0,
          y1: cy,
          x2: fx1,
          y2: cy,
          offset: 0,
          sign: 1,
          scale: 2,
          min: 30,
          max: 600
        },
        {
          id: "width",
          label: "W",
          axis: "y",
          x1: cx,
          y1: fy0,
          x2: cx,
          y2: fy1,
          offset: 0,
          sign: 1,
          scale: 2,
          min: 30,
          max: 600
        },
        {
          id: "height",
          label: "H",
          axis: "x",
          x1: fx0,
          y1: cy,
          x2: bx0,
          y2: cy,
          offset: 0,
          sign: -1,
          scale: 1,
          min: 12,
          max: 350
        }
      );
    }
    let maxY = by1;
    let minX = bx0;
    let maxX = bx1;
    let wrapSheetWidth;
    let wrapSheetHeight;
    let wrapPlacement;
    if (params.includeWrap) {
      const turnIn = params.wrapTurnIn;
      const wT = params.wrapThickness;
      const wrapWing = wallH + T + turnIn + wT;
      const wingEar = Math.min(18, Math.max(10, turnIn));
      const miterTrim = T * 1.2 + 1.5;
      const wGap = 28;
      const wCenterX = cx;
      const wCenterY = by1 + wGap + wrapWing + outerW / 2;
      const wfX0 = wCenterX - outerL / 2;
      const wfX1 = wCenterX + outerL / 2;
      const wfY0 = wCenterY - outerW / 2;
      const wfY1 = wCenterY + outerW / 2;
      const wbX0 = wfX0 - wrapWing;
      const wbX1 = wfX1 + wrapWing;
      const wbY0 = wfY0 - wrapWing;
      const wbY1 = wfY1 + wrapWing;
      wrapSheetWidth = wbX1 - wbX0;
      wrapSheetHeight = wbY1 - wbY0;
      const wPts = [
        // North flap
        [wfX0 + miterTrim, wbY0],
        [wfX1 - miterTrim, wbY0],
        [wfX1, wfY0 - T],
        // East corner ear + East flap
        [wfX1 + miterTrim, wfY0 - wingEar],
        [wbX1, wfY0 - wingEar + 4],
        [wbX1, wfY1 + wingEar - 4],
        [wfX1 + miterTrim, wfY1 + wingEar],
        [wfX1, wfY1 + T],
        // South flap
        [wfX1 - miterTrim, wbY1],
        [wfX0 + miterTrim, wbY1],
        [wfX0, wfY1 + T],
        // West corner ear + West flap
        [wfX0 - miterTrim, wfY1 + wingEar],
        [wbX0, wfY1 + wingEar - 4],
        [wbX0, wfY0 - wingEar + 4],
        [wfX0 - miterTrim, wfY0 - wingEar],
        [wfX0, wfY0 - T],
        [wfX0 + miterTrim, wbY0]
      ];
      addPolyline(entities, "WRAP_CUT", wPts, false);
      addRect(entities, "CREASE", wfX0, wfY0, outerL, outerW, true);
      addLine(entities, "CREASE", wfX0, wfY0 - wallH, wfX1, wfY0 - wallH, true);
      addLine(entities, "CREASE", wfX0, wfY1 + wallH, wfX1, wfY1 + wallH, true);
      addLine(entities, "CREASE", wfX0 - wallH, wfY0, wfX0 - wallH, wfY1, true);
      addLine(entities, "CREASE", wfX1 + wallH, wfY0, wfX1 + wallH, wfY1, true);
      addLine(entities, "CREASE", wfX0 + miterTrim, wbY0 + turnIn, wfX1 - miterTrim, wbY0 + turnIn, true);
      addLine(entities, "CREASE", wfX0 + miterTrim, wbY1 - turnIn, wfX1 - miterTrim, wbY1 - turnIn, true);
      addLine(entities, "CREASE", wbX0 + turnIn, wfY0, wbX0 + turnIn, wfY1, true);
      addLine(entities, "CREASE", wbX1 - turnIn, wfY0, wbX1 - turnIn, wfY1, true);
      if (params.bleed > 0) {
        const b = params.bleed;
        addRect(entities, "BLEED", wbX0 - b, wbY0 - b, wrapSheetWidth + 2 * b, wrapSheetHeight + 2 * b);
      }
      if (isRigidLid && params.windowEnabled) {
        const activePanel = (_b = params.windowPanel) != null ? _b : getDefaultWindowPanel(params.style);
        if (activePanel === "top") {
          addPreviewWindowEntity(entities, "WRAP_CUT", params, wCenterX, wCenterY, outerL, outerW, false, false);
        } else {
          addPreviewWindowEntity(
            entities,
            "WRAP_CUT",
            params,
            wCenterX,
            wfY1 + wallH / 2,
            outerL,
            wallH,
            false,
            false
          );
        }
      }
      addDim(entities, wbX0, wbY1, wbX1, wbY1, 14, `WRAP W: ${formatDim(wrapSheetWidth, unit, 1)} ${unit}`);
      addDim(entities, wbX1, wbY0, wbX1, wbY1, 14, `WRAP H: ${formatDim(wrapSheetHeight, unit, 1)} ${unit}`);
      if (opts.wrapTarget) {
        wrapPlacement = {
          targetId: opts.wrapTarget,
          centerX: wCenterX,
          centerY: wCenterY,
          width: wrapSheetWidth,
          height: wrapSheetHeight,
          outline: wPts.slice(0, -1)
        };
      }
      maxY = wbY1 + params.bleed;
      minX = Math.min(minX, wbX0 - params.bleed);
      maxX = Math.max(maxX, wbX1 + params.bleed);
    }
    const { cutLengthMm, creaseLengthMm } = measureLengths(entities);
    const summary = {
      id: partCode,
      code: partCode,
      name: partTitle,
      innerDimensions: { l: innerL, w: innerW, h: innerH },
      outerDimensions: { l: outerL, w: outerW, h: wallH },
      flatBlankWidth,
      flatBlankHeight,
      wrapSheetWidth,
      wrapSheetHeight,
      creaseOffset: isVGroove ? vGrooveKerf / 2 : doubleCreaseGap,
      vGrooveKerf,
      cutLengthMm,
      creaseLengthMm,
      areaSqM: flatBlankWidth * flatBlankHeight / 1e6,
      notes: isVGroove ? `90\xB0 V-Groove milled ${formatDim(vGrooveDepth, unit, 2)}${unit} deep (${formatDim(params.vGrooveWeb, unit, 2)}${unit} web)` : `Double-crease gap ${formatDim(doubleCreaseGap, unit, 2)}${unit} with ${formatDim(T, unit, 2)}${unit} tab setback`
    };
    return {
      entities,
      summary,
      bounds: { minX, minY: by0, maxX, maxY },
      wrapPlacement
    };
  }
  function buildMagneticOuterCase(originX, originY, trayOuterL, trayOuterW, trayOuterH, params) {
    var _a;
    const entities = [];
    const T = params.boardThickness;
    const unit = params.unit;
    const wT = params.wrapThickness;
    const turnIn = params.wrapTurnIn;
    const clear = params.fitClearance;
    const lipOverhang = Math.max(4, T + 2 * wT + clear + 1.2);
    const coverL = trayOuterL + 2 * lipOverhang;
    const coverW = trayOuterW + lipOverhang;
    const spineW = trayOuterH + 2 * T + 2 * wT + clear;
    const flapW = Math.max(25, params.magneticFlap);
    const hingeGutter = 2 * T + 0.6;
    const totalCaseBoardH = coverW + hingeGutter + spineW + hingeGutter + coverW + hingeGutter + flapW;
    const totalWrapW = coverL + 2 * turnIn;
    const totalWrapH = totalCaseBoardH + 2 * turnIn;
    const wrapX0 = originX;
    const wrapY0 = originY;
    const boardX0 = wrapX0 + turnIn;
    const boardX1 = boardX0 + coverL;
    const cx = (boardX0 + boardX1) / 2;
    const backY0 = wrapY0 + turnIn;
    const backY1 = backY0 + coverW;
    const spineY0 = backY1 + hingeGutter;
    const spineY1 = spineY0 + spineW;
    const frontY0 = spineY1 + hingeGutter;
    const frontY1 = frontY0 + coverW;
    const flapY0 = frontY1 + hingeGutter;
    const flapY1 = flapY0 + flapW;
    addRect(entities, "CUT", boardX0, backY0, coverL, coverW);
    addRect(entities, "CUT", boardX0, spineY0, coverL, spineW);
    addRect(entities, "CUT", boardX0, frontY0, coverL, coverW);
    addRect(entities, "CUT", boardX0, flapY0, coverL, flapW);
    const mRadius = 5;
    const mOffset = Math.min(28, trayOuterL * 0.22);
    const mY = flapY0 + flapW * 0.55;
    entities.push({ kind: "circle", layer: "CUT", cx: cx - trayOuterL / 2 + mOffset, cy: mY, r: mRadius });
    entities.push({ kind: "circle", layer: "CUT", cx: cx + trayOuterL / 2 - mOffset, cy: mY, r: mRadius });
    if (params.windowEnabled) {
      const activePanel = (_a = params.windowPanel) != null ? _a : getDefaultWindowPanel(params.style);
      if (activePanel === "top") {
        addPreviewWindowEntity(entities, "CUT", params, cx, (frontY0 + frontY1) / 2, coverL, coverW, false, true);
      } else {
        addPreviewWindowEntity(entities, "CUT", params, cx, (spineY0 + spineY1) / 2, coverL, spineW, false, true);
      }
    }
    addLine(entities, "CREASE", wrapX0, backY1 + hingeGutter / 2, wrapX0 + totalWrapW, backY1 + hingeGutter / 2, true);
    addLine(entities, "CREASE", wrapX0, spineY1 + hingeGutter / 2, wrapX0 + totalWrapW, spineY1 + hingeGutter / 2, true);
    addLine(entities, "CREASE", wrapX0, frontY1 + hingeGutter / 2, wrapX0 + totalWrapW, frontY1 + hingeGutter / 2, true);
    const cTrim = 4;
    const wrapOutline = [
      [wrapX0 + cTrim, wrapY0],
      [wrapX0 + totalWrapW - cTrim, wrapY0],
      [wrapX0 + totalWrapW, wrapY0 + cTrim],
      [wrapX0 + totalWrapW, wrapY0 + totalWrapH - cTrim],
      [wrapX0 + totalWrapW - cTrim, wrapY0 + totalWrapH],
      [wrapX0 + cTrim, wrapY0 + totalWrapH],
      [wrapX0, wrapY0 + totalWrapH - cTrim],
      [wrapX0, wrapY0 + cTrim]
    ];
    addPolyline(entities, "WRAP_CUT", wrapOutline, true);
    if (params.bleed > 0) {
      const b = params.bleed;
      addRect(entities, "BLEED", wrapX0 - b, wrapY0 - b, totalWrapW + 2 * b, totalWrapH + 2 * b);
    }
    addDim(entities, boardX0, wrapY0, boardX1, wrapY0, -10, `CASE BOARD W: ${formatDim(coverL, unit, 1)} ${unit}`);
    addDim(entities, wrapX0, wrapY0, wrapX0 + totalWrapW, wrapY0, -20, `CASE WRAP W: ${formatDim(totalWrapW, unit, 1)} ${unit}`);
    addDim(entities, wrapX0 + totalWrapW, wrapY0, wrapX0 + totalWrapW, wrapY0 + totalWrapH, 14, `CASE WRAP H: ${formatDim(totalWrapH, unit, 1)} ${unit}`);
    const { cutLengthMm, creaseLengthMm } = measureLengths(entities);
    return {
      entities,
      bounds: {
        minX: wrapX0 - params.bleed,
        minY: wrapY0 - params.bleed,
        maxX: wrapX0 + totalWrapW + params.bleed,
        maxY: wrapY0 + totalWrapH + params.bleed
      },
      wrapPlacement: {
        targetId: "case",
        centerX: wrapX0 + totalWrapW / 2,
        centerY: wrapY0 + totalWrapH / 2,
        width: totalWrapW,
        height: totalWrapH,
        outline: wrapOutline
      },
      summary: {
        id: "CASE-01",
        code: "CASE-01",
        name: "Magnetic Book Case & Spine",
        innerDimensions: { l: trayOuterL, w: trayOuterW, h: trayOuterH },
        outerDimensions: { l: coverL, w: coverW, h: spineW },
        flatBlankWidth: coverL,
        flatBlankHeight: totalCaseBoardH,
        wrapSheetWidth: totalWrapW,
        wrapSheetHeight: totalWrapH,
        creaseOffset: hingeGutter,
        vGrooveKerf: 0,
        cutLengthMm,
        creaseLengthMm,
        areaSqM: totalWrapW * totalWrapH / 1e6,
        notes: `4-board layout with ${formatDim(hingeGutter, unit, 2)}${unit} hinge gutters (2T + 0.6mm) & \xD810mm magnet recesses`
      }
    };
  }
  function buildDrawerSleeve(originX, originY, _trayOuterL, _trayOuterW, _trayOuterH, params) {
    var _a, _b;
    const entities = [];
    const T = params.boardThickness;
    const unit = params.unit;
    const clear = params.fitClearance;
    const isVGroove = params.creaseMethod === "v-groove";
    const vGrooveDepth = Math.max(0.2, T - params.vGrooveWeb);
    const halfAngleRad = params.vGrooveAngle / 2 * Math.PI / 180;
    const vGrooveKerf = isVGroove ? 2 * vGrooveDepth * Math.tan(halfAngleRad) : 0;
    const bendAllowance = Math.PI / 2 * params.kFactor * T;
    const dm = computeDrawerMetrics(params);
    const { sleeveInnerL, sleeveInnerH, sleeveLength, panelTopOuter, panelSideOuter } = dm;
    const pW1 = isVGroove ? panelTopOuter : sleeveInnerL + bendAllowance;
    const pW2 = isVGroove ? panelSideOuter : sleeveInnerH + bendAllowance;
    const gap = isVGroove ? 0 : T;
    const hasGlueFlaps = params.includeGlueFlaps !== false;
    const glueLap = hasGlueFlaps ? Math.max(4, params.glueFlapLength) : 0;
    const x0 = originX;
    const x1 = x0 + pW1;
    const x2 = x1 + gap + pW2;
    const x3 = x2 + gap + pW1;
    const x4 = x3 + gap + pW2;
    const x5 = x4 + glueLap;
    const y0 = originY;
    const y1 = y0 + sleeveLength;
    if (hasGlueFlaps) {
      addFilletedPolyline(
        entities,
        "CUT",
        [
          [x0, y0],
          [x4, y0],
          [x5, y0 + 5],
          [x5, y1 - 5],
          [x4, y1],
          [x0, y1]
        ],
        [0, 0, 3, 3, 0, 0],
        true
      );
    } else {
      addRect(entities, "CUT", x0, y0, x4 - x0, y1 - y0);
    }
    const notchR = Math.min(params.thumbNotchRadius, panelTopOuter * 0.22);
    if (notchR > 1) {
      const nCx = (x0 + x1) / 2;
      entities.push({
        kind: "arc",
        layer: "CUT",
        cx: nCx,
        cy: y1,
        r: notchR,
        startAngle: Math.PI,
        endAngle: 2 * Math.PI
      });
    }
    const foldXs = isVGroove ? hasGlueFlaps ? [x1, x1 + pW2, x1 + pW2 + pW1, x4] : [x1, x1 + pW2, x1 + pW2 + pW1] : hasGlueFlaps ? [x1, x1 + gap, x2, x2 + gap, x3, x3 + gap, x4] : [x1, x1 + gap, x2, x2 + gap, x3, x3 + gap];
    for (const fx of foldXs) {
      addLine(entities, "CREASE", fx, y0, fx, y1);
      if (isVGroove) {
        addLine(entities, "V_GROOVE", fx - vGrooveKerf / 2, y0, fx - vGrooveKerf / 2, y1);
        addLine(entities, "V_GROOVE", fx + vGrooveKerf / 2, y0, fx + vGrooveKerf / 2, y1);
      }
    }
    addText(entities, "DIMENSIONS", (x0 + x1) / 2, (y0 + y1) / 2, "SLEEVE TOP", 3.4, "center");
    addText(entities, "DIMENSIONS", (x1 + gap + x2) / 2, (y0 + y1) / 2, "SIDE", 2.8, "center", 90);
    addText(entities, "DIMENSIONS", (x2 + gap + x3) / 2, (y0 + y1) / 2, "SLEEVE BASE", 3.4, "center");
    addText(entities, "DIMENSIONS", (x3 + gap + x4) / 2, (y0 + y1) / 2, "SIDE", 2.8, "center", 90);
    if (params.windowEnabled) {
      const activePanel = (_a = params.windowPanel) != null ? _a : getDefaultWindowPanel(params.style);
      if (activePanel === "top") {
        addPreviewWindowEntity(
          entities,
          "CUT",
          params,
          (x0 + x1) / 2,
          (y0 + y1) / 2,
          panelTopOuter,
          sleeveLength,
          false,
          true
        );
      } else {
        addPreviewWindowEntity(
          entities,
          "CUT",
          params,
          (x1 + gap + x2) / 2,
          (y0 + y1) / 2,
          panelSideOuter,
          sleeveLength,
          false,
          true
        );
      }
    }
    addDim(entities, x0, y0, x5, y0, -12, `SLEEVE BLANK W: ${formatDim(x5 - x0, unit, 1)} ${unit}`);
    addDim(entities, x5, y0, x5, y1, 12, `SLEEVE L: ${formatDim(sleeveLength, unit, 1)} ${unit}`);
    let minX = x0;
    let maxX = x5;
    let maxY = y1;
    let wrapSheetWidth;
    let wrapSheetHeight;
    let wrapPlacement;
    if (params.includeWrap) {
      const turnIn = params.wrapTurnIn;
      const coreW = 2 * panelTopOuter + 2 * panelSideOuter;
      wrapSheetWidth = coreW + 2 * turnIn;
      wrapSheetHeight = sleeveLength + 2 * turnIn;
      const wGap = 28;
      const wCenterX = (x0 + x4) / 2;
      const wCenterY = y1 + wGap + wrapSheetHeight / 2;
      const wx0 = wCenterX - wrapSheetWidth / 2;
      const wx1 = wCenterX + wrapSheetWidth / 2;
      const wy0 = wCenterY - wrapSheetHeight / 2;
      const wy1 = wCenterY + wrapSheetHeight / 2;
      const cx0 = wCenterX - coreW / 2;
      const cx1 = cx0 + panelTopOuter;
      const cx2 = cx1 + panelSideOuter;
      const cx3 = cx2 + panelTopOuter;
      const cx4 = cx3 + panelSideOuter;
      const cy0 = wCenterY - sleeveLength / 2;
      const cy1 = wCenterY + sleeveLength / 2;
      const wOutline = [
        [wx0, wy0],
        [wx1, wy0],
        [wx1, wy1],
        [wx0, wy1]
      ];
      addPolyline(entities, "WRAP_CUT", wOutline, true);
      addLine(entities, "CREASE", cx0, cy0, cx4, cy0, true);
      addLine(entities, "CREASE", cx0, cy1, cx4, cy1, true);
      for (const cxPos of [cx0, cx1, cx2, cx3, cx4]) {
        addLine(entities, "CREASE", cxPos, cy0, cxPos, cy1, true);
      }
      if (params.bleed > 0) {
        const b = params.bleed;
        addRect(entities, "BLEED", wx0 - b, wy0 - b, wrapSheetWidth + 2 * b, wrapSheetHeight + 2 * b);
      }
      if (params.windowEnabled) {
        const activePanel = (_b = params.windowPanel) != null ? _b : getDefaultWindowPanel(params.style);
        if (activePanel === "top") {
          addPreviewWindowEntity(
            entities,
            "WRAP_CUT",
            params,
            (cx0 + cx1) / 2,
            (cy0 + cy1) / 2,
            panelTopOuter,
            sleeveLength,
            false,
            false
          );
        } else {
          addPreviewWindowEntity(
            entities,
            "WRAP_CUT",
            params,
            (cx1 + cx2) / 2,
            (cy0 + cy1) / 2,
            panelSideOuter,
            sleeveLength,
            false,
            false
          );
        }
      }
      addDim(entities, wx0, wy1, wx1, wy1, 14, `WRAP W: ${formatDim(wrapSheetWidth, unit, 1)} ${unit}`);
      addDim(entities, wx1, wy0, wx1, wy1, 14, `WRAP H: ${formatDim(wrapSheetHeight, unit, 1)} ${unit}`);
      wrapPlacement = {
        targetId: "sleeve",
        centerX: wCenterX,
        centerY: wCenterY,
        width: wrapSheetWidth,
        height: wrapSheetHeight,
        outline: wOutline
      };
      minX = Math.min(minX, wx0 - params.bleed);
      maxX = Math.max(maxX, wx1 + params.bleed);
      maxY = wy1 + params.bleed;
    }
    const { cutLengthMm, creaseLengthMm } = measureLengths(entities);
    return {
      entities,
      bounds: { minX, minY: y0, maxX, maxY },
      wrapPlacement,
      summary: {
        id: "SLEEVE-01",
        code: "SLEEVE-01",
        name: dm.count > 1 ? `Outer Rigid Sleeve (${dm.count} Drawers \xB7 ${dm.layout === "horizontal" ? "Side-by-Side" : "Stacked"})` : "Outer Rigid Drawer Sleeve",
        innerDimensions: { l: sleeveInnerL, w: sleeveLength, h: sleeveInnerH },
        outerDimensions: { l: panelTopOuter, w: sleeveLength, h: panelSideOuter },
        flatBlankWidth: x5 - x0,
        flatBlankHeight: sleeveLength,
        wrapSheetWidth,
        wrapSheetHeight,
        creaseOffset: isVGroove ? vGrooveKerf / 2 : T,
        vGrooveKerf,
        cutLengthMm,
        creaseLengthMm,
        areaSqM: (x5 - x0) * sleeveLength / 1e6,
        notes: dm.count > 1 ? `${dm.count}-drawer ${dm.layout === "horizontal" ? "horizontal" : "stacked"} sleeve \xB7 ${dm.count - 1} divider board${dm.count - 1 > 1 ? "s" : ""} (${formatDim(T, unit, 2)}${unit}) \xB7 clearance ${formatDim(clear, unit, 2)}${unit}/side` : `4-panel continuous sleeve \xB7 clearance ${formatDim(clear, unit, 2)}${unit}/side + wrap allowance`
      }
    };
  }
  function buildReverseTuckCarton(originX, originY, params) {
    var _a;
    const entities = [];
    const m = computeRteMetrics(params);
    const unit = params.unit;
    const cx = originX + m.totalW / 2;
    const cy = originY - m.yTopTip;
    const X = (v2) => cx + v2;
    const Y = (v2) => cy + v2;
    const tongueTipR = Math.min(6, m.tongueH * 0.45);
    const dustCornerR = Math.min(2.5, m.dustH * 0.15);
    addFilletedPolyline(
      entities,
      "CUT",
      [
        [X(m.x1), Y(m.y0)],
        [X(m.x1), Y(m.yTopDust)],
        [X(m.x2 - m.dustRelief - m.dustTaper), Y(m.yTopDust)],
        [X(m.x2 - m.dustRelief), Y(m.y0)]
      ],
      [0, dustCornerR, dustCornerR, 0],
      false
    );
    const frontMidX = X((m.x2 + m.x3) / 2);
    if (m.notchR > 1) {
      addLine(entities, "CUT", X(m.x2 - m.dustRelief), Y(m.y0), frontMidX - m.notchR, Y(m.y0));
      entities.push({
        kind: "arc",
        layer: "CUT",
        cx: frontMidX,
        cy: Y(m.y0),
        r: m.notchR,
        startAngle: Math.PI,
        endAngle: 0
      });
      addLine(entities, "CUT", frontMidX + m.notchR, Y(m.y0), X(m.x3 + m.dustRelief), Y(m.y0));
    } else {
      addLine(entities, "CUT", X(m.x2 - m.dustRelief), Y(m.y0), X(m.x3 + m.dustRelief), Y(m.y0));
    }
    addFilletedPolyline(
      entities,
      "CUT",
      [
        [X(m.x3 + m.dustRelief), Y(m.y0)],
        [X(m.x3 + m.dustRelief + m.dustTaper), Y(m.yTopDust)],
        [X(m.x4 - m.dustRelief), Y(m.yTopDust)],
        [X(m.x4 - m.dustRelief), Y(m.y0)],
        [X(m.x4), Y(m.y0)]
      ],
      [0, dustCornerR, dustCornerR, 0, 0],
      false
    );
    addFilletedPolyline(
      entities,
      "CUT",
      [
        [X(m.x4), Y(m.y0)],
        [X(m.x4), Y(m.yTopCover)],
        [X(m.x4 + m.tongueInset), Y(m.yTopCover)],
        [X(m.x4 + m.tongueInset), Y(m.yTopTip)],
        [X(m.x5 - m.tongueInset), Y(m.yTopTip)],
        [X(m.x5 - m.tongueInset), Y(m.yTopCover)],
        [X(m.x5), Y(m.yTopCover)],
        [X(m.x5), Y(m.y0)],
        [X(m.x5), Y(m.y1)]
      ],
      [0, 0, 0, tongueTipR, tongueTipR, 0, 0, 0, 0],
      false
    );
    const botGlueTaper = Math.min(4, m.botGlueFlapH * 0.25);
    if (m.isBottomGlued) {
      addLine(entities, "CUT", X(m.x5), Y(m.y1), X(m.x4 - m.dustRelief), Y(m.y1));
    } else {
      const backMidX = X((m.x4 + m.x5) / 2);
      if (m.notchR > 1) {
        addLine(entities, "CUT", X(m.x5), Y(m.y1), backMidX + m.notchR, Y(m.y1));
        entities.push({
          kind: "arc",
          layer: "CUT",
          cx: backMidX,
          cy: Y(m.y1),
          r: m.notchR,
          startAngle: 0,
          endAngle: -Math.PI
        });
        addLine(entities, "CUT", backMidX - m.notchR, Y(m.y1), X(m.x4 - m.dustRelief), Y(m.y1));
      } else {
        addLine(entities, "CUT", X(m.x5), Y(m.y1), X(m.x4 - m.dustRelief), Y(m.y1));
      }
    }
    addFilletedPolyline(
      entities,
      "CUT",
      [
        [X(m.x4 - m.dustRelief), Y(m.y1)],
        [X(m.x4 - m.dustRelief), Y(m.yBotDust)],
        [X(m.x3 + m.dustRelief + m.dustTaper), Y(m.yBotDust)],
        [X(m.x3 + m.dustRelief), Y(m.y1)],
        [X(m.x3), Y(m.y1)]
      ],
      [0, dustCornerR, dustCornerR, 0, 0],
      false
    );
    if (m.isBottomGlued) {
      addFilletedPolyline(
        entities,
        "CUT",
        [
          [X(m.x3), Y(m.y1)],
          [X(m.x3), Y(m.yBotCover)],
          [X(m.x3 - m.tongueInset), Y(m.yBotCover)],
          [X(m.x3 - m.tongueInset - botGlueTaper), Y(m.yBotTip)],
          [X(m.x2 + m.tongueInset + botGlueTaper), Y(m.yBotTip)],
          [X(m.x2 + m.tongueInset), Y(m.yBotCover)],
          [X(m.x2), Y(m.yBotCover)],
          [X(m.x2), Y(m.y1)]
        ],
        [0, 0, 0, 1.5, 1.5, 0, 0, 0],
        false
      );
    } else {
      addFilletedPolyline(
        entities,
        "CUT",
        [
          [X(m.x3), Y(m.y1)],
          [X(m.x3), Y(m.yBotCover)],
          [X(m.x3 - m.tongueInset), Y(m.yBotCover)],
          [X(m.x3 - m.tongueInset), Y(m.yBotTip)],
          [X(m.x2 + m.tongueInset), Y(m.yBotTip)],
          [X(m.x2 + m.tongueInset), Y(m.yBotCover)],
          [X(m.x2), Y(m.yBotCover)],
          [X(m.x2), Y(m.y1)]
        ],
        [0, 0, 0, tongueTipR, tongueTipR, 0, 0, 0],
        false
      );
    }
    if (m.glueLap > 0) {
      addFilletedPolyline(
        entities,
        "CUT",
        [
          [X(m.x2), Y(m.y1)],
          [X(m.x2 - m.dustRelief), Y(m.y1)],
          [X(m.x2 - m.dustRelief - m.dustTaper), Y(m.yBotDust)],
          [X(m.x1), Y(m.yBotDust)],
          [X(m.x1), Y(m.y1)],
          [X(m.x0), Y(m.y1 - m.glueTaper)],
          [X(m.x0), Y(m.y0 + m.glueTaper)],
          [X(m.x1), Y(m.y0)]
        ],
        [0, 0, dustCornerR, dustCornerR, 0, 1.5, 1.5, 0],
        false
      );
    } else {
      addFilletedPolyline(
        entities,
        "CUT",
        [
          [X(m.x2), Y(m.y1)],
          [X(m.x2 - m.dustRelief), Y(m.y1)],
          [X(m.x2 - m.dustRelief - m.dustTaper), Y(m.yBotDust)],
          [X(m.x1), Y(m.yBotDust)],
          [X(m.x1), Y(m.y1)],
          [X(m.x1), Y(m.y0)]
        ],
        [0, 0, dustCornerR, dustCornerR, 0, 0],
        false
      );
    }
    addLine(entities, "CUT", X(m.x4 + m.tongueInset), Y(m.yTopCover), X(m.x4 + m.tongueInset + m.lockLen), Y(m.yTopCover));
    addLine(entities, "CUT", X(m.x5 - m.tongueInset - m.lockLen), Y(m.yTopCover), X(m.x5 - m.tongueInset), Y(m.yTopCover));
    if (!m.isBottomGlued) {
      addLine(entities, "CUT", X(m.x2 + m.tongueInset), Y(m.yBotCover), X(m.x2 + m.tongueInset + m.lockLen), Y(m.yBotCover));
      addLine(entities, "CUT", X(m.x3 - m.tongueInset - m.lockLen), Y(m.yBotCover), X(m.x3 - m.tongueInset), Y(m.yBotCover));
    }
    if (m.glueLap > 0) {
      addLine(entities, "CREASE", X(m.x1), Y(m.y0), X(m.x1), Y(m.y1));
    }
    addLine(entities, "CREASE", X(m.x2), Y(m.y0), X(m.x2), Y(m.y1));
    addLine(entities, "CREASE", X(m.x3), Y(m.y0), X(m.x3), Y(m.y1));
    addLine(entities, "CREASE", X(m.x4), Y(m.y0), X(m.x4), Y(m.y1));
    addLine(entities, "CREASE", X(m.x1), Y(m.y0), X(m.x2 - m.dustRelief), Y(m.y0));
    addLine(entities, "CREASE", X(m.x3 + m.dustRelief), Y(m.y0), X(m.x4 - m.dustRelief), Y(m.y0));
    addLine(entities, "CREASE", X(m.x1), Y(m.y1), X(m.x2 - m.dustRelief), Y(m.y1));
    addLine(entities, "CREASE", X(m.x3 + m.dustRelief), Y(m.y1), X(m.x4 - m.dustRelief), Y(m.y1));
    addLine(entities, "CREASE", X(m.x4), Y(m.y0), X(m.x5), Y(m.y0));
    addLine(
      entities,
      "CREASE",
      X(m.x4 + m.tongueInset + m.lockLen),
      Y(m.yTopCover),
      X(m.x5 - m.tongueInset - m.lockLen),
      Y(m.yTopCover)
    );
    addLine(entities, "CREASE", X(m.x2), Y(m.y1), X(m.x3), Y(m.y1));
    if (m.isBottomGlued) {
      addLine(
        entities,
        "CREASE",
        X(m.x2 + m.tongueInset),
        Y(m.yBotCover),
        X(m.x3 - m.tongueInset),
        Y(m.yBotCover)
      );
    } else {
      addLine(
        entities,
        "CREASE",
        X(m.x2 + m.tongueInset + m.lockLen),
        Y(m.yBotCover),
        X(m.x3 - m.tongueInset - m.lockLen),
        Y(m.yBotCover)
      );
    }
    if (params.windowEnabled) {
      const activePanel = (_a = params.windowPanel) != null ? _a : getDefaultWindowPanel(params.style);
      if (activePanel === "top") {
        addPreviewWindowEntity(
          entities,
          "CUT",
          params,
          X((m.x4 + m.x5) / 2),
          Y((m.yTopCover + m.y0) / 2),
          m.pMain,
          m.tuckCoverH,
          false,
          true
        );
      } else {
        addPreviewWindowEntity(
          entities,
          "CUT",
          params,
          X((m.x2 + m.x3) / 2),
          Y((m.y0 + m.y1) / 2),
          m.pMain,
          m.bodyH,
          false,
          true
        );
      }
    }
    if (params.bleed > 0) {
      const b = params.bleed;
      addRect(entities, "BLEED", X(m.x0) - b, Y(m.yTopTip) - b, m.totalW + 2 * b, m.totalH + 2 * b);
    }
    addText(
      entities,
      "DIMENSIONS",
      cx,
      Y(m.yTopTip) - 24,
      `CARTON-01 \xB7 ${m.isBottomGlued ? "TOP TUCK + GLUED BOTTOM SEAL" : "REVERSE TUCK END (RTE)"} \xB7 INNER ${formatDim(m.innerL, unit, 1)} \xD7 ${formatDim(m.innerW, unit, 1)} \xD7 ${formatDim(m.innerH, unit, 1)} ${unit}`,
      3.8,
      "center"
    );
    addDim(entities, X(m.x0), Y(m.yTopTip), X(m.x5), Y(m.yTopTip), -14, `BLANK W: ${formatDim(m.totalW, unit, 1)} ${unit}`);
    addDim(entities, X(m.x5), Y(m.yTopTip), X(m.x5), Y(m.yBotTip), 14, `BLANK H: ${formatDim(m.totalH, unit, 1)} ${unit}`);
    addDim(entities, X(m.x2), Y(m.y1), X(m.x3), Y(m.y1), 8, `FRONT: ${formatDim(m.pMain, unit, 1)} ${unit}`);
    addDim(entities, X(m.x1), Y(m.y1), X(m.x2), Y(m.y1), 8, `SIDE: ${formatDim(m.pSide, unit, 1)} ${unit}`);
    addDim(entities, X(m.x0), Y(m.y0), X(m.x0), Y(m.y1), -12, `BODY H: ${formatDim(m.bodyH, unit, 1)} ${unit}`);
    if (activeGizmoCollector && activeGizmoCollector.dimensions.length === 0) {
      const midBodyY = Y((m.y0 + m.y1) / 2);
      activeGizmoCollector.dimensions.push(
        {
          id: "length",
          label: "L",
          axis: "x",
          x1: X(m.x2),
          y1: midBodyY,
          x2: X(m.x3),
          y2: midBodyY,
          offset: 0,
          sign: 1,
          scale: 1,
          min: 20,
          max: 600
        },
        {
          id: "width",
          label: "W",
          axis: "x",
          x1: X(m.x1),
          y1: midBodyY,
          x2: X(m.x2),
          y2: midBodyY,
          offset: 0,
          sign: 1,
          scale: 1,
          min: 15,
          max: 600
        },
        {
          id: "height",
          label: "H",
          axis: "y",
          x1: X((m.x2 + m.x3) / 2),
          y1: Y(m.y0),
          x2: X((m.x2 + m.x3) / 2),
          y2: Y(m.y1),
          offset: 0,
          sign: 1,
          scale: 1,
          min: 15,
          max: 600
        }
      );
    }
    const clipPolygon = [
      ...m.glueLap > 0 ? [[X(m.x0), Y(m.y0 + m.glueTaper)]] : [],
      [X(m.x1), Y(m.y0)],
      [X(m.x1), Y(m.yTopDust)],
      [X(m.x2 - m.dustRelief - m.dustTaper), Y(m.yTopDust)],
      [X(m.x2 - m.dustRelief), Y(m.y0)],
      [X(m.x3 + m.dustRelief), Y(m.y0)],
      [X(m.x3 + m.dustRelief + m.dustTaper), Y(m.yTopDust)],
      [X(m.x4 - m.dustRelief), Y(m.yTopDust)],
      [X(m.x4 - m.dustRelief), Y(m.y0)],
      [X(m.x4), Y(m.y0)],
      [X(m.x4), Y(m.yTopCover)],
      [X(m.x4 + m.tongueInset), Y(m.yTopCover)],
      [X(m.x4 + m.tongueInset), Y(m.yTopTip)],
      [X(m.x5 - m.tongueInset), Y(m.yTopTip)],
      [X(m.x5 - m.tongueInset), Y(m.yTopCover)],
      [X(m.x5), Y(m.yTopCover)],
      [X(m.x5), Y(m.y1)],
      [X(m.x4 - m.dustRelief), Y(m.y1)],
      [X(m.x4 - m.dustRelief), Y(m.yBotDust)],
      [X(m.x3 + m.dustRelief + m.dustTaper), Y(m.yBotDust)],
      [X(m.x3 + m.dustRelief), Y(m.y1)],
      [X(m.x3), Y(m.y1)],
      [X(m.x3), Y(m.yBotCover)],
      [X(m.x3 - m.tongueInset), Y(m.yBotCover)],
      [X(m.x3 - m.tongueInset - (m.isBottomGlued ? botGlueTaper : 0)), Y(m.yBotTip)],
      [X(m.x2 + m.tongueInset + (m.isBottomGlued ? botGlueTaper : 0)), Y(m.yBotTip)],
      [X(m.x2 + m.tongueInset), Y(m.yBotCover)],
      [X(m.x2), Y(m.yBotCover)],
      [X(m.x2), Y(m.y1)],
      [X(m.x2 - m.dustRelief), Y(m.y1)],
      [X(m.x2 - m.dustRelief - m.dustTaper), Y(m.yBotDust)],
      [X(m.x1), Y(m.yBotDust)],
      [X(m.x1), Y(m.y1)],
      ...m.glueLap > 0 ? [[X(m.x0), Y(m.y1 - m.glueTaper)]] : []
    ];
    const { cutLengthMm, creaseLengthMm } = measureLengths(entities);
    return {
      entities,
      bounds: {
        minX: X(m.x0) - params.bleed,
        minY: Y(m.yTopTip) - params.bleed,
        maxX: X(m.x5) + params.bleed,
        maxY: Y(m.yBotTip) + params.bleed
      },
      wrapPlacement: {
        targetId: "carton",
        centerX: cx,
        centerY: cy,
        width: m.totalW,
        height: m.totalH,
        outline: clipPolygon
      },
      summary: {
        id: "CARTON-01",
        code: "CARTON-01",
        name: m.isBottomGlued ? "Folding Carton \xB7 Top Tuck + Glued Bottom" : "Reverse Tuck End Carton (RTE)",
        innerDimensions: { l: m.innerL, w: m.innerW, h: m.innerH },
        outerDimensions: { l: m.innerL + 2 * m.T, w: m.innerW + 2 * m.T, h: m.innerH + 2 * m.T },
        flatBlankWidth: m.totalW,
        flatBlankHeight: m.totalH,
        creaseOffset: m.T,
        vGrooveKerf: 0,
        cutLengthMm,
        creaseLengthMm,
        areaSqM: m.totalW * m.totalH / 1e6,
        notes: m.isBottomGlued ? `Glued bottom seal (bottom tuck flap converted to ${formatDim(m.botGlueFlapH, unit, 1)}${unit} glue flap + dust flaps) + top friction-lock tuck lid` : `Folding carton \xB7 ${formatDim(m.T, unit, 2)}${unit} paperboard \xB7 friction-lock tuck slits & ${formatDim(m.dustH, unit, 1)}${unit} dust flaps`
      }
    };
  }
  function buildRscCarton(originX, originY, params) {
    var _a;
    const entities = [];
    const m = computeRscMetrics(params);
    const unit = params.unit;
    const cx = originX + m.totalW / 2;
    const cy = originY - m.yTopEdge;
    const X = (v2) => cx + v2;
    const Y = (v2) => cy + v2;
    const hs = m.slotW / 2;
    const cornerR = Math.min(2, m.flapH * 0.08);
    const topLeftFlapStart = m.x1;
    const topPts = [
      [X(topLeftFlapStart), Y(m.y0)],
      [X(topLeftFlapStart), Y(m.yTopEdge)],
      [X(m.x2 - hs), Y(m.yTopEdge)],
      [X(m.x2 - hs), Y(m.y0)],
      [X(m.x2 + hs), Y(m.y0)],
      [X(m.x2 + hs), Y(m.yTopEdge)],
      [X(m.x3 - hs), Y(m.yTopEdge)],
      [X(m.x3 - hs), Y(m.y0)],
      [X(m.x3 + hs), Y(m.y0)],
      [X(m.x3 + hs), Y(m.yTopEdge)],
      [X(m.x4 - hs), Y(m.yTopEdge)],
      [X(m.x4 - hs), Y(m.y0)],
      [X(m.x4 + hs), Y(m.y0)],
      [X(m.x4 + hs), Y(m.yTopEdge)],
      [X(m.x5), Y(m.yTopEdge)],
      [X(m.x5), Y(m.y0)]
    ];
    addFilletedPolyline(
      entities,
      "CUT",
      topPts,
      topPts.map((_, idx) => idx === 1 || idx === 2 || idx === 5 || idx === 6 || idx === 9 || idx === 10 || idx === 13 || idx === 14 ? cornerR : 0),
      false
    );
    addLine(entities, "CUT", X(m.x5), Y(m.y0), X(m.x5), Y(m.y1));
    const botPts = [
      [X(m.x5), Y(m.y1)],
      [X(m.x5), Y(m.yBotEdge)],
      [X(m.x4 + hs), Y(m.yBotEdge)],
      [X(m.x4 + hs), Y(m.y1)],
      [X(m.x4 - hs), Y(m.y1)],
      [X(m.x4 - hs), Y(m.yBotEdge)],
      [X(m.x3 + hs), Y(m.yBotEdge)],
      [X(m.x3 + hs), Y(m.y1)],
      [X(m.x3 - hs), Y(m.y1)],
      [X(m.x3 - hs), Y(m.yBotEdge)],
      [X(m.x2 + hs), Y(m.yBotEdge)],
      [X(m.x2 + hs), Y(m.y1)],
      [X(m.x2 - hs), Y(m.y1)],
      [X(m.x2 - hs), Y(m.yBotEdge)],
      [X(m.x1), Y(m.yBotEdge)],
      [X(m.x1), Y(m.y1)]
    ];
    addFilletedPolyline(
      entities,
      "CUT",
      botPts,
      botPts.map((_, idx) => idx === 1 || idx === 2 || idx === 5 || idx === 6 || idx === 9 || idx === 10 || idx === 13 || idx === 14 ? cornerR : 0),
      false
    );
    if (m.glueLap > 0) {
      addFilletedPolyline(
        entities,
        "CUT",
        [
          [X(m.x1), Y(m.y1)],
          [X(m.x0), Y(m.y1 - m.glueTaper)],
          [X(m.x0), Y(m.y0 + m.glueTaper)],
          [X(m.x1), Y(m.y0)]
        ],
        [0, 1.5, 1.5, 0],
        false
      );
      addLine(entities, "CREASE", X(m.x1), Y(m.y0), X(m.x1), Y(m.y1));
    } else {
      addLine(entities, "CUT", X(m.x1), Y(m.y1), X(m.x1), Y(m.y0));
    }
    addLine(entities, "CREASE", X(m.x2), Y(m.y0), X(m.x2), Y(m.y1));
    addLine(entities, "CREASE", X(m.x3), Y(m.y0), X(m.x3), Y(m.y1));
    addLine(entities, "CREASE", X(m.x4), Y(m.y0), X(m.x4), Y(m.y1));
    const flapSpans = [
      [m.x1, m.x2 - hs],
      [m.x2 + hs, m.x3 - hs],
      [m.x3 + hs, m.x4 - hs],
      [m.x4 + hs, m.x5]
    ];
    for (const [xa, xb] of flapSpans) {
      addLine(entities, "CREASE", X(xa), Y(m.y0), X(xb), Y(m.y0));
      addLine(entities, "CREASE", X(xa), Y(m.y1), X(xb), Y(m.y1));
    }
    const slots = computeRscSlotSpecs(params, m);
    if (slots.handHoldsEnabled) {
      const leftSideCx = X((m.x1 + m.x2) / 2);
      const rightSideCx = X((m.x3 + m.x4) / 2);
      const handleCy = Y((m.y0 + m.y1) / 2 + slots.handleOffsetY);
      addRoundedRectCut(entities, leftSideCx, handleCy, slots.handleW, slots.handleH, slots.handleR);
      addRoundedRectCut(entities, rightSideCx, handleCy, slots.handleW, slots.handleH, slots.handleR);
      if (activeGizmoCollector) {
        activeGizmoCollector.rscHandles = {
          panelCx: leftSideCx,
          panelCy: Y((m.y0 + m.y1) / 2),
          panelW: m.pSide,
          panelH: m.bodyH,
          cx: leftSideCx,
          cy: handleCy,
          width: slots.handleW,
          height: slots.handleH,
          cornerRadius: slots.handleR,
          offsetY: slots.handleOffsetY,
          maxWidth: slots.maxHandleW,
          maxHeight: slots.maxHandleH,
          minOffsetY: slots.minHandleOffsetY,
          maxOffsetY: slots.maxHandleOffsetY
        };
      }
    }
    if (slots.flapHandlesEnabled && slots.flapHandleFits) {
      const topFlapCy = Y((m.yTopEdge + m.y0) / 2);
      const leftMinorCx = X((m.x1 + (m.x2 - hs)) / 2);
      const rightMinorCx = X((m.x3 + hs + (m.x4 - hs)) / 2);
      addRoundedRectCut(entities, leftMinorCx, topFlapCy, slots.flapHandleW, slots.flapHandleH, slots.flapHandleR);
      addRoundedRectCut(entities, rightMinorCx, topFlapCy, slots.flapHandleW, slots.flapHandleH, slots.flapHandleR);
    }
    if (slots.cornerSlotsEnabled) {
      const cornerCy = Y(m.y1 - slots.cornerInsetY);
      const frontLeftCx = X(m.x2 + slots.cornerInsetX);
      const frontRightCx = X(m.x3 - slots.cornerInsetX);
      const backLeftCx = X(m.x4 + slots.cornerInsetX);
      const backRightCx = X(m.x5 - slots.cornerInsetX);
      addRoundedRectCut(entities, frontLeftCx, cornerCy, slots.cornerW, slots.cornerH, slots.cornerR);
      addRoundedRectCut(entities, frontRightCx, cornerCy, slots.cornerW, slots.cornerH, slots.cornerR);
      addRoundedRectCut(entities, backLeftCx, cornerCy, slots.cornerW, slots.cornerH, slots.cornerR);
      addRoundedRectCut(entities, backRightCx, cornerCy, slots.cornerW, slots.cornerH, slots.cornerR);
      if (activeGizmoCollector) {
        activeGizmoCollector.rscCornerSlots = {
          panelCx: X((m.x2 + m.x3) / 2),
          panelCy: Y((m.y0 + m.y1) / 2),
          panelW: m.pMain,
          panelH: m.bodyH,
          cx: frontRightCx,
          cy: cornerCy,
          width: slots.cornerW,
          height: slots.cornerH,
          cornerRadius: slots.cornerR,
          insetX: slots.cornerInsetX,
          insetY: slots.cornerInsetY,
          maxWidth: slots.maxCornerW,
          maxHeight: slots.maxCornerH,
          minInsetX: slots.minCornerInsetX,
          maxInsetX: slots.maxCornerInsetX,
          minInsetY: slots.minCornerInsetY,
          maxInsetY: slots.maxCornerInsetY
        };
      }
    }
    if (params.windowEnabled) {
      const activePanel = (_a = params.windowPanel) != null ? _a : getDefaultWindowPanel(params.style);
      if (activePanel === "top") {
        addPreviewWindowEntity(
          entities,
          "CUT",
          params,
          X((m.x2 + m.x3) / 2),
          Y((m.yTopEdge + m.y0) / 2),
          m.pMain - m.slotW,
          m.flapH,
          false,
          true
        );
      } else {
        addPreviewWindowEntity(
          entities,
          "CUT",
          params,
          X((m.x2 + m.x3) / 2),
          Y((m.y0 + m.y1) / 2),
          m.pMain,
          m.bodyH,
          false,
          true
        );
      }
    }
    if (params.bleed > 0) {
      const b = params.bleed;
      addRect(entities, "BLEED", X(m.x0) - b, Y(m.yTopEdge) - b, m.totalW + 2 * b, m.totalH + 2 * b);
    }
    addText(
      entities,
      "DIMENSIONS",
      cx,
      Y(m.yTopEdge) - 24,
      `RSC-0201 \xB7 REGULAR SLOTTED CARTON \xB7 INNER ${formatDim(m.innerL, unit, 1)} \xD7 ${formatDim(m.innerW, unit, 1)} \xD7 ${formatDim(m.innerH, unit, 1)} ${unit}`,
      3.8,
      "center"
    );
    addDim(entities, X(m.x0), Y(m.yTopEdge), X(m.x5), Y(m.yTopEdge), -14, `BLANK W: ${formatDim(m.totalW, unit, 1)} ${unit}`);
    addDim(entities, X(m.x5), Y(m.yTopEdge), X(m.x5), Y(m.yBotEdge), 14, `BLANK H: ${formatDim(m.totalH, unit, 1)} ${unit}`);
    addDim(entities, X(m.x2), Y(m.y1), X(m.x3), Y(m.y1), 10, `LENGTH: ${formatDim(m.pMain, unit, 1)} ${unit}`);
    addDim(entities, X(m.x1), Y(m.y1), X(m.x2), Y(m.y1), 10, `WIDTH: ${formatDim(m.pSide, unit, 1)} ${unit}`);
    addDim(entities, X(m.x0), Y(m.y0), X(m.x0), Y(m.y1), -12, `HEIGHT: ${formatDim(m.bodyH, unit, 1)} ${unit}`);
    addDim(entities, X(m.x5), Y(m.yTopEdge), X(m.x5), Y(m.y0), 6, `FLAP: ${formatDim(m.flapH, unit, 1)} ${unit}`);
    if (activeGizmoCollector && activeGizmoCollector.dimensions.length === 0) {
      const midBodyY = Y((m.y0 + m.y1) / 2);
      activeGizmoCollector.dimensions.push(
        {
          id: "length",
          label: "L",
          axis: "x",
          x1: X(m.x2),
          y1: midBodyY,
          x2: X(m.x3),
          y2: midBodyY,
          offset: 0,
          sign: 1,
          scale: 1,
          min: 60,
          max: 1200
        },
        {
          id: "width",
          label: "W",
          axis: "x",
          x1: X(m.x1),
          y1: midBodyY,
          x2: X(m.x2),
          y2: midBodyY,
          offset: 0,
          sign: 1,
          scale: 1,
          min: 50,
          max: 900
        },
        {
          id: "height",
          label: "H",
          axis: "y",
          x1: X((m.x2 + m.x3) / 2),
          y1: Y(m.y0),
          x2: X((m.x2 + m.x3) / 2),
          y2: Y(m.y1),
          offset: 0,
          sign: 1,
          scale: 1,
          min: 40,
          max: 900
        }
      );
    }
    const clipPolygon = [
      ...m.glueLap > 0 ? [[X(m.x0), Y(m.y0 + m.glueTaper)]] : [],
      ...topPts,
      ...botPts,
      ...m.glueLap > 0 ? [[X(m.x0), Y(m.y1 - m.glueTaper)]] : []
    ];
    const { cutLengthMm, creaseLengthMm } = measureLengths(entities);
    return {
      entities,
      bounds: {
        minX: X(m.x0) - params.bleed,
        minY: Y(m.yTopEdge) - params.bleed,
        maxX: X(m.x5) + params.bleed,
        maxY: Y(m.yBotEdge) + params.bleed
      },
      wrapPlacement: {
        targetId: "carton",
        centerX: cx,
        centerY: cy,
        width: m.totalW,
        height: m.totalH,
        outline: clipPolygon
      },
      summary: {
        id: "RSC-0201",
        code: "FEFCO-0201",
        name: "RSC Shipping Carton (FEFCO 0201)",
        innerDimensions: { l: m.innerL, w: m.innerW, h: m.innerH },
        outerDimensions: { l: m.innerL + 2 * m.T, w: m.innerW + 2 * m.T, h: m.innerH + 2 * m.T },
        flatBlankWidth: m.totalW,
        flatBlankHeight: m.totalH,
        creaseOffset: m.T,
        vGrooveKerf: 0,
        cutLengthMm,
        creaseLengthMm,
        areaSqM: m.totalW * m.totalH / 1e6,
        notes: `Standard Regular Slotted Carton \xB7 ${formatDim(m.T, unit, 2)}${unit} corrugated \xB7 equal flap height ${formatDim(m.flapH, unit, 1)}${unit}, ${formatDim(m.slotW, unit, 1)}${unit} cut slots`
      }
    };
  }
  function buildStraightTuckCarton(originX, originY, params) {
    var _a;
    const entities = [];
    const m = computeSteMetrics(params);
    const unit = params.unit;
    const cx = originX + m.totalW / 2;
    const cy = originY - m.yTopTip;
    const X = (v2) => cx + v2;
    const Y = (v2) => cy + v2;
    const tongueTipR = Math.min(6, m.tongueH * 0.45);
    const dustCornerR = Math.min(2.5, m.dustH * 0.15);
    addFilletedPolyline(
      entities,
      "CUT",
      [
        [X(m.x1), Y(m.y0)],
        [X(m.x1), Y(m.yTopDust)],
        [X(m.x2 - m.dustRelief - m.dustTaper), Y(m.yTopDust)],
        [X(m.x2 - m.dustRelief), Y(m.y0)]
      ],
      [0, dustCornerR, dustCornerR, 0],
      false
    );
    const frontMidX = X((m.x2 + m.x3) / 2);
    if (m.notchR > 1) {
      addLine(entities, "CUT", X(m.x2 - m.dustRelief), Y(m.y0), frontMidX - m.notchR, Y(m.y0));
      entities.push({
        kind: "arc",
        layer: "CUT",
        cx: frontMidX,
        cy: Y(m.y0),
        r: m.notchR,
        startAngle: Math.PI,
        endAngle: 0
      });
      addLine(entities, "CUT", frontMidX + m.notchR, Y(m.y0), X(m.x3 + m.dustRelief), Y(m.y0));
    } else {
      addLine(entities, "CUT", X(m.x2 - m.dustRelief), Y(m.y0), X(m.x3 + m.dustRelief), Y(m.y0));
    }
    addFilletedPolyline(
      entities,
      "CUT",
      [
        [X(m.x3 + m.dustRelief), Y(m.y0)],
        [X(m.x3 + m.dustRelief + m.dustTaper), Y(m.yTopDust)],
        [X(m.x4 - m.dustRelief), Y(m.yTopDust)],
        [X(m.x4 - m.dustRelief), Y(m.y0)],
        [X(m.x4), Y(m.y0)]
      ],
      [0, dustCornerR, dustCornerR, 0, 0],
      false
    );
    addFilletedPolyline(
      entities,
      "CUT",
      [
        [X(m.x4), Y(m.y0)],
        [X(m.x4), Y(m.yTopCover)],
        [X(m.x4 + m.tongueInset), Y(m.yTopCover)],
        [X(m.x4 + m.tongueInset), Y(m.yTopTip)],
        [X(m.x5 - m.tongueInset), Y(m.yTopTip)],
        [X(m.x5 - m.tongueInset), Y(m.yTopCover)],
        [X(m.x5), Y(m.yTopCover)],
        [X(m.x5), Y(m.y0)],
        [X(m.x5), Y(m.y1)],
        [X(m.x5), Y(m.yBotCover)],
        [X(m.x5 - m.tongueInset), Y(m.yBotCover)],
        [X(m.x5 - m.tongueInset), Y(m.yBotTip)],
        [X(m.x4 + m.tongueInset), Y(m.yBotTip)],
        [X(m.x4 + m.tongueInset), Y(m.yBotCover)],
        [X(m.x4), Y(m.yBotCover)],
        [X(m.x4), Y(m.y1)]
      ],
      [0, 0, 0, tongueTipR, tongueTipR, 0, 0, 0, 0, 0, 0, tongueTipR, tongueTipR, 0, 0, 0],
      false
    );
    addFilletedPolyline(
      entities,
      "CUT",
      [
        [X(m.x4), Y(m.y1)],
        [X(m.x4 - m.dustRelief), Y(m.y1)],
        [X(m.x4 - m.dustRelief), Y(m.yBotDust)],
        [X(m.x3 + m.dustRelief + m.dustTaper), Y(m.yBotDust)],
        [X(m.x3 + m.dustRelief), Y(m.y1)]
      ],
      [0, 0, dustCornerR, dustCornerR, 0],
      false
    );
    if (m.notchR > 1) {
      addLine(entities, "CUT", X(m.x3 + m.dustRelief), Y(m.y1), frontMidX + m.notchR, Y(m.y1));
      entities.push({
        kind: "arc",
        layer: "CUT",
        cx: frontMidX,
        cy: Y(m.y1),
        r: m.notchR,
        startAngle: 0,
        endAngle: -Math.PI
      });
      addLine(entities, "CUT", frontMidX - m.notchR, Y(m.y1), X(m.x2 - m.dustRelief), Y(m.y1));
    } else {
      addLine(entities, "CUT", X(m.x3 + m.dustRelief), Y(m.y1), X(m.x2 - m.dustRelief), Y(m.y1));
    }
    if (m.glueLap > 0) {
      addFilletedPolyline(
        entities,
        "CUT",
        [
          [X(m.x2 - m.dustRelief), Y(m.y1)],
          [X(m.x2 - m.dustRelief - m.dustTaper), Y(m.yBotDust)],
          [X(m.x1), Y(m.yBotDust)],
          [X(m.x1), Y(m.y1)],
          [X(m.x0), Y(m.y1 - m.glueTaper)],
          [X(m.x0), Y(m.y0 + m.glueTaper)],
          [X(m.x1), Y(m.y0)]
        ],
        [0, dustCornerR, dustCornerR, 0, 1.5, 1.5, 0],
        false
      );
    } else {
      addFilletedPolyline(
        entities,
        "CUT",
        [
          [X(m.x2 - m.dustRelief), Y(m.y1)],
          [X(m.x2 - m.dustRelief - m.dustTaper), Y(m.yBotDust)],
          [X(m.x1), Y(m.yBotDust)],
          [X(m.x1), Y(m.y1)],
          [X(m.x1), Y(m.y0)]
        ],
        [0, dustCornerR, dustCornerR, 0, 0],
        false
      );
    }
    addLine(entities, "CUT", X(m.x4 + m.tongueInset), Y(m.yTopCover), X(m.x4 + m.tongueInset + m.lockLen), Y(m.yTopCover));
    addLine(entities, "CUT", X(m.x5 - m.tongueInset - m.lockLen), Y(m.yTopCover), X(m.x5 - m.tongueInset), Y(m.yTopCover));
    addLine(entities, "CUT", X(m.x4 + m.tongueInset), Y(m.yBotCover), X(m.x4 + m.tongueInset + m.lockLen), Y(m.yBotCover));
    addLine(entities, "CUT", X(m.x5 - m.tongueInset - m.lockLen), Y(m.yBotCover), X(m.x5 - m.tongueInset), Y(m.yBotCover));
    if (m.glueLap > 0) {
      addLine(entities, "CREASE", X(m.x1), Y(m.y0), X(m.x1), Y(m.y1));
    }
    addLine(entities, "CREASE", X(m.x2), Y(m.y0), X(m.x2), Y(m.y1));
    addLine(entities, "CREASE", X(m.x3), Y(m.y0), X(m.x3), Y(m.y1));
    addLine(entities, "CREASE", X(m.x4), Y(m.y0), X(m.x4), Y(m.y1));
    addLine(entities, "CREASE", X(m.x1), Y(m.y0), X(m.x2 - m.dustRelief), Y(m.y0));
    addLine(entities, "CREASE", X(m.x3 + m.dustRelief), Y(m.y0), X(m.x4 - m.dustRelief), Y(m.y0));
    addLine(entities, "CREASE", X(m.x1), Y(m.y1), X(m.x2 - m.dustRelief), Y(m.y1));
    addLine(entities, "CREASE", X(m.x3 + m.dustRelief), Y(m.y1), X(m.x4 - m.dustRelief), Y(m.y1));
    addLine(entities, "CREASE", X(m.x4), Y(m.y0), X(m.x5), Y(m.y0));
    addLine(
      entities,
      "CREASE",
      X(m.x4 + m.tongueInset + m.lockLen),
      Y(m.yTopCover),
      X(m.x5 - m.tongueInset - m.lockLen),
      Y(m.yTopCover)
    );
    addLine(entities, "CREASE", X(m.x4), Y(m.y1), X(m.x5), Y(m.y1));
    addLine(
      entities,
      "CREASE",
      X(m.x4 + m.tongueInset + m.lockLen),
      Y(m.yBotCover),
      X(m.x5 - m.tongueInset - m.lockLen),
      Y(m.yBotCover)
    );
    if (params.windowEnabled) {
      const activePanel = (_a = params.windowPanel) != null ? _a : getDefaultWindowPanel(params.style);
      if (activePanel === "top") {
        addPreviewWindowEntity(
          entities,
          "CUT",
          params,
          X((m.x4 + m.x5) / 2),
          Y((m.yTopCover + m.y0) / 2),
          m.pMain,
          m.tuckCoverH,
          false,
          true
        );
      } else {
        addPreviewWindowEntity(
          entities,
          "CUT",
          params,
          X((m.x2 + m.x3) / 2),
          Y((m.y0 + m.y1) / 2),
          m.pMain,
          m.bodyH,
          false,
          true
        );
      }
    }
    if (params.bleed > 0) {
      const b = params.bleed;
      addRect(entities, "BLEED", X(m.x0) - b, Y(m.yTopTip) - b, m.totalW + 2 * b, m.totalH + 2 * b);
    }
    addText(
      entities,
      "DIMENSIONS",
      cx,
      Y(m.yTopTip) - 24,
      `STE-01 \xB7 STRAIGHT TUCK END (STE) \xB7 INNER ${formatDim(m.innerL, unit, 1)} \xD7 ${formatDim(m.innerW, unit, 1)} \xD7 ${formatDim(m.innerH, unit, 1)} ${unit}`,
      3.8,
      "center"
    );
    addDim(entities, X(m.x0), Y(m.yTopTip), X(m.x5), Y(m.yTopTip), -14, `BLANK W: ${formatDim(m.totalW, unit, 1)} ${unit}`);
    addDim(entities, X(m.x5), Y(m.yTopTip), X(m.x5), Y(m.yBotTip), 14, `BLANK H: ${formatDim(m.totalH, unit, 1)} ${unit}`);
    addDim(entities, X(m.x2), Y(m.y1), X(m.x3), Y(m.y1), 8, `FRONT: ${formatDim(m.pMain, unit, 1)} ${unit}`);
    addDim(entities, X(m.x1), Y(m.y1), X(m.x2), Y(m.y1), 8, `SIDE: ${formatDim(m.pSide, unit, 1)} ${unit}`);
    addDim(entities, X(m.x0), Y(m.y0), X(m.x0), Y(m.y1), -12, `BODY H: ${formatDim(m.bodyH, unit, 1)} ${unit}`);
    if (activeGizmoCollector && activeGizmoCollector.dimensions.length === 0) {
      const midBodyY = Y((m.y0 + m.y1) / 2);
      activeGizmoCollector.dimensions.push(
        {
          id: "length",
          label: "L",
          axis: "x",
          x1: X(m.x2),
          y1: midBodyY,
          x2: X(m.x3),
          y2: midBodyY,
          offset: 0,
          sign: 1,
          scale: 1,
          min: 20,
          max: 600
        },
        {
          id: "width",
          label: "W",
          axis: "x",
          x1: X(m.x1),
          y1: midBodyY,
          x2: X(m.x2),
          y2: midBodyY,
          offset: 0,
          sign: 1,
          scale: 1,
          min: 15,
          max: 600
        },
        {
          id: "height",
          label: "H",
          axis: "y",
          x1: X((m.x2 + m.x3) / 2),
          y1: Y(m.y0),
          x2: X((m.x2 + m.x3) / 2),
          y2: Y(m.y1),
          offset: 0,
          sign: 1,
          scale: 1,
          min: 15,
          max: 600
        }
      );
    }
    const clipPolygon = [
      ...m.glueLap > 0 ? [[X(m.x0), Y(m.y0 + m.glueTaper)]] : [],
      [X(m.x1), Y(m.y0)],
      [X(m.x1), Y(m.yTopDust)],
      [X(m.x2 - m.dustRelief - m.dustTaper), Y(m.yTopDust)],
      [X(m.x2 - m.dustRelief), Y(m.y0)],
      [X(m.x3 + m.dustRelief), Y(m.y0)],
      [X(m.x3 + m.dustRelief + m.dustTaper), Y(m.yTopDust)],
      [X(m.x4 - m.dustRelief), Y(m.yTopDust)],
      [X(m.x4 - m.dustRelief), Y(m.y0)],
      [X(m.x4), Y(m.y0)],
      [X(m.x4), Y(m.yTopCover)],
      [X(m.x4 + m.tongueInset), Y(m.yTopCover)],
      [X(m.x4 + m.tongueInset), Y(m.yTopTip)],
      [X(m.x5 - m.tongueInset), Y(m.yTopTip)],
      [X(m.x5 - m.tongueInset), Y(m.yTopCover)],
      [X(m.x5), Y(m.yTopCover)],
      [X(m.x5), Y(m.yBotCover)],
      [X(m.x5 - m.tongueInset), Y(m.yBotCover)],
      [X(m.x5 - m.tongueInset), Y(m.yBotTip)],
      [X(m.x4 + m.tongueInset), Y(m.yBotTip)],
      [X(m.x4 + m.tongueInset), Y(m.yBotCover)],
      [X(m.x4), Y(m.yBotCover)],
      [X(m.x4), Y(m.y1)],
      [X(m.x4 - m.dustRelief), Y(m.y1)],
      [X(m.x4 - m.dustRelief), Y(m.yBotDust)],
      [X(m.x3 + m.dustRelief + m.dustTaper), Y(m.yBotDust)],
      [X(m.x3 + m.dustRelief), Y(m.y1)],
      [X(m.x2 - m.dustRelief), Y(m.y1)],
      [X(m.x2 - m.dustRelief - m.dustTaper), Y(m.yBotDust)],
      [X(m.x1), Y(m.yBotDust)],
      [X(m.x1), Y(m.y1)],
      ...m.glueLap > 0 ? [[X(m.x0), Y(m.y1 - m.glueTaper)]] : []
    ];
    const { cutLengthMm, creaseLengthMm } = measureLengths(entities);
    return {
      entities,
      bounds: {
        minX: X(m.x0) - params.bleed,
        minY: Y(m.yTopTip) - params.bleed,
        maxX: X(m.x5) + params.bleed,
        maxY: Y(m.yBotTip) + params.bleed
      },
      wrapPlacement: {
        targetId: "carton",
        centerX: cx,
        centerY: cy,
        width: m.totalW,
        height: m.totalH,
        outline: clipPolygon
      },
      summary: {
        id: "CARTON-STE",
        code: "CARTON-STE",
        name: "Straight Tuck End Carton (STE)",
        innerDimensions: { l: m.innerL, w: m.innerW, h: m.innerH },
        outerDimensions: { l: m.innerL + 2 * m.T, w: m.innerW + 2 * m.T, h: m.innerH + 2 * m.T },
        flatBlankWidth: m.totalW,
        flatBlankHeight: m.totalH,
        creaseOffset: m.T,
        vGrooveKerf: 0,
        cutLengthMm,
        creaseLengthMm,
        areaSqM: m.totalW * m.totalH / 1e6,
        notes: `Straight tuck end \xB7 both tuck covers hinged on back panel \xB7 ${formatDim(m.T, unit, 2)}${unit} paperboard`
      }
    };
  }
  function buildCrashLockCarton(originX, originY, params) {
    var _a;
    const entities = [];
    const m = computeCrashLockMetrics(params);
    const unit = params.unit;
    const cx = originX + m.totalW / 2;
    const topYRef = Math.min(m.yTopTip, m.yHangTop);
    const cy = originY - topYRef;
    const X = (v2) => cx + v2;
    const Y = (v2) => cy + v2;
    const tongueTipR = Math.min(6, m.tongueH * 0.45);
    const dustCornerR = Math.min(2.5, m.dustH * 0.15);
    addFilletedPolyline(
      entities,
      "CUT",
      [
        [X(m.x1), Y(m.y0)],
        [X(m.x1), Y(m.yTopDust)],
        [X(m.x2 - m.dustRelief - m.dustTaper), Y(m.yTopDust)],
        [X(m.x2 - m.dustRelief), Y(m.y0)]
      ],
      [0, dustCornerR, dustCornerR, 0],
      false
    );
    if (m.hangTabEnabled) {
      addFilletedPolyline(
        entities,
        "CUT",
        [
          [X(m.x2 - m.dustRelief), Y(m.y0)],
          [X(m.x2), Y(m.y0)],
          [X(m.x2), Y(m.yTopCover)],
          [X(m.x2 + m.tongueInset), Y(m.yTopCover)],
          [X(m.x2 + m.tongueInset), Y(m.yTopTip)],
          [X(m.x3 - m.tongueInset), Y(m.yTopTip)],
          [X(m.x3 - m.tongueInset), Y(m.yTopCover)],
          [X(m.x3), Y(m.yTopCover)],
          [X(m.x3), Y(m.y0)],
          [X(m.x3 + m.dustRelief), Y(m.y0)]
        ],
        [0, 0, 0, 0, tongueTipR, tongueTipR, 0, 0, 0, 0],
        false
      );
    } else {
      const frontMidX = X((m.x2 + m.x3) / 2);
      if (m.notchR > 1) {
        addLine(entities, "CUT", X(m.x2 - m.dustRelief), Y(m.y0), frontMidX - m.notchR, Y(m.y0));
        entities.push({
          kind: "arc",
          layer: "CUT",
          cx: frontMidX,
          cy: Y(m.y0),
          r: m.notchR,
          startAngle: Math.PI,
          endAngle: 0
        });
        addLine(entities, "CUT", frontMidX + m.notchR, Y(m.y0), X(m.x3 + m.dustRelief), Y(m.y0));
      } else {
        addLine(entities, "CUT", X(m.x2 - m.dustRelief), Y(m.y0), X(m.x3 + m.dustRelief), Y(m.y0));
      }
    }
    addFilletedPolyline(
      entities,
      "CUT",
      [
        [X(m.x3 + m.dustRelief), Y(m.y0)],
        [X(m.x3 + m.dustRelief + m.dustTaper), Y(m.yTopDust)],
        [X(m.x4 - m.dustRelief), Y(m.yTopDust)],
        [X(m.x4 - m.dustRelief), Y(m.y0)],
        [X(m.x4), Y(m.y0)]
      ],
      [0, dustCornerR, dustCornerR, 0, 0],
      false
    );
    if (m.hangTabEnabled) {
      addFilletedPolyline(
        entities,
        "CUT",
        [
          [X(m.x4), Y(m.y0)],
          [X(m.x4), Y(m.yHangTop)],
          [X(m.x5), Y(m.yHangTop)],
          [X(m.x5), Y(m.y0)],
          [X(m.x5), Y(m.y1)]
        ],
        [0, m.hangTabCornerR, m.hangTabCornerR, 0, 0],
        false
      );
      const backMidX = X((m.x4 + m.x5) / 2);
      const holeCy = Y(m.hangHoleCy);
      if (m.hangSlotShape === "round") {
        entities.push({
          kind: "circle",
          layer: "CUT",
          cx: backMidX,
          cy: holeCy,
          r: m.hangHoleR
        });
      } else {
        const hw = m.hangEuroW / 2;
        const bh = m.hangEuroBarH / 2;
        const archR = Math.min(m.hangEuroArchR, hw * 0.45);
        const barTop = holeCy - bh;
        const barBot = holeCy + bh;
        addFilletedPolyline(
          entities,
          "CUT",
          [
            [backMidX - hw, barBot],
            [backMidX - hw, barTop],
            [backMidX - archR, barTop]
          ],
          [bh * 0.85, bh * 0.85, 0],
          false
        );
        entities.push({
          kind: "arc",
          layer: "CUT",
          cx: backMidX,
          cy: barTop,
          r: archR,
          startAngle: Math.PI,
          endAngle: 0
        });
        addFilletedPolyline(
          entities,
          "CUT",
          [
            [backMidX + archR, barTop],
            [backMidX + hw, barTop],
            [backMidX + hw, barBot],
            [backMidX - hw, barBot]
          ],
          [0, bh * 0.85, bh * 0.85, 0],
          false
        );
      }
      addLine(entities, "CREASE", X(m.x4), Y(m.y0), X(m.x5), Y(m.y0));
      addLine(entities, "CUT", X(m.x4 + m.tongueInset), Y(m.y0), X(m.x4 + m.tongueInset + m.lockLen), Y(m.y0));
      addLine(entities, "CUT", X(m.x5 - m.tongueInset - m.lockLen), Y(m.y0), X(m.x5 - m.tongueInset), Y(m.y0));
    } else {
      addFilletedPolyline(
        entities,
        "CUT",
        [
          [X(m.x4), Y(m.y0)],
          [X(m.x4), Y(m.yTopCover)],
          [X(m.x4 + m.tongueInset), Y(m.yTopCover)],
          [X(m.x4 + m.tongueInset), Y(m.yTopTip)],
          [X(m.x5 - m.tongueInset), Y(m.yTopTip)],
          [X(m.x5 - m.tongueInset), Y(m.yTopCover)],
          [X(m.x5), Y(m.yTopCover)],
          [X(m.x5), Y(m.y0)],
          [X(m.x5), Y(m.y1)]
        ],
        [0, 0, 0, tongueTipR, tongueTipR, 0, 0, 0, 0],
        false
      );
    }
    const backNotchX = m.x4 + m.pMain * 0.34;
    addFilletedPolyline(
      entities,
      "CUT",
      [
        [X(m.x5), Y(m.y1)],
        [X(m.x5 - m.botHookInset), Y(m.yBotMain)],
        [X(backNotchX + m.botNotchSpan / 2), Y(m.yBotMain)],
        [X(backNotchX), Y(m.yBotMain - m.botNotchDepth)],
        [X(backNotchX - m.botNotchSpan * 0.45), Y(m.yBotMain)],
        [X(m.x4 + m.dustRelief), Y(m.yBotMain - m.botNotchDepth * 0.55)],
        [X(m.x4 + m.dustRelief), Y(m.y1)]
      ],
      [0, 2.5, 1.5, 1, 1.5, 2, 0],
      false
    );
    const diagBackEnd = Math.min(m.botMainH, m.pMain * 0.48);
    addLine(entities, "CREASE", X(m.x5), Y(m.y1), X(m.x5 - diagBackEnd), Y(m.y1 + diagBackEnd));
    addFilletedPolyline(
      entities,
      "CUT",
      [
        [X(m.x4), Y(m.y1)],
        [X(m.x4 - m.dustRelief), Y(m.y1)],
        [X(m.x4 - m.dustRelief), Y(m.yBotSide - m.botSideChamfer * 0.25)],
        [X(m.x3 + m.botSideChamfer), Y(m.yBotSide)],
        [X(m.x3 + m.dustRelief), Y(m.yBotSide - m.botSideChamfer * 0.65)],
        [X(m.x3 + m.dustRelief), Y(m.y1)]
      ],
      [0, 0, 2, 2, 2, 0],
      false
    );
    const frontNotchX = m.x2 + m.pMain * 0.34;
    addFilletedPolyline(
      entities,
      "CUT",
      [
        [X(m.x3), Y(m.y1)],
        [X(m.x3 - m.botHookInset), Y(m.yBotMain)],
        [X(frontNotchX + m.botNotchSpan / 2), Y(m.yBotMain)],
        [X(frontNotchX), Y(m.yBotMain - m.botNotchDepth)],
        [X(frontNotchX - m.botNotchSpan * 0.45), Y(m.yBotMain)],
        [X(m.x2 + m.dustRelief), Y(m.yBotMain - m.botNotchDepth * 0.55)],
        [X(m.x2 + m.dustRelief), Y(m.y1)]
      ],
      [0, 2.5, 1.5, 1, 1.5, 2, 0],
      false
    );
    const diagFrontEnd = Math.min(m.botMainH, m.pMain * 0.48);
    addLine(entities, "CREASE", X(m.x3), Y(m.y1), X(m.x3 - diagFrontEnd), Y(m.y1 + diagFrontEnd));
    if (m.glueLap > 0) {
      addFilletedPolyline(
        entities,
        "CUT",
        [
          [X(m.x2), Y(m.y1)],
          [X(m.x2 - m.dustRelief), Y(m.y1)],
          [X(m.x2 - m.dustRelief), Y(m.yBotSide - m.botSideChamfer * 0.25)],
          [X(m.x1 + m.botSideChamfer), Y(m.yBotSide)],
          [X(m.x1), Y(m.yBotSide - m.botSideChamfer * 0.65)],
          [X(m.x1), Y(m.y1)],
          [X(m.x0), Y(m.y1 - m.glueTaper)],
          [X(m.x0), Y(m.y0 + m.glueTaper)],
          [X(m.x1), Y(m.y0)]
        ],
        [0, 0, 2, 2, 2, 0, 1.5, 1.5, 0],
        false
      );
    } else {
      addFilletedPolyline(
        entities,
        "CUT",
        [
          [X(m.x2), Y(m.y1)],
          [X(m.x2 - m.dustRelief), Y(m.y1)],
          [X(m.x2 - m.dustRelief), Y(m.yBotSide - m.botSideChamfer * 0.25)],
          [X(m.x1 + m.botSideChamfer), Y(m.yBotSide)],
          [X(m.x1), Y(m.yBotSide - m.botSideChamfer * 0.65)],
          [X(m.x1), Y(m.y1)],
          [X(m.x1), Y(m.y0)]
        ],
        [0, 0, 2, 2, 2, 0, 0],
        false
      );
    }
    if (m.hangTabEnabled) {
      addLine(entities, "CUT", X(m.x2 + m.tongueInset), Y(m.yTopCover), X(m.x2 + m.tongueInset + m.lockLen), Y(m.yTopCover));
      addLine(entities, "CUT", X(m.x3 - m.tongueInset - m.lockLen), Y(m.yTopCover), X(m.x3 - m.tongueInset), Y(m.yTopCover));
    } else {
      addLine(entities, "CUT", X(m.x4 + m.tongueInset), Y(m.yTopCover), X(m.x4 + m.tongueInset + m.lockLen), Y(m.yTopCover));
      addLine(entities, "CUT", X(m.x5 - m.tongueInset - m.lockLen), Y(m.yTopCover), X(m.x5 - m.tongueInset), Y(m.yTopCover));
    }
    if (m.glueLap > 0) {
      addLine(entities, "CREASE", X(m.x1), Y(m.y0), X(m.x1), Y(m.y1));
    }
    addLine(entities, "CREASE", X(m.x2), Y(m.y0), X(m.x2), Y(m.y1));
    addLine(entities, "CREASE", X(m.x3), Y(m.y0), X(m.x3), Y(m.y1));
    addLine(entities, "CREASE", X(m.x4), Y(m.y0), X(m.x4), Y(m.y1));
    addLine(entities, "CREASE", X(m.x1), Y(m.y0), X(m.x2 - m.dustRelief), Y(m.y0));
    addLine(entities, "CREASE", X(m.x3 + m.dustRelief), Y(m.y0), X(m.x4 - m.dustRelief), Y(m.y0));
    if (m.hangTabEnabled) {
      addLine(entities, "CREASE", X(m.x2), Y(m.y0), X(m.x3), Y(m.y0));
      addLine(
        entities,
        "CREASE",
        X(m.x2 + m.tongueInset + m.lockLen),
        Y(m.yTopCover),
        X(m.x3 - m.tongueInset - m.lockLen),
        Y(m.yTopCover)
      );
    } else {
      addLine(entities, "CREASE", X(m.x4), Y(m.y0), X(m.x5), Y(m.y0));
      addLine(
        entities,
        "CREASE",
        X(m.x4 + m.tongueInset + m.lockLen),
        Y(m.yTopCover),
        X(m.x5 - m.tongueInset - m.lockLen),
        Y(m.yTopCover)
      );
    }
    addLine(entities, "CREASE", X(m.x1), Y(m.y1), X(m.x2 - m.dustRelief), Y(m.y1));
    addLine(entities, "CREASE", X(m.x2 + m.dustRelief), Y(m.y1), X(m.x3), Y(m.y1));
    addLine(entities, "CREASE", X(m.x3 + m.dustRelief), Y(m.y1), X(m.x4 - m.dustRelief), Y(m.y1));
    addLine(entities, "CREASE", X(m.x4 + m.dustRelief), Y(m.y1), X(m.x5), Y(m.y1));
    if (params.windowEnabled) {
      const activePanel = (_a = params.windowPanel) != null ? _a : getDefaultWindowPanel(params.style);
      if (activePanel === "top") {
        const topCx = m.hangTabEnabled ? (m.x2 + m.x3) / 2 : (m.x4 + m.x5) / 2;
        addPreviewWindowEntity(
          entities,
          "CUT",
          params,
          X(topCx),
          Y((m.yTopCover + m.y0) / 2),
          m.pMain,
          m.tuckCoverH,
          false,
          true
        );
      } else {
        addPreviewWindowEntity(
          entities,
          "CUT",
          params,
          X((m.x2 + m.x3) / 2),
          Y((m.y0 + m.y1) / 2),
          m.pMain,
          m.bodyH,
          false,
          true
        );
      }
    }
    if (params.bleed > 0) {
      const b = params.bleed;
      addRect(entities, "BLEED", X(m.x0) - b, Y(topYRef) - b, m.totalW + 2 * b, m.totalH + 2 * b);
    }
    addText(
      entities,
      "DIMENSIONS",
      cx,
      Y(topYRef) - 24,
      `CLB-01 \xB7 CRASH-LOCK BOTTOM${m.hangTabEnabled ? ` + ${m.hangSlotShape === "euro" ? "EURO" : "ROUND"} HANG SLOT` : ""} \xB7 INNER ${formatDim(m.innerL, unit, 1)} \xD7 ${formatDim(m.innerW, unit, 1)} \xD7 ${formatDim(m.innerH, unit, 1)} ${unit}`,
      3.8,
      "center"
    );
    addDim(entities, X(m.x0), Y(topYRef), X(m.x5), Y(topYRef), -14, `BLANK W: ${formatDim(m.totalW, unit, 1)} ${unit}`);
    addDim(entities, X(m.x5), Y(topYRef), X(m.x5), Y(m.yBotMain), 14, `BLANK H: ${formatDim(m.totalH, unit, 1)} ${unit}`);
    addDim(entities, X(m.x2), Y(m.y1), X(m.x3), Y(m.y1), 8, `FRONT: ${formatDim(m.pMain, unit, 1)} ${unit}`);
    addDim(entities, X(m.x1), Y(m.y1), X(m.x2), Y(m.y1), 8, `SIDE: ${formatDim(m.pSide, unit, 1)} ${unit}`);
    addDim(entities, X(m.x0), Y(m.y0), X(m.x0), Y(m.y1), -12, `BODY H: ${formatDim(m.bodyH, unit, 1)} ${unit}`);
    if (m.hangTabEnabled) {
      addDim(entities, X(m.x5), Y(m.yHangTop), X(m.x5), Y(m.y0), 6, `TAB: ${formatDim(m.hangTabH, unit, 1)} ${unit}`);
    }
    if (activeGizmoCollector && activeGizmoCollector.dimensions.length === 0) {
      const midBodyY = Y((m.y0 + m.y1) / 2);
      activeGizmoCollector.dimensions.push(
        {
          id: "length",
          label: "L",
          axis: "x",
          x1: X(m.x2),
          y1: midBodyY,
          x2: X(m.x3),
          y2: midBodyY,
          offset: 0,
          sign: 1,
          scale: 1,
          min: 25,
          max: 600
        },
        {
          id: "width",
          label: "W",
          axis: "x",
          x1: X(m.x1),
          y1: midBodyY,
          x2: X(m.x2),
          y2: midBodyY,
          offset: 0,
          sign: 1,
          scale: 1,
          min: 20,
          max: 600
        },
        {
          id: "height",
          label: "H",
          axis: "y",
          x1: X((m.x2 + m.x3) / 2),
          y1: Y(m.y0),
          x2: X((m.x2 + m.x3) / 2),
          y2: Y(m.y1),
          offset: 0,
          sign: 1,
          scale: 1,
          min: 20,
          max: 600
        }
      );
    }
    const clipPolygon = [
      ...m.glueLap > 0 ? [[X(m.x0), Y(m.y0 + m.glueTaper)]] : [],
      [X(m.x1), Y(m.y0)],
      [X(m.x1), Y(m.yTopDust)],
      [X(m.x2 - m.dustRelief - m.dustTaper), Y(m.yTopDust)],
      [X(m.x2 - m.dustRelief), Y(m.y0)],
      ...m.hangTabEnabled ? [
        [X(m.x2), Y(m.y0)],
        [X(m.x2), Y(m.yTopCover)],
        [X(m.x2 + m.tongueInset), Y(m.yTopCover)],
        [X(m.x2 + m.tongueInset), Y(m.yTopTip)],
        [X(m.x3 - m.tongueInset), Y(m.yTopTip)],
        [X(m.x3 - m.tongueInset), Y(m.yTopCover)],
        [X(m.x3), Y(m.yTopCover)],
        [X(m.x3), Y(m.y0)]
      ] : [],
      [X(m.x3 + m.dustRelief), Y(m.y0)],
      [X(m.x3 + m.dustRelief + m.dustTaper), Y(m.yTopDust)],
      [X(m.x4 - m.dustRelief), Y(m.yTopDust)],
      [X(m.x4 - m.dustRelief), Y(m.y0)],
      ...m.hangTabEnabled ? [
        [X(m.x4), Y(m.y0)],
        [X(m.x4), Y(m.yHangTop)],
        [X(m.x5), Y(m.yHangTop)],
        [X(m.x5), Y(m.y0)]
      ] : [
        [X(m.x4), Y(m.y0)],
        [X(m.x4), Y(m.yTopCover)],
        [X(m.x4 + m.tongueInset), Y(m.yTopCover)],
        [X(m.x4 + m.tongueInset), Y(m.yTopTip)],
        [X(m.x5 - m.tongueInset), Y(m.yTopTip)],
        [X(m.x5 - m.tongueInset), Y(m.yTopCover)],
        [X(m.x5), Y(m.yTopCover)],
        [X(m.x5), Y(m.y0)]
      ],
      [X(m.x5), Y(m.y1)],
      [X(m.x5 - m.botHookInset), Y(m.yBotMain)],
      [X(backNotchX + m.botNotchSpan / 2), Y(m.yBotMain)],
      [X(backNotchX), Y(m.yBotMain - m.botNotchDepth)],
      [X(backNotchX - m.botNotchSpan * 0.45), Y(m.yBotMain)],
      [X(m.x4 + m.dustRelief), Y(m.yBotMain - m.botNotchDepth * 0.55)],
      [X(m.x4 + m.dustRelief), Y(m.y1)],
      [X(m.x4 - m.dustRelief), Y(m.y1)],
      [X(m.x4 - m.dustRelief), Y(m.yBotSide - m.botSideChamfer * 0.25)],
      [X(m.x3 + m.botSideChamfer), Y(m.yBotSide)],
      [X(m.x3 + m.dustRelief), Y(m.yBotSide - m.botSideChamfer * 0.65)],
      [X(m.x3 + m.dustRelief), Y(m.y1)],
      [X(m.x3), Y(m.y1)],
      [X(m.x3 - m.botHookInset), Y(m.yBotMain)],
      [X(frontNotchX + m.botNotchSpan / 2), Y(m.yBotMain)],
      [X(frontNotchX), Y(m.yBotMain - m.botNotchDepth)],
      [X(frontNotchX - m.botNotchSpan * 0.45), Y(m.yBotMain)],
      [X(m.x2 + m.dustRelief), Y(m.yBotMain - m.botNotchDepth * 0.55)],
      [X(m.x2 + m.dustRelief), Y(m.y1)],
      [X(m.x2 - m.dustRelief), Y(m.y1)],
      [X(m.x2 - m.dustRelief), Y(m.yBotSide - m.botSideChamfer * 0.25)],
      [X(m.x1 + m.botSideChamfer), Y(m.yBotSide)],
      [X(m.x1), Y(m.yBotSide - m.botSideChamfer * 0.65)],
      [X(m.x1), Y(m.y1)],
      ...m.glueLap > 0 ? [[X(m.x0), Y(m.y1 - m.glueTaper)]] : []
    ];
    const { cutLengthMm, creaseLengthMm } = measureLengths(entities);
    return {
      entities,
      bounds: {
        minX: X(m.x0) - params.bleed,
        minY: Y(topYRef) - params.bleed,
        maxX: X(m.x5) + params.bleed,
        maxY: Y(m.yBotMain) + params.bleed
      },
      wrapPlacement: {
        targetId: "carton",
        centerX: cx,
        centerY: cy,
        width: m.totalW,
        height: m.totalH,
        outline: clipPolygon
      },
      summary: {
        id: "CARTON-CLB",
        code: "CARTON-CLB",
        name: "Crash-Lock Bottom Retail Carton",
        innerDimensions: { l: m.innerL, w: m.innerW, h: m.innerH },
        outerDimensions: { l: m.innerL + 2 * m.T, w: m.innerW + 2 * m.T, h: m.innerH + 2 * m.T },
        flatBlankWidth: m.totalW,
        flatBlankHeight: m.totalH,
        creaseOffset: m.T,
        vGrooveKerf: 0,
        cutLengthMm,
        creaseLengthMm,
        areaSqM: m.totalW * m.totalH / 1e6,
        notes: `Auto-lock base w/ 45\xB0 glue creases \xB7 ${m.hangTabEnabled ? `${formatDim(m.hangTabH, unit, 1)}${unit} hanging tab (${m.hangSlotShape === "euro" ? "euro slot" : `\xD8${formatDim(m.hangHoleR * 2, unit, 1)}${unit} round cut`})` : "standard tuck top"}`
      }
    };
  }
  function buildPaperBagDieline(originX, originY, params) {
    const entities = [];
    const m = computeBagMetrics(params);
    const unit = params.unit;
    const cx = originX + m.totalW / 2;
    const cy = originY - m.yTopEdge;
    const X = (v2) => cx + v2;
    const Y = (v2) => cy + v2;
    const outlinePts = m.glueLap > 0 ? [
      [X(m.x0), Y(m.yTopEdge + m.glueTaper)],
      [X(m.x1), Y(m.yTopEdge)],
      [X(m.x5), Y(m.yTopEdge)],
      [X(m.x5), Y(m.yBotEdge)],
      [X(m.x1), Y(m.yBotEdge)],
      [X(m.x0), Y(m.yBotEdge - m.glueTaper)]
    ] : [
      [X(m.x1), Y(m.yTopEdge)],
      [X(m.x5), Y(m.yTopEdge)],
      [X(m.x5), Y(m.yBotEdge)],
      [X(m.x1), Y(m.yBotEdge)]
    ];
    if (m.glueLap > 0) {
      addFilletedPolyline(entities, "CUT", outlinePts, [1.5, 0, 0, 0, 0, 1.5], true);
    } else {
      addPolyline(entities, "CUT", outlinePts, true);
    }
    const frontCx = (m.x1 + m.x2) / 2;
    const backCx = (m.x3 + m.x4) / 2;
    const halfSpan = m.holeSpan / 2;
    const holeCenters = [
      [frontCx - halfSpan, m.yTopCrease - m.holeDrop],
      [frontCx + halfSpan, m.yTopCrease - m.holeDrop],
      [frontCx - halfSpan, m.yTopCrease + m.holeDrop],
      [frontCx + halfSpan, m.yTopCrease + m.holeDrop],
      [backCx - halfSpan, m.yTopCrease - m.holeDrop],
      [backCx + halfSpan, m.yTopCrease - m.holeDrop],
      [backCx - halfSpan, m.yTopCrease + m.holeDrop],
      [backCx + halfSpan, m.yTopCrease + m.holeDrop]
    ];
    for (const [hx, hy] of holeCenters) {
      entities.push({
        kind: "circle",
        layer: "CUT",
        cx: X(hx),
        cy: Y(hy),
        r: m.holeR
      });
    }
    if (m.glueLap > 0) {
      addLine(entities, "CREASE", X(m.x1), Y(m.yTopEdge), X(m.x1), Y(m.yBotEdge));
    }
    addLine(entities, "CREASE", X(m.x2), Y(m.yTopEdge), X(m.x2), Y(m.yBotEdge));
    addLine(entities, "CREASE", X(m.x3), Y(m.yTopEdge), X(m.x3), Y(m.yBotEdge));
    addLine(entities, "CREASE", X(m.x4), Y(m.yTopEdge), X(m.x4), Y(m.yBotEdge));
    const xLeftCrease = m.glueLap > 0 ? X(m.x0) : X(m.x1);
    addLine(entities, "CREASE", xLeftCrease, Y(m.yTopCrease), X(m.x5), Y(m.yTopCrease));
    addLine(entities, "CREASE", xLeftCrease, Y(m.yBotCrease), X(m.x5), Y(m.yBotCrease));
    addLine(entities, "FOLD", X(m.xMidR), Y(m.yTopEdge), X(m.xMidR), Y(m.yBotEdge));
    addLine(entities, "FOLD", X(m.xMidL), Y(m.yTopEdge), X(m.xMidL), Y(m.yBotEdge));
    addLine(entities, "FOLD", xLeftCrease, Y(m.yGussetFlat), X(m.x5), Y(m.yGussetFlat));
    const wingDx = Math.min(m.botFlapH, m.pFront * 0.48);
    addLine(entities, "FOLD", X(m.xMidR), Y(m.yGussetFlat), X(m.x2), Y(m.yBotCrease));
    addLine(entities, "FOLD", X(m.xMidR), Y(m.yGussetFlat), X(m.x3), Y(m.yBotCrease));
    addLine(entities, "FOLD", X(m.x2), Y(m.yBotCrease), X(m.x2 - wingDx), Y(m.yBotEdge));
    addLine(entities, "FOLD", X(m.x3), Y(m.yBotCrease), X(m.x3 + wingDx), Y(m.yBotEdge));
    addLine(entities, "FOLD", X(m.xMidL), Y(m.yGussetFlat), X(m.x4), Y(m.yBotCrease));
    addLine(entities, "FOLD", X(m.xMidL), Y(m.yGussetFlat), X(m.x5), Y(m.yBotCrease));
    addLine(entities, "FOLD", X(m.x4), Y(m.yBotCrease), X(m.x4 - wingDx), Y(m.yBotEdge));
    addLine(entities, "FOLD", X(m.x1), Y(m.yBotCrease), X(m.x1 + wingDx), Y(m.yBotEdge));
    const yBotHalfLap = Y(m.yBotCrease + m.halfGusset);
    addLine(entities, "FOLD", X(m.x1), yBotHalfLap, X(m.x2), yBotHalfLap);
    addLine(entities, "FOLD", X(m.x3), yBotHalfLap, X(m.x4), yBotHalfLap);
    if (params.windowEnabled) {
      const bodySpanH = m.bodyH - m.cuffH * 0.25;
      const panelCy = Y(m.yTopCrease + m.cuffH * 0.25 + bodySpanH / 2);
      addPreviewWindowEntity(entities, "CUT", params, X(frontCx), panelCy, m.pFront, bodySpanH, false, true);
    }
    if (params.bleed > 0) {
      const b = params.bleed;
      addRect(entities, "BLEED", X(m.x0) - b, Y(m.yTopEdge) - b, m.totalW + 2 * b, m.totalH + 2 * b);
    }
    addText(
      entities,
      "DIMENSIONS",
      cx,
      Y(m.yTopEdge) - 22,
      `BAG-01 \xB7 GUSSETED PAPER BAG \xB7 INNER ${formatDim(m.innerL, unit, 1)} \xD7 ${formatDim(m.innerW, unit, 1)} \xD7 ${formatDim(m.innerH, unit, 1)} ${unit} \xB7 T=${formatDim(m.T, unit, 2)}${unit}`,
      3.8,
      "center"
    );
    addDim(entities, X(m.x0), Y(m.yBotEdge), X(m.x5), Y(m.yBotEdge), 16, `BLANK W: ${formatDim(m.totalW, unit, 1)} ${unit}`);
    addDim(entities, X(m.x5), Y(m.yTopEdge), X(m.x5), Y(m.yBotEdge), 16, `BLANK H: ${formatDim(m.totalH, unit, 1)} ${unit}`);
    addDim(entities, X(m.x1), Y(m.yTopEdge), X(m.x2), Y(m.yTopEdge), -12, `FRONT: ${formatDim(m.pFront, unit, 1)} ${unit}`);
    addDim(entities, X(m.x2), Y(m.yTopEdge), X(m.x3), Y(m.yTopEdge), -12, `GUSSET: ${formatDim(m.pGusset, unit, 1)} ${unit}`);
    addDim(entities, X(m.x3), Y(m.yTopCrease), X(m.x3), Y(m.yBotCrease), 6, `BODY H: ${formatDim(m.bodyH, unit, 1)} ${unit}`);
    if (activeGizmoCollector && activeGizmoCollector.dimensions.length === 0) {
      const midBagY = Y((m.yTopCrease + m.yBotCrease) / 2);
      activeGizmoCollector.dimensions.push(
        {
          id: "length",
          label: "L",
          axis: "x",
          x1: X(m.x1),
          y1: midBagY,
          x2: X(m.x2),
          y2: midBagY,
          offset: 0,
          sign: 1,
          scale: 1,
          min: 30,
          max: 600
        },
        {
          id: "width",
          label: "W",
          axis: "x",
          x1: X(m.x2),
          y1: midBagY,
          x2: X(m.x3),
          y2: midBagY,
          offset: 0,
          sign: 1,
          scale: 1,
          min: 20,
          max: 400
        },
        {
          id: "height",
          label: "H",
          axis: "y",
          x1: X(m.x5),
          y1: Y(m.yTopCrease),
          x2: X(m.x5),
          y2: Y(m.yBotCrease),
          offset: 0,
          sign: 1,
          scale: 1,
          min: 40,
          max: 600
        }
      );
    }
    const { cutLengthMm, creaseLengthMm } = measureLengths(entities);
    return {
      entities,
      bounds: {
        minX: X(m.x0) - params.bleed,
        minY: Y(m.yTopEdge) - params.bleed,
        maxX: X(m.x5) + params.bleed,
        maxY: Y(m.yBotEdge) + params.bleed
      },
      wrapPlacement: {
        targetId: "bag",
        centerX: cx,
        centerY: cy,
        width: m.totalW,
        height: m.totalH,
        outline: outlinePts
      },
      summary: {
        id: "BAG-01",
        code: "BAG-01",
        name: "Gusseted Paper Bag Blank",
        innerDimensions: { l: m.innerL, w: m.innerW, h: m.innerH },
        outerDimensions: { l: m.innerL + 2 * m.T, w: m.innerW + 2 * m.T, h: m.innerH + m.T },
        flatBlankWidth: m.totalW,
        flatBlankHeight: m.totalH,
        creaseOffset: m.T,
        vGrooveKerf: 0,
        cutLengthMm,
        creaseLengthMm,
        areaSqM: m.totalW * m.totalH / 1e6,
        notes: `Sheet T=${formatDim(m.T, unit, 2)}${unit} \xB7 ${formatDim(m.cuffH, unit, 1)}${unit} turnover cuff \xB7 8\xD7 \xD8${formatDim(m.holeR * 2, unit, 1)}${unit} handle holes \xB7 ${formatDim(m.botOverlap, unit, 1)}${unit} bottom overlap`
      }
    };
  }
  function sampleFilletedPolylinePoints(pts, radii, closed = false, arcSegments = 8) {
    var _a;
    const n2 = pts.length;
    if (n2 < 2) return pts;
    const out = [];
    for (let i2 = 0; i2 < n2; i2++) {
      const p2 = pts[i2];
      const r2 = (_a = radii[i2]) != null ? _a : 0;
      if (r2 <= 0.05 || !closed && (i2 === 0 || i2 === n2 - 1)) {
        out.push(p2);
        continue;
      }
      const prev = pts[(i2 - 1 + n2) % n2];
      const next = pts[(i2 + 1) % n2];
      const v1x = prev[0] - p2[0];
      const v1y = prev[1] - p2[1];
      const v2x = next[0] - p2[0];
      const v2y = next[1] - p2[1];
      const l1 = Math.hypot(v1x, v1y);
      const l2 = Math.hypot(v2x, v2y);
      if (l1 < 1e-4 || l2 < 1e-4) {
        out.push(p2);
        continue;
      }
      const u1x = v1x / l1;
      const u1y = v1y / l1;
      const u2x = v2x / l2;
      const u2y = v2y / l2;
      const dot = Math.max(-1, Math.min(1, u1x * u2x + u1y * u2y));
      const theta = Math.acos(dot);
      if (theta < 0.02 || theta > Math.PI - 0.02) {
        out.push(p2);
        continue;
      }
      const halfTan = Math.tan(theta / 2);
      const maxD = 0.45 * Math.min(l1, l2);
      const d2 = Math.min(maxD, r2 / halfTan);
      const rEff = d2 * halfTan;
      const t1 = [p2[0] + u1x * d2, p2[1] + u1y * d2];
      const t2 = [p2[0] + u2x * d2, p2[1] + u2y * d2];
      const bx = u1x + u2x;
      const by = u1y + u2y;
      const bLen = Math.hypot(bx, by) || 1;
      const distC = rEff / Math.sin(theta / 2);
      const cx = p2[0] + bx / bLen * distC;
      const cy = p2[1] + by / bLen * distC;
      const a1 = Math.atan2(t1[1] - cy, t1[0] - cx);
      let diff = Math.atan2(t2[1] - cy, t2[0] - cx) - a1;
      while (diff <= -Math.PI) diff += 2 * Math.PI;
      while (diff > Math.PI) diff -= 2 * Math.PI;
      for (let s2 = 0; s2 <= arcSegments; s2++) {
        const ang = a1 + diff * s2 / arcSegments;
        out.push([cx + Math.cos(ang) * rEff, cy + Math.sin(ang) * rEff]);
      }
    }
    return out;
  }
  function offsetPolygonOutward(pts, offset) {
    const n2 = pts.length;
    if (n2 < 3 || offset <= 0) return pts;
    let area2 = 0;
    for (let i2 = 0; i2 < n2; i2++) {
      const a2 = pts[i2];
      const b = pts[(i2 + 1) % n2];
      area2 += a2[0] * b[1] - b[0] * a2[1];
    }
    const sign = area2 >= 0 ? 1 : -1;
    const out = [];
    for (let i2 = 0; i2 < n2; i2++) {
      const prev = pts[(i2 - 1 + n2) % n2];
      const cur = pts[i2];
      const next = pts[(i2 + 1) % n2];
      const d1x = cur[0] - prev[0];
      const d1y = cur[1] - prev[1];
      const l1 = Math.hypot(d1x, d1y);
      const d2x = next[0] - cur[0];
      const d2y = next[1] - cur[1];
      const l2 = Math.hypot(d2x, d2y);
      if (l1 < 1e-4 || l2 < 1e-4) continue;
      const u1x = d1x / l1;
      const u1y = d1y / l1;
      const u2x = d2x / l2;
      const u2y = d2y / l2;
      const n1x = sign * u1y;
      const n1y = -sign * u1x;
      const n2x = sign * u2y;
      const n2y = -sign * u2x;
      const bx = n1x + n2x;
      const by = n1y + n2y;
      const bLenSq = bx * bx + by * by;
      if (bLenSq < 1e-4) {
        out.push([cur[0] + n1x * offset, cur[1] + n1y * offset]);
        continue;
      }
      const denom = n1x * bx + n1y * by;
      if (denom <= 0.15) {
        out.push([cur[0] + n1x * offset, cur[1] + n1y * offset]);
        out.push([cur[0] + n2x * offset, cur[1] + n2y * offset]);
        continue;
      }
      const scale2 = offset / denom;
      if (Math.hypot(bx * scale2, by * scale2) > offset * 2.2) {
        out.push([cur[0] + n1x * offset, cur[1] + n1y * offset]);
        out.push([cur[0] + n2x * offset, cur[1] + n2y * offset]);
      } else {
        out.push([cur[0] + bx * scale2, cur[1] + by * scale2]);
      }
    }
    return out;
  }
  function buildRollEndFrontTuckBox(originX, originY, params) {
    var _a;
    const entities = [];
    const m = computeReftMetrics(params);
    const unit = params.unit;
    const cx = originX + m.totalW / 2;
    const cy = originY - m.yFrontLockEnd;
    const X = (v2) => cx + v2;
    const Y = (v2) => cy + v2;
    const baseMidY = (m.yBaseTop + m.yBaseBot) / 2;
    const outerWingTop = m.yBaseTop + m.wallTrimZ;
    const outerWingBot = m.yBaseBot - m.wallTrimZ;
    const innerWingTop = m.yBaseTop + m.innerWingTrimZ;
    const innerWingBot = m.yBaseBot - m.innerWingTrimZ;
    const tabTrim = 0.6;
    const tab1Y0 = baseMidY + m.slot1Z0 + tabTrim;
    const tab1Y1 = baseMidY + m.slot1Z1 - tabTrim;
    const tab2Y0 = baseMidY + m.slot2Z0 + tabTrim;
    const tab2Y1 = baseMidY + m.slot2Z1 - tabTrim;
    const earFrontClear = 2 * m.T + 0.5;
    const earBackClear = m.T + 0.5;
    const earTopCornerR = Math.min(4.5, m.earW * 0.28);
    const earBotCornerR = Math.min(12, m.earW * 0.6, m.lidDepth * 0.14);
    const dustCornerR = 0.8;
    const isCherry = m.lockType === "cherry";
    const flapL = isCherry ? -m.cherryHingeX : m.xBaseLeft + m.frontFlapInset;
    const flapR = isCherry ? m.cherryHingeX : m.xBaseRight - m.frontFlapInset;
    const tabL0 = -m.frontSlotCenterX - m.frontLockTabW / 2;
    const tabL1 = -m.frontSlotCenterX + m.frontLockTabW / 2;
    const tabR0 = m.frontSlotCenterX - m.frontLockTabW / 2;
    const tabR1 = m.frontSlotCenterX + m.frontLockTabW / 2;
    const tabTipR = Math.min(3.5, m.frontLockTabDepth * 0.55, m.frontLockTabW * 0.2);
    const flapCornerR = Math.min(3, Math.abs(tabL0 - flapL) * 0.35);
    const yCherryTop = m.yLidEnd - m.cherryTopClear;
    const cherryShR = computeCherryWingShoulderR(m);
    let sampledTuck;
    let bleedTuck;
    if (isCherry) {
      const leftCherryPts = [
        [X(flapL), Y(yCherryTop)],
        [X(flapL - m.cherryLockW + cherryShR), Y(yCherryTop)]
      ];
      for (let i2 = 1; i2 <= 8; i2++) {
        const ang = Math.PI / 2 + Math.PI / 2 * (i2 / 8);
        leftCherryPts.push([
          X(flapL - m.cherryLockW + cherryShR + cherryShR * Math.cos(ang)),
          Y(yCherryTop - cherryShR + cherryShR * Math.sin(ang))
        ]);
      }
      const cherryArcH = Math.max(2, yCherryTop - cherryShR - m.yFrontFlapEnd);
      for (let i2 = 1; i2 <= 14; i2++) {
        const t2 = Math.PI / 2 * (i2 / 14);
        leftCherryPts.push([
          X(flapL - m.cherryLockW * Math.cos(t2)),
          Y(yCherryTop - cherryShR - cherryArcH * Math.sin(t2))
        ]);
      }
      const rightCherryPts = [];
      for (let i2 = 1; i2 <= 14; i2++) {
        const t2 = Math.PI / 2 * (1 - i2 / 14);
        rightCherryPts.push([
          X(flapR + m.cherryLockW * Math.cos(t2)),
          Y(yCherryTop - cherryShR - cherryArcH * Math.sin(t2))
        ]);
      }
      for (let i2 = 1; i2 <= 8; i2++) {
        const ang = Math.PI / 2 * (i2 / 8);
        rightCherryPts.push([
          X(flapR + m.cherryLockW - cherryShR + cherryShR * Math.cos(ang)),
          Y(yCherryTop - cherryShR + cherryShR * Math.sin(ang))
        ]);
      }
      rightCherryPts.push([X(flapR), Y(yCherryTop)]);
      const cherryTuckPts = [
        [X(m.xBaseLeft), Y(m.yLidEnd)],
        [X(flapL), Y(m.yLidEnd)],
        ...leftCherryPts,
        ...rightCherryPts,
        [X(flapR), Y(m.yLidEnd)],
        [X(m.xBaseRight), Y(m.yLidEnd)]
      ];
      addPolyline(entities, "CUT", cherryTuckPts, false);
      sampledTuck = cherryTuckPts;
      bleedTuck = flapL - m.cherryLockW >= m.xBaseLeft ? cherryTuckPts : [...leftCherryPts.slice(1), ...rightCherryPts.slice(0, -1)];
    } else {
      const tuckPts = [
        [X(m.xBaseLeft), Y(m.yLidEnd)],
        [X(flapL), Y(m.yLidEnd)],
        [X(flapL), Y(m.yFrontFlapEnd)],
        [X(tabL0), Y(m.yFrontFlapEnd)],
        [X(tabL0 + 0.8), Y(m.yFrontLockEnd)],
        [X(tabL1 - 0.8), Y(m.yFrontLockEnd)],
        [X(tabL1), Y(m.yFrontFlapEnd)],
        [X(tabR0), Y(m.yFrontFlapEnd)],
        [X(tabR0 + 0.8), Y(m.yFrontLockEnd)],
        [X(tabR1 - 0.8), Y(m.yFrontLockEnd)],
        [X(tabR1), Y(m.yFrontFlapEnd)],
        [X(flapR), Y(m.yFrontFlapEnd)],
        [X(flapR), Y(m.yLidEnd)],
        [X(m.xBaseRight), Y(m.yLidEnd)]
      ];
      const tuckRadii = [
        0,
        0,
        flapCornerR,
        1.2,
        tabTipR,
        tabTipR,
        1.2,
        1.2,
        tabTipR,
        tabTipR,
        1.2,
        flapCornerR,
        0,
        0
      ];
      addFilletedPolyline(entities, "CUT", tuckPts, tuckRadii, false);
      sampledTuck = sampleFilletedPolylinePoints(tuckPts, tuckRadii, false, 6);
      bleedTuck = sampledTuck;
    }
    const rightEarPts = [
      [X(m.xBaseRight), Y(m.yLidEnd)],
      [X(m.xBaseRight), Y(m.yLidEnd + earFrontClear)],
      [X(m.xBaseRight + m.earW), Y(m.yLidEnd + earFrontClear + m.earTopDrop)],
      [X(m.xBaseRight + m.earW), Y(m.yBackEnd - earBackClear - m.earShoulder)],
      [X(m.xBaseRight), Y(m.yBackEnd - earBackClear)],
      [X(m.xBaseRight), Y(m.yBackEnd)]
    ];
    const rightEarRadii = [0, 0, earTopCornerR, earBotCornerR, 0, 0];
    addFilletedPolyline(entities, "CUT", rightEarPts, rightEarRadii, false);
    addFilletedPolyline(
      entities,
      "CUT",
      [
        [X(m.xBaseRight), Y(m.yBackEnd)],
        [X(m.xBaseRight), Y(m.yBackEnd + m.dustInsetTop)],
        [X(m.xBaseRight + m.dustW), Y(m.yBackEnd + m.dustInsetTop)],
        [X(m.xBaseRight + m.dustW), Y(m.yBaseTop - m.dustInsetTop)],
        [X(m.xBaseRight), Y(m.yBaseTop - m.dustInsetTop)],
        [X(m.xBaseRight), Y(outerWingTop)],
        [X(m.xRRoll1), Y(outerWingTop)],
        [X(m.xRRoll2), Y(innerWingTop)],
        [X(m.xRInnerEnd), Y(innerWingTop)],
        [X(m.xRInnerEnd), Y(tab1Y0)],
        [X(m.xRTab), Y(tab1Y0)],
        [X(m.xRTab), Y(tab1Y1)],
        [X(m.xRInnerEnd), Y(tab1Y1)],
        [X(m.xRInnerEnd), Y(tab2Y0)],
        [X(m.xRTab), Y(tab2Y0)],
        [X(m.xRTab), Y(tab2Y1)],
        [X(m.xRInnerEnd), Y(tab2Y1)],
        [X(m.xRInnerEnd), Y(innerWingBot)],
        [X(m.xRRoll2), Y(innerWingBot)],
        [X(m.xRRoll1), Y(outerWingBot)],
        [X(m.xBaseRight), Y(outerWingBot)],
        [X(m.xBaseRight), Y(m.yBaseBot)]
      ],
      [
        0,
        0,
        dustCornerR,
        dustCornerR,
        0,
        0,
        0,
        0,
        0,
        0.8,
        1,
        1,
        0.8,
        0.8,
        1,
        1,
        0.8,
        0,
        0,
        0,
        0,
        0
      ],
      false
    );
    addFilletedPolyline(
      entities,
      "CUT",
      [
        [X(m.xBaseRight), Y(m.yBaseBot)],
        [X(m.xBaseRight), Y(m.yBaseBot + m.dustInsetTop)],
        [X(m.xBaseRight + m.dustW), Y(m.yBaseBot + m.dustInsetTop)],
        [X(m.xBaseRight + m.dustW), Y(m.yFrontEnd)],
        [X(m.xBaseRight), Y(m.yFrontEnd)],
        [X(m.xBaseLeft), Y(m.yFrontEnd)],
        [X(m.xBaseLeft - m.dustW), Y(m.yFrontEnd)],
        [X(m.xBaseLeft - m.dustW), Y(m.yBaseBot + m.dustInsetTop)],
        [X(m.xBaseLeft), Y(m.yBaseBot + m.dustInsetTop)],
        [X(m.xBaseLeft), Y(m.yBaseBot)]
      ],
      [0, 0, dustCornerR, dustCornerR, 0, 0, dustCornerR, dustCornerR, 0, 0],
      false
    );
    addFilletedPolyline(
      entities,
      "CUT",
      [
        [X(m.xBaseLeft), Y(m.yBaseBot)],
        [X(m.xBaseLeft), Y(outerWingBot)],
        [X(m.xLRoll1), Y(outerWingBot)],
        [X(m.xLRoll2), Y(innerWingBot)],
        [X(m.xLInnerEnd), Y(innerWingBot)],
        [X(m.xLInnerEnd), Y(tab2Y1)],
        [X(m.xLTab), Y(tab2Y1)],
        [X(m.xLTab), Y(tab2Y0)],
        [X(m.xLInnerEnd), Y(tab2Y0)],
        [X(m.xLInnerEnd), Y(tab1Y1)],
        [X(m.xLTab), Y(tab1Y1)],
        [X(m.xLTab), Y(tab1Y0)],
        [X(m.xLInnerEnd), Y(tab1Y0)],
        [X(m.xLInnerEnd), Y(innerWingTop)],
        [X(m.xLRoll2), Y(innerWingTop)],
        [X(m.xLRoll1), Y(outerWingTop)],
        [X(m.xBaseLeft), Y(outerWingTop)],
        [X(m.xBaseLeft), Y(m.yBaseTop - m.dustInsetTop)],
        [X(m.xBaseLeft - m.dustW), Y(m.yBaseTop - m.dustInsetTop)],
        [X(m.xBaseLeft - m.dustW), Y(m.yBackEnd + m.dustInsetTop)],
        [X(m.xBaseLeft), Y(m.yBackEnd + m.dustInsetTop)],
        [X(m.xBaseLeft), Y(m.yBackEnd)]
      ],
      [
        0,
        0,
        0,
        0,
        0,
        0.8,
        1,
        1,
        0.8,
        0.8,
        1,
        1,
        0.8,
        0,
        0,
        0,
        0,
        0,
        dustCornerR,
        dustCornerR,
        0,
        0
      ],
      false
    );
    const leftEarPts = [
      [X(m.xBaseLeft), Y(m.yBackEnd)],
      [X(m.xBaseLeft), Y(m.yBackEnd - earBackClear)],
      [X(m.xBaseLeft - m.earW), Y(m.yBackEnd - earBackClear - m.earShoulder)],
      [X(m.xBaseLeft - m.earW), Y(m.yLidEnd + earFrontClear + m.earTopDrop)],
      [X(m.xBaseLeft), Y(m.yLidEnd + earFrontClear)],
      [X(m.xBaseLeft), Y(m.yLidEnd)]
    ];
    const leftEarRadii = [0, 0, earBotCornerR, earTopCornerR, 0, 0];
    addFilletedPolyline(entities, "CUT", leftEarPts, leftEarRadii, false);
    const slotLX = X(m.xBaseLeft + m.slotOffsetFromEdge);
    const slotRX = X(m.xBaseRight - m.slotOffsetFromEdge - m.slotW);
    const slot1Y = Y(baseMidY + m.slot1Z0);
    const slot2Y = Y(baseMidY + m.slot2Z0);
    addRect(entities, "CUT", slotLX, slot1Y, m.slotW, m.slotLen);
    addRect(entities, "CUT", slotLX, slot2Y, m.slotW, m.slotLen);
    addRect(entities, "CUT", slotRX, slot1Y, m.slotW, m.slotLen);
    addRect(entities, "CUT", slotRX, slot2Y, m.slotW, m.slotLen);
    if (isCherry) {
      const cSlotY = Y(m.yBaseBot + m.cherrySlotCenterZ) - m.cherrySlotH / 2;
      addRect(
        entities,
        "CUT",
        X(-m.cherryHingeX + m.T / 2) - m.cherrySlotW / 2,
        cSlotY,
        m.cherrySlotW,
        m.cherrySlotH
      );
      addRect(
        entities,
        "CUT",
        X(m.cherryHingeX - m.T / 2) - m.cherrySlotW / 2,
        cSlotY,
        m.cherrySlotW,
        m.cherrySlotH
      );
    } else {
      const fSlotY = Y(m.yBaseBot + m.frontSlotDistFromBottom + m.T / 2) - m.frontSlotH / 2;
      addRect(
        entities,
        "CUT",
        X(-m.frontSlotCenterX) - m.frontSlotW / 2,
        fSlotY,
        m.frontSlotW,
        m.frontSlotH
      );
      addRect(
        entities,
        "CUT",
        X(m.frontSlotCenterX) - m.frontSlotW / 2,
        fSlotY,
        m.frontSlotW,
        m.frontSlotH
      );
    }
    addLine(entities, "CREASE", X(m.xBaseLeft), Y(m.yBaseBot), X(m.xBaseRight), Y(m.yBaseBot));
    addLine(entities, "CREASE", X(m.xBaseLeft), Y(m.yBaseTop), X(m.xBaseRight), Y(m.yBaseTop));
    addLine(entities, "CREASE", X(m.xBaseLeft), Y(m.yBackEnd), X(m.xBaseRight), Y(m.yBackEnd));
    addLine(entities, "CREASE", X(flapL), Y(m.yLidEnd), X(flapR), Y(m.yLidEnd));
    if (isCherry) {
      addLine(entities, "CREASE", X(flapL), Y(yCherryTop), X(flapL), Y(m.yFrontFlapEnd));
      addLine(entities, "CREASE", X(flapR), Y(yCherryTop), X(flapR), Y(m.yFrontFlapEnd));
    } else {
      addLine(entities, "CREASE", X(tabL0), Y(m.yFrontFlapEnd), X(tabL1), Y(m.yFrontFlapEnd));
      addLine(entities, "CREASE", X(tabR0), Y(m.yFrontFlapEnd), X(tabR1), Y(m.yFrontFlapEnd));
    }
    addLine(entities, "CREASE", X(m.xBaseLeft), Y(outerWingTop), X(m.xBaseLeft), Y(outerWingBot));
    addLine(entities, "CREASE", X(m.xBaseRight), Y(outerWingTop), X(m.xBaseRight), Y(outerWingBot));
    addLine(entities, "CREASE", X(m.xLRoll1), Y(outerWingTop), X(m.xLRoll1), Y(outerWingBot));
    addLine(entities, "CREASE", X(m.xLRoll2), Y(innerWingTop), X(m.xLRoll2), Y(innerWingBot));
    addLine(entities, "CREASE", X(m.xRRoll1), Y(outerWingTop), X(m.xRRoll1), Y(outerWingBot));
    addLine(entities, "CREASE", X(m.xRRoll2), Y(innerWingTop), X(m.xRRoll2), Y(innerWingBot));
    addLine(
      entities,
      "CREASE",
      X(m.xBaseLeft),
      Y(m.yBaseBot + m.dustInsetTop),
      X(m.xBaseLeft),
      Y(m.yFrontEnd)
    );
    addLine(
      entities,
      "CREASE",
      X(m.xBaseRight),
      Y(m.yBaseBot + m.dustInsetTop),
      X(m.xBaseRight),
      Y(m.yFrontEnd)
    );
    addLine(
      entities,
      "CREASE",
      X(m.xBaseLeft),
      Y(m.yBackEnd + m.dustInsetTop),
      X(m.xBaseLeft),
      Y(m.yBaseTop - m.dustInsetTop)
    );
    addLine(
      entities,
      "CREASE",
      X(m.xBaseRight),
      Y(m.yBackEnd + m.dustInsetTop),
      X(m.xBaseRight),
      Y(m.yBaseTop - m.dustInsetTop)
    );
    addLine(
      entities,
      "CREASE",
      X(m.xBaseLeft),
      Y(m.yLidEnd + earFrontClear),
      X(m.xBaseLeft),
      Y(m.yBackEnd - earBackClear)
    );
    addLine(
      entities,
      "CREASE",
      X(m.xBaseRight),
      Y(m.yLidEnd + earFrontClear),
      X(m.xBaseRight),
      Y(m.yBackEnd - earBackClear)
    );
    if (params.windowEnabled) {
      const activePanel = (_a = params.windowPanel) != null ? _a : getDefaultWindowPanel(params.style);
      if (activePanel === "top") {
        addPreviewWindowEntity(
          entities,
          "CUT",
          params,
          cx,
          Y((m.yLidEnd + m.yBackEnd) / 2),
          m.baseW,
          m.lidDepth,
          false,
          true
        );
      } else {
        addPreviewWindowEntity(
          entities,
          "CUT",
          params,
          cx,
          Y((m.yBaseBot + m.yFrontEnd) / 2),
          m.baseW,
          m.wallH,
          false,
          true
        );
      }
    }
    const sampledRightEar = sampleFilletedPolylinePoints(rightEarPts, rightEarRadii, false, 7);
    const sampledLeftEar = sampleFilletedPolylinePoints(leftEarPts, leftEarRadii, false, 7);
    const bleedEnvelope = [
      ...bleedTuck,
      [X(m.xBaseRight + m.earW), Y(m.yLidEnd + earFrontClear + m.earTopDrop)],
      [X(m.xBaseRight + m.earW), Y(m.yBackEnd - earBackClear - m.earShoulder)],
      [X(m.xBaseRight + m.dustW), Y(m.yBackEnd + m.dustInsetTop)],
      [X(m.xBaseRight + m.dustW), Y(m.yBaseTop - m.dustInsetTop)],
      [X(m.xRInnerEnd), Y(innerWingTop)],
      [X(m.xRTab), Y(tab1Y0)],
      [X(m.xRTab), Y(tab2Y1)],
      [X(m.xRInnerEnd), Y(innerWingBot)],
      [X(m.xBaseRight + m.dustW), Y(m.yBaseBot + m.dustInsetTop)],
      [X(m.xBaseRight + m.dustW), Y(m.yFrontEnd)],
      [X(m.xBaseLeft - m.dustW), Y(m.yFrontEnd)],
      [X(m.xBaseLeft - m.dustW), Y(m.yBaseBot + m.dustInsetTop)],
      [X(m.xLInnerEnd), Y(innerWingBot)],
      [X(m.xLTab), Y(tab2Y1)],
      [X(m.xLTab), Y(tab1Y0)],
      [X(m.xLInnerEnd), Y(innerWingTop)],
      [X(m.xBaseLeft - m.dustW), Y(m.yBaseTop - m.dustInsetTop)],
      [X(m.xBaseLeft - m.dustW), Y(m.yBackEnd + m.dustInsetTop)],
      [X(m.xBaseLeft - m.earW), Y(m.yBackEnd - earBackClear - m.earShoulder)],
      [X(m.xBaseLeft - m.earW), Y(m.yLidEnd + earFrontClear + m.earTopDrop)]
    ];
    if (params.bleed > 0) {
      const bleedPoly = offsetPolygonOutward(bleedEnvelope, params.bleed);
      addPolyline(entities, "BLEED", bleedPoly, true);
    }
    const leftBoundX = Math.min(
      m.xLTab,
      isCherry ? -(m.cherryHingeX + m.cherryLockW) : m.xLTab
    );
    const rightBoundX = Math.max(
      m.xRTab,
      isCherry ? m.cherryHingeX + m.cherryLockW : m.xRTab
    );
    addText(
      entities,
      "DIMENSIONS",
      cx,
      Y(m.yFrontLockEnd) - 24,
      `REFT-01 \xB7 ROLL-END FRONT TUCK BOX (${isCherry ? "CHERRY LOCKS \xB7 CBPB 036" : "FEFCO 0427"}) \xB7 INNER ${formatDim(m.innerL, unit, 1)} \xD7 ${formatDim(m.innerW, unit, 1)} \xD7 ${formatDim(m.innerH, unit, 1)} ${unit}`,
      3.8,
      "center"
    );
    addDim(
      entities,
      X(leftBoundX),
      Y(m.yFrontLockEnd),
      X(rightBoundX),
      Y(m.yFrontLockEnd),
      -14,
      `BLANK W: ${formatDim(m.totalW, unit, 1)} ${unit}`
    );
    addDim(
      entities,
      X(rightBoundX),
      Y(m.yFrontLockEnd),
      X(rightBoundX),
      Y(m.yFrontEnd),
      14,
      `BLANK H: ${formatDim(m.totalH, unit, 1)} ${unit}`
    );
    addDim(
      entities,
      X(m.xBaseLeft),
      Y(m.yFrontEnd),
      X(m.xBaseRight),
      Y(m.yFrontEnd),
      8,
      `FRONT: ${formatDim(m.baseW, unit, 1)} ${unit}`
    );
    addDim(
      entities,
      X(m.xBaseLeft),
      Y(m.yBaseTop),
      X(m.xBaseLeft),
      Y(m.yBaseBot),
      -6,
      `DEPTH: ${formatDim(m.baseD, unit, 1)} ${unit}`
    );
    if (activeGizmoCollector && activeGizmoCollector.dimensions.length === 0) {
      const baseMidY2 = Y((m.yBaseTop + m.yBaseBot) / 2);
      activeGizmoCollector.dimensions.push(
        {
          id: "length",
          label: "L",
          axis: "x",
          x1: X(m.xBaseLeft),
          y1: baseMidY2,
          x2: X(m.xBaseRight),
          y2: baseMidY2,
          offset: 0,
          sign: 1,
          scale: 2,
          min: 30,
          max: 600
        },
        {
          id: "width",
          label: "W",
          axis: "y",
          x1: cx,
          y1: Y(m.yBaseTop),
          x2: cx,
          y2: Y(m.yBaseBot),
          offset: 0,
          sign: 1,
          scale: 2,
          min: 30,
          max: 600
        },
        {
          id: "height",
          label: "H",
          axis: "y",
          x1: X(m.xBaseRight),
          y1: Y(m.yBaseBot),
          x2: X(m.xBaseRight),
          y2: Y(m.yFrontEnd),
          offset: 0,
          sign: 1,
          scale: 1,
          min: 15,
          max: 350
        }
      );
    }
    const clipPolygon = [
      ...sampledTuck,
      ...sampledRightEar.slice(1),
      [X(m.xBaseRight + m.dustW), Y(m.yBackEnd + m.dustInsetTop)],
      [X(m.xBaseRight + m.dustW), Y(m.yBaseTop - m.dustInsetTop)],
      [X(m.xBaseRight), Y(outerWingTop)],
      [X(m.xRRoll1), Y(outerWingTop)],
      [X(m.xRRoll2), Y(innerWingTop)],
      [X(m.xRInnerEnd), Y(innerWingTop)],
      [X(m.xRTab), Y(tab1Y0)],
      [X(m.xRTab), Y(tab2Y1)],
      [X(m.xRInnerEnd), Y(innerWingBot)],
      [X(m.xRRoll2), Y(innerWingBot)],
      [X(m.xRRoll1), Y(outerWingBot)],
      [X(m.xBaseRight), Y(outerWingBot)],
      [X(m.xBaseRight + m.dustW), Y(m.yBaseBot + m.dustInsetTop)],
      [X(m.xBaseRight + m.dustW), Y(m.yFrontEnd)],
      [X(m.xBaseLeft - m.dustW), Y(m.yFrontEnd)],
      [X(m.xBaseLeft - m.dustW), Y(m.yBaseBot + m.dustInsetTop)],
      [X(m.xBaseLeft), Y(outerWingBot)],
      [X(m.xLRoll1), Y(outerWingBot)],
      [X(m.xLRoll2), Y(innerWingBot)],
      [X(m.xLInnerEnd), Y(innerWingBot)],
      [X(m.xLTab), Y(tab2Y1)],
      [X(m.xLTab), Y(tab1Y0)],
      [X(m.xLInnerEnd), Y(innerWingTop)],
      [X(m.xLRoll2), Y(innerWingTop)],
      [X(m.xLRoll1), Y(outerWingTop)],
      [X(m.xBaseLeft), Y(outerWingTop)],
      [X(m.xBaseLeft - m.dustW), Y(m.yBaseTop - m.dustInsetTop)],
      [X(m.xBaseLeft - m.dustW), Y(m.yBackEnd + m.dustInsetTop)],
      ...sampledLeftEar
    ];
    const { cutLengthMm, creaseLengthMm } = measureLengths(entities);
    return {
      entities,
      bounds: {
        minX: X(leftBoundX) - params.bleed,
        minY: Y(m.yFrontLockEnd) - params.bleed,
        maxX: X(rightBoundX) + params.bleed,
        maxY: Y(m.yFrontEnd) + params.bleed
      },
      wrapPlacement: {
        targetId: "carton",
        centerX: cx,
        centerY: cy,
        width: m.totalW,
        height: m.totalH,
        outline: clipPolygon
      },
      summary: {
        id: "REFT-01",
        code: "REFT-01",
        name: "Roll-End Front Tuck Box",
        innerDimensions: { l: m.innerL, w: m.innerW, h: m.innerH },
        outerDimensions: { l: m.baseW, w: m.baseD, h: m.wallH + m.T },
        flatBlankWidth: m.totalW,
        flatBlankHeight: m.totalH,
        creaseOffset: m.rollBridge,
        vGrooveKerf: 0,
        cutLengthMm,
        creaseLengthMm,
        areaSqM: m.totalW * m.totalH / 1e6,
        notes: isCherry ? `Roll-End Front Tuck (Cherry Locks) \xB7 T=${formatDim(m.T, unit, 2)}${unit} \xB7 4 locked wall dust flaps, roll-end wings (4 base slots) & 2 curved side cherry locks (2 vertical front slots)` : `FEFCO 0427 mailer \xB7 T=${formatDim(m.T, unit, 2)}${unit} \xB7 4 locked wall dust flaps, roll-end wings (4 base slots) & 2 front locking tabs (2 front slots)`
      }
    };
  }
  function buildGableBox(originX, originY, params) {
    var _a;
    const entities = [];
    const m = computeGableMetrics(params);
    const unit = params.unit;
    const cx = originX + m.totalW / 2;
    const cy = originY + m.totalH / 2;
    const X = (v2) => cx + v2;
    const Y = (v2) => cy + v2;
    const frontMidX = (m.x1 + m.x2) / 2;
    const rightMidX = (m.x2 + m.x3) / 2;
    const backMidX = (m.x3 + m.x4) / 2;
    const leftMidX = (m.x4 + m.x5) / 2;
    const addMainTopLoop = (panelL, panelR) => {
      const ridgeL = panelL + m.roofTaper;
      const ridgeR = panelR - m.roofTaper;
      const hornBaseY = m.yRidgeTop - m.hornShoulderH;
      const pts = [
        [X(panelL), Y(m.yEavesTop)],
        [X(ridgeL), Y(m.yRidgeTop)],
        [X(ridgeL), Y(hornBaseY)],
        [X(ridgeL - m.earStepOut), Y(m.yHandleTop)],
        [X(ridgeL + m.notchInset), Y(m.yHandleBar)],
        [X(ridgeR - m.notchInset), Y(m.yHandleBar)],
        [X(ridgeR + m.earStepOut), Y(m.yHandleTop)],
        [X(ridgeR), Y(hornBaseY)],
        [X(ridgeR), Y(m.yRidgeTop)],
        [X(panelR), Y(m.yEavesTop)]
      ];
      const { neckR, tipR, valleyR } = computeGableHornRadii(m);
      const radii = [0, 0, neckR, tipR, valleyR, valleyR, tipR, neckR, 0, 0];
      addFilletedPolyline(entities, "CUT", pts, radii, false);
      return sampleFilletedPolylinePoints(pts, radii, false, 10);
    };
    const frontTopPts = addMainTopLoop(m.x1, m.x2);
    const rightTriPts = [
      [X(m.x2), Y(m.yEavesTop)],
      [X(rightMidX), Y(m.yEavesTop - m.triApexH)],
      [X(m.x3), Y(m.yEavesTop)]
    ];
    const triRadii = [0, m.triApexR, 0];
    addFilletedPolyline(entities, "CUT", rightTriPts, triRadii, false);
    const sampledRightTri = sampleFilletedPolylinePoints(rightTriPts, triRadii, false, 7);
    const backTopPts = addMainTopLoop(m.x3, m.x4);
    const leftTriPts = [
      [X(m.x4), Y(m.yEavesTop)],
      [X(leftMidX), Y(m.yEavesTop - m.triApexH)],
      [X(m.x5), Y(m.yEavesTop)]
    ];
    addFilletedPolyline(entities, "CUT", leftTriPts, triRadii, false);
    const sampledLeftTri = sampleFilletedPolylinePoints(leftTriPts, triRadii, false, 7);
    const notchMid3 = m.x4 - m.botNotchApexOffsetFromRight;
    const notchL3 = notchMid3 - m.botNotchSpan * 0.5;
    const notchR3 = notchMid3 + m.botNotchSpan * 0.5;
    const notchMid1 = m.x2 - m.botNotchApexOffsetFromRight;
    const notchL1 = notchMid1 - m.botNotchSpan * 0.5;
    const notchR1 = notchMid1 + m.botNotchSpan * 0.5;
    const botOutlinePts = [
      [X(m.x5), Y(m.yEavesTop)],
      [X(m.x5), Y(m.yBotCrease)],
      [X(m.x5 - m.botSideChamfer), Y(m.yBotSideEdge)],
      [X(m.x4 + 0.8), Y(m.yBotSideEdge)],
      [X(m.x4 + 0.4), Y(m.yBotCrease)],
      [X(m.x4), Y(m.yBotCrease)],
      [X(m.x4 - 0.3), Y(m.yBotMainEdge)],
      [X(notchR3), Y(m.yBotMainEdge)],
      [X(notchMid3), Y(m.yBotMainEdge - m.botNotchDepth)],
      [X(notchL3), Y(m.yBotMainEdge)],
      [X(m.x3 + 0.3), Y(m.yBotMainEdge)],
      [X(m.x3), Y(m.yBotCrease)],
      [X(m.x3 - m.botSideChamfer), Y(m.yBotSideEdge)],
      [X(m.x2 + 0.8), Y(m.yBotSideEdge)],
      [X(m.x2 + 0.4), Y(m.yBotCrease)],
      [X(m.x2), Y(m.yBotCrease)],
      [X(m.x2 - 0.3), Y(m.yBotMainEdge)],
      [X(notchR1), Y(m.yBotMainEdge)],
      [X(notchMid1), Y(m.yBotMainEdge - m.botNotchDepth)],
      [X(notchL1), Y(m.yBotMainEdge)],
      [X(m.x1 + 0.3), Y(m.yBotMainEdge)],
      [X(m.x1), Y(m.yBotCrease)],
      ...m.glueLap > 0 ? [
        [X(m.x0), Y(m.yBotCrease - m.glueTaper)],
        [X(m.x0), Y(m.yEavesTop + m.glueTaper)]
      ] : [],
      [X(m.x1), Y(m.yEavesTop)]
    ];
    addPolyline(entities, "CUT", botOutlinePts, false);
    for (const hCx of [frontMidX, backMidX]) {
      const hw = m.handHoleW / 2;
      const hh = m.handHoleH / 2;
      const hCy = m.yRidgeTop - m.handHoleCenterOffset;
      addFilletedPolyline(
        entities,
        "CUT",
        [
          [X(hCx - hw), Y(hCy - hh)],
          [X(hCx + hw), Y(hCy - hh)],
          [X(hCx + hw), Y(hCy + hh)],
          [X(hCx - hw), Y(hCy + hh)]
        ],
        [m.handHoleR, m.handHoleR, m.handHoleR, m.handHoleR],
        true
      );
    }
    for (const sCx of [rightMidX, leftMidX]) {
      const slotY = m.yEavesTop - m.triSlotDistFromEaves - m.triSlotH / 2;
      addRect(entities, "CUT", X(sCx - m.triSlotW / 2), Y(slotY), m.triSlotW, m.triSlotH);
    }
    if (params.windowEnabled) {
      const activePanel = (_a = params.windowPanel) != null ? _a : getDefaultWindowPanel(params.style);
      if (activePanel === "top") {
        addPreviewWindowEntity(
          entities,
          "CUT",
          params,
          X(frontMidX),
          Y((m.yRidgeTop + m.yEavesTop) / 2),
          m.ridgeW,
          m.gableSlant,
          false,
          true
        );
      } else {
        addPreviewWindowEntity(
          entities,
          "CUT",
          params,
          X(frontMidX),
          Y((m.yEavesTop + m.yBotCrease) / 2),
          m.pMain,
          m.bodyH,
          false,
          true
        );
      }
    }
    if (m.glueLap > 0) {
      addLine(entities, "CREASE", X(m.x1), Y(m.yEavesTop), X(m.x1), Y(m.yBotCrease));
    }
    addLine(entities, "CREASE", X(m.x2), Y(m.yEavesTop), X(m.x2), Y(m.yBotCrease));
    addLine(entities, "CREASE", X(m.x3), Y(m.yEavesTop), X(m.x3), Y(m.yBotCrease));
    addLine(entities, "CREASE", X(m.x4), Y(m.yEavesTop), X(m.x4), Y(m.yBotCrease));
    addLine(entities, "CREASE", X(m.x1), Y(m.yEavesTop), X(m.x5), Y(m.yEavesTop));
    addLine(entities, "CREASE", X(m.x1), Y(m.yBotCrease), X(m.x5), Y(m.yBotCrease));
    addLine(
      entities,
      "CREASE",
      X(m.x1 + m.roofTaper),
      Y(m.yRidgeTop),
      X(m.x2 - m.roofTaper),
      Y(m.yRidgeTop)
    );
    addLine(
      entities,
      "CREASE",
      X(m.x3 + m.roofTaper),
      Y(m.yRidgeTop),
      X(m.x4 - m.roofTaper),
      Y(m.yRidgeTop)
    );
    addLine(
      entities,
      "CREASE",
      X(m.x2),
      Y(m.yBotCrease),
      X(notchMid1),
      Y(m.yBotMainEdge - m.botNotchDepth)
    );
    addLine(
      entities,
      "CREASE",
      X(m.x4),
      Y(m.yBotCrease),
      X(notchMid3),
      Y(m.yBotMainEdge - m.botNotchDepth)
    );
    const clipPolygon = [
      ...frontTopPts,
      ...sampledRightTri.slice(1),
      ...backTopPts.slice(1),
      ...sampledLeftTri.slice(1),
      ...botOutlinePts.slice(1)
    ];
    if (params.bleed > 0) {
      const bleedPoly = offsetPolygonOutward(clipPolygon, params.bleed);
      addPolyline(entities, "BLEED", bleedPoly, true);
    }
    const sheetTopY = Math.min(m.yHandleTop, m.yEavesTop - m.triApexH);
    addText(
      entities,
      "DIMENSIONS",
      cx,
      Y(sheetTopY) - 24,
      `GABLE-01 \xB7 FOLDING GABLE CARRY BOX \xB7 INNER ${formatDim(m.innerL, unit, 1)} \xD7 ${formatDim(m.innerW, unit, 1)} \xD7 ${formatDim(m.innerH, unit, 1)} ${unit}`,
      3.8,
      "center"
    );
    addDim(
      entities,
      X(m.x0),
      Y(sheetTopY),
      X(m.x5),
      Y(sheetTopY),
      -14,
      `BLANK W: ${formatDim(m.totalW, unit, 1)} ${unit}`
    );
    addDim(
      entities,
      X(m.x5),
      Y(sheetTopY),
      X(m.x5),
      Y(m.yBotMainEdge),
      14,
      `BLANK H: ${formatDim(m.totalH, unit, 1)} ${unit}`
    );
    addDim(
      entities,
      X(m.x1),
      Y(m.yEavesTop),
      X(m.x2),
      Y(m.yEavesTop),
      6,
      `FRONT: ${formatDim(m.pMain, unit, 1)} ${unit}`
    );
    addDim(
      entities,
      X(m.x2),
      Y(m.yEavesTop),
      X(m.x3),
      Y(m.yEavesTop),
      6,
      `SIDE: ${formatDim(m.pSide, unit, 1)} ${unit}`
    );
    addDim(
      entities,
      X(m.x0),
      Y(m.yEavesTop),
      X(m.x0),
      Y(m.yBotCrease),
      -12,
      `WALL H: ${formatDim(m.bodyH, unit, 1)} ${unit}`
    );
    if (activeGizmoCollector && activeGizmoCollector.dimensions.length === 0) {
      const midGableY = Y((m.yEavesTop + m.yBotCrease) / 2);
      activeGizmoCollector.dimensions.push(
        {
          id: "length",
          label: "L",
          axis: "x",
          x1: X(m.x1),
          y1: midGableY,
          x2: X(m.x2),
          y2: midGableY,
          offset: 0,
          sign: 1,
          scale: 1,
          min: 40,
          max: 600
        },
        {
          id: "width",
          label: "W",
          axis: "x",
          x1: X(m.x2),
          y1: midGableY,
          x2: X(m.x3),
          y2: midGableY,
          offset: 0,
          sign: 1,
          scale: 1,
          min: 30,
          max: 450
        },
        {
          id: "height",
          label: "H",
          axis: "y",
          x1: X(m.x0),
          y1: Y(m.yEavesTop),
          x2: X(m.x0),
          y2: Y(m.yBotCrease),
          offset: 0,
          sign: 1,
          scale: 1,
          min: 30,
          max: 500
        }
      );
    }
    const { cutLengthMm, creaseLengthMm } = measureLengths(entities);
    return {
      entities,
      bounds: {
        minX: X(m.x0) - params.bleed,
        minY: Y(sheetTopY) - params.bleed,
        maxX: X(m.x5) + params.bleed,
        maxY: Y(m.yBotMainEdge) + params.bleed
      },
      wrapPlacement: {
        targetId: "carton",
        centerX: cx,
        centerY: cy,
        width: m.totalW,
        height: m.totalH,
        outline: clipPolygon
      },
      summary: {
        id: "GABLE-01",
        code: "GABLE-01",
        name: "Gable Carry Box",
        innerDimensions: { l: m.innerL, w: m.innerW, h: m.innerH },
        outerDimensions: {
          l: m.innerL + 2 * m.T,
          w: m.innerW + 2 * m.T,
          h: m.innerH + m.gableRise + m.handleH
        },
        flatBlankWidth: m.totalW,
        flatBlankHeight: m.totalH,
        creaseOffset: m.T,
        vGrooveKerf: 0,
        cutLengthMm,
        creaseLengthMm,
        areaSqM: m.totalW * m.totalH / 1e6,
        notes: `1-piece folding gable box \xB7 T=${formatDim(m.T, unit, 2)}${unit} \xB7 pill carry handle with notched locking ears, end-wall lock slits & crash-lock base`
      }
    };
  }
  function buildCylinderTube(originX, originY, params) {
    var _a, _b;
    const m = computeCylinderMetrics(params);
    const entities = [];
    const unit = params.unit;
    const gap = 34;
    const bX = originX;
    const bY = originY;
    const basePts = m.glueLap > 0 ? [
      [bX, bY + 6],
      [bX + m.glueLap, bY],
      [bX + m.baseSheetW, bY],
      [bX + m.baseSheetW, bY + m.bodyH],
      [bX + m.glueLap, bY + m.bodyH],
      [bX, bY + m.bodyH - 6]
    ] : [
      [bX, bY],
      [bX + m.baseSheetW, bY],
      [bX + m.baseSheetW, bY + m.bodyH],
      [bX, bY + m.bodyH]
    ];
    addPolyline(entities, "CUT", basePts, true);
    if (m.glueLap > 0) {
      addLine(entities, "CREASE", bX + m.glueLap, bY, bX + m.glueLap, bY + m.bodyH);
      addText(entities, "DIMENSIONS", bX + m.glueLap / 2, bY + m.bodyH / 2, "OVERLAP", 2.4, "center", -90);
    }
    if (params.bleed > 0) {
      addRect(entities, "BLEED", bX - params.bleed, bY - params.bleed, m.baseSheetW + params.bleed * 2, m.bodyH + params.bleed * 2);
    }
    if (((_a = params.windowPanel) != null ? _a : getDefaultWindowPanel(params.style)) === "front") {
      addPreviewWindowEntity(
        entities,
        "CUT",
        params,
        bX + m.glueLap + m.circBase / 2,
        bY + m.bodyH / 2,
        m.circBase,
        m.bodyH,
        false,
        true
      );
    }
    addText(entities, "DIMENSIONS", bX + m.glueLap + m.circBase / 2, bY + m.bodyH / 2 - 4, "BASE TUBE WRAP (2\u03C0r)", 4.2, "center");
    addText(
      entities,
      "DIMENSIONS",
      bX + m.glueLap + m.circBase / 2,
      bY + m.bodyH / 2 + 4,
      `\xD8${formatDim(m.diameter, unit, 1)} \xD7 ${formatDim(m.bodyH, unit, 1)} ${unit}`,
      3,
      "center"
    );
    addDim(entities, bX + m.glueLap, bY, bX + m.baseSheetW, bY, -14, `2\u03C0r = ${formatDim(m.circBase, unit, 1)} ${unit}`);
    addDim(entities, bX + m.baseSheetW, bY, bX + m.baseSheetW, bY + m.bodyH, 16, `H = ${formatDim(m.bodyH, unit, 1)} ${unit}`);
    const lX = originX;
    const lY = bY + m.bodyH + gap;
    const lidPts = m.glueLap > 0 ? [
      [lX, lY + 5],
      [lX + m.glueLap, lY],
      [lX + m.lidSheetW, lY],
      [lX + m.lidSheetW, lY + m.lidH],
      [lX + m.glueLap, lY + m.lidH],
      [lX, lY + m.lidH - 5]
    ] : [
      [lX, lY],
      [lX + m.lidSheetW, lY],
      [lX + m.lidSheetW, lY + m.lidH],
      [lX, lY + m.lidH]
    ];
    addPolyline(entities, "CUT", lidPts, true);
    if (m.glueLap > 0) {
      addLine(entities, "CREASE", lX + m.glueLap, lY, lX + m.glueLap, lY + m.lidH);
    }
    if (params.bleed > 0) {
      addRect(entities, "BLEED", lX - params.bleed, lY - params.bleed, m.lidSheetW + params.bleed * 2, m.lidH + params.bleed * 2);
    }
    addText(entities, "DIMENSIONS", lX + m.glueLap + m.circLid / 2, lY + m.lidH / 2, "LID TUBE WRAP (2\u03C0r)", 3.6, "center");
    addDim(entities, lX + m.glueLap, lY + m.lidH, lX + m.lidSheetW, lY + m.lidH, 14, `LID 2\u03C0r = ${formatDim(m.circLid, unit, 1)} ${unit}`);
    addDim(entities, lX + m.lidSheetW, lY, lX + m.lidSheetW, lY + m.lidH, 16, `LID H = ${formatDim(m.lidH, unit, 1)} ${unit}`);
    const discsX = Math.max(bX + m.baseSheetW, lX + m.lidSheetW) + gap + m.rLidOut;
    const baseDiscY = bY + m.rBaseOut;
    entities.push({ kind: "circle", layer: "CUT", cx: discsX, cy: baseDiscY, r: m.rBaseOut });
    entities.push({ kind: "circle", layer: "CREASE", cx: discsX, cy: baseDiscY, r: m.rIn });
    if (params.bleed > 0) {
      entities.push({ kind: "circle", layer: "BLEED", cx: discsX, cy: baseDiscY, r: m.rBaseOut + params.bleed });
    }
    addText(entities, "DIMENSIONS", discsX, baseDiscY - 2, "BASE DISC", 3.4, "center");
    addText(entities, "DIMENSIONS", discsX, baseDiscY + 4, `\xD8${formatDim(m.rBaseOut * 2, unit, 1)} ${unit}`, 2.6, "center");
    const lidDiscY = baseDiscY + m.rBaseOut + gap + m.rLidOut;
    entities.push({ kind: "circle", layer: "CUT", cx: discsX, cy: lidDiscY, r: m.rLidOut });
    entities.push({ kind: "circle", layer: "CREASE", cx: discsX, cy: lidDiscY, r: m.rLidIn });
    if (params.bleed > 0) {
      entities.push({ kind: "circle", layer: "BLEED", cx: discsX, cy: lidDiscY, r: m.rLidOut + params.bleed });
    }
    if (((_b = params.windowPanel) != null ? _b : getDefaultWindowPanel(params.style)) === "top") {
      addPreviewWindowEntity(
        entities,
        "CUT",
        params,
        discsX,
        lidDiscY,
        m.rLidIn * 2,
        m.rLidIn * 2,
        false,
        true
      );
    }
    addText(entities, "DIMENSIONS", discsX, lidDiscY - 2, "LID DISC", 3.4, "center");
    addText(entities, "DIMENSIONS", discsX, lidDiscY + 4, `\xD8${formatDim(m.rLidOut * 2, unit, 1)} ${unit}`, 2.6, "center");
    if (activeGizmoCollector) {
      activeGizmoCollector.dimensions.push(
        {
          id: "length",
          label: "\xD8",
          axis: "x",
          x1: discsX - m.rBaseOut,
          y1: baseDiscY,
          x2: discsX + m.rBaseOut,
          y2: baseDiscY,
          offset: 0,
          sign: 1,
          scale: 1,
          min: 20,
          max: 450
        },
        {
          id: "height",
          label: "H",
          axis: "y",
          x1: bX + m.baseSheetW,
          y1: bY,
          x2: bX + m.baseSheetW,
          y2: bY + m.bodyH,
          offset: 0,
          sign: 1,
          scale: 1,
          min: 20,
          max: 600
        }
      );
    }
    const { cutLengthMm, creaseLengthMm } = measureLengths(entities);
    const baseOutline = [
      [-m.circBase / 2, -m.bodyH / 2],
      [m.circBase / 2, -m.bodyH / 2],
      [m.circBase / 2, m.bodyH / 2],
      [-m.circBase / 2, m.bodyH / 2]
    ];
    const lidOutline = [
      [-m.circLid / 2, -m.lidH / 2],
      [m.circLid / 2, -m.lidH / 2],
      [m.circLid / 2, m.lidH / 2],
      [-m.circLid / 2, m.lidH / 2]
    ];
    return {
      entities,
      wrapPlacements: [
        {
          targetId: "base",
          centerX: bX + m.glueLap + m.circBase / 2,
          centerY: bY + m.bodyH / 2,
          width: m.circBase,
          height: m.bodyH,
          outline: baseOutline
        },
        {
          targetId: "lid",
          centerX: lX + m.glueLap + m.circLid / 2,
          centerY: lY + m.lidH / 2,
          width: m.circLid,
          height: m.lidH,
          outline: lidOutline
        }
      ],
      summary: [
        {
          id: "CYL-BASE",
          code: "CYL-BASE",
          name: "Cylinder Base Tube + Disc",
          innerDimensions: { l: m.diameter, w: m.diameter, h: m.bodyH },
          outerDimensions: { l: m.rBaseOut * 2, w: m.rBaseOut * 2, h: m.bodyH + m.T },
          flatBlankWidth: m.baseSheetW,
          flatBlankHeight: m.bodyH,
          creaseOffset: 0,
          vGrooveKerf: 0,
          cutLengthMm: Math.round(cutLengthMm * 0.55),
          creaseLengthMm: Math.round(creaseLengthMm * 0.55),
          areaSqM: (m.baseSheetW * m.bodyH + Math.PI * m.rBaseOut * m.rBaseOut) / 1e6,
          notes: `Spiral-wound tube \xB7 r=${formatDim(m.rIn, unit, 1)}${unit} inner \xB7 2\u03C0r=${formatDim(m.circBase, unit, 1)}${unit}`
        },
        {
          id: "CYL-LID",
          code: "CYL-LID",
          name: "Cylinder Telescoping Lid + Disc",
          innerDimensions: { l: m.rLidIn * 2, w: m.rLidIn * 2, h: m.lidH },
          outerDimensions: { l: m.rLidOut * 2, w: m.rLidOut * 2, h: m.lidH + m.T },
          flatBlankWidth: m.lidSheetW,
          flatBlankHeight: m.lidH,
          creaseOffset: 0,
          vGrooveKerf: 0,
          cutLengthMm: Math.round(cutLengthMm * 0.45),
          creaseLengthMm: Math.round(creaseLengthMm * 0.45),
          areaSqM: (m.lidSheetW * m.lidH + Math.PI * m.rLidOut * m.rLidOut) / 1e6,
          notes: `Fit clearance ${formatDim(m.clear, unit, 2)}${unit} radial \xB7 lid height ${formatDim(m.lidH, unit, 1)}${unit}`
        }
      ]
    };
  }
  function sampleQuadArc(x0, y0, x1, y1, sagY, segs = 24) {
    const pts = [];
    const mx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2 + sagY * 2;
    for (let i2 = 0; i2 <= segs; i2++) {
      const t2 = i2 / segs;
      const inv = 1 - t2;
      pts.push([
        inv * inv * x0 + 2 * inv * t2 * mx + t2 * t2 * x1,
        inv * inv * y0 + 2 * inv * t2 * cy + t2 * t2 * y1
      ]);
    }
    return pts;
  }
  function buildPillowBox(originX, originY, params) {
    const m = computePillowMetrics(params);
    const entities = [];
    const unit = params.unit;
    const x0 = originX;
    const x1 = x0 + m.glueLap;
    const x2 = x1 + m.panelW;
    const x3 = x2 + m.panelW;
    const yTop = originY + m.arcSag;
    const yBot = yTop + m.bodyL;
    const midY = (yTop + yBot) / 2;
    const topArc1 = sampleQuadArc(x1, yTop, x2, yTop, -m.arcSag, 24);
    const topArc2 = sampleQuadArc(x2, yTop, x3, yTop, -m.arcSag, 24);
    const botArc2 = sampleQuadArc(x3, yBot, x2, yBot, m.arcSag, 24);
    const botArc1 = sampleQuadArc(x2, yBot, x1, yBot, m.arcSag, 24);
    const insertThumbNotch = (arcPts, cx2, cy2, dirY) => {
      if (m.notchR < 1.5) return arcPts;
      const leftIdx = arcPts.findIndex((pt) => Math.abs(pt[0] - cx2) <= m.notchR);
      if (leftIdx === -1) return arcPts;
      let rightIdx = leftIdx;
      for (let i2 = leftIdx; i2 < arcPts.length; i2++) {
        if (Math.abs(arcPts[i2][0] - cx2) <= m.notchR) rightIdx = i2;
      }
      const notchPts = [];
      const steps = 12;
      const xStart = arcPts[leftIdx][0];
      const xEnd = arcPts[rightIdx][0];
      const goingRight = xEnd >= xStart;
      for (let s2 = 0; s2 <= steps; s2++) {
        const ang = goingRight ? Math.PI - s2 / steps * Math.PI : s2 / steps * Math.PI;
        notchPts.push([
          cx2 + Math.cos(ang) * m.notchR,
          cy2 + dirY * Math.sin(ang) * m.notchR
        ]);
      }
      return [...arcPts.slice(0, leftIdx), ...notchPts, ...arcPts.slice(rightIdx + 1)];
    };
    const p2TopFinal = insertThumbNotch(topArc2, (x2 + x3) / 2, yTop - m.arcSag, 1);
    const p2BotFinal = insertThumbNotch(botArc2, (x2 + x3) / 2, yBot + m.arcSag, -1);
    const outerContour = [
      ...topArc1,
      ...p2TopFinal.slice(1),
      [x3, yBot],
      ...p2BotFinal.slice(1),
      ...botArc1.slice(1),
      ...m.glueLap > 0 ? [
        [x0, yBot - 10],
        [x0, yTop + 10]
      ] : []
    ];
    addPolyline(entities, "CUT", outerContour, true);
    addPolyline(entities, "CREASE", sampleQuadArc(x1, yTop, x2, yTop, m.arcSag, 24), false);
    addPolyline(entities, "CREASE", sampleQuadArc(x2, yTop, x3, yTop, m.arcSag, 24), false);
    addPolyline(entities, "CREASE", sampleQuadArc(x1, yBot, x2, yBot, -m.arcSag, 24), false);
    addPolyline(entities, "CREASE", sampleQuadArc(x2, yBot, x3, yBot, -m.arcSag, 24), false);
    if (m.glueLap > 0) {
      addLine(entities, "CREASE", x1, yTop, x1, yBot);
      addText(entities, "DIMENSIONS", x0 + m.glueLap / 2, midY, "GLUE", 2.4, "center", -90);
    }
    addLine(entities, "CREASE", x2, yTop, x2, yBot);
    if (params.bleed > 0) {
      addRect(
        entities,
        "BLEED",
        x0 - params.bleed,
        originY - params.bleed,
        m.totalBlankW + params.bleed * 2,
        m.totalBlankH + params.bleed * 2
      );
    }
    addPreviewWindowEntity(
      entities,
      "CUT",
      params,
      (x1 + x2) / 2,
      midY,
      m.panelW * 0.85,
      Math.max(18, m.bodyL - m.arcSag * 2.2),
      false,
      true
    );
    addText(entities, "DIMENSIONS", (x1 + x2) / 2, midY, "FRONT", 3.4, "center");
    addText(entities, "DIMENSIONS", (x2 + x3) / 2, midY, "BACK", 3.4, "center");
    addDim(entities, x1, originY, x2, originY, -14, `W = ${formatDim(m.panelW, unit, 1)} ${unit}`);
    addDim(entities, x3, yTop, x3, yBot, 16, `L = ${formatDim(m.bodyL, unit, 1)} ${unit}`);
    if (activeGizmoCollector) {
      activeGizmoCollector.dimensions.push(
        {
          id: "width",
          label: "W",
          axis: "x",
          x1,
          y1: midY,
          x2,
          y2: midY,
          offset: 0,
          sign: 1,
          scale: 1,
          min: 30,
          max: 400
        },
        {
          id: "length",
          label: "L",
          axis: "y",
          x1: x3,
          y1: yTop,
          x2: x3,
          y2: yBot,
          offset: 0,
          sign: 1,
          scale: 1,
          min: 40,
          max: 600
        }
      );
    }
    const cx = x0 + m.totalBlankW / 2;
    const cy = originY + m.totalBlankH / 2;
    const { cutLengthMm, creaseLengthMm } = measureLengths(entities);
    return {
      entities,
      wrapPlacement: {
        targetId: "carton",
        centerX: cx,
        centerY: cy,
        width: m.totalBlankW,
        height: m.totalBlankH,
        outline: outerContour.map(([px, py]) => [px - cx, py - cy])
      },
      summary: {
        id: "PILLOW-01",
        code: "PILLOW-01",
        name: "Curved Pillow Box",
        innerDimensions: { l: m.bodyL, w: m.panelW, h: m.depthH },
        outerDimensions: { l: m.bodyL + m.T * 2, w: m.panelW, h: m.depthH + m.T * 2 },
        flatBlankWidth: m.totalBlankW,
        flatBlankHeight: m.totalBlankH,
        creaseOffset: m.T,
        vGrooveKerf: 0,
        cutLengthMm,
        creaseLengthMm,
        areaSqM: m.totalBlankW * m.totalBlankH / 1e6,
        notes: `1-piece folding pillow carton \xB7 arc sag ${formatDim(m.arcSag, unit, 1)}${unit} \xB7 thumb notches on rear tuck arcs`
      }
    };
  }
  function buildPolygonVertices(cx, cy, circumR, sides, edgeStartX, edgeStartY, edgeEndX, edgeEndY) {
    const startAngle = Math.atan2(edgeStartY - cy, edgeStartX - cx);
    const endAngle = Math.atan2(edgeEndY - cy, edgeEndX - cx);
    let step = endAngle - startAngle;
    while (step > Math.PI) step -= Math.PI * 2;
    while (step < -Math.PI) step += Math.PI * 2;
    const sign = step >= 0 ? 1 : -1;
    const delta = sign * 2 * Math.PI / sides;
    const verts = [];
    for (let i2 = 0; i2 < sides; i2++) {
      const a2 = startAngle + i2 * delta;
      verts.push([cx + Math.cos(a2) * circumR, cy + Math.sin(a2) * circumR]);
    }
    return verts;
  }
  function buildPolygonBox(originX, originY, params) {
    const m = computePolygonMetrics(params);
    const entities = [];
    const unit = params.unit;
    const N = m.sides;
    const stripX = originX + m.glueLap;
    const yTop = originY + m.apothem * 2 + m.tuckH;
    const yBot = yTop + m.bodyH;
    const cIdx = m.centerIdx;
    const cX0 = stripX + cIdx * m.faceW;
    const cX1 = cX0 + m.faceW;
    const cMid = (cX0 + cX1) / 2;
    const lidCy = yTop - m.apothem;
    const lidVerts = buildPolygonVertices(cMid, lidCy, m.circumR, N, cX0, yTop, cX1, yTop);
    const botCy = yBot + m.apothem;
    const botVerts = buildPolygonVertices(cMid, botCy, m.circumR, N, cX0, yBot, cX1, yBot);
    if (m.glueLap > 0) {
      addPolyline(
        entities,
        "CUT",
        [
          [stripX, yTop],
          [originX, yTop + 6],
          [originX, yBot - 6],
          [stripX, yBot]
        ],
        false
      );
      addLine(entities, "CREASE", stripX, yTop, stripX, yBot);
      addText(entities, "DIMENSIONS", originX + m.glueLap / 2, (yTop + yBot) / 2, "GLUE", 2.4, "center", -90);
    } else {
      addLine(entities, "CUT", stripX, yTop, stripX, yBot);
    }
    addLine(entities, "CUT", stripX + N * m.faceW, yTop, stripX + N * m.faceW, yBot);
    for (let i2 = 1; i2 < N; i2++) {
      const px = stripX + i2 * m.faceW;
      addLine(entities, "CREASE", px, yTop, px, yBot);
    }
    for (let i2 = 0; i2 < N; i2++) {
      const px0 = stripX + i2 * m.faceW;
      const px1 = px0 + m.faceW;
      const pMid = (px0 + px1) / 2;
      addText(entities, "DIMENSIONS", pMid, (yTop + yBot) / 2, `${i2 + 1}`, 3, "center");
      if (i2 === cIdx) {
        addLine(entities, "CREASE", px0, yTop, px1, yTop);
        addLine(entities, "CREASE", px0, yBot, px1, yBot);
      } else if (Math.abs(i2 - cIdx) === 1) {
        addLine(entities, "CUT", px0, yTop, px1, yTop);
        addLine(entities, "CUT", px0, yBot, px1, yBot);
      } else {
        const taper = Math.min(8, m.faceW * 0.16);
        addPolyline(
          entities,
          "CUT",
          [
            [px0, yTop],
            [px0 + taper, yTop - m.dustH],
            [px1 - taper, yTop - m.dustH],
            [px1, yTop]
          ],
          false
        );
        addLine(entities, "CREASE", px0, yTop, px1, yTop);
        addPolyline(
          entities,
          "CUT",
          [
            [px0, yBot],
            [px0 + taper, yBot + m.dustH],
            [px1 - taper, yBot + m.dustH],
            [px1, yBot]
          ],
          false
        );
        addLine(entities, "CREASE", px0, yBot, px1, yBot);
      }
    }
    const oppIdx = Math.floor(N / 2);
    for (let i2 = 1; i2 < N; i2++) {
      const a2 = lidVerts[i2];
      const b = lidVerts[(i2 + 1) % N];
      if (i2 === oppIdx) {
        const dx = b[0] - a2[0];
        const dy = b[1] - a2[1];
        const len = Math.hypot(dx, dy) || 1;
        let nx = -dy / len;
        let ny = dx / len;
        const mx = (a2[0] + b[0]) / 2;
        const my = (a2[1] + b[1]) / 2;
        if (nx * (mx - cMid) + ny * (my - lidCy) < 0) {
          nx = -nx;
          ny = -ny;
        }
        const tuckInset = Math.min(5, len * 0.12);
        addPolyline(
          entities,
          "CUT",
          [
            a2,
            [a2[0] + dx / len * tuckInset + nx * m.tuckH, a2[1] + dy / len * tuckInset + ny * m.tuckH],
            [b[0] - dx / len * tuckInset + nx * m.tuckH, b[1] - dy / len * tuckInset + ny * m.tuckH],
            b
          ],
          false
        );
        addLine(entities, "CREASE", a2[0], a2[1], b[0], b[1]);
      } else {
        addLine(entities, "CUT", a2[0], a2[1], b[0], b[1]);
      }
    }
    addText(entities, "DIMENSIONS", cMid, lidCy, N === 8 ? "OCT LID" : "HEX LID", 3, "center");
    for (let i2 = 1; i2 < N; i2++) {
      const a2 = botVerts[i2];
      const b = botVerts[(i2 + 1) % N];
      addLine(entities, "CUT", a2[0], a2[1], b[0], b[1]);
    }
    addText(entities, "DIMENSIONS", cMid, botCy, N === 8 ? "OCT BASE" : "HEX BASE", 3, "center");
    addPreviewWindowEntity(
      entities,
      "CUT",
      params,
      cMid,
      (yTop + yBot) / 2,
      m.faceW * 0.85,
      m.bodyH * 0.85,
      false,
      true
    );
    const totalH = m.bodyH + m.apothem * 4 + m.tuckH;
    if (params.bleed > 0) {
      addRect(entities, "BLEED", originX - params.bleed, originY - params.bleed, m.totalStripW + params.bleed * 2, totalH + params.bleed * 2);
    }
    addDim(entities, cX0, yTop, cX1, yTop, 12, `FACE ${formatDim(m.faceW, unit, 1)}`);
    addDim(entities, stripX + N * m.faceW, yTop, stripX + N * m.faceW, yBot, 16, `H = ${formatDim(m.bodyH, unit, 1)} ${unit}`);
    if (activeGizmoCollector) {
      activeGizmoCollector.dimensions.push({
        id: "height",
        label: "H",
        axis: "y",
        x1: stripX + N * m.faceW,
        y1: yTop,
        x2: stripX + N * m.faceW,
        y2: yBot,
        offset: 0,
        sign: 1,
        scale: 1,
        min: 20,
        max: 500
      });
    }
    const cx = originX + m.totalStripW / 2;
    const cy = originY + totalH / 2;
    const { cutLengthMm, creaseLengthMm } = measureLengths(entities);
    return {
      entities,
      wrapPlacement: {
        targetId: "carton",
        centerX: cx,
        centerY: cy,
        width: m.totalStripW,
        height: totalH,
        outline: [
          [-m.totalStripW / 2, -totalH / 2],
          [m.totalStripW / 2, -totalH / 2],
          [m.totalStripW / 2, totalH / 2],
          [-m.totalStripW / 2, totalH / 2]
        ]
      },
      summary: {
        id: N === 8 ? "OCT-01" : "HEX-01",
        code: N === 8 ? "OCT-01" : "HEX-01",
        name: N === 8 ? "Octagon Folding Box" : "Hexagon Folding Box",
        innerDimensions: { l: m.diameter, w: m.diameter, h: m.bodyH },
        outerDimensions: { l: m.diameter + m.T * 2, w: m.diameter + m.T * 2, h: m.bodyH + m.T * 2 },
        flatBlankWidth: m.totalStripW,
        flatBlankHeight: totalH,
        creaseOffset: m.T,
        vGrooveKerf: 0,
        cutLengthMm,
        creaseLengthMm,
        areaSqM: m.totalStripW * totalH / 1e6,
        notes: `${N}-sided regular polygon carton \xB7 face ${formatDim(m.faceW, unit, 1)}${unit} \xB7 circum-\xD8${formatDim(m.diameter, unit, 1)}${unit}`
      }
    };
  }
  function buildPizzaBox(originX, originY, params) {
    const m = computePizzaMetrics(params);
    const entities = [];
    const unit = params.unit;
    const isSelfLock = m.variant === "self-locking";
    const x0 = originX;
    const xL = x0 + m.H;
    const xR = xL + m.L;
    const xEnd = xR + m.H;
    const y0 = originY;
    const yLidTop = y0 + m.frontFlapH;
    const yRearTop = yLidTop + m.lidW;
    const yBaseTop = yRearTop + m.rearH;
    const yBaseBot = yBaseTop + m.W;
    const yFrontOuterEnd = yBaseBot + m.H;
    const yFrontInnerStart = yFrontOuterEnd + m.rollBridge;
    const yFrontEnd = yFrontInnerStart + m.innerFrontH;
    const midX = (xL + xR) / 2;
    const wingTaper = Math.min(12, m.wingW * 0.28);
    const frontTaper = Math.min(10, m.frontFlapH * 0.28);
    const tabTaper = Math.min(5, m.dustTabLen * 0.14);
    const tabW = m.lockSlotW * 0.86;
    const tabProtrude = isSelfLock ? m.frontTabH : Math.min(5, m.frontFlapH * 0.18);
    const lSlotCx = midX - m.lockSlotOffsetX;
    const rSlotCx = midX + m.lockSlotOffsetX;
    let contour;
    let bleedTop = y0 - tabProtrude;
    let bleedBot = yFrontEnd;
    if (isSelfLock) {
      const lidR = m.lidCornerR;
      const tongueR = m.lidTongueR;
      const tongueDrop = tongueR * 0.72;
      const wingInset = Math.min(2.5, m.T * 1.15);
      const innerInset = Math.min(3, m.T * 1.4);
      const wedgeCut = Math.max(8, Math.min(m.H * 0.78, m.dustTabLen * 0.85));
      const frontSlitGap = Math.max(1, m.T * 0.8);
      const arcCorner = (cx2, cy2, r2, aStart, aEnd, steps = 8) => Array.from({ length: steps + 1 }, (_, i2) => {
        const a2 = aStart + i2 / steps * (aEnd - aStart);
        return [cx2 + Math.cos(a2) * r2, cy2 + Math.sin(a2) * r2];
      });
      const lidTonguePts = Array.from({ length: 11 }, (_, i2) => {
        const a2 = Math.PI + i2 / 10 * Math.PI;
        return [midX + Math.cos(a2) * tongueR, y0 + Math.sin(a2) * tongueDrop];
      });
      bleedTop = y0 - tongueDrop;
      bleedBot = yFrontEnd + tabProtrude;
      contour = [
        // Rounded left corner of lid front tuck flap -> top edge with center catch tongue -> rounded right corner
        ...arcCorner(xL + wingInset + lidR, y0 + lidR, lidR, Math.PI, Math.PI * 1.5),
        ...lidTonguePts,
        ...arcCorner(xR - wingInset - lidR, y0 + lidR, lidR, Math.PI * 1.5, Math.PI * 2),
        // Right lid tuck wing (stepped inside base side wall)
        [xR - wingInset, yLidTop],
        [xR + m.wingW - 1, yLidTop],
        [xR + m.wingW, yLidTop + 3],
        [xR + m.wingW, yRearTop - 3],
        [xR + m.wingW - 1, yRearTop],
        [xR, yRearTop],
        // Rear hinge wall right edge
        [xR, yBaseTop],
        // Rear base dust tab (right)
        [xR + m.H - 1.5, yBaseTop - m.dustTabLen],
        [xR + m.H, yBaseTop - m.dustTabLen + 3],
        [xR + m.H, yBaseTop],
        // Right base side wall
        [xEnd, yBaseTop],
        [xEnd, yBaseBot],
        // Front angled corner dust flap (right) — tapers sharply to tuck inside the double-folded front wall!
        [xR + m.H - wedgeCut * 0.25, yBaseBot + m.dustTabLen],
        [xR + frontSlitGap, yBaseBot + m.dustTabLen * 0.58],
        [xR + frontSlitGap, yBaseBot],
        // Outer front wall (right edge) -> double-crease roll-over bridge -> inner front wall (right edge)
        [xR - 0.5, yBaseBot],
        [xR - 0.5, yFrontOuterEnd],
        [xR - innerInset, yFrontInnerStart],
        [xR - innerInset - 1.5, yFrontEnd],
        // Twin front locking tabs (bottom edge of inner roll-over wall, plugging straight into base floor slots!)
        [rSlotCx + tabW / 2, yFrontEnd],
        [rSlotCx + tabW / 2 - 2, yFrontEnd + tabProtrude],
        [rSlotCx - tabW / 2 + 2, yFrontEnd + tabProtrude],
        [rSlotCx - tabW / 2, yFrontEnd],
        [lSlotCx + tabW / 2, yFrontEnd],
        [lSlotCx + tabW / 2 - 2, yFrontEnd + tabProtrude],
        [lSlotCx - tabW / 2 + 2, yFrontEnd + tabProtrude],
        [lSlotCx - tabW / 2, yFrontEnd],
        // Inner front wall (left edge) -> bridge -> outer front wall (left edge)
        [xL + innerInset + 1.5, yFrontEnd],
        [xL + innerInset, yFrontInnerStart],
        [xL + 0.5, yFrontOuterEnd],
        [xL + 0.5, yBaseBot],
        // Front angled corner dust flap (left)
        [xL - frontSlitGap, yBaseBot],
        [xL - frontSlitGap, yBaseBot + m.dustTabLen * 0.58],
        [xL - m.H + wedgeCut * 0.25, yBaseBot + m.dustTabLen],
        // Left base side wall
        [x0, yBaseBot],
        [x0, yBaseTop],
        // Rear base dust tab (left)
        [xL - m.H, yBaseTop],
        [xL - m.H, yBaseTop - m.dustTabLen + 3],
        [xL - m.H + 1.5, yBaseTop - m.dustTabLen],
        [xL, yBaseTop],
        // Rear hinge wall left edge
        [xL, yRearTop],
        // Left lid tuck wing
        [xL - m.wingW + 1, yRearTop],
        [xL - m.wingW, yRearTop - 3],
        [xL - m.wingW, yLidTop + 3],
        [xL - m.wingW + 1, yLidTop],
        [xL + wingInset, yLidTop]
      ];
    } else {
      const wingMidY = (yLidTop + yRearTop) / 2;
      const rightWingArcPts = Array.from({ length: 11 }, (_, i2) => {
        const a2 = -Math.PI / 2 + i2 / 10 * Math.PI;
        return [
          xR + m.wingW + Math.cos(a2) * Math.min(6, m.wingBumpR * 0.55),
          wingMidY + Math.sin(a2) * m.wingBumpR
        ];
      });
      const leftWingArcPts = Array.from({ length: 11 }, (_, i2) => {
        const a2 = Math.PI / 2 + i2 / 10 * Math.PI;
        return [
          xL - m.wingW + Math.cos(a2) * Math.min(6, m.wingBumpR * 0.55),
          wingMidY + Math.sin(a2) * m.wingBumpR
        ];
      });
      contour = [
        [xL + frontTaper, y0],
        // Twin front lock tabs aligned with the locking slots
        [lSlotCx - tabW / 2, y0],
        [lSlotCx - tabW / 2 + 2, y0 - tabProtrude],
        [lSlotCx + tabW / 2 - 2, y0 - tabProtrude],
        [lSlotCx + tabW / 2, y0],
        [rSlotCx - tabW / 2, y0],
        [rSlotCx - tabW / 2 + 2, y0 - tabProtrude],
        [rSlotCx + tabW / 2 - 2, y0 - tabProtrude],
        [rSlotCx + tabW / 2, y0],
        [xR - frontTaper, y0],
        [xR, yLidTop],
        // Right lid wing (with thumb/lock arc)
        [xR + m.wingW, yLidTop + wingTaper],
        ...rightWingArcPts,
        [xR + m.wingW, yRearTop - wingTaper],
        [xR, yRearTop],
        // Rear spine right edge
        [xR, yBaseTop],
        // Right base side wall + corner locking tabs
        [xR + m.H - tabTaper, yBaseTop - m.dustTabLen],
        [xR + m.H, yBaseTop - m.dustTabLen],
        [xR + m.H, yBaseTop],
        [xEnd, yBaseTop],
        [xEnd, yBaseBot],
        [xR + m.H, yBaseBot],
        [xR + m.H, yBaseBot + m.dustTabLen],
        [xR + m.H - tabTaper, yBaseBot + m.dustTabLen],
        [xR, yBaseBot],
        [xR, yFrontEnd],
        // Base front roll-over wall (with optional semicircular thumb notch)
        ...m.notchR >= 2 ? Array.from({ length: 13 }, (_, s2) => {
          const ang = s2 / 12 * Math.PI;
          return [midX + Math.cos(ang) * m.notchR, yFrontEnd - Math.sin(ang) * m.notchR];
        }) : [],
        [xL, yFrontEnd],
        [xL, yBaseBot],
        [xL - m.H + tabTaper, yBaseBot + m.dustTabLen],
        [xL - m.H, yBaseBot + m.dustTabLen],
        [xL - m.H, yBaseBot],
        [x0, yBaseBot],
        [x0, yBaseTop],
        [xL - m.H, yBaseTop],
        [xL - m.H, yBaseTop - m.dustTabLen],
        [xL - m.H + tabTaper, yBaseTop - m.dustTabLen],
        [xL, yBaseTop],
        // Rear spine left edge
        [xL, yRearTop],
        // Left lid wing
        [xL - m.wingW, yRearTop - wingTaper],
        ...leftWingArcPts,
        [xL - m.wingW, yLidTop + wingTaper],
        [xL, yLidTop]
      ];
    }
    addPolyline(entities, "CUT", contour, true);
    addLine(entities, "CREASE", xL, yLidTop, xR, yLidTop);
    addLine(entities, "CREASE", xL, yRearTop, xR, yRearTop);
    addLine(entities, "CREASE", xL, yBaseTop, xR, yBaseTop);
    addLine(entities, "CREASE", xL, yBaseBot, xR, yBaseBot);
    if (isSelfLock) {
      addLine(entities, "CREASE", xL + 0.5, yFrontOuterEnd, xR - 0.5, yFrontOuterEnd);
      addLine(entities, "CREASE", xL + 0.5, yFrontInnerStart, xR - 0.5, yFrontInnerStart);
      addLine(entities, "CREASE", xL - m.H, yBaseTop, xL, yBaseTop);
      addLine(entities, "CREASE", xR, yBaseTop, xR + m.H, yBaseTop);
      addLine(entities, "CREASE", xL - m.H, yBaseBot, xL, yBaseBot);
      addLine(entities, "CREASE", xR, yBaseBot, xR + m.H, yBaseBot);
      const thumbY = (yFrontOuterEnd + yFrontInnerStart) / 2;
      entities.push(
        { kind: "arc", layer: "CUT", cx: midX, cy: thumbY, r: m.frontThumbR, startAngle: 0, endAngle: Math.PI },
        { kind: "arc", layer: "CUT", cx: midX, cy: thumbY, r: m.frontThumbR, startAngle: Math.PI, endAngle: Math.PI * 2 }
      );
    }
    addLine(entities, "CREASE", xL, yLidTop, xL, yRearTop);
    addLine(entities, "CREASE", xR, yLidTop, xR, yRearTop);
    addLine(entities, "CREASE", xL, yBaseTop, xL, yBaseBot);
    addLine(entities, "CREASE", xR, yBaseTop, xR, yBaseBot);
    for (const sx of [lSlotCx, rSlotCx]) {
      addRect(entities, "CUT", sx - m.lockSlotW / 2, yBaseBot - m.lockSlotH / 2, m.lockSlotW, m.lockSlotH);
    }
    if (m.ventHolesEnabled) {
      const ventY = (yRearTop + yBaseTop) / 2;
      for (const vx of [midX - m.ventOffsetX, midX + m.ventOffsetX]) {
        entities.push(
          { kind: "arc", layer: "CUT", cx: vx, cy: ventY, r: m.ventR, startAngle: 0, endAngle: Math.PI },
          { kind: "arc", layer: "CUT", cx: vx, cy: ventY, r: m.ventR, startAngle: Math.PI, endAngle: Math.PI * 2 }
        );
      }
    }
    addPreviewWindowEntity(
      entities,
      "CUT",
      params,
      midX,
      (yLidTop + yRearTop) / 2,
      m.L,
      m.lidW,
      false,
      true
    );
    if (params.bleed > 0) {
      addRect(
        entities,
        "BLEED",
        x0 - params.bleed,
        bleedTop - params.bleed,
        m.totalBlankW + params.bleed * 2,
        bleedBot - bleedTop + params.bleed * 2
      );
    }
    addText(entities, "DIMENSIONS", midX, (yLidTop + yRearTop) / 2, "LID TOP PANEL", 4.5, "center");
    addText(entities, "DIMENSIONS", midX, (yBaseTop + yBaseBot) / 2, "BASE PANEL", 4.5, "center");
    addText(
      entities,
      "DIMENSIONS",
      midX,
      (yRearTop + yBaseTop) / 2,
      m.ventHolesEnabled ? "REAR HINGE \xB7 VENTS" : "REAR HINGE WALL",
      2.6,
      "center"
    );
    addText(
      entities,
      "DIMENSIONS",
      midX,
      (yBaseBot + yFrontOuterEnd) / 2,
      isSelfLock ? "OUTER FRONT WALL" : "FRONT WALL",
      2.6,
      "center"
    );
    if (isSelfLock) {
      addText(entities, "DIMENSIONS", midX, (yFrontInnerStart + yFrontEnd) / 2, "INNER ROLL-OVER LOCK", 2.4, "center");
    }
    addDim(entities, xL, yBaseTop, xR, yBaseTop, 16, `L = ${formatDim(m.L, unit, 1)} ${unit}`);
    addDim(entities, xEnd, yBaseTop, xEnd, yBaseBot, 16, `W = ${formatDim(m.W, unit, 1)} ${unit}`);
    addDim(entities, xR, yBaseBot, xR, yFrontOuterEnd, 14, `H = ${formatDim(m.H, unit, 1)} ${unit}`);
    if (activeGizmoCollector) {
      activeGizmoCollector.dimensions.push(
        {
          id: "length",
          label: "L",
          axis: "x",
          x1: xL,
          y1: yBaseTop,
          x2: xR,
          y2: yBaseTop,
          offset: 0,
          sign: 1,
          scale: 1,
          min: 60,
          max: 650
        },
        {
          id: "width",
          label: "W",
          axis: "y",
          x1: xEnd,
          y1: yBaseTop,
          x2: xEnd,
          y2: yBaseBot,
          offset: 0,
          sign: 1,
          scale: 1,
          min: 60,
          max: 650
        }
      );
    }
    const cx = x0 + m.totalBlankW / 2;
    const cy = y0 + m.totalBlankH / 2;
    const { cutLengthMm, creaseLengthMm } = measureLengths(entities);
    return {
      entities,
      wrapPlacement: {
        targetId: "carton",
        centerX: cx,
        centerY: cy,
        width: m.totalBlankW,
        height: m.totalBlankH,
        outline: contour.map(([px, py]) => [px - cx, py - cy])
      },
      summary: {
        id: isSelfLock ? "PIZZA-SL" : "PIZZA-01",
        code: isSelfLock ? "PIZZA-SL" : "PIZZA-01",
        name: isSelfLock ? "Self-Locking Small Pizza Box" : "Flat Hinged Pizza Box (FEFCO 0426)",
        innerDimensions: { l: m.L, w: m.W, h: m.H },
        outerDimensions: { l: m.L + m.T * 4, w: m.W + m.T * 3, h: m.H + m.T * 2 },
        flatBlankWidth: m.totalBlankW,
        flatBlankHeight: m.totalBlankH,
        creaseOffset: m.T,
        vGrooveKerf: 0,
        cutLengthMm,
        creaseLengthMm,
        areaSqM: m.totalBlankW * m.totalBlankH / 1e6,
        notes: `${isSelfLock ? "Self-locking chamfered corners" : "Standard FEFCO 0426"} \xB7 2 front lock slots${m.ventHolesEnabled ? " \xB7 2 rear steam vents" : ""} \xB7 rear hinge ${formatDim(m.rearH, unit, 1)}${unit}`
      }
    };
  }
  function measureLengths(entities) {
    let cutLengthMm = 0;
    let creaseLengthMm = 0;
    for (const e2 of entities) {
      if (e2.kind === "line") {
        const len = Math.hypot(e2.x2 - e2.x1, e2.y2 - e2.y1);
        if (e2.layer === "CUT" || e2.layer === "WRAP_CUT") cutLengthMm += len;
        if (e2.layer === "CREASE" || e2.layer === "FOLD" || e2.layer === "V_GROOVE") creaseLengthMm += len;
      } else if (e2.kind === "arc") {
        const sweep = Math.abs(e2.endAngle - e2.startAngle);
        const len = e2.r * sweep;
        if (e2.layer === "CUT" || e2.layer === "WRAP_CUT") cutLengthMm += len;
      } else if (e2.kind === "circle") {
        const len = 2 * Math.PI * e2.r;
        if (e2.layer === "CUT" || e2.layer === "WRAP_CUT") cutLengthMm += len;
      }
    }
    return { cutLengthMm, creaseLengthMm };
  }
  function computeEntityBounds(entities) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    const expand = (x, y) => {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    };
    for (const e2 of entities) {
      if (e2.kind === "line") {
        expand(e2.x1, e2.y1);
        expand(e2.x2, e2.y2);
      } else if (e2.kind === "arc" || e2.kind === "circle") {
        expand(e2.cx - e2.r, e2.cy - e2.r);
        expand(e2.cx + e2.r, e2.cy + e2.r);
      } else if (e2.kind === "dimension") {
        expand(e2.x1, e2.y1);
        expand(e2.x2, e2.y2);
        const dx = e2.x2 - e2.x1;
        const dy = e2.y2 - e2.y1;
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len;
        const ny = dx / len;
        expand(e2.x1 + nx * e2.offset, e2.y1 + ny * e2.offset);
        expand(e2.x2 + nx * e2.offset, e2.y2 + ny * e2.offset);
      } else if (e2.kind === "text") {
        expand(e2.x, e2.y);
      }
    }
    if (!Number.isFinite(minX)) {
      return { minX: 0, minY: 0, maxX: 100, maxY: 100, width: 100, height: 100 };
    }
    return {
      minX,
      minY,
      maxX,
      maxY,
      width: maxX - minX,
      height: maxY - minY
    };
  }
  function buildTitleBlock(geomBounds, params, components) {
    const entities = [];
    const unit = params.unit;
    const padLeft = 30;
    const padRight = 30;
    const padTop = 30;
    const padBottom = 65;
    const sx0 = geomBounds.minX - padLeft;
    const sy0 = geomBounds.minY - padTop;
    const sx1 = Math.max(geomBounds.maxX + padRight, sx0 + 360);
    const sy1 = geomBounds.maxY + padBottom;
    addRect(entities, "TITLE_BLOCK", sx0, sy0, sx1 - sx0, sy1 - sy0);
    addRect(entities, "TITLE_BLOCK", sx0 + 3, sy0 + 3, sx1 - sx0 - 6, sy1 - sy0 - 6);
    const tbH = 38;
    const tbW = Math.min(sx1 - sx0 - 6, 260);
    const tx0 = sx1 - 3 - tbW;
    const ty0 = sy1 - 3 - tbH;
    const tx1 = sx1 - 3;
    const ty1 = sy1 - 3;
    addRect(entities, "TITLE_BLOCK", tx0, ty0, tbW, tbH);
    addLine(entities, "TITLE_BLOCK", tx0, ty0 + 13, tx1, ty0 + 13);
    addLine(entities, "TITLE_BLOCK", tx0, ty0 + 25, tx1, ty0 + 25);
    addLine(entities, "TITLE_BLOCK", tx0 + tbW * 0.56, ty0, tx0 + tbW * 0.56, ty1);
    addLine(entities, "TITLE_BLOCK", tx0 + tbW * 0.78, ty0 + 13, tx0 + tbW * 0.78, ty1);
    addText(entities, "TITLE_BLOCK", tx0 + 4, ty0 + 5.5, params.partName.toUpperCase(), 4, "left");
    addText(entities, "TITLE_BLOCK", tx0 + 4, ty0 + 10.5, `DWG NO: ${params.partNumber}`, 3, "left");
    addText(entities, "TITLE_BLOCK", tx0 + tbW * 0.56 + 4, ty0 + 5.5, `STYLE: ${params.style.toUpperCase()}`, 3, "left");
    addText(entities, "TITLE_BLOCK", tx0 + tbW * 0.56 + 4, ty0 + 10.5, `UNITS: ${unit.toUpperCase()} (SCALE 1:1)`, 3, "left");
    addText(entities, "TITLE_BLOCK", tx0 + 4, ty0 + 18.5, `MATL: ${params.materialLabel}`, 2.6, "left");
    addText(
      entities,
      "TITLE_BLOCK",
      tx0 + 4,
      ty0 + 22.5,
      `THICKNESS T=${formatDim(params.boardThickness, unit, 2)}${unit} \xB7 ${params.creaseMethod === "v-groove" ? `V-GROOVE ${params.vGrooveAngle}\xB0` : `DOUBLE CREASE K=${params.kFactor}`}`,
      2.5,
      "left"
    );
    addText(entities, "TITLE_BLOCK", tx0 + tbW * 0.56 + 4, ty0 + 18.5, `CLEARANCE`, 2.4, "left");
    addText(entities, "TITLE_BLOCK", tx0 + tbW * 0.56 + 4, ty0 + 22.5, `${formatDim(params.fitClearance, unit, 2)} ${unit}/SIDE`, 2.7, "left");
    addText(entities, "TITLE_BLOCK", tx0 + tbW * 0.78 + 4, ty0 + 18.5, `WRAP T`, 2.4, "left");
    addText(entities, "TITLE_BLOCK", tx0 + tbW * 0.78 + 4, ty0 + 22.5, `${formatDim(params.wrapThickness, unit, 2)} ${unit}`, 2.7, "left");
    addText(
      entities,
      "TITLE_BLOCK",
      tx0 + 4,
      ty0 + 31.5,
      `COMPONENTS: ${components.map((c2) => c2.code).join(", ")}`,
      2.6,
      "left"
    );
    addText(
      entities,
      "TITLE_BLOCK",
      tx0 + tbW * 0.56 + 4,
      ty0 + 31.5,
      `CAD LAYERS`,
      2.4,
      "left"
    );
    addText(
      entities,
      "TITLE_BLOCK",
      tx0 + tbW * 0.78 + 4,
      ty0 + 31.5,
      `REV A \xB7 PROD`,
      2.5,
      "left"
    );
    const lx0 = sx0 + 8;
    const ly0 = sy1 - 24;
    addText(entities, "TITLE_BLOCK", lx0, ly0, "PRODUCTION LAYER SCHEDULE:", 2.8, "left");
    addText(
      entities,
      "TITLE_BLOCK",
      lx0,
      ly0 + 5.5,
      "CUT (RED) \xB7 CREASE (BLUE) \xB7 FOLD (VIOLET) \xB7 V_GROOVE (CYAN) \xB7 WRAP_CUT (AMBER) \xB7 ADVERT_ZONE (GREEN) \xB7 BLEED (MAGENTA)",
      2.4,
      "left"
    );
    return {
      entities,
      sheetBounds: {
        minX: sx0,
        minY: sy0,
        maxX: sx1,
        maxY: sy1,
        width: sx1 - sx0,
        height: sy1 - sy0
      }
    };
  }
  function generateRigidBoxDieline(params, scope = "all") {
    const entities = [];
    const components = [];
    const wrapPlacements = [];
    const gizmos = { dimensions: [] };
    activeGizmoCollector = gizmos;
    try {
      const T = params.boardThickness;
      const wT = params.wrapThickness;
      const clear = params.fitClearance;
      const partGap = 48;
      const isVGroove = params.creaseMethod === "v-groove";
      const vGrooveDepth = Math.max(0.2, T - params.vGrooveWeb);
      const vGrooveKerf = isVGroove ? 2 * vGrooveDepth * Math.tan(params.vGrooveAngle / 2 * Math.PI / 180) : 0;
      const bendAllowance = Math.PI / 2 * params.kFactor * T;
      const lidInnerOffset = T + wT + clear;
      let cursorX = 0;
      if (params.style === "telescoping") {
        if (scope === "all" || scope === "primary") {
          const base = buildRigidTray({
            originX: cursorX,
            originY: 0,
            innerL: params.length,
            innerW: params.width,
            innerH: params.height,
            params,
            partCode: "BASE-01",
            partTitle: "Base Rigid Tray",
            flapOrientation: "east-west",
            wrapTarget: "base"
          });
          entities.push(...base.entities);
          components.push(base.summary);
          if (base.wrapPlacement) wrapPlacements.push(base.wrapPlacement);
          cursorX = base.bounds.maxX + partGap;
        }
        if (scope === "all" || scope === "secondary") {
          const lidInnerL = params.length + 2 * lidInnerOffset + 2 * T;
          const lidInnerW = params.width + 2 * lidInnerOffset;
          const lid = buildRigidTray({
            originX: cursorX,
            originY: 0,
            innerL: lidInnerL,
            innerW: lidInnerW,
            innerH: params.lidHeight,
            params,
            partCode: "LID-01",
            partTitle: "Telescoping Lid",
            flapOrientation: "north-south",
            wrapTarget: "lid"
          });
          entities.push(...lid.entities);
          components.push(lid.summary);
          if (lid.wrapPlacement) wrapPlacements.push(lid.wrapPlacement);
        }
      } else if (params.style === "shoulder") {
        const neckWrapClear = wT + clear * 0.5;
        const baseInnerL = params.length + 2 * T + 2 * neckWrapClear + 2 * T;
        const baseInnerW = params.width + 2 * T + 2 * neckWrapClear + 2 * T;
        const baseInnerH = params.height;
        const lidInnerH = params.lidHeight;
        const neckH = Math.max(15, baseInnerH + params.shoulderReveal + lidInnerH - 2.5);
        if (scope === "all" || scope === "primary") {
          const base = buildRigidTray({
            originX: cursorX,
            originY: 0,
            innerL: baseInnerL,
            innerW: baseInnerW,
            innerH: baseInnerH,
            params,
            partCode: "BASE-01",
            partTitle: "Shoulder Base Tray",
            flapOrientation: "east-west",
            wrapTarget: "base"
          });
          entities.push(...base.entities);
          components.push(base.summary);
          if (base.wrapPlacement) wrapPlacements.push(base.wrapPlacement);
          cursorX = base.bounds.maxX + partGap;
        }
        if (scope === "all" || scope === "secondary") {
          const lid = buildRigidTray({
            originX: cursorX,
            originY: 0,
            innerL: baseInnerL,
            innerW: baseInnerW,
            innerH: lidInnerH,
            params,
            partCode: "LID-01",
            partTitle: "Flush Shoulder Lid",
            flapOrientation: "north-south",
            wrapTarget: "lid"
          });
          entities.push(...lid.entities);
          components.push(lid.summary);
          if (lid.wrapPlacement) wrapPlacements.push(lid.wrapPlacement);
          cursorX = lid.bounds.maxX + partGap;
        }
        if (scope === "all" || scope === "tertiary") {
          const neck = buildRigidTray({
            originX: cursorX,
            originY: 0,
            innerL: params.length,
            innerW: params.width,
            innerH: neckH,
            params,
            partCode: "NECK-01",
            partTitle: "Inner Shoulder Collar",
            flapOrientation: "east-west",
            wrapTarget: "neck"
          });
          entities.push(...neck.entities);
          components.push(neck.summary);
          if (neck.wrapPlacement) wrapPlacements.push(neck.wrapPlacement);
        }
      } else if (params.style === "magnetic") {
        const trayOuterL = params.length + 2 * T;
        const trayOuterW = params.width + 2 * T;
        const trayOuterH = params.height + T;
        if (scope === "all" || scope === "primary") {
          const tray = buildRigidTray({
            originX: cursorX,
            originY: 0,
            innerL: params.length,
            innerW: params.width,
            innerH: params.height,
            params,
            partCode: "TRAY-01",
            partTitle: "Magnetic Inner Tray",
            magnetPockets: true,
            wrapTarget: "base"
          });
          entities.push(...tray.entities);
          components.push(tray.summary);
          if (tray.wrapPlacement) wrapPlacements.push(tray.wrapPlacement);
          cursorX = tray.bounds.maxX + partGap;
        }
        if (scope === "all" || scope === "secondary") {
          const bookCase = buildMagneticOuterCase(cursorX, 0, trayOuterL, trayOuterW, trayOuterH, params);
          entities.push(...bookCase.entities);
          components.push(bookCase.summary);
          wrapPlacements.push(bookCase.wrapPlacement);
        }
      } else if (params.style === "drawer") {
        const dm = computeDrawerMetrics(params);
        const { trayOuterL, trayOuterW, trayOuterH } = dm;
        if (scope === "all" || scope === "primary") {
          for (let i2 = 0; i2 < dm.count; i2++) {
            const trayCode = `DRAWER-0${i2 + 1}`;
            const trayTitle = dm.count > 1 ? `Inner Drawer Tray ${i2 + 1}/${dm.count}` : "Inner Drawer Tray";
            const drawer = buildRigidTray({
              originX: cursorX,
              originY: 0,
              innerL: params.length,
              innerW: params.width,
              innerH: params.height,
              params: i2 === 0 ? params : __spreadProps(__spreadValues({}, params), { includeWrap: false }),
              partCode: trayCode,
              partTitle: trayTitle,
              thumbNotch: true,
              wrapTarget: i2 === 0 ? "base" : void 0
            });
            entities.push(...drawer.entities);
            components.push(drawer.summary);
            if (i2 === 0 && drawer.wrapPlacement) wrapPlacements.push(drawer.wrapPlacement);
            cursorX = drawer.bounds.maxX + partGap * 0.7;
          }
          cursorX += partGap * 0.3;
        }
        if (scope === "all" || scope === "secondary") {
          const sleeve = buildDrawerSleeve(cursorX, 0, trayOuterL, trayOuterW, trayOuterH, params);
          entities.push(...sleeve.entities);
          components.push(sleeve.summary);
          if (sleeve.wrapPlacement) wrapPlacements.push(sleeve.wrapPlacement);
          cursorX = sleeve.bounds.maxX + partGap;
          if (dm.count > 1) {
            const divCount = dm.count - 1;
            const divW = dm.layout === "horizontal" ? dm.sleeveInnerH : dm.sleeveInnerL - 0.6;
            const divH = dm.sleeveLength - 2;
            let divY = 0;
            for (let d2 = 0; d2 < divCount; d2++) {
              const divEntities = [];
              addRect(divEntities, "CUT", cursorX, divY, divW, divH);
              addText(
                divEntities,
                "DIMENSIONS",
                cursorX + divW / 2,
                divY + divH / 2,
                `DIVIDER 0${d2 + 1}`,
                3,
                "center"
              );
              if (d2 === 0) {
                addDim(
                  divEntities,
                  cursorX,
                  divY,
                  cursorX + divW,
                  divY,
                  -10,
                  `DIV W: ${formatDim(divW, params.unit, 1)} ${params.unit}`
                );
                addDim(
                  divEntities,
                  cursorX + divW,
                  divY,
                  cursorX + divW,
                  divY + divH,
                  10,
                  `DIV L: ${formatDim(divH, params.unit, 1)} ${params.unit}`
                );
              }
              entities.push(...divEntities);
              const { cutLengthMm, creaseLengthMm } = measureLengths(divEntities);
              components.push({
                id: `DIVIDER-0${d2 + 1}`,
                code: `DIVIDER-0${d2 + 1}`,
                name: dm.layout === "horizontal" ? `Sleeve Vertical Divider ${d2 + 1}` : `Sleeve Shelf Divider ${d2 + 1}`,
                innerDimensions: { l: divW, w: divH, h: T },
                outerDimensions: { l: divW, w: divH, h: T },
                flatBlankWidth: divW,
                flatBlankHeight: divH,
                creaseOffset: 0,
                vGrooveKerf: 0,
                cutLengthMm,
                creaseLengthMm,
                areaSqM: divW * divH / 1e6,
                notes: `Separates drawer ${d2 + 1} and drawer ${d2 + 2} inside sleeve (${formatDim(T, params.unit, 2)}${params.unit} rigid board)`
              });
              divY += divH + 20;
            }
          }
        }
      } else if (params.style === "rte") {
        const carton = buildReverseTuckCarton(cursorX, 0, params);
        entities.push(...carton.entities);
        components.push(carton.summary);
        wrapPlacements.push(carton.wrapPlacement);
      } else if (params.style === "rsc") {
        const rsc = buildRscCarton(cursorX, 0, params);
        entities.push(...rsc.entities);
        components.push(rsc.summary);
        wrapPlacements.push(rsc.wrapPlacement);
      } else if (params.style === "ste") {
        const ste = buildStraightTuckCarton(cursorX, 0, params);
        entities.push(...ste.entities);
        components.push(ste.summary);
        wrapPlacements.push(ste.wrapPlacement);
      } else if (params.style === "crashlock") {
        const clb = buildCrashLockCarton(cursorX, 0, params);
        entities.push(...clb.entities);
        components.push(clb.summary);
        wrapPlacements.push(clb.wrapPlacement);
      } else if (params.style === "bag") {
        const bag = buildPaperBagDieline(cursorX, 0, params);
        entities.push(...bag.entities);
        components.push(bag.summary);
        wrapPlacements.push(bag.wrapPlacement);
      } else if (params.style === "reft") {
        const reft = buildRollEndFrontTuckBox(cursorX, 0, params);
        entities.push(...reft.entities);
        components.push(reft.summary);
        wrapPlacements.push(reft.wrapPlacement);
      } else if (params.style === "gable") {
        const gable = buildGableBox(cursorX, 0, params);
        entities.push(...gable.entities);
        components.push(gable.summary);
        wrapPlacements.push(gable.wrapPlacement);
      } else if (params.style === "cylinder") {
        const cyl = buildCylinderTube(cursorX, 0, params);
        entities.push(...cyl.entities);
        components.push(...cyl.summary);
        wrapPlacements.push(...cyl.wrapPlacements);
      } else if (params.style === "pillow") {
        const pillow = buildPillowBox(cursorX, 0, params);
        entities.push(...pillow.entities);
        components.push(pillow.summary);
        wrapPlacements.push(pillow.wrapPlacement);
      } else if (params.style === "polygon") {
        const poly = buildPolygonBox(cursorX, 0, params);
        entities.push(...poly.entities);
        components.push(poly.summary);
        wrapPlacements.push(poly.wrapPlacement);
      } else if (params.style === "pizza") {
        const pizza = buildPizzaBox(cursorX, 0, params);
        entities.push(...pizza.entities);
        components.push(pizza.summary);
        wrapPlacements.push(pizza.wrapPlacement);
      }
      const geomBounds = computeEntityBounds(entities);
      const { entities: titleEntities, sheetBounds } = buildTitleBlock(geomBounds, params, components);
      entities.push(...titleEntities);
      const isSheetStock = params.style === "rte" || params.style === "ste" || params.style === "crashlock" || params.style === "rsc" || params.style === "bag" || params.style === "reft" || params.style === "gable" || params.style === "pillow" || params.style === "polygon" || params.style === "pizza";
      return {
        entities,
        bounds: geomBounds,
        sheetBounds,
        components,
        wrapPlacements,
        gizmos,
        compensationSummary: {
          method: isSheetStock ? "double-crease" : params.creaseMethod,
          boardThickness: T,
          vGrooveDepth: isSheetStock ? 0 : vGrooveDepth,
          vGrooveKerf: isSheetStock ? 0 : vGrooveKerf,
          bendAllowance,
          doubleCreaseGap: T,
          hingeGutter: isSheetStock ? 0 : 2 * T + 0.6,
          lidInnerOffset: isSheetStock ? 0 : lidInnerOffset
        }
      };
    } finally {
      activeGizmoCollector = null;
    }
  }

  // src/engine/pdfExporter.ts
  var MM_TO_PT = 72 / 25.4;

  // node_modules/splaytree/dist/splaytree.js
  var e = class {
    constructor(e2, t2) {
      this.next = null, this.key = e2, this.data = t2, this.left = null, this.right = null;
    }
  };
  function t(e2, t2) {
    return e2 > t2 ? 1 : e2 < t2 ? -1 : 0;
  }
  function n(t2, n2, r2) {
    let i2 = new e(null, null), a2 = i2, o2 = i2;
    for (; ; ) {
      let e2 = r2(t2, n2.key);
      if (e2 < 0) {
        if (n2.left === null) break;
        if (r2(t2, n2.left.key) < 0) {
          let e3 = n2.left;
          if (n2.left = e3.right, e3.right = n2, n2 = e3, n2.left === null) break;
        }
        o2.left = n2, o2 = n2, n2 = n2.left;
      } else if (e2 > 0) {
        if (n2.right === null) break;
        if (r2(t2, n2.right.key) > 0) {
          let e3 = n2.right;
          if (n2.right = e3.left, e3.left = n2, n2 = e3, n2.right === null) break;
        }
        a2.right = n2, a2 = n2, n2 = n2.right;
      } else break;
    }
    return a2.right = n2.left, o2.left = n2.right, n2.left = i2.right, n2.right = i2.left, n2;
  }
  function r(t2, r2, i2, a2) {
    let o2 = new e(t2, r2);
    if (i2 === null) return o2.left = o2.right = null, o2;
    i2 = n(t2, i2, a2);
    let s2 = a2(t2, i2.key);
    return s2 < 0 ? (o2.left = i2.left, o2.right = i2, i2.left = null) : s2 >= 0 && (o2.right = i2.right, o2.left = i2, i2.right = null), o2;
  }
  function i(e2, t2, r2) {
    let i2 = null, a2 = null;
    if (t2) {
      t2 = n(e2, t2, r2);
      let o2 = r2(t2.key, e2);
      o2 === 0 ? (i2 = t2.left, a2 = t2.right) : o2 < 0 ? (a2 = t2.right, t2.right = null, i2 = t2) : (i2 = t2.left, t2.left = null, a2 = t2);
    }
    return {
      left: i2,
      right: a2
    };
  }
  function a(e2, t2, r2) {
    return t2 === null ? e2 : e2 === null ? t2 : (t2 = n(e2.key, t2, r2), t2.left = e2, t2);
  }
  function o(e2, t2, n2, r2, i2) {
    if (e2) {
      r2(`${t2}${n2 ? "\u2514\u2500\u2500 " : "\u251C\u2500\u2500 "}${i2(e2)}
`);
      let a2 = t2 + (n2 ? "    " : "\u2502   ");
      e2.left && o(e2.left, a2, false, r2, i2), e2.right && o(e2.right, a2, true, r2, i2);
    }
  }
  var s = class {
    constructor(e2 = t) {
      this._root = null, this._size = 0, this._comparator = e2;
    }
    insert(e2, t2) {
      return this._size++, this._root = r(e2, t2, this._root, this._comparator);
    }
    add(t2, r2) {
      let i2 = new e(t2, r2);
      this._root === null && (i2.left = i2.right = null, this._size++, this._root = i2);
      let a2 = this._comparator, o2 = n(t2, this._root, a2), s2 = a2(t2, o2.key);
      return s2 === 0 ? this._root = o2 : (s2 < 0 ? (i2.left = o2.left, i2.right = o2, o2.left = null) : s2 > 0 && (i2.right = o2.right, i2.left = o2, o2.right = null), this._size++, this._root = i2), this._root;
    }
    remove(e2) {
      this._root = this._remove(e2, this._root, this._comparator);
    }
    _remove(e2, t2, r2) {
      let i2;
      return t2 === null ? null : (t2 = n(e2, t2, r2), r2(e2, t2.key) === 0 ? (t2.left === null ? i2 = t2.right : (i2 = n(e2, t2.left, r2), i2.right = t2.right), this._size--, i2) : t2);
    }
    pop() {
      let e2 = this._root;
      if (e2) {
        for (; e2.left; ) e2 = e2.left;
        return this._root = n(e2.key, this._root, this._comparator), this._root = this._remove(e2.key, this._root, this._comparator), {
          key: e2.key,
          data: e2.data
        };
      }
      return null;
    }
    findStatic(e2) {
      let t2 = this._root, n2 = this._comparator;
      for (; t2; ) {
        let r2 = n2(e2, t2.key);
        if (r2 === 0) return t2;
        t2 = r2 < 0 ? t2.left : t2.right;
      }
      return null;
    }
    find(e2) {
      return this._root && (this._root = n(e2, this._root, this._comparator), this._comparator(e2, this._root.key) !== 0) ? null : this._root;
    }
    contains(e2) {
      let t2 = this._root, n2 = this._comparator;
      for (; t2; ) {
        let r2 = n2(e2, t2.key);
        if (r2 === 0) return true;
        t2 = r2 < 0 ? t2.left : t2.right;
      }
      return false;
    }
    forEach(e2, t2) {
      let n2 = this._root, r2 = [], i2 = false;
      for (; !i2; ) n2 === null ? r2.length === 0 ? i2 = true : (n2 = r2.pop(), e2.call(t2, n2), n2 = n2.right) : (r2.push(n2), n2 = n2.left);
      return this;
    }
    range(e2, t2, n2, r2) {
      let i2 = [], a2 = this._comparator, o2 = this._root, s2;
      for (; i2.length !== 0 || o2; ) if (o2) i2.push(o2), o2 = o2.left;
      else {
        if (o2 = i2.pop(), s2 = a2(o2.key, t2), s2 > 0) break;
        if (a2(o2.key, e2) >= 0 && n2.call(r2, o2)) return this;
        o2 = o2.right;
      }
      return this;
    }
    keys() {
      let e2 = [];
      return this.forEach(({ key: t2 }) => {
        e2.push(t2);
      }), e2;
    }
    values() {
      let e2 = [];
      return this.forEach(({ data: t2 }) => {
        e2.push(t2);
      }), e2;
    }
    min() {
      return this._root ? this.minNode(this._root).key : null;
    }
    max() {
      return this._root ? this.maxNode(this._root).key : null;
    }
    minNode(e2 = this._root) {
      if (e2) for (; e2.left; ) e2 = e2.left;
      return e2;
    }
    maxNode(e2 = this._root) {
      if (e2) for (; e2.right; ) e2 = e2.right;
      return e2;
    }
    at(e2) {
      let t2 = this._root, n2 = false, r2 = 0, i2 = [];
      for (; !n2; ) if (t2) i2.push(t2), t2 = t2.left;
      else if (i2.length > 0) {
        if (t2 = i2.pop(), r2 === e2) return t2;
        r2++, t2 = t2.right;
      } else n2 = true;
      return null;
    }
    next(e2) {
      let t2 = this._root, n2 = null;
      if (e2.right) {
        for (n2 = e2.right; n2.left; ) n2 = n2.left;
        return n2;
      }
      let r2 = this._comparator;
      for (; t2; ) {
        let i2 = r2(e2.key, t2.key);
        if (i2 === 0) break;
        i2 < 0 ? (n2 = t2, t2 = t2.left) : t2 = t2.right;
      }
      return n2;
    }
    prev(e2) {
      let t2 = this._root, n2 = null;
      if (e2.left !== null) {
        for (n2 = e2.left; n2.right; ) n2 = n2.right;
        return n2;
      }
      let r2 = this._comparator;
      for (; t2; ) {
        let i2 = r2(e2.key, t2.key);
        if (i2 === 0) break;
        i2 < 0 ? t2 = t2.left : (n2 = t2, t2 = t2.right);
      }
      return n2;
    }
    clear() {
      return this._root = null, this._size = 0, this;
    }
    toList() {
      return u(this._root);
    }
    load(e2, t2 = [], n2 = false) {
      let r2 = e2.length, i2 = this._comparator;
      if (n2 && p(e2, t2, 0, r2 - 1, i2), this._root === null) this._root = c(e2, t2, 0, r2), this._size = r2;
      else {
        let n3 = f(this.toList(), l(e2, t2), i2);
        r2 = this._size + r2, this._root = d({ head: n3 }, 0, r2), this._size = r2;
      }
      return this;
    }
    isEmpty() {
      return this._root === null;
    }
    get size() {
      return this._size;
    }
    get root() {
      return this._root;
    }
    toString(e2 = (e3) => String(e3.key)) {
      let t2 = [];
      return o(this._root, "", true, (e3) => t2.push(e3), e2), t2.join("");
    }
    update(e2, t2, o2) {
      let s2 = this._comparator;
      this._root === null ? this._size++ : (this._root = n(e2, this._root, s2), s2(e2, this._root.key) !== 0 && this._size++);
      let { left: c2, right: l2 } = i(e2, this._root, s2);
      s2(e2, t2) < 0 ? l2 = r(t2, o2, l2, s2) : c2 = r(t2, o2, c2, s2), this._root = a(c2, l2, s2);
    }
    split(e2) {
      return i(e2, this._root, this._comparator);
    }
    *[Symbol.iterator]() {
      let e2 = this._root, t2 = [], n2 = false;
      for (; !n2; ) e2 === null ? t2.length === 0 ? n2 = true : (e2 = t2.pop(), yield e2, e2 = e2.right) : (t2.push(e2), e2 = e2.left);
    }
  };
  function c(t2, n2, r2, i2) {
    let a2 = i2 - r2;
    if (a2 > 0) {
      let o2 = r2 + Math.floor(a2 / 2), s2 = t2[o2], l2 = n2[o2], u5 = new e(s2, l2);
      return u5.left = c(t2, n2, r2, o2), u5.right = c(t2, n2, o2 + 1, i2), u5;
    }
    return null;
  }
  function l(t2, n2) {
    let r2 = new e(null, null), i2 = r2;
    for (let r3 = 0; r3 < t2.length; r3++) i2 = i2.next = new e(t2[r3], n2[r3]);
    return i2.next = null, r2.next;
  }
  function u(t2) {
    let n2 = t2, r2 = [], i2 = false, a2 = new e(null, null), o2 = a2;
    for (; !i2; ) n2 ? (r2.push(n2), n2 = n2.left) : r2.length > 0 ? (n2 = o2 = o2.next = r2.pop(), n2 = n2.right) : i2 = true;
    return o2.next = null, a2.next;
  }
  function d(e2, t2, n2) {
    let r2 = n2 - t2;
    if (r2 > 0) {
      let i2 = t2 + Math.floor(r2 / 2), a2 = d(e2, t2, i2), o2 = e2.head;
      return o2.left = a2, e2.head = e2.head.next, o2.right = d(e2, i2 + 1, n2), o2;
    }
    return null;
  }
  function f(t2, n2, r2) {
    let i2 = new e(null, null), a2 = i2, o2 = t2, s2 = n2;
    for (; o2 !== null && s2 !== null; ) r2(o2.key, s2.key) < 0 ? (a2.next = o2, o2 = o2.next) : (a2.next = s2, s2 = s2.next), a2 = a2.next;
    return o2 === null ? s2 !== null && (a2.next = s2) : a2.next = o2, i2.next;
  }
  function p(e2, t2, n2, r2, i2) {
    if (n2 >= r2) return;
    let a2 = e2[n2 + r2 >> 1], o2 = n2 - 1, s2 = r2 + 1;
    for (; ; ) {
      do
        o2++;
      while (i2(e2[o2], a2) < 0);
      do
        s2--;
      while (i2(e2[s2], a2) > 0);
      if (o2 >= s2) break;
      let n3 = e2[o2];
      e2[o2] = e2[s2], e2[s2] = n3, n3 = t2[o2], t2[o2] = t2[s2], t2[s2] = n3;
    }
    p(e2, t2, n2, s2, i2), p(e2, t2, s2 + 1, r2, i2);
  }

  // node_modules/robust-predicates/esm/util.js
  var epsilon = 11102230246251565e-32;
  var splitter = 134217729;
  var resulterrbound = (3 + 8 * epsilon) * epsilon;
  function sum(elen, e2, flen, f2, h) {
    let Q, Qnew, hh, bvirt;
    let enow = e2[0];
    let fnow = f2[0];
    let eindex = 0;
    let findex = 0;
    if (fnow > enow === fnow > -enow) {
      Q = enow;
      enow = e2[++eindex];
    } else {
      Q = fnow;
      fnow = f2[++findex];
    }
    let hindex = 0;
    if (eindex < elen && findex < flen) {
      if (fnow > enow === fnow > -enow) {
        Qnew = enow + Q;
        hh = Q - (Qnew - enow);
        enow = e2[++eindex];
      } else {
        Qnew = fnow + Q;
        hh = Q - (Qnew - fnow);
        fnow = f2[++findex];
      }
      Q = Qnew;
      if (hh !== 0) {
        h[hindex++] = hh;
      }
      while (eindex < elen && findex < flen) {
        if (fnow > enow === fnow > -enow) {
          Qnew = Q + enow;
          bvirt = Qnew - Q;
          hh = Q - (Qnew - bvirt) + (enow - bvirt);
          enow = e2[++eindex];
        } else {
          Qnew = Q + fnow;
          bvirt = Qnew - Q;
          hh = Q - (Qnew - bvirt) + (fnow - bvirt);
          fnow = f2[++findex];
        }
        Q = Qnew;
        if (hh !== 0) {
          h[hindex++] = hh;
        }
      }
    }
    while (eindex < elen) {
      Qnew = Q + enow;
      bvirt = Qnew - Q;
      hh = Q - (Qnew - bvirt) + (enow - bvirt);
      enow = e2[++eindex];
      Q = Qnew;
      if (hh !== 0) {
        h[hindex++] = hh;
      }
    }
    while (findex < flen) {
      Qnew = Q + fnow;
      bvirt = Qnew - Q;
      hh = Q - (Qnew - bvirt) + (fnow - bvirt);
      fnow = f2[++findex];
      Q = Qnew;
      if (hh !== 0) {
        h[hindex++] = hh;
      }
    }
    if (Q !== 0 || hindex === 0) {
      h[hindex++] = Q;
    }
    return hindex;
  }
  function estimate(elen, e2) {
    let Q = e2[0];
    for (let i2 = 1; i2 < elen; i2++) Q += e2[i2];
    return Q;
  }
  function vec(n2) {
    return new Float64Array(n2);
  }

  // node_modules/robust-predicates/esm/orient2d.js
  var ccwerrboundA = (3 + 16 * epsilon) * epsilon;
  var ccwerrboundB = (2 + 12 * epsilon) * epsilon;
  var ccwerrboundC = (9 + 64 * epsilon) * epsilon * epsilon;
  var B = vec(4);
  var C1 = vec(8);
  var C2 = vec(12);
  var D = vec(16);
  var u2 = vec(4);
  function orient2dadapt(ax, ay, bx, by, cx, cy, detsum) {
    let acxtail, acytail, bcxtail, bcytail;
    let bvirt, c2, ahi, alo, bhi, blo, _i, _j, _0, s1, s0, t1, t0, u32;
    const acx = ax - cx;
    const bcx = bx - cx;
    const acy = ay - cy;
    const bcy = by - cy;
    s1 = acx * bcy;
    c2 = splitter * acx;
    ahi = c2 - (c2 - acx);
    alo = acx - ahi;
    c2 = splitter * bcy;
    bhi = c2 - (c2 - bcy);
    blo = bcy - bhi;
    s0 = alo * blo - (s1 - ahi * bhi - alo * bhi - ahi * blo);
    t1 = acy * bcx;
    c2 = splitter * acy;
    ahi = c2 - (c2 - acy);
    alo = acy - ahi;
    c2 = splitter * bcx;
    bhi = c2 - (c2 - bcx);
    blo = bcx - bhi;
    t0 = alo * blo - (t1 - ahi * bhi - alo * bhi - ahi * blo);
    _i = s0 - t0;
    bvirt = s0 - _i;
    B[0] = s0 - (_i + bvirt) + (bvirt - t0);
    _j = s1 + _i;
    bvirt = _j - s1;
    _0 = s1 - (_j - bvirt) + (_i - bvirt);
    _i = _0 - t1;
    bvirt = _0 - _i;
    B[1] = _0 - (_i + bvirt) + (bvirt - t1);
    u32 = _j + _i;
    bvirt = u32 - _j;
    B[2] = _j - (u32 - bvirt) + (_i - bvirt);
    B[3] = u32;
    let det = estimate(4, B);
    let errbound = ccwerrboundB * detsum;
    if (det >= errbound || -det >= errbound) {
      return det;
    }
    bvirt = ax - acx;
    acxtail = ax - (acx + bvirt) + (bvirt - cx);
    bvirt = bx - bcx;
    bcxtail = bx - (bcx + bvirt) + (bvirt - cx);
    bvirt = ay - acy;
    acytail = ay - (acy + bvirt) + (bvirt - cy);
    bvirt = by - bcy;
    bcytail = by - (bcy + bvirt) + (bvirt - cy);
    if (acxtail === 0 && acytail === 0 && bcxtail === 0 && bcytail === 0) {
      return det;
    }
    errbound = ccwerrboundC * detsum + resulterrbound * Math.abs(det);
    det += acx * bcytail + bcy * acxtail - (acy * bcxtail + bcx * acytail);
    if (det >= errbound || -det >= errbound) return det;
    s1 = acxtail * bcy;
    c2 = splitter * acxtail;
    ahi = c2 - (c2 - acxtail);
    alo = acxtail - ahi;
    c2 = splitter * bcy;
    bhi = c2 - (c2 - bcy);
    blo = bcy - bhi;
    s0 = alo * blo - (s1 - ahi * bhi - alo * bhi - ahi * blo);
    t1 = acytail * bcx;
    c2 = splitter * acytail;
    ahi = c2 - (c2 - acytail);
    alo = acytail - ahi;
    c2 = splitter * bcx;
    bhi = c2 - (c2 - bcx);
    blo = bcx - bhi;
    t0 = alo * blo - (t1 - ahi * bhi - alo * bhi - ahi * blo);
    _i = s0 - t0;
    bvirt = s0 - _i;
    u2[0] = s0 - (_i + bvirt) + (bvirt - t0);
    _j = s1 + _i;
    bvirt = _j - s1;
    _0 = s1 - (_j - bvirt) + (_i - bvirt);
    _i = _0 - t1;
    bvirt = _0 - _i;
    u2[1] = _0 - (_i + bvirt) + (bvirt - t1);
    u32 = _j + _i;
    bvirt = u32 - _j;
    u2[2] = _j - (u32 - bvirt) + (_i - bvirt);
    u2[3] = u32;
    const C1len = sum(4, B, 4, u2, C1);
    s1 = acx * bcytail;
    c2 = splitter * acx;
    ahi = c2 - (c2 - acx);
    alo = acx - ahi;
    c2 = splitter * bcytail;
    bhi = c2 - (c2 - bcytail);
    blo = bcytail - bhi;
    s0 = alo * blo - (s1 - ahi * bhi - alo * bhi - ahi * blo);
    t1 = acy * bcxtail;
    c2 = splitter * acy;
    ahi = c2 - (c2 - acy);
    alo = acy - ahi;
    c2 = splitter * bcxtail;
    bhi = c2 - (c2 - bcxtail);
    blo = bcxtail - bhi;
    t0 = alo * blo - (t1 - ahi * bhi - alo * bhi - ahi * blo);
    _i = s0 - t0;
    bvirt = s0 - _i;
    u2[0] = s0 - (_i + bvirt) + (bvirt - t0);
    _j = s1 + _i;
    bvirt = _j - s1;
    _0 = s1 - (_j - bvirt) + (_i - bvirt);
    _i = _0 - t1;
    bvirt = _0 - _i;
    u2[1] = _0 - (_i + bvirt) + (bvirt - t1);
    u32 = _j + _i;
    bvirt = u32 - _j;
    u2[2] = _j - (u32 - bvirt) + (_i - bvirt);
    u2[3] = u32;
    const C2len = sum(C1len, C1, 4, u2, C2);
    s1 = acxtail * bcytail;
    c2 = splitter * acxtail;
    ahi = c2 - (c2 - acxtail);
    alo = acxtail - ahi;
    c2 = splitter * bcytail;
    bhi = c2 - (c2 - bcytail);
    blo = bcytail - bhi;
    s0 = alo * blo - (s1 - ahi * bhi - alo * bhi - ahi * blo);
    t1 = acytail * bcxtail;
    c2 = splitter * acytail;
    ahi = c2 - (c2 - acytail);
    alo = acytail - ahi;
    c2 = splitter * bcxtail;
    bhi = c2 - (c2 - bcxtail);
    blo = bcxtail - bhi;
    t0 = alo * blo - (t1 - ahi * bhi - alo * bhi - ahi * blo);
    _i = s0 - t0;
    bvirt = s0 - _i;
    u2[0] = s0 - (_i + bvirt) + (bvirt - t0);
    _j = s1 + _i;
    bvirt = _j - s1;
    _0 = s1 - (_j - bvirt) + (_i - bvirt);
    _i = _0 - t1;
    bvirt = _0 - _i;
    u2[1] = _0 - (_i + bvirt) + (bvirt - t1);
    u32 = _j + _i;
    bvirt = u32 - _j;
    u2[2] = _j - (u32 - bvirt) + (_i - bvirt);
    u2[3] = u32;
    const Dlen = sum(C2len, C2, 4, u2, D);
    return D[Dlen - 1];
  }
  function orient2d(ax, ay, bx, by, cx, cy) {
    const detleft = (ay - cy) * (bx - cx);
    const detright = (ax - cx) * (by - cy);
    const det = detleft - detright;
    const detsum = Math.abs(detleft + detright);
    if (Math.abs(det) >= ccwerrboundA * detsum) return det;
    return -orient2dadapt(ax, ay, bx, by, cx, cy, detsum);
  }

  // node_modules/robust-predicates/esm/orient3d.js
  var o3derrboundA = (7 + 56 * epsilon) * epsilon;
  var o3derrboundB = (3 + 28 * epsilon) * epsilon;
  var o3derrboundC = (26 + 288 * epsilon) * epsilon * epsilon;
  var bc = vec(4);
  var ca = vec(4);
  var ab = vec(4);
  var at_b = vec(4);
  var at_c = vec(4);
  var bt_c = vec(4);
  var bt_a = vec(4);
  var ct_a = vec(4);
  var ct_b = vec(4);
  var bct = vec(8);
  var cat = vec(8);
  var abt = vec(8);
  var u3 = vec(4);
  var _8 = vec(8);
  var _8b = vec(8);
  var _16 = vec(16);
  var _12 = vec(12);
  var fin = vec(192);
  var fin2 = vec(192);

  // node_modules/robust-predicates/esm/incircle.js
  var iccerrboundA = (10 + 96 * epsilon) * epsilon;
  var iccerrboundB = (4 + 48 * epsilon) * epsilon;
  var iccerrboundC = (44 + 576 * epsilon) * epsilon * epsilon;
  var bc2 = vec(4);
  var ca2 = vec(4);
  var ab2 = vec(4);
  var aa = vec(4);
  var bb = vec(4);
  var cc = vec(4);
  var u4 = vec(4);
  var v = vec(4);
  var axtbc = vec(8);
  var aytbc = vec(8);
  var bxtca = vec(8);
  var bytca = vec(8);
  var cxtab = vec(8);
  var cytab = vec(8);
  var abt2 = vec(8);
  var bct2 = vec(8);
  var cat2 = vec(8);
  var abtt = vec(4);
  var bctt = vec(4);
  var catt = vec(4);
  var _82 = vec(8);
  var _162 = vec(16);
  var _16b = vec(16);
  var _16c = vec(16);
  var _32 = vec(32);
  var _32b = vec(32);
  var _48 = vec(48);
  var _64 = vec(64);
  var fin3 = vec(1152);
  var fin22 = vec(1152);

  // node_modules/robust-predicates/esm/insphere.js
  var isperrboundA = (16 + 224 * epsilon) * epsilon;
  var isperrboundB = (5 + 72 * epsilon) * epsilon;
  var isperrboundC = (71 + 1408 * epsilon) * epsilon * epsilon;
  var ab3 = vec(4);
  var bc3 = vec(4);
  var cd = vec(4);
  var de = vec(4);
  var ea = vec(4);
  var ac = vec(4);
  var bd = vec(4);
  var ce = vec(4);
  var da = vec(4);
  var eb = vec(4);
  var abc = vec(24);
  var bcd = vec(24);
  var cde = vec(24);
  var dea = vec(24);
  var eab = vec(24);
  var abd = vec(24);
  var bce = vec(24);
  var cda = vec(24);
  var deb = vec(24);
  var eac = vec(24);
  var adet = vec(1152);
  var bdet = vec(1152);
  var cdet = vec(1152);
  var ddet = vec(1152);
  var edet = vec(1152);
  var abdet = vec(2304);
  var cddet = vec(2304);
  var cdedet = vec(3456);
  var deter = vec(5760);
  var _83 = vec(8);
  var _8b2 = vec(8);
  var _8c = vec(8);
  var _163 = vec(16);
  var _24 = vec(24);
  var _482 = vec(48);
  var _48b = vec(48);
  var _96 = vec(96);
  var _192 = vec(192);
  var _384x = vec(384);
  var _384y = vec(384);
  var _384z = vec(384);
  var _768 = vec(768);
  var xdet = vec(96);
  var ydet = vec(96);
  var zdet = vec(96);
  var fin4 = vec(1152);

  // node_modules/polygon-clipping/dist/polygon-clipping.esm.js
  var isInBbox = (bbox, point) => {
    return bbox.ll.x <= point.x && point.x <= bbox.ur.x && bbox.ll.y <= point.y && point.y <= bbox.ur.y;
  };
  var getBboxOverlap = (b1, b2) => {
    if (b2.ur.x < b1.ll.x || b1.ur.x < b2.ll.x || b2.ur.y < b1.ll.y || b1.ur.y < b2.ll.y) return null;
    const lowerX = b1.ll.x < b2.ll.x ? b2.ll.x : b1.ll.x;
    const upperX = b1.ur.x < b2.ur.x ? b1.ur.x : b2.ur.x;
    const lowerY = b1.ll.y < b2.ll.y ? b2.ll.y : b1.ll.y;
    const upperY = b1.ur.y < b2.ur.y ? b1.ur.y : b2.ur.y;
    return {
      ll: {
        x: lowerX,
        y: lowerY
      },
      ur: {
        x: upperX,
        y: upperY
      }
    };
  };
  var epsilon2 = Number.EPSILON;
  if (epsilon2 === void 0) epsilon2 = Math.pow(2, -52);
  var EPSILON_SQ = epsilon2 * epsilon2;
  var cmp = (a2, b) => {
    if (-epsilon2 < a2 && a2 < epsilon2) {
      if (-epsilon2 < b && b < epsilon2) {
        return 0;
      }
    }
    const ab4 = a2 - b;
    if (ab4 * ab4 < EPSILON_SQ * a2 * b) {
      return 0;
    }
    return a2 < b ? -1 : 1;
  };
  var PtRounder = class {
    constructor() {
      this.reset();
    }
    reset() {
      this.xRounder = new CoordRounder();
      this.yRounder = new CoordRounder();
    }
    round(x, y) {
      return {
        x: this.xRounder.round(x),
        y: this.yRounder.round(y)
      };
    }
  };
  var CoordRounder = class {
    constructor() {
      this.tree = new s();
      this.round(0);
    }
    // Note: this can rounds input values backwards or forwards.
    //       You might ask, why not restrict this to just rounding
    //       forwards? Wouldn't that allow left endpoints to always
    //       remain left endpoints during splitting (never change to
    //       right). No - it wouldn't, because we snap intersections
    //       to endpoints (to establish independence from the segment
    //       angle for t-intersections).
    round(coord) {
      const node = this.tree.add(coord);
      const prevNode = this.tree.prev(node);
      if (prevNode !== null && cmp(node.key, prevNode.key) === 0) {
        this.tree.remove(coord);
        return prevNode.key;
      }
      const nextNode = this.tree.next(node);
      if (nextNode !== null && cmp(node.key, nextNode.key) === 0) {
        this.tree.remove(coord);
        return nextNode.key;
      }
      return coord;
    }
  };
  var rounder = new PtRounder();
  var crossProduct = (a2, b) => a2.x * b.y - a2.y * b.x;
  var dotProduct = (a2, b) => a2.x * b.x + a2.y * b.y;
  var compareVectorAngles = (basePt, endPt1, endPt2) => {
    const res = orient2d(basePt.x, basePt.y, endPt1.x, endPt1.y, endPt2.x, endPt2.y);
    if (res > 0) return -1;
    if (res < 0) return 1;
    return 0;
  };
  var length = (v2) => Math.sqrt(dotProduct(v2, v2));
  var sineOfAngle = (pShared, pBase, pAngle) => {
    const vBase = {
      x: pBase.x - pShared.x,
      y: pBase.y - pShared.y
    };
    const vAngle = {
      x: pAngle.x - pShared.x,
      y: pAngle.y - pShared.y
    };
    return crossProduct(vAngle, vBase) / length(vAngle) / length(vBase);
  };
  var cosineOfAngle = (pShared, pBase, pAngle) => {
    const vBase = {
      x: pBase.x - pShared.x,
      y: pBase.y - pShared.y
    };
    const vAngle = {
      x: pAngle.x - pShared.x,
      y: pAngle.y - pShared.y
    };
    return dotProduct(vAngle, vBase) / length(vAngle) / length(vBase);
  };
  var horizontalIntersection = (pt, v2, y) => {
    if (v2.y === 0) return null;
    return {
      x: pt.x + v2.x / v2.y * (y - pt.y),
      y
    };
  };
  var verticalIntersection = (pt, v2, x) => {
    if (v2.x === 0) return null;
    return {
      x,
      y: pt.y + v2.y / v2.x * (x - pt.x)
    };
  };
  var intersection$1 = (pt1, v1, pt2, v2) => {
    if (v1.x === 0) return verticalIntersection(pt2, v2, pt1.x);
    if (v2.x === 0) return verticalIntersection(pt1, v1, pt2.x);
    if (v1.y === 0) return horizontalIntersection(pt2, v2, pt1.y);
    if (v2.y === 0) return horizontalIntersection(pt1, v1, pt2.y);
    const kross = crossProduct(v1, v2);
    if (kross == 0) return null;
    const ve = {
      x: pt2.x - pt1.x,
      y: pt2.y - pt1.y
    };
    const d1 = crossProduct(ve, v1) / kross;
    const d2 = crossProduct(ve, v2) / kross;
    const x1 = pt1.x + d2 * v1.x, x2 = pt2.x + d1 * v2.x;
    const y1 = pt1.y + d2 * v1.y, y2 = pt2.y + d1 * v2.y;
    const x = (x1 + x2) / 2;
    const y = (y1 + y2) / 2;
    return {
      x,
      y
    };
  };
  var SweepEvent = class _SweepEvent {
    // for ordering sweep events in the sweep event queue
    static compare(a2, b) {
      const ptCmp = _SweepEvent.comparePoints(a2.point, b.point);
      if (ptCmp !== 0) return ptCmp;
      if (a2.point !== b.point) a2.link(b);
      if (a2.isLeft !== b.isLeft) return a2.isLeft ? 1 : -1;
      return Segment.compare(a2.segment, b.segment);
    }
    // for ordering points in sweep line order
    static comparePoints(aPt, bPt) {
      if (aPt.x < bPt.x) return -1;
      if (aPt.x > bPt.x) return 1;
      if (aPt.y < bPt.y) return -1;
      if (aPt.y > bPt.y) return 1;
      return 0;
    }
    // Warning: 'point' input will be modified and re-used (for performance)
    constructor(point, isLeft) {
      if (point.events === void 0) point.events = [this];
      else point.events.push(this);
      this.point = point;
      this.isLeft = isLeft;
    }
    link(other) {
      if (other.point === this.point) {
        throw new Error("Tried to link already linked events");
      }
      const otherEvents = other.point.events;
      for (let i2 = 0, iMax = otherEvents.length; i2 < iMax; i2++) {
        const evt = otherEvents[i2];
        this.point.events.push(evt);
        evt.point = this.point;
      }
      this.checkForConsuming();
    }
    /* Do a pass over our linked events and check to see if any pair
     * of segments match, and should be consumed. */
    checkForConsuming() {
      const numEvents = this.point.events.length;
      for (let i2 = 0; i2 < numEvents; i2++) {
        const evt1 = this.point.events[i2];
        if (evt1.segment.consumedBy !== void 0) continue;
        for (let j = i2 + 1; j < numEvents; j++) {
          const evt2 = this.point.events[j];
          if (evt2.consumedBy !== void 0) continue;
          if (evt1.otherSE.point.events !== evt2.otherSE.point.events) continue;
          evt1.segment.consume(evt2.segment);
        }
      }
    }
    getAvailableLinkedEvents() {
      const events = [];
      for (let i2 = 0, iMax = this.point.events.length; i2 < iMax; i2++) {
        const evt = this.point.events[i2];
        if (evt !== this && !evt.segment.ringOut && evt.segment.isInResult()) {
          events.push(evt);
        }
      }
      return events;
    }
    /**
     * Returns a comparator function for sorting linked events that will
     * favor the event that will give us the smallest left-side angle.
     * All ring construction starts as low as possible heading to the right,
     * so by always turning left as sharp as possible we'll get polygons
     * without uncessary loops & holes.
     *
     * The comparator function has a compute cache such that it avoids
     * re-computing already-computed values.
     */
    getLeftmostComparator(baseEvent) {
      const cache = /* @__PURE__ */ new Map();
      const fillCache = (linkedEvent) => {
        const nextEvent = linkedEvent.otherSE;
        cache.set(linkedEvent, {
          sine: sineOfAngle(this.point, baseEvent.point, nextEvent.point),
          cosine: cosineOfAngle(this.point, baseEvent.point, nextEvent.point)
        });
      };
      return (a2, b) => {
        if (!cache.has(a2)) fillCache(a2);
        if (!cache.has(b)) fillCache(b);
        const {
          sine: asine,
          cosine: acosine
        } = cache.get(a2);
        const {
          sine: bsine,
          cosine: bcosine
        } = cache.get(b);
        if (asine >= 0 && bsine >= 0) {
          if (acosine < bcosine) return 1;
          if (acosine > bcosine) return -1;
          return 0;
        }
        if (asine < 0 && bsine < 0) {
          if (acosine < bcosine) return -1;
          if (acosine > bcosine) return 1;
          return 0;
        }
        if (bsine < asine) return -1;
        if (bsine > asine) return 1;
        return 0;
      };
    }
  };
  var segmentId = 0;
  var Segment = class _Segment {
    /* This compare() function is for ordering segments in the sweep
     * line tree, and does so according to the following criteria:
     *
     * Consider the vertical line that lies an infinestimal step to the
     * right of the right-more of the two left endpoints of the input
     * segments. Imagine slowly moving a point up from negative infinity
     * in the increasing y direction. Which of the two segments will that
     * point intersect first? That segment comes 'before' the other one.
     *
     * If neither segment would be intersected by such a line, (if one
     * or more of the segments are vertical) then the line to be considered
     * is directly on the right-more of the two left inputs.
     */
    static compare(a2, b) {
      const alx = a2.leftSE.point.x;
      const blx = b.leftSE.point.x;
      const arx = a2.rightSE.point.x;
      const brx = b.rightSE.point.x;
      if (brx < alx) return 1;
      if (arx < blx) return -1;
      const aly = a2.leftSE.point.y;
      const bly = b.leftSE.point.y;
      const ary = a2.rightSE.point.y;
      const bry = b.rightSE.point.y;
      if (alx < blx) {
        if (bly < aly && bly < ary) return 1;
        if (bly > aly && bly > ary) return -1;
        const aCmpBLeft = a2.comparePoint(b.leftSE.point);
        if (aCmpBLeft < 0) return 1;
        if (aCmpBLeft > 0) return -1;
        const bCmpARight = b.comparePoint(a2.rightSE.point);
        if (bCmpARight !== 0) return bCmpARight;
        return -1;
      }
      if (alx > blx) {
        if (aly < bly && aly < bry) return -1;
        if (aly > bly && aly > bry) return 1;
        const bCmpALeft = b.comparePoint(a2.leftSE.point);
        if (bCmpALeft !== 0) return bCmpALeft;
        const aCmpBRight = a2.comparePoint(b.rightSE.point);
        if (aCmpBRight < 0) return 1;
        if (aCmpBRight > 0) return -1;
        return 1;
      }
      if (aly < bly) return -1;
      if (aly > bly) return 1;
      if (arx < brx) {
        const bCmpARight = b.comparePoint(a2.rightSE.point);
        if (bCmpARight !== 0) return bCmpARight;
      }
      if (arx > brx) {
        const aCmpBRight = a2.comparePoint(b.rightSE.point);
        if (aCmpBRight < 0) return 1;
        if (aCmpBRight > 0) return -1;
      }
      if (arx !== brx) {
        const ay = ary - aly;
        const ax = arx - alx;
        const by = bry - bly;
        const bx = brx - blx;
        if (ay > ax && by < bx) return 1;
        if (ay < ax && by > bx) return -1;
      }
      if (arx > brx) return 1;
      if (arx < brx) return -1;
      if (ary < bry) return -1;
      if (ary > bry) return 1;
      if (a2.id < b.id) return -1;
      if (a2.id > b.id) return 1;
      return 0;
    }
    /* Warning: a reference to ringWindings input will be stored,
     *  and possibly will be later modified */
    constructor(leftSE, rightSE, rings, windings) {
      this.id = ++segmentId;
      this.leftSE = leftSE;
      leftSE.segment = this;
      leftSE.otherSE = rightSE;
      this.rightSE = rightSE;
      rightSE.segment = this;
      rightSE.otherSE = leftSE;
      this.rings = rings;
      this.windings = windings;
    }
    static fromRing(pt1, pt2, ring) {
      let leftPt, rightPt, winding;
      const cmpPts = SweepEvent.comparePoints(pt1, pt2);
      if (cmpPts < 0) {
        leftPt = pt1;
        rightPt = pt2;
        winding = 1;
      } else if (cmpPts > 0) {
        leftPt = pt2;
        rightPt = pt1;
        winding = -1;
      } else throw new Error(`Tried to create degenerate segment at [${pt1.x}, ${pt1.y}]`);
      const leftSE = new SweepEvent(leftPt, true);
      const rightSE = new SweepEvent(rightPt, false);
      return new _Segment(leftSE, rightSE, [ring], [winding]);
    }
    /* When a segment is split, the rightSE is replaced with a new sweep event */
    replaceRightSE(newRightSE) {
      this.rightSE = newRightSE;
      this.rightSE.segment = this;
      this.rightSE.otherSE = this.leftSE;
      this.leftSE.otherSE = this.rightSE;
    }
    bbox() {
      const y1 = this.leftSE.point.y;
      const y2 = this.rightSE.point.y;
      return {
        ll: {
          x: this.leftSE.point.x,
          y: y1 < y2 ? y1 : y2
        },
        ur: {
          x: this.rightSE.point.x,
          y: y1 > y2 ? y1 : y2
        }
      };
    }
    /* A vector from the left point to the right */
    vector() {
      return {
        x: this.rightSE.point.x - this.leftSE.point.x,
        y: this.rightSE.point.y - this.leftSE.point.y
      };
    }
    isAnEndpoint(pt) {
      return pt.x === this.leftSE.point.x && pt.y === this.leftSE.point.y || pt.x === this.rightSE.point.x && pt.y === this.rightSE.point.y;
    }
    /* Compare this segment with a point.
     *
     * A point P is considered to be colinear to a segment if there
     * exists a distance D such that if we travel along the segment
     * from one * endpoint towards the other a distance D, we find
     * ourselves at point P.
     *
     * Return value indicates:
     *
     *   1: point lies above the segment (to the left of vertical)
     *   0: point is colinear to segment
     *  -1: point lies below the segment (to the right of vertical)
     */
    comparePoint(point) {
      if (this.isAnEndpoint(point)) return 0;
      const lPt = this.leftSE.point;
      const rPt = this.rightSE.point;
      const v2 = this.vector();
      if (lPt.x === rPt.x) {
        if (point.x === lPt.x) return 0;
        return point.x < lPt.x ? 1 : -1;
      }
      const yDist = (point.y - lPt.y) / v2.y;
      const xFromYDist = lPt.x + yDist * v2.x;
      if (point.x === xFromYDist) return 0;
      const xDist = (point.x - lPt.x) / v2.x;
      const yFromXDist = lPt.y + xDist * v2.y;
      if (point.y === yFromXDist) return 0;
      return point.y < yFromXDist ? -1 : 1;
    }
    /**
     * Given another segment, returns the first non-trivial intersection
     * between the two segments (in terms of sweep line ordering), if it exists.
     *
     * A 'non-trivial' intersection is one that will cause one or both of the
     * segments to be split(). As such, 'trivial' vs. 'non-trivial' intersection:
     *
     *   * endpoint of segA with endpoint of segB --> trivial
     *   * endpoint of segA with point along segB --> non-trivial
     *   * endpoint of segB with point along segA --> non-trivial
     *   * point along segA with point along segB --> non-trivial
     *
     * If no non-trivial intersection exists, return null
     * Else, return null.
     */
    getIntersection(other) {
      const tBbox = this.bbox();
      const oBbox = other.bbox();
      const bboxOverlap = getBboxOverlap(tBbox, oBbox);
      if (bboxOverlap === null) return null;
      const tlp = this.leftSE.point;
      const trp = this.rightSE.point;
      const olp = other.leftSE.point;
      const orp = other.rightSE.point;
      const touchesOtherLSE = isInBbox(tBbox, olp) && this.comparePoint(olp) === 0;
      const touchesThisLSE = isInBbox(oBbox, tlp) && other.comparePoint(tlp) === 0;
      const touchesOtherRSE = isInBbox(tBbox, orp) && this.comparePoint(orp) === 0;
      const touchesThisRSE = isInBbox(oBbox, trp) && other.comparePoint(trp) === 0;
      if (touchesThisLSE && touchesOtherLSE) {
        if (touchesThisRSE && !touchesOtherRSE) return trp;
        if (!touchesThisRSE && touchesOtherRSE) return orp;
        return null;
      }
      if (touchesThisLSE) {
        if (touchesOtherRSE) {
          if (tlp.x === orp.x && tlp.y === orp.y) return null;
        }
        return tlp;
      }
      if (touchesOtherLSE) {
        if (touchesThisRSE) {
          if (trp.x === olp.x && trp.y === olp.y) return null;
        }
        return olp;
      }
      if (touchesThisRSE && touchesOtherRSE) return null;
      if (touchesThisRSE) return trp;
      if (touchesOtherRSE) return orp;
      const pt = intersection$1(tlp, this.vector(), olp, other.vector());
      if (pt === null) return null;
      if (!isInBbox(bboxOverlap, pt)) return null;
      return rounder.round(pt.x, pt.y);
    }
    /**
     * Split the given segment into multiple segments on the given points.
     *  * Each existing segment will retain its leftSE and a new rightSE will be
     *    generated for it.
     *  * A new segment will be generated which will adopt the original segment's
     *    rightSE, and a new leftSE will be generated for it.
     *  * If there are more than two points given to split on, new segments
     *    in the middle will be generated with new leftSE and rightSE's.
     *  * An array of the newly generated SweepEvents will be returned.
     *
     * Warning: input array of points is modified
     */
    split(point) {
      const newEvents = [];
      const alreadyLinked = point.events !== void 0;
      const newLeftSE = new SweepEvent(point, true);
      const newRightSE = new SweepEvent(point, false);
      const oldRightSE = this.rightSE;
      this.replaceRightSE(newRightSE);
      newEvents.push(newRightSE);
      newEvents.push(newLeftSE);
      const newSeg = new _Segment(newLeftSE, oldRightSE, this.rings.slice(), this.windings.slice());
      if (SweepEvent.comparePoints(newSeg.leftSE.point, newSeg.rightSE.point) > 0) {
        newSeg.swapEvents();
      }
      if (SweepEvent.comparePoints(this.leftSE.point, this.rightSE.point) > 0) {
        this.swapEvents();
      }
      if (alreadyLinked) {
        newLeftSE.checkForConsuming();
        newRightSE.checkForConsuming();
      }
      return newEvents;
    }
    /* Swap which event is left and right */
    swapEvents() {
      const tmpEvt = this.rightSE;
      this.rightSE = this.leftSE;
      this.leftSE = tmpEvt;
      this.leftSE.isLeft = true;
      this.rightSE.isLeft = false;
      for (let i2 = 0, iMax = this.windings.length; i2 < iMax; i2++) {
        this.windings[i2] *= -1;
      }
    }
    /* Consume another segment. We take their rings under our wing
     * and mark them as consumed. Use for perfectly overlapping segments */
    consume(other) {
      let consumer = this;
      let consumee = other;
      while (consumer.consumedBy) consumer = consumer.consumedBy;
      while (consumee.consumedBy) consumee = consumee.consumedBy;
      const cmp2 = _Segment.compare(consumer, consumee);
      if (cmp2 === 0) return;
      if (cmp2 > 0) {
        const tmp = consumer;
        consumer = consumee;
        consumee = tmp;
      }
      if (consumer.prev === consumee) {
        const tmp = consumer;
        consumer = consumee;
        consumee = tmp;
      }
      for (let i2 = 0, iMax = consumee.rings.length; i2 < iMax; i2++) {
        const ring = consumee.rings[i2];
        const winding = consumee.windings[i2];
        const index2 = consumer.rings.indexOf(ring);
        if (index2 === -1) {
          consumer.rings.push(ring);
          consumer.windings.push(winding);
        } else consumer.windings[index2] += winding;
      }
      consumee.rings = null;
      consumee.windings = null;
      consumee.consumedBy = consumer;
      consumee.leftSE.consumedBy = consumer.leftSE;
      consumee.rightSE.consumedBy = consumer.rightSE;
    }
    /* The first segment previous segment chain that is in the result */
    prevInResult() {
      if (this._prevInResult !== void 0) return this._prevInResult;
      if (!this.prev) this._prevInResult = null;
      else if (this.prev.isInResult()) this._prevInResult = this.prev;
      else this._prevInResult = this.prev.prevInResult();
      return this._prevInResult;
    }
    beforeState() {
      if (this._beforeState !== void 0) return this._beforeState;
      if (!this.prev) this._beforeState = {
        rings: [],
        windings: [],
        multiPolys: []
      };
      else {
        const seg = this.prev.consumedBy || this.prev;
        this._beforeState = seg.afterState();
      }
      return this._beforeState;
    }
    afterState() {
      if (this._afterState !== void 0) return this._afterState;
      const beforeState = this.beforeState();
      this._afterState = {
        rings: beforeState.rings.slice(0),
        windings: beforeState.windings.slice(0),
        multiPolys: []
      };
      const ringsAfter = this._afterState.rings;
      const windingsAfter = this._afterState.windings;
      const mpsAfter = this._afterState.multiPolys;
      for (let i2 = 0, iMax = this.rings.length; i2 < iMax; i2++) {
        const ring = this.rings[i2];
        const winding = this.windings[i2];
        const index2 = ringsAfter.indexOf(ring);
        if (index2 === -1) {
          ringsAfter.push(ring);
          windingsAfter.push(winding);
        } else windingsAfter[index2] += winding;
      }
      const polysAfter = [];
      const polysExclude = [];
      for (let i2 = 0, iMax = ringsAfter.length; i2 < iMax; i2++) {
        if (windingsAfter[i2] === 0) continue;
        const ring = ringsAfter[i2];
        const poly = ring.poly;
        if (polysExclude.indexOf(poly) !== -1) continue;
        if (ring.isExterior) polysAfter.push(poly);
        else {
          if (polysExclude.indexOf(poly) === -1) polysExclude.push(poly);
          const index2 = polysAfter.indexOf(ring.poly);
          if (index2 !== -1) polysAfter.splice(index2, 1);
        }
      }
      for (let i2 = 0, iMax = polysAfter.length; i2 < iMax; i2++) {
        const mp = polysAfter[i2].multiPoly;
        if (mpsAfter.indexOf(mp) === -1) mpsAfter.push(mp);
      }
      return this._afterState;
    }
    /* Is this segment part of the final result? */
    isInResult() {
      if (this.consumedBy) return false;
      if (this._isInResult !== void 0) return this._isInResult;
      const mpsBefore = this.beforeState().multiPolys;
      const mpsAfter = this.afterState().multiPolys;
      switch (operation.type) {
        case "union": {
          const noBefores = mpsBefore.length === 0;
          const noAfters = mpsAfter.length === 0;
          this._isInResult = noBefores !== noAfters;
          break;
        }
        case "intersection": {
          let least;
          let most;
          if (mpsBefore.length < mpsAfter.length) {
            least = mpsBefore.length;
            most = mpsAfter.length;
          } else {
            least = mpsAfter.length;
            most = mpsBefore.length;
          }
          this._isInResult = most === operation.numMultiPolys && least < most;
          break;
        }
        case "xor": {
          const diff = Math.abs(mpsBefore.length - mpsAfter.length);
          this._isInResult = diff % 2 === 1;
          break;
        }
        case "difference": {
          const isJustSubject = (mps) => mps.length === 1 && mps[0].isSubject;
          this._isInResult = isJustSubject(mpsBefore) !== isJustSubject(mpsAfter);
          break;
        }
        default:
          throw new Error(`Unrecognized operation type found ${operation.type}`);
      }
      return this._isInResult;
    }
  };
  var RingIn = class {
    constructor(geomRing, poly, isExterior) {
      if (!Array.isArray(geomRing) || geomRing.length === 0) {
        throw new Error("Input geometry is not a valid Polygon or MultiPolygon");
      }
      this.poly = poly;
      this.isExterior = isExterior;
      this.segments = [];
      if (typeof geomRing[0][0] !== "number" || typeof geomRing[0][1] !== "number") {
        throw new Error("Input geometry is not a valid Polygon or MultiPolygon");
      }
      const firstPoint = rounder.round(geomRing[0][0], geomRing[0][1]);
      this.bbox = {
        ll: {
          x: firstPoint.x,
          y: firstPoint.y
        },
        ur: {
          x: firstPoint.x,
          y: firstPoint.y
        }
      };
      let prevPoint = firstPoint;
      for (let i2 = 1, iMax = geomRing.length; i2 < iMax; i2++) {
        if (typeof geomRing[i2][0] !== "number" || typeof geomRing[i2][1] !== "number") {
          throw new Error("Input geometry is not a valid Polygon or MultiPolygon");
        }
        let point = rounder.round(geomRing[i2][0], geomRing[i2][1]);
        if (point.x === prevPoint.x && point.y === prevPoint.y) continue;
        this.segments.push(Segment.fromRing(prevPoint, point, this));
        if (point.x < this.bbox.ll.x) this.bbox.ll.x = point.x;
        if (point.y < this.bbox.ll.y) this.bbox.ll.y = point.y;
        if (point.x > this.bbox.ur.x) this.bbox.ur.x = point.x;
        if (point.y > this.bbox.ur.y) this.bbox.ur.y = point.y;
        prevPoint = point;
      }
      if (firstPoint.x !== prevPoint.x || firstPoint.y !== prevPoint.y) {
        this.segments.push(Segment.fromRing(prevPoint, firstPoint, this));
      }
    }
    getSweepEvents() {
      const sweepEvents = [];
      for (let i2 = 0, iMax = this.segments.length; i2 < iMax; i2++) {
        const segment = this.segments[i2];
        sweepEvents.push(segment.leftSE);
        sweepEvents.push(segment.rightSE);
      }
      return sweepEvents;
    }
  };
  var PolyIn = class {
    constructor(geomPoly, multiPoly) {
      if (!Array.isArray(geomPoly)) {
        throw new Error("Input geometry is not a valid Polygon or MultiPolygon");
      }
      this.exteriorRing = new RingIn(geomPoly[0], this, true);
      this.bbox = {
        ll: {
          x: this.exteriorRing.bbox.ll.x,
          y: this.exteriorRing.bbox.ll.y
        },
        ur: {
          x: this.exteriorRing.bbox.ur.x,
          y: this.exteriorRing.bbox.ur.y
        }
      };
      this.interiorRings = [];
      for (let i2 = 1, iMax = geomPoly.length; i2 < iMax; i2++) {
        const ring = new RingIn(geomPoly[i2], this, false);
        if (ring.bbox.ll.x < this.bbox.ll.x) this.bbox.ll.x = ring.bbox.ll.x;
        if (ring.bbox.ll.y < this.bbox.ll.y) this.bbox.ll.y = ring.bbox.ll.y;
        if (ring.bbox.ur.x > this.bbox.ur.x) this.bbox.ur.x = ring.bbox.ur.x;
        if (ring.bbox.ur.y > this.bbox.ur.y) this.bbox.ur.y = ring.bbox.ur.y;
        this.interiorRings.push(ring);
      }
      this.multiPoly = multiPoly;
    }
    getSweepEvents() {
      const sweepEvents = this.exteriorRing.getSweepEvents();
      for (let i2 = 0, iMax = this.interiorRings.length; i2 < iMax; i2++) {
        const ringSweepEvents = this.interiorRings[i2].getSweepEvents();
        for (let j = 0, jMax = ringSweepEvents.length; j < jMax; j++) {
          sweepEvents.push(ringSweepEvents[j]);
        }
      }
      return sweepEvents;
    }
  };
  var MultiPolyIn = class {
    constructor(geom, isSubject) {
      if (!Array.isArray(geom)) {
        throw new Error("Input geometry is not a valid Polygon or MultiPolygon");
      }
      try {
        if (typeof geom[0][0][0] === "number") geom = [geom];
      } catch (ex) {
      }
      this.polys = [];
      this.bbox = {
        ll: {
          x: Number.POSITIVE_INFINITY,
          y: Number.POSITIVE_INFINITY
        },
        ur: {
          x: Number.NEGATIVE_INFINITY,
          y: Number.NEGATIVE_INFINITY
        }
      };
      for (let i2 = 0, iMax = geom.length; i2 < iMax; i2++) {
        const poly = new PolyIn(geom[i2], this);
        if (poly.bbox.ll.x < this.bbox.ll.x) this.bbox.ll.x = poly.bbox.ll.x;
        if (poly.bbox.ll.y < this.bbox.ll.y) this.bbox.ll.y = poly.bbox.ll.y;
        if (poly.bbox.ur.x > this.bbox.ur.x) this.bbox.ur.x = poly.bbox.ur.x;
        if (poly.bbox.ur.y > this.bbox.ur.y) this.bbox.ur.y = poly.bbox.ur.y;
        this.polys.push(poly);
      }
      this.isSubject = isSubject;
    }
    getSweepEvents() {
      const sweepEvents = [];
      for (let i2 = 0, iMax = this.polys.length; i2 < iMax; i2++) {
        const polySweepEvents = this.polys[i2].getSweepEvents();
        for (let j = 0, jMax = polySweepEvents.length; j < jMax; j++) {
          sweepEvents.push(polySweepEvents[j]);
        }
      }
      return sweepEvents;
    }
  };
  var RingOut = class _RingOut {
    /* Given the segments from the sweep line pass, compute & return a series
     * of closed rings from all the segments marked to be part of the result */
    static factory(allSegments) {
      const ringsOut = [];
      for (let i2 = 0, iMax = allSegments.length; i2 < iMax; i2++) {
        const segment = allSegments[i2];
        if (!segment.isInResult() || segment.ringOut) continue;
        let prevEvent = null;
        let event = segment.leftSE;
        let nextEvent = segment.rightSE;
        const events = [event];
        const startingPoint = event.point;
        const intersectionLEs = [];
        while (true) {
          prevEvent = event;
          event = nextEvent;
          events.push(event);
          if (event.point === startingPoint) break;
          while (true) {
            const availableLEs = event.getAvailableLinkedEvents();
            if (availableLEs.length === 0) {
              const firstPt = events[0].point;
              const lastPt = events[events.length - 1].point;
              throw new Error(`Unable to complete output ring starting at [${firstPt.x}, ${firstPt.y}]. Last matching segment found ends at [${lastPt.x}, ${lastPt.y}].`);
            }
            if (availableLEs.length === 1) {
              nextEvent = availableLEs[0].otherSE;
              break;
            }
            let indexLE = null;
            for (let j = 0, jMax = intersectionLEs.length; j < jMax; j++) {
              if (intersectionLEs[j].point === event.point) {
                indexLE = j;
                break;
              }
            }
            if (indexLE !== null) {
              const intersectionLE = intersectionLEs.splice(indexLE)[0];
              const ringEvents = events.splice(intersectionLE.index);
              ringEvents.unshift(ringEvents[0].otherSE);
              ringsOut.push(new _RingOut(ringEvents.reverse()));
              continue;
            }
            intersectionLEs.push({
              index: events.length,
              point: event.point
            });
            const comparator = event.getLeftmostComparator(prevEvent);
            nextEvent = availableLEs.sort(comparator)[0].otherSE;
            break;
          }
        }
        ringsOut.push(new _RingOut(events));
      }
      return ringsOut;
    }
    constructor(events) {
      this.events = events;
      for (let i2 = 0, iMax = events.length; i2 < iMax; i2++) {
        events[i2].segment.ringOut = this;
      }
      this.poly = null;
    }
    getGeom() {
      let prevPt = this.events[0].point;
      const points = [prevPt];
      for (let i2 = 1, iMax = this.events.length - 1; i2 < iMax; i2++) {
        const pt2 = this.events[i2].point;
        const nextPt2 = this.events[i2 + 1].point;
        if (compareVectorAngles(pt2, prevPt, nextPt2) === 0) continue;
        points.push(pt2);
        prevPt = pt2;
      }
      if (points.length === 1) return null;
      const pt = points[0];
      const nextPt = points[1];
      if (compareVectorAngles(pt, prevPt, nextPt) === 0) points.shift();
      points.push(points[0]);
      const step = this.isExteriorRing() ? 1 : -1;
      const iStart = this.isExteriorRing() ? 0 : points.length - 1;
      const iEnd = this.isExteriorRing() ? points.length : -1;
      const orderedPoints = [];
      for (let i2 = iStart; i2 != iEnd; i2 += step) orderedPoints.push([points[i2].x, points[i2].y]);
      return orderedPoints;
    }
    isExteriorRing() {
      if (this._isExteriorRing === void 0) {
        const enclosing = this.enclosingRing();
        this._isExteriorRing = enclosing ? !enclosing.isExteriorRing() : true;
      }
      return this._isExteriorRing;
    }
    enclosingRing() {
      if (this._enclosingRing === void 0) {
        this._enclosingRing = this._calcEnclosingRing();
      }
      return this._enclosingRing;
    }
    /* Returns the ring that encloses this one, if any */
    _calcEnclosingRing() {
      let leftMostEvt = this.events[0];
      for (let i2 = 1, iMax = this.events.length; i2 < iMax; i2++) {
        const evt = this.events[i2];
        if (SweepEvent.compare(leftMostEvt, evt) > 0) leftMostEvt = evt;
      }
      let prevSeg = leftMostEvt.segment.prevInResult();
      let prevPrevSeg = prevSeg ? prevSeg.prevInResult() : null;
      while (true) {
        if (!prevSeg) return null;
        if (!prevPrevSeg) return prevSeg.ringOut;
        if (prevPrevSeg.ringOut !== prevSeg.ringOut) {
          if (prevPrevSeg.ringOut.enclosingRing() !== prevSeg.ringOut) {
            return prevSeg.ringOut;
          } else return prevSeg.ringOut.enclosingRing();
        }
        prevSeg = prevPrevSeg.prevInResult();
        prevPrevSeg = prevSeg ? prevSeg.prevInResult() : null;
      }
    }
  };
  var PolyOut = class {
    constructor(exteriorRing) {
      this.exteriorRing = exteriorRing;
      exteriorRing.poly = this;
      this.interiorRings = [];
    }
    addInterior(ring) {
      this.interiorRings.push(ring);
      ring.poly = this;
    }
    getGeom() {
      const geom = [this.exteriorRing.getGeom()];
      if (geom[0] === null) return null;
      for (let i2 = 0, iMax = this.interiorRings.length; i2 < iMax; i2++) {
        const ringGeom = this.interiorRings[i2].getGeom();
        if (ringGeom === null) continue;
        geom.push(ringGeom);
      }
      return geom;
    }
  };
  var MultiPolyOut = class {
    constructor(rings) {
      this.rings = rings;
      this.polys = this._composePolys(rings);
    }
    getGeom() {
      const geom = [];
      for (let i2 = 0, iMax = this.polys.length; i2 < iMax; i2++) {
        const polyGeom = this.polys[i2].getGeom();
        if (polyGeom === null) continue;
        geom.push(polyGeom);
      }
      return geom;
    }
    _composePolys(rings) {
      const polys = [];
      for (let i2 = 0, iMax = rings.length; i2 < iMax; i2++) {
        const ring = rings[i2];
        if (ring.poly) continue;
        if (ring.isExteriorRing()) polys.push(new PolyOut(ring));
        else {
          const enclosingRing = ring.enclosingRing();
          if (!enclosingRing.poly) polys.push(new PolyOut(enclosingRing));
          enclosingRing.poly.addInterior(ring);
        }
      }
      return polys;
    }
  };
  var SweepLine = class {
    constructor(queue) {
      let comparator = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : Segment.compare;
      this.queue = queue;
      this.tree = new s(comparator);
      this.segments = [];
    }
    process(event) {
      const segment = event.segment;
      const newEvents = [];
      if (event.consumedBy) {
        if (event.isLeft) this.queue.remove(event.otherSE);
        else this.tree.remove(segment);
        return newEvents;
      }
      const node = event.isLeft ? this.tree.add(segment) : this.tree.find(segment);
      if (!node) throw new Error(`Unable to find segment #${segment.id} [${segment.leftSE.point.x}, ${segment.leftSE.point.y}] -> [${segment.rightSE.point.x}, ${segment.rightSE.point.y}] in SweepLine tree.`);
      let prevNode = node;
      let nextNode = node;
      let prevSeg = void 0;
      let nextSeg = void 0;
      while (prevSeg === void 0) {
        prevNode = this.tree.prev(prevNode);
        if (prevNode === null) prevSeg = null;
        else if (prevNode.key.consumedBy === void 0) prevSeg = prevNode.key;
      }
      while (nextSeg === void 0) {
        nextNode = this.tree.next(nextNode);
        if (nextNode === null) nextSeg = null;
        else if (nextNode.key.consumedBy === void 0) nextSeg = nextNode.key;
      }
      if (event.isLeft) {
        let prevMySplitter = null;
        if (prevSeg) {
          const prevInter = prevSeg.getIntersection(segment);
          if (prevInter !== null) {
            if (!segment.isAnEndpoint(prevInter)) prevMySplitter = prevInter;
            if (!prevSeg.isAnEndpoint(prevInter)) {
              const newEventsFromSplit = this._splitSafely(prevSeg, prevInter);
              for (let i2 = 0, iMax = newEventsFromSplit.length; i2 < iMax; i2++) {
                newEvents.push(newEventsFromSplit[i2]);
              }
            }
          }
        }
        let nextMySplitter = null;
        if (nextSeg) {
          const nextInter = nextSeg.getIntersection(segment);
          if (nextInter !== null) {
            if (!segment.isAnEndpoint(nextInter)) nextMySplitter = nextInter;
            if (!nextSeg.isAnEndpoint(nextInter)) {
              const newEventsFromSplit = this._splitSafely(nextSeg, nextInter);
              for (let i2 = 0, iMax = newEventsFromSplit.length; i2 < iMax; i2++) {
                newEvents.push(newEventsFromSplit[i2]);
              }
            }
          }
        }
        if (prevMySplitter !== null || nextMySplitter !== null) {
          let mySplitter = null;
          if (prevMySplitter === null) mySplitter = nextMySplitter;
          else if (nextMySplitter === null) mySplitter = prevMySplitter;
          else {
            const cmpSplitters = SweepEvent.comparePoints(prevMySplitter, nextMySplitter);
            mySplitter = cmpSplitters <= 0 ? prevMySplitter : nextMySplitter;
          }
          this.queue.remove(segment.rightSE);
          newEvents.push(segment.rightSE);
          const newEventsFromSplit = segment.split(mySplitter);
          for (let i2 = 0, iMax = newEventsFromSplit.length; i2 < iMax; i2++) {
            newEvents.push(newEventsFromSplit[i2]);
          }
        }
        if (newEvents.length > 0) {
          this.tree.remove(segment);
          newEvents.push(event);
        } else {
          this.segments.push(segment);
          segment.prev = prevSeg;
        }
      } else {
        if (prevSeg && nextSeg) {
          const inter = prevSeg.getIntersection(nextSeg);
          if (inter !== null) {
            if (!prevSeg.isAnEndpoint(inter)) {
              const newEventsFromSplit = this._splitSafely(prevSeg, inter);
              for (let i2 = 0, iMax = newEventsFromSplit.length; i2 < iMax; i2++) {
                newEvents.push(newEventsFromSplit[i2]);
              }
            }
            if (!nextSeg.isAnEndpoint(inter)) {
              const newEventsFromSplit = this._splitSafely(nextSeg, inter);
              for (let i2 = 0, iMax = newEventsFromSplit.length; i2 < iMax; i2++) {
                newEvents.push(newEventsFromSplit[i2]);
              }
            }
          }
        }
        this.tree.remove(segment);
      }
      return newEvents;
    }
    /* Safely split a segment that is currently in the datastructures
     * IE - a segment other than the one that is currently being processed. */
    _splitSafely(seg, pt) {
      this.tree.remove(seg);
      const rightSE = seg.rightSE;
      this.queue.remove(rightSE);
      const newEvents = seg.split(pt);
      newEvents.push(rightSE);
      if (seg.consumedBy === void 0) this.tree.add(seg);
      return newEvents;
    }
  };
  var POLYGON_CLIPPING_MAX_QUEUE_SIZE = typeof process !== "undefined" && process.env.POLYGON_CLIPPING_MAX_QUEUE_SIZE || 1e6;
  var POLYGON_CLIPPING_MAX_SWEEPLINE_SEGMENTS = typeof process !== "undefined" && process.env.POLYGON_CLIPPING_MAX_SWEEPLINE_SEGMENTS || 1e6;
  var Operation = class {
    run(type, geom, moreGeoms) {
      operation.type = type;
      rounder.reset();
      const multipolys = [new MultiPolyIn(geom, true)];
      for (let i2 = 0, iMax = moreGeoms.length; i2 < iMax; i2++) {
        multipolys.push(new MultiPolyIn(moreGeoms[i2], false));
      }
      operation.numMultiPolys = multipolys.length;
      if (operation.type === "difference") {
        const subject = multipolys[0];
        let i2 = 1;
        while (i2 < multipolys.length) {
          if (getBboxOverlap(multipolys[i2].bbox, subject.bbox) !== null) i2++;
          else multipolys.splice(i2, 1);
        }
      }
      if (operation.type === "intersection") {
        for (let i2 = 0, iMax = multipolys.length; i2 < iMax; i2++) {
          const mpA = multipolys[i2];
          for (let j = i2 + 1, jMax = multipolys.length; j < jMax; j++) {
            if (getBboxOverlap(mpA.bbox, multipolys[j].bbox) === null) return [];
          }
        }
      }
      const queue = new s(SweepEvent.compare);
      for (let i2 = 0, iMax = multipolys.length; i2 < iMax; i2++) {
        const sweepEvents = multipolys[i2].getSweepEvents();
        for (let j = 0, jMax = sweepEvents.length; j < jMax; j++) {
          queue.insert(sweepEvents[j]);
          if (queue.size > POLYGON_CLIPPING_MAX_QUEUE_SIZE) {
            throw new Error("Infinite loop when putting segment endpoints in a priority queue (queue size too big).");
          }
        }
      }
      const sweepLine = new SweepLine(queue);
      let prevQueueSize = queue.size;
      let node = queue.pop();
      while (node) {
        const evt = node.key;
        if (queue.size === prevQueueSize) {
          const seg = evt.segment;
          throw new Error(`Unable to pop() ${evt.isLeft ? "left" : "right"} SweepEvent [${evt.point.x}, ${evt.point.y}] from segment #${seg.id} [${seg.leftSE.point.x}, ${seg.leftSE.point.y}] -> [${seg.rightSE.point.x}, ${seg.rightSE.point.y}] from queue.`);
        }
        if (queue.size > POLYGON_CLIPPING_MAX_QUEUE_SIZE) {
          throw new Error("Infinite loop when passing sweep line over endpoints (queue size too big).");
        }
        if (sweepLine.segments.length > POLYGON_CLIPPING_MAX_SWEEPLINE_SEGMENTS) {
          throw new Error("Infinite loop when passing sweep line over endpoints (too many sweep line segments).");
        }
        const newEvents = sweepLine.process(evt);
        for (let i2 = 0, iMax = newEvents.length; i2 < iMax; i2++) {
          const evt2 = newEvents[i2];
          if (evt2.consumedBy === void 0) queue.insert(evt2);
        }
        prevQueueSize = queue.size;
        node = queue.pop();
      }
      rounder.reset();
      const ringsOut = RingOut.factory(sweepLine.segments);
      const result = new MultiPolyOut(ringsOut);
      return result.getGeom();
    }
  };
  var operation = new Operation();

  // src/engine/wrapUvLayout.ts
  function getAvailableWrapTargets(style) {
    if (style === "rte") {
      return [{ id: "carton", label: "Carton Print Sheet", partCode: "CARTON-01" }];
    }
    if (style === "rsc") {
      return [{ id: "carton", label: "RSC Shipping Sheet", partCode: "RSC-0201" }];
    }
    if (style === "ste") {
      return [{ id: "carton", label: "STE Carton Sheet", partCode: "CARTON-STE" }];
    }
    if (style === "crashlock") {
      return [{ id: "carton", label: "Crash-Lock Carton Sheet", partCode: "CARTON-CLB" }];
    }
    if (style === "reft") {
      return [{ id: "carton", label: "Roll-End Print Sheet", partCode: "REFT-01" }];
    }
    if (style === "gable") {
      return [{ id: "carton", label: "Gable Box Print Sheet", partCode: "GABLE-01" }];
    }
    if (style === "cylinder") {
      return [
        { id: "base", label: "Base Tube Wrap", partCode: "CYL-BASE" },
        { id: "lid", label: "Lid Tube Wrap", partCode: "CYL-LID" }
      ];
    }
    if (style === "pillow") {
      return [{ id: "carton", label: "Pillow Box Print Sheet", partCode: "PILLOW-01" }];
    }
    if (style === "polygon") {
      return [{ id: "carton", label: "Polygon Box Print Sheet", partCode: "POLY-01" }];
    }
    if (style === "pizza") {
      return [{ id: "carton", label: "Pizza Box Print Sheet", partCode: "PIZZA-01" }];
    }
    if (style === "bag") {
      return [{ id: "bag", label: "Paper Bag Sheet", partCode: "BAG-01" }];
    }
    if (style === "telescoping") {
      return [
        { id: "lid", label: "Lid Outer Wrap", partCode: "LID-01" },
        { id: "base", label: "Base Tray Wrap", partCode: "BASE-01" }
      ];
    }
    if (style === "shoulder") {
      return [
        { id: "lid", label: "Flush Lid Wrap", partCode: "LID-01" },
        { id: "neck", label: "Shoulder Neck", partCode: "NECK-01" },
        { id: "base", label: "Base Tray Wrap", partCode: "BASE-01" }
      ];
    }
    if (style === "magnetic") {
      return [
        { id: "case", label: "Book Case Wrap", partCode: "CASE-01" },
        { id: "base", label: "Inner Tray Wrap", partCode: "TRAY-01" }
      ];
    }
    return [
      { id: "sleeve", label: "Outer Sleeve Wrap", partCode: "SLEEVE-01" },
      { id: "base", label: "Drawer Tray Wrap", partCode: "DRAWER-01" }
    ];
  }
  function getDefaultWrapTargetForStyle(style) {
    return getAvailableWrapTargets(style)[0].id;
  }
  function buildTrayWrapLayout(targetId, title, partCode, innerL, innerW, innerH, params, isFlippedLid) {
    const T = params.boardThickness;
    const wT = params.wrapThickness;
    const turnIn = params.wrapTurnIn;
    const outerL = innerL + 2 * T;
    const outerW = innerW + 2 * T;
    const wallH = innerH + T;
    const wrapWing = wallH + T + turnIn + wT;
    const wingEar = Math.min(18, Math.max(10, turnIn));
    const miterTrim = T * 1.2 + 1.5;
    const sheetWidth = outerL + 2 * wrapWing;
    const sheetHeight = outerW + 2 * wrapWing;
    const wfX0 = -outerL / 2;
    const wfX1 = outerL / 2;
    const wfY0 = -outerW / 2;
    const wfY1 = outerW / 2;
    const wbX0 = wfX0 - wrapWing;
    const wbX1 = wfX1 + wrapWing;
    const wbY0 = wfY0 - wrapWing;
    const wbY1 = wfY1 + wrapWing;
    const wrapOutline = [
      [wfX0 + miterTrim, wbY0],
      [wfX1 - miterTrim, wbY0],
      [wfX1, wfY0 - T],
      [wfX1 + miterTrim, wfY0 - wingEar],
      [wbX1, wfY0 - wingEar + 4],
      [wbX1, wfY1 + wingEar - 4],
      [wfX1 + miterTrim, wfY1 + wingEar],
      [wfX1, wfY1 + T],
      [wfX1 - miterTrim, wbY1],
      [wfX0 + miterTrim, wbY1],
      [wfX0, wfY1 + T],
      [wfX0 - miterTrim, wfY1 + wingEar],
      [wbX0, wfY1 + wingEar - 4],
      [wbX0, wfY0 - wingEar + 4],
      [wfX0 - miterTrim, wfY0 - wingEar],
      [wfX0, wfY0 - T]
    ];
    const foldLines = [
      [wfX0, wfY0, wfX1, wfY0],
      [wfX1, wfY0, wfX1, wfY1],
      [wfX1, wfY1, wfX0, wfY1],
      [wfX0, wfY1, wfX0, wfY0],
      // Outer wall edges (rim fold lines)
      [wfX0, wfY0 - wallH, wfX1, wfY0 - wallH],
      [wfX0, wfY1 + wallH, wfX1, wfY1 + wallH],
      [wfX0 - wallH, wfY0, wfX0 - wallH, wfY1],
      [wfX1 + wallH, wfY0, wfX1 + wallH, wfY1],
      // Turn-in score lines
      [wfX0 + miterTrim, wbY0 + turnIn, wfX1 - miterTrim, wbY0 + turnIn],
      [wfX0 + miterTrim, wbY1 - turnIn, wfX1 - miterTrim, wbY1 - turnIn],
      [wbX0 + turnIn, wfY0, wbX0 + turnIn, wfY1],
      [wbX1 - turnIn, wfY0, wbX1 - turnIn, wfY1]
    ];
    const advMargin = Math.min(3, Math.max(1.5, wallH * 0.12));
    const panels = isFlippedLid ? [
      {
        id: "top",
        label: "Lid Top Face",
        role: "top",
        x: wfX0,
        y: wfY0,
        w: outerL,
        h: outerW,
        advertInset: advMargin,
        uprightRotation: 0
      },
      {
        id: "front",
        label: "Front Wall",
        role: "front",
        x: wfX0,
        y: wfY1,
        w: outerL,
        h: wallH,
        advertInset: advMargin,
        uprightRotation: 0
      },
      {
        id: "back",
        label: "Back Wall",
        role: "back",
        x: wfX0,
        y: wfY0 - wallH,
        w: outerL,
        h: wallH,
        advertInset: advMargin,
        uprightRotation: 180
      },
      {
        id: "left",
        label: "Left Wall",
        role: "left",
        x: wfX0 - wallH,
        y: wfY0,
        w: wallH,
        h: outerW,
        advertInset: advMargin,
        uprightRotation: 90
      },
      {
        id: "right",
        label: "Right Wall",
        role: "right",
        x: wfX1,
        y: wfY0,
        w: wallH,
        h: outerW,
        advertInset: advMargin,
        uprightRotation: -90
      }
    ] : [
      {
        id: "bottom",
        label: "Tray Bottom",
        role: "bottom",
        x: wfX0,
        y: wfY0,
        w: outerL,
        h: outerW,
        advertInset: advMargin,
        uprightRotation: 0
      },
      {
        id: "front",
        label: "Front Wall",
        role: "front",
        x: wfX0,
        y: wfY1,
        w: outerL,
        h: wallH,
        advertInset: advMargin,
        uprightRotation: 180
      },
      {
        id: "back",
        label: "Back Wall",
        role: "back",
        x: wfX0,
        y: wfY0 - wallH,
        w: outerL,
        h: wallH,
        advertInset: advMargin,
        uprightRotation: 0
      },
      {
        id: "left",
        label: "Left Wall",
        role: "left",
        x: wfX0 - wallH,
        y: wfY0,
        w: wallH,
        h: outerW,
        advertInset: advMargin,
        uprightRotation: -90
      },
      {
        id: "right",
        label: "Right Wall",
        role: "right",
        x: wfX1,
        y: wfY0,
        w: wallH,
        h: outerW,
        advertInset: advMargin,
        uprightRotation: 90
      }
    ];
    const shadowZones = [
      {
        id: "turn-in-top",
        label: "Turn-In (Inside)",
        kind: "turn-in",
        rect: { x: wfX0, y: wbY0, w: outerL, h: turnIn + wT + T }
      },
      {
        id: "turn-in-bottom",
        label: "Turn-In (Inside)",
        kind: "turn-in",
        rect: { x: wfX0, y: wfY1 + wallH, w: outerL, h: turnIn + wT + T }
      },
      {
        id: "turn-in-left",
        label: "Turn-In (Inside)",
        kind: "turn-in",
        rect: { x: wbX0, y: wfY0, w: turnIn + wT + T, h: outerW }
      },
      {
        id: "turn-in-right",
        label: "Turn-In (Inside)",
        kind: "turn-in",
        rect: { x: wfX1 + wallH, y: wfY0, w: turnIn + wT + T, h: outerW }
      }
    ];
    return {
      targetId,
      title,
      partCode,
      sheetWidth,
      sheetHeight,
      bleed: params.bleed,
      turnIn,
      wrapOutline,
      foldLines,
      panels,
      shadowZones
    };
  }
  function getWrapTemplateLayout(params, targetId) {
    const T = params.boardThickness;
    const wT = params.wrapThickness;
    const clear = params.fitClearance;
    const turnIn = params.wrapTurnIn;
    if (params.style === "rte") {
      const m = computeRteMetrics(params);
      const botGlueTaper = Math.min(4, m.botGlueFlapH * 0.25);
      return {
        targetId: "carton",
        title: m.isBottomGlued ? "Carton Print Sheet (Top Tuck + Glued Bottom)" : "Reverse Tuck Carton (Direct Print)",
        partCode: "CARTON-01",
        sheetWidth: m.totalW,
        sheetHeight: m.totalH,
        bleed: params.bleed,
        turnIn: 0,
        wrapOutline: [
          ...m.glueLap > 0 ? [[m.x0, m.y0 + m.glueTaper]] : [],
          [m.x1, m.y0],
          [m.x1, m.yTopDust],
          [m.x2 - m.dustRelief - m.dustTaper, m.yTopDust],
          [m.x2 - m.dustRelief, m.y0],
          [m.x3 + m.dustRelief, m.y0],
          [m.x3 + m.dustRelief + m.dustTaper, m.yTopDust],
          [m.x4 - m.dustRelief, m.yTopDust],
          [m.x4 - m.dustRelief, m.y0],
          [m.x4, m.y0],
          [m.x4, m.yTopCover],
          [m.x4 + m.tongueInset, m.yTopCover],
          [m.x4 + m.tongueInset, m.yTopTip],
          [m.x5 - m.tongueInset, m.yTopTip],
          [m.x5 - m.tongueInset, m.yTopCover],
          [m.x5, m.yTopCover],
          [m.x5, m.y1],
          [m.x4 - m.dustRelief, m.y1],
          [m.x4 - m.dustRelief, m.yBotDust],
          [m.x3 + m.dustRelief + m.dustTaper, m.yBotDust],
          [m.x3 + m.dustRelief, m.y1],
          [m.x3, m.y1],
          [m.x3, m.yBotCover],
          [m.x3 - m.tongueInset, m.yBotCover],
          [m.x3 - m.tongueInset - (m.isBottomGlued ? botGlueTaper : 0), m.yBotTip],
          [m.x2 + m.tongueInset + (m.isBottomGlued ? botGlueTaper : 0), m.yBotTip],
          [m.x2 + m.tongueInset, m.yBotCover],
          [m.x2, m.yBotCover],
          [m.x2, m.y1],
          [m.x2 - m.dustRelief, m.y1],
          [m.x2 - m.dustRelief - m.dustTaper, m.yBotDust],
          [m.x1, m.yBotDust],
          [m.x1, m.y1],
          ...m.glueLap > 0 ? [[m.x0, m.y1 - m.glueTaper]] : []
        ],
        foldLines: [
          ...m.glueLap > 0 ? [[m.x1, m.y0, m.x1, m.y1]] : [],
          [m.x2, m.y0, m.x2, m.y1],
          [m.x3, m.y0, m.x3, m.y1],
          [m.x4, m.y0, m.x4, m.y1],
          [m.x1, m.y0, m.x2 - m.dustRelief, m.y0],
          [m.x3 + m.dustRelief, m.y0, m.x4 - m.dustRelief, m.y0],
          [m.x4, m.y0, m.x5, m.y0],
          [m.x1, m.y1, m.x2 - m.dustRelief, m.y1],
          [m.x2, m.y1, m.x3, m.y1],
          [m.x3 + m.dustRelief, m.y1, m.x4 - m.dustRelief, m.y1],
          [m.x4 + m.tongueInset + m.lockLen, m.yTopCover, m.x5 - m.tongueInset - m.lockLen, m.yTopCover],
          m.isBottomGlued ? [m.x2 + m.tongueInset, m.yBotCover, m.x3 - m.tongueInset, m.yBotCover] : [m.x2 + m.tongueInset + m.lockLen, m.yBotCover, m.x3 - m.tongueInset - m.lockLen, m.yBotCover]
        ],
        panels: [
          {
            id: "front",
            label: "Front Panel",
            role: "front",
            x: m.x2,
            y: m.y0,
            w: m.pMain,
            h: m.bodyH,
            advertInset: 3,
            uprightRotation: 0
          },
          {
            id: "back",
            label: "Back Panel",
            role: "back",
            x: m.x4,
            y: m.y0,
            w: m.pMain,
            h: m.bodyH,
            advertInset: 3,
            uprightRotation: 0
          },
          {
            id: "left",
            label: "Left Side",
            role: "left",
            x: m.x1,
            y: m.y0,
            w: m.pSide,
            h: m.bodyH,
            advertInset: 2.5,
            uprightRotation: 0
          },
          {
            id: "right",
            label: "Right Side",
            role: "right",
            x: m.x3,
            y: m.y0,
            w: m.pSide,
            h: m.bodyH,
            advertInset: 2.5,
            uprightRotation: 0
          },
          {
            id: "top",
            label: "Top Tuck Lid",
            role: "top",
            x: m.x4,
            y: m.yTopCover,
            w: m.pMain,
            h: m.tuckCoverH,
            advertInset: 2.5,
            uprightRotation: 180
          },
          {
            id: "bottom",
            label: m.isBottomGlued ? "Bottom Seal Cover" : "Bottom Tuck Lid",
            role: "bottom",
            x: m.x2,
            y: m.y1,
            w: m.pMain,
            h: m.tuckCoverH,
            advertInset: 2.5,
            uprightRotation: 0
          },
          ...m.glueLap > 0 ? [
            {
              id: "glue",
              label: "Side Glue Flap",
              role: "flap",
              x: m.x0,
              y: m.y0,
              w: m.glueLap,
              h: m.bodyH,
              advertInset: 1.5,
              uprightRotation: 0
            }
          ] : [],
          ...m.isBottomGlued ? [
            {
              id: "bot-glue",
              label: "Bottom Glue Flap",
              role: "flap",
              x: m.x2 + m.tongueInset,
              y: m.yBotCover,
              w: m.pMain - 2 * m.tongueInset,
              h: m.botGlueFlapH,
              advertInset: 1.5,
              uprightRotation: 0
            }
          ] : []
        ],
        shadowZones: [
          ...m.glueLap > 0 ? [
            {
              id: "rte-glue",
              label: "Glue Seam (Hidden)",
              kind: "glue",
              rect: { x: m.x0, y: m.y0, w: m.glueLap, h: m.bodyH }
            }
          ] : [],
          {
            id: "rte-dust-top-l",
            label: "Dust Flap (Tucked)",
            kind: "tuck",
            rect: { x: m.x1, y: m.yTopDust, w: m.x2 - m.x1, h: m.y0 - m.yTopDust }
          },
          {
            id: "rte-dust-top-r",
            label: "Dust Flap (Tucked)",
            kind: "tuck",
            rect: { x: m.x3, y: m.yTopDust, w: m.x4 - m.x3, h: m.y0 - m.yTopDust }
          },
          {
            id: "rte-tuck-top",
            label: "Tuck Tongue (Inside)",
            kind: "tuck",
            rect: { x: m.x4, y: m.yTopTip, w: m.pMain, h: m.yTopCover - m.yTopTip }
          },
          {
            id: "rte-dust-bot-l",
            label: "Dust Flap (Tucked)",
            kind: "tuck",
            rect: { x: m.x1, y: m.y1, w: m.x2 - m.x1, h: m.yBotDust - m.y1 }
          },
          {
            id: "rte-dust-bot-r",
            label: "Dust Flap (Tucked)",
            kind: "tuck",
            rect: { x: m.x3, y: m.y1, w: m.x4 - m.x3, h: m.yBotDust - m.y1 }
          },
          {
            id: "rte-tuck-bot",
            label: m.isBottomGlued ? "Bottom Glue Flap (Hidden)" : "Bottom Tongue (Inside)",
            kind: m.isBottomGlued ? "glue" : "tuck",
            rect: { x: m.x2, y: m.yBotCover, w: m.pMain, h: m.yBotTip - m.yBotCover }
          }
        ]
      };
    }
    if (params.style === "rsc") {
      const m = computeRscMetrics(params);
      const hs = m.slotW / 2;
      return {
        targetId: "carton",
        title: "RSC Shipping Carton (FEFCO 0201)",
        partCode: "RSC-0201",
        sheetWidth: m.totalW,
        sheetHeight: m.totalH,
        bleed: params.bleed,
        turnIn: 0,
        wrapOutline: [
          ...m.glueLap > 0 ? [[m.x0, m.y0 + m.glueTaper]] : [],
          [m.x1, m.y0],
          [m.x1, m.yTopEdge],
          [m.x2 - hs, m.yTopEdge],
          [m.x2 - hs, m.y0],
          [m.x2 + hs, m.y0],
          [m.x2 + hs, m.yTopEdge],
          [m.x3 - hs, m.yTopEdge],
          [m.x3 - hs, m.y0],
          [m.x3 + hs, m.y0],
          [m.x3 + hs, m.yTopEdge],
          [m.x4 - hs, m.yTopEdge],
          [m.x4 - hs, m.y0],
          [m.x4 + hs, m.y0],
          [m.x4 + hs, m.yTopEdge],
          [m.x5, m.yTopEdge],
          [m.x5, m.yBotEdge],
          [m.x4 + hs, m.yBotEdge],
          [m.x4 + hs, m.y1],
          [m.x4 - hs, m.y1],
          [m.x4 - hs, m.yBotEdge],
          [m.x3 + hs, m.yBotEdge],
          [m.x3 + hs, m.y1],
          [m.x3 - hs, m.y1],
          [m.x3 - hs, m.yBotEdge],
          [m.x2 + hs, m.yBotEdge],
          [m.x2 + hs, m.y1],
          [m.x2 - hs, m.y1],
          [m.x2 - hs, m.yBotEdge],
          [m.x1, m.yBotEdge],
          [m.x1, m.y1],
          ...m.glueLap > 0 ? [[m.x0, m.y1 - m.glueTaper]] : []
        ],
        foldLines: [
          ...m.glueLap > 0 ? [[m.x1, m.y0, m.x1, m.y1]] : [],
          [m.x2, m.y0, m.x2, m.y1],
          [m.x3, m.y0, m.x3, m.y1],
          [m.x4, m.y0, m.x4, m.y1],
          [m.x1, m.y0, m.x2 - hs, m.y0],
          [m.x2 + hs, m.y0, m.x3 - hs, m.y0],
          [m.x3 + hs, m.y0, m.x4 - hs, m.y0],
          [m.x4 + hs, m.y0, m.x5, m.y0],
          [m.x1, m.y1, m.x2 - hs, m.y1],
          [m.x2 + hs, m.y1, m.x3 - hs, m.y1],
          [m.x3 + hs, m.y1, m.x4 - hs, m.y1],
          [m.x4 + hs, m.y1, m.x5, m.y1]
        ],
        panels: [
          { id: "front", label: "Front Panel", role: "front", x: m.x2, y: m.y0, w: m.pMain, h: m.bodyH, advertInset: 4, uprightRotation: 0 },
          { id: "back", label: "Back Panel", role: "back", x: m.x4, y: m.y0, w: m.pMain, h: m.bodyH, advertInset: 4, uprightRotation: 0 },
          { id: "left", label: "Left Side", role: "left", x: m.x1, y: m.y0, w: m.pSide, h: m.bodyH, advertInset: 4, uprightRotation: 0 },
          { id: "right", label: "Right Side", role: "right", x: m.x3, y: m.y0, w: m.pSide, h: m.bodyH, advertInset: 4, uprightRotation: 0 },
          { id: "top-front", label: "Top Flap (Front)", role: "top", x: m.x2 + hs, y: m.yTopEdge, w: m.pMain - m.slotW, h: m.flapH, advertInset: 3, uprightRotation: 0 },
          { id: "top-back", label: "Top Flap (Back)", role: "flap", x: m.x4 + hs, y: m.yTopEdge, w: m.pMain - hs, h: m.flapH, advertInset: 3, uprightRotation: 180 },
          { id: "bot-front", label: "Bottom Flap (Front)", role: "bottom", x: m.x2 + hs, y: m.y1, w: m.pMain - m.slotW, h: m.flapH, advertInset: 3, uprightRotation: 0 },
          ...m.glueLap > 0 ? [{ id: "glue", label: "Glue Joint", role: "flap", x: m.x0, y: m.y0, w: m.glueLap, h: m.bodyH, advertInset: 2, uprightRotation: 0 }] : []
        ],
        shadowZones: [
          ...m.glueLap > 0 ? [{ id: "rsc-glue", label: "Glue Joint (Hidden)", kind: "glue", rect: { x: m.x0, y: m.y0, w: m.glueLap, h: m.bodyH } }] : [],
          { id: "rsc-top-l", label: "Minor Flap (Under)", kind: "fold-under", rect: { x: m.x1, y: m.yTopEdge, w: m.x2 - hs - m.x1, h: m.flapH } },
          { id: "rsc-top-r", label: "Minor Flap (Under)", kind: "fold-under", rect: { x: m.x3 + hs, y: m.yTopEdge, w: m.x4 - hs - (m.x3 + hs), h: m.flapH } },
          { id: "rsc-bot-l", label: "Minor Flap (Under)", kind: "fold-under", rect: { x: m.x1, y: m.y1, w: m.x2 - hs - m.x1, h: m.flapH } },
          { id: "rsc-bot-r", label: "Minor Flap (Under)", kind: "fold-under", rect: { x: m.x3 + hs, y: m.y1, w: m.x4 - hs - (m.x3 + hs), h: m.flapH } }
        ]
      };
    }
    if (params.style === "ste") {
      const m = computeSteMetrics(params);
      return {
        targetId: "carton",
        title: "Straight Tuck End Carton (STE)",
        partCode: "CARTON-STE",
        sheetWidth: m.totalW,
        sheetHeight: m.totalH,
        bleed: params.bleed,
        turnIn: 0,
        wrapOutline: [
          ...m.glueLap > 0 ? [[m.x0, m.y0 + m.glueTaper]] : [],
          [m.x1, m.y0],
          [m.x1, m.yTopDust],
          [m.x2 - m.dustRelief - m.dustTaper, m.yTopDust],
          [m.x2 - m.dustRelief, m.y0],
          [m.x3 + m.dustRelief, m.y0],
          [m.x3 + m.dustRelief + m.dustTaper, m.yTopDust],
          [m.x4 - m.dustRelief, m.yTopDust],
          [m.x4 - m.dustRelief, m.y0],
          [m.x4, m.y0],
          [m.x4, m.yTopCover],
          [m.x4 + m.tongueInset, m.yTopCover],
          [m.x4 + m.tongueInset, m.yTopTip],
          [m.x5 - m.tongueInset, m.yTopTip],
          [m.x5 - m.tongueInset, m.yTopCover],
          [m.x5, m.yTopCover],
          [m.x5, m.yBotCover],
          [m.x5 - m.tongueInset, m.yBotCover],
          [m.x5 - m.tongueInset, m.yBotTip],
          [m.x4 + m.tongueInset, m.yBotTip],
          [m.x4 + m.tongueInset, m.yBotCover],
          [m.x4, m.yBotCover],
          [m.x4, m.y1],
          [m.x4 - m.dustRelief, m.y1],
          [m.x4 - m.dustRelief, m.yBotDust],
          [m.x3 + m.dustRelief + m.dustTaper, m.yBotDust],
          [m.x3 + m.dustRelief, m.y1],
          [m.x2 - m.dustRelief, m.y1],
          [m.x2 - m.dustRelief - m.dustTaper, m.yBotDust],
          [m.x1, m.yBotDust],
          [m.x1, m.y1],
          ...m.glueLap > 0 ? [[m.x0, m.y1 - m.glueTaper]] : []
        ],
        foldLines: [
          ...m.glueLap > 0 ? [[m.x1, m.y0, m.x1, m.y1]] : [],
          [m.x2, m.y0, m.x2, m.y1],
          [m.x3, m.y0, m.x3, m.y1],
          [m.x4, m.y0, m.x4, m.y1],
          [m.x1, m.y0, m.x2 - m.dustRelief, m.y0],
          [m.x3 + m.dustRelief, m.y0, m.x4 - m.dustRelief, m.y0],
          [m.x4, m.y0, m.x5, m.y0],
          [m.x1, m.y1, m.x2 - m.dustRelief, m.y1],
          [m.x3 + m.dustRelief, m.y1, m.x4 - m.dustRelief, m.y1],
          [m.x4, m.y1, m.x5, m.y1],
          [m.x4 + m.tongueInset + m.lockLen, m.yTopCover, m.x5 - m.tongueInset - m.lockLen, m.yTopCover],
          [m.x4 + m.tongueInset + m.lockLen, m.yBotCover, m.x5 - m.tongueInset - m.lockLen, m.yBotCover]
        ],
        panels: [
          { id: "front", label: "Front Panel", role: "front", x: m.x2, y: m.y0, w: m.pMain, h: m.bodyH, advertInset: 3, uprightRotation: 0 },
          { id: "back", label: "Back Panel", role: "back", x: m.x4, y: m.y0, w: m.pMain, h: m.bodyH, advertInset: 3, uprightRotation: 0 },
          { id: "left", label: "Left Side", role: "left", x: m.x1, y: m.y0, w: m.pSide, h: m.bodyH, advertInset: 2.5, uprightRotation: 0 },
          { id: "right", label: "Right Side", role: "right", x: m.x3, y: m.y0, w: m.pSide, h: m.bodyH, advertInset: 2.5, uprightRotation: 0 },
          { id: "top", label: "Top Tuck Lid", role: "top", x: m.x4, y: m.yTopCover, w: m.pMain, h: m.tuckCoverH, advertInset: 2.5, uprightRotation: 180 },
          { id: "bottom", label: "Bottom Tuck Lid", role: "bottom", x: m.x4, y: m.y1, w: m.pMain, h: m.tuckCoverH, advertInset: 2.5, uprightRotation: 0 },
          ...m.glueLap > 0 ? [{ id: "glue", label: "Side Glue Flap", role: "flap", x: m.x0, y: m.y0, w: m.glueLap, h: m.bodyH, advertInset: 1.5, uprightRotation: 0 }] : []
        ],
        shadowZones: [
          ...m.glueLap > 0 ? [{ id: "ste-glue", label: "Glue Seam (Hidden)", kind: "glue", rect: { x: m.x0, y: m.y0, w: m.glueLap, h: m.bodyH } }] : [],
          { id: "ste-dust-top-l", label: "Dust Flap (Tucked)", kind: "tuck", rect: { x: m.x1, y: m.yTopDust, w: m.x2 - m.x1, h: m.y0 - m.yTopDust } },
          { id: "ste-dust-top-r", label: "Dust Flap (Tucked)", kind: "tuck", rect: { x: m.x3, y: m.yTopDust, w: m.x4 - m.x3, h: m.y0 - m.yTopDust } },
          { id: "ste-tuck-top", label: "Top Tongue (Inside)", kind: "tuck", rect: { x: m.x4, y: m.yTopTip, w: m.pMain, h: m.yTopCover - m.yTopTip } },
          { id: "ste-dust-bot-l", label: "Dust Flap (Tucked)", kind: "tuck", rect: { x: m.x1, y: m.y1, w: m.x2 - m.x1, h: m.yBotDust - m.y1 } },
          { id: "ste-dust-bot-r", label: "Dust Flap (Tucked)", kind: "tuck", rect: { x: m.x3, y: m.y1, w: m.x4 - m.x3, h: m.yBotDust - m.y1 } },
          { id: "ste-tuck-bot", label: "Bottom Tongue (Inside)", kind: "tuck", rect: { x: m.x4, y: m.yBotCover, w: m.pMain, h: m.yBotTip - m.yBotCover } }
        ]
      };
    }
    if (params.style === "crashlock") {
      const m = computeCrashLockMetrics(params);
      const backNotchX = m.x4 + m.pMain * 0.34;
      const frontNotchX = m.x2 + m.pMain * 0.34;
      const diagBackEnd = Math.min(m.botMainH, m.pMain * 0.48);
      const diagFrontEnd = Math.min(m.botMainH, m.pMain * 0.48);
      return {
        targetId: "carton",
        title: m.hangTabEnabled ? "Crash-Lock Bottom Carton (w/ Hang Slot)" : "Crash-Lock / Auto-Lock Bottom Carton",
        partCode: "CARTON-CLB",
        sheetWidth: m.totalW,
        sheetHeight: m.totalH,
        bleed: params.bleed,
        turnIn: 0,
        wrapOutline: [
          ...m.glueLap > 0 ? [[m.x0, m.y0 + m.glueTaper]] : [],
          [m.x1, m.y0],
          [m.x1, m.yTopDust],
          [m.x2 - m.dustRelief - m.dustTaper, m.yTopDust],
          [m.x2 - m.dustRelief, m.y0],
          ...m.hangTabEnabled ? [
            [m.x2, m.y0],
            [m.x2, m.yTopCover],
            [m.x2 + m.tongueInset, m.yTopCover],
            [m.x2 + m.tongueInset, m.yTopTip],
            [m.x3 - m.tongueInset, m.yTopTip],
            [m.x3 - m.tongueInset, m.yTopCover],
            [m.x3, m.yTopCover],
            [m.x3, m.y0]
          ] : [],
          [m.x3 + m.dustRelief, m.y0],
          [m.x3 + m.dustRelief + m.dustTaper, m.yTopDust],
          [m.x4 - m.dustRelief, m.yTopDust],
          [m.x4 - m.dustRelief, m.y0],
          ...m.hangTabEnabled ? [
            [m.x4, m.y0],
            [m.x4, m.yHangTop],
            [m.x5, m.yHangTop],
            [m.x5, m.y0]
          ] : [
            [m.x4, m.y0],
            [m.x4, m.yTopCover],
            [m.x4 + m.tongueInset, m.yTopCover],
            [m.x4 + m.tongueInset, m.yTopTip],
            [m.x5 - m.tongueInset, m.yTopTip],
            [m.x5 - m.tongueInset, m.yTopCover],
            [m.x5, m.yTopCover],
            [m.x5, m.y0]
          ],
          [m.x5, m.y1],
          [m.x5 - m.botHookInset, m.yBotMain],
          [backNotchX + m.botNotchSpan / 2, m.yBotMain],
          [backNotchX, m.yBotMain - m.botNotchDepth],
          [backNotchX - m.botNotchSpan * 0.45, m.yBotMain],
          [m.x4 + m.dustRelief, m.yBotMain - m.botNotchDepth * 0.55],
          [m.x4 + m.dustRelief, m.y1],
          [m.x4 - m.dustRelief, m.y1],
          [m.x4 - m.dustRelief, m.yBotSide - m.botSideChamfer * 0.25],
          [m.x3 + m.botSideChamfer, m.yBotSide],
          [m.x3 + m.dustRelief, m.yBotSide - m.botSideChamfer * 0.65],
          [m.x3 + m.dustRelief, m.y1],
          [m.x3, m.y1],
          [m.x3 - m.botHookInset, m.yBotMain],
          [frontNotchX + m.botNotchSpan / 2, m.yBotMain],
          [frontNotchX, m.yBotMain - m.botNotchDepth],
          [frontNotchX - m.botNotchSpan * 0.45, m.yBotMain],
          [m.x2 + m.dustRelief, m.yBotMain - m.botNotchDepth * 0.55],
          [m.x2 + m.dustRelief, m.y1],
          [m.x2 - m.dustRelief, m.y1],
          [m.x2 - m.dustRelief, m.yBotSide - m.botSideChamfer * 0.25],
          [m.x1 + m.botSideChamfer, m.yBotSide],
          [m.x1, m.yBotSide - m.botSideChamfer * 0.65],
          [m.x1, m.y1],
          ...m.glueLap > 0 ? [[m.x0, m.y1 - m.glueTaper]] : []
        ],
        foldLines: [
          ...m.glueLap > 0 ? [[m.x1, m.y0, m.x1, m.y1]] : [],
          [m.x2, m.y0, m.x2, m.y1],
          [m.x3, m.y0, m.x3, m.y1],
          [m.x4, m.y0, m.x4, m.y1],
          [m.x1, m.y0, m.x2 - m.dustRelief, m.y0],
          [m.x3 + m.dustRelief, m.y0, m.x4 - m.dustRelief, m.y0],
          [m.x4, m.y0, m.x5, m.y0],
          ...m.hangTabEnabled ? [
            [m.x2, m.y0, m.x3, m.y0],
            [m.x2 + m.tongueInset + m.lockLen, m.yTopCover, m.x3 - m.tongueInset - m.lockLen, m.yTopCover]
          ] : [
            [m.x4 + m.tongueInset + m.lockLen, m.yTopCover, m.x5 - m.tongueInset - m.lockLen, m.yTopCover]
          ],
          [m.x1, m.y1, m.x2 - m.dustRelief, m.y1],
          [m.x2 + m.dustRelief, m.y1, m.x3, m.y1],
          [m.x3 + m.dustRelief, m.y1, m.x4 - m.dustRelief, m.y1],
          [m.x4 + m.dustRelief, m.y1, m.x5, m.y1],
          [m.x3, m.y1, m.x3 - diagFrontEnd, m.y1 + diagFrontEnd],
          [m.x5, m.y1, m.x5 - diagBackEnd, m.y1 + diagBackEnd]
        ],
        panels: [
          { id: "front", label: "Front Panel", role: "front", x: m.x2, y: m.y0, w: m.pMain, h: m.bodyH, advertInset: 3, uprightRotation: 0 },
          { id: "back", label: "Back Panel", role: "back", x: m.x4, y: m.y0, w: m.pMain, h: m.bodyH, advertInset: 3, uprightRotation: 0 },
          { id: "left", label: "Left Side", role: "left", x: m.x1, y: m.y0, w: m.pSide, h: m.bodyH, advertInset: 2.5, uprightRotation: 0 },
          { id: "right", label: "Right Side", role: "right", x: m.x3, y: m.y0, w: m.pSide, h: m.bodyH, advertInset: 2.5, uprightRotation: 0 },
          {
            id: "top",
            label: "Top Tuck Lid",
            role: "top",
            x: m.hangTabEnabled ? m.x2 : m.x4,
            y: m.yTopCover,
            w: m.pMain,
            h: m.tuckCoverH,
            advertInset: 2.5,
            uprightRotation: m.hangTabEnabled ? 0 : 180
          },
          ...m.hangTabEnabled ? [{ id: "hang-tab", label: "Hanging Header", role: "flap", x: m.x4, y: m.yHangTop, w: m.pMain, h: m.hangTabH, advertInset: 2, uprightRotation: 0 }] : [],
          ...m.glueLap > 0 ? [{ id: "glue", label: "Side Glue Flap", role: "flap", x: m.x0, y: m.y0, w: m.glueLap, h: m.bodyH, advertInset: 1.5, uprightRotation: 0 }] : []
        ],
        shadowZones: [
          ...m.glueLap > 0 ? [{ id: "clb-glue", label: "Glue Seam (Hidden)", kind: "glue", rect: { x: m.x0, y: m.y0, w: m.glueLap, h: m.bodyH } }] : [],
          { id: "clb-dust-top-l", label: "Dust Flap (Tucked)", kind: "tuck", rect: { x: m.x1, y: m.yTopDust, w: m.x2 - m.x1, h: m.y0 - m.yTopDust } },
          { id: "clb-dust-top-r", label: "Dust Flap (Tucked)", kind: "tuck", rect: { x: m.x3, y: m.yTopDust, w: m.x4 - m.x3, h: m.y0 - m.yTopDust } },
          {
            id: "clb-tuck-top",
            label: "Tuck Tongue (Inside)",
            kind: "tuck",
            rect: { x: m.hangTabEnabled ? m.x2 : m.x4, y: m.yTopTip, w: m.pMain, h: m.yTopCover - m.yTopTip }
          },
          {
            id: "clb-auto-front",
            label: "Auto-Lock Glue Tab",
            kind: "glue",
            polygon: [
              [m.x3, m.y1],
              [m.x3 - m.botHookInset, m.yBotMain],
              [m.x3 - diagFrontEnd, m.y1 + diagFrontEnd]
            ]
          },
          {
            id: "clb-auto-back",
            label: "Auto-Lock Glue Tab",
            kind: "glue",
            polygon: [
              [m.x5, m.y1],
              [m.x5 - m.botHookInset, m.yBotMain],
              [m.x5 - diagBackEnd, m.y1 + diagBackEnd]
            ]
          },
          { id: "clb-bot-l", label: "Crash-Lock Base", kind: "fold-under", rect: { x: m.x1, y: m.y1, w: m.x2 - m.x1, h: m.botSideH } },
          { id: "clb-bot-r", label: "Crash-Lock Base", kind: "fold-under", rect: { x: m.x3, y: m.y1, w: m.x4 - m.x3, h: m.botSideH } }
        ]
      };
    }
    if (params.style === "bag") {
      const m = computeBagMetrics(params);
      const wingDx = Math.min(m.botFlapH, m.pFront * 0.48);
      const xLeftCrease = m.glueLap > 0 ? m.x0 : m.x1;
      const outline = m.glueLap > 0 ? [
        [m.x0, m.yTopEdge + m.glueTaper],
        [m.x1, m.yTopEdge],
        [m.x5, m.yTopEdge],
        [m.x5, m.yBotEdge],
        [m.x1, m.yBotEdge],
        [m.x0, m.yBotEdge - m.glueTaper]
      ] : [
        [m.x1, m.yTopEdge],
        [m.x5, m.yTopEdge],
        [m.x5, m.yBotEdge],
        [m.x1, m.yBotEdge]
      ];
      return {
        targetId: "bag",
        title: "Gusseted Paper Bag Sheet",
        partCode: "BAG-01",
        sheetWidth: m.totalW,
        sheetHeight: m.totalH,
        bleed: params.bleed,
        turnIn: m.cuffH,
        wrapOutline: outline,
        foldLines: [
          ...m.glueLap > 0 ? [[m.x1, m.yTopEdge, m.x1, m.yBotEdge]] : [],
          [m.x2, m.yTopEdge, m.x2, m.yBotEdge],
          [m.x3, m.yTopEdge, m.x3, m.yBotEdge],
          [m.x4, m.yTopEdge, m.x4, m.yBotEdge],
          [m.xMidR, m.yTopEdge, m.xMidR, m.yBotEdge],
          [m.xMidL, m.yTopEdge, m.xMidL, m.yBotEdge],
          [xLeftCrease, m.yTopCrease, m.x5, m.yTopCrease],
          [xLeftCrease, m.yGussetFlat, m.x5, m.yGussetFlat],
          [xLeftCrease, m.yBotCrease, m.x5, m.yBotCrease],
          [m.xMidR, m.yGussetFlat, m.x2, m.yBotCrease],
          [m.xMidR, m.yGussetFlat, m.x3, m.yBotCrease],
          [m.x2, m.yBotCrease, m.x2 - wingDx, m.yBotEdge],
          [m.x3, m.yBotCrease, m.x3 + wingDx, m.yBotEdge],
          [m.xMidL, m.yGussetFlat, m.x4, m.yBotCrease],
          [m.xMidL, m.yGussetFlat, m.x5, m.yBotCrease],
          [m.x4, m.yBotCrease, m.x4 - wingDx, m.yBotEdge],
          [m.x1, m.yBotCrease, m.x1 + wingDx, m.yBotEdge]
        ],
        panels: [
          {
            id: "front",
            label: "Front Face",
            role: "front",
            x: m.x1,
            y: m.yTopCrease,
            w: m.pFront,
            h: m.bodyH,
            advertInset: 6,
            uprightRotation: 0
          },
          {
            id: "right",
            label: "Right Gusset",
            role: "right",
            x: m.x2,
            y: m.yTopCrease,
            w: m.pGusset,
            h: m.bodyH,
            advertInset: 4,
            uprightRotation: 0
          },
          {
            id: "back",
            label: "Back Face",
            role: "back",
            x: m.x3,
            y: m.yTopCrease,
            w: m.pFront,
            h: m.bodyH,
            advertInset: 6,
            uprightRotation: 0
          },
          {
            id: "left",
            label: "Left Gusset",
            role: "left",
            x: m.x4,
            y: m.yTopCrease,
            w: m.pGusset,
            h: m.bodyH,
            advertInset: 4,
            uprightRotation: 0
          },
          {
            id: "cuff",
            label: "Top Cuff",
            role: "top",
            x: m.x1,
            y: m.yTopEdge,
            w: m.pFront,
            h: m.cuffH,
            advertInset: 3,
            uprightRotation: 180
          },
          {
            id: "bottom",
            label: "Bottom Flap",
            role: "bottom",
            x: m.x1,
            y: m.yBotCrease,
            w: m.pFront,
            h: m.botFlapH,
            advertInset: 3,
            uprightRotation: 0
          },
          ...m.glueLap > 0 ? [
            {
              id: "glue",
              label: "Side Glue Flap",
              role: "flap",
              x: m.x0,
              y: m.yTopCrease,
              w: m.glueLap,
              h: m.bodyH,
              advertInset: 2,
              uprightRotation: 0
            }
          ] : []
        ],
        shadowZones: [
          ...m.glueLap > 0 ? [
            {
              id: "bag-glue",
              label: "Side Glue Lap (Hidden)",
              kind: "glue",
              rect: { x: m.x0, y: m.yTopEdge, w: m.glueLap, h: m.yBotEdge - m.yTopEdge }
            }
          ] : [],
          {
            id: "bag-cuff",
            label: "Turn-Down Cuff (Inside)",
            kind: "turn-in",
            rect: { x: m.x1, y: m.yTopEdge, w: m.x5 - m.x1, h: m.cuffH }
          },
          {
            id: "bag-bot-fold",
            label: "Base Interlock Fold (Underneath)",
            kind: "fold-under",
            rect: { x: m.x1, y: m.yBotCrease, w: m.x5 - m.x1, h: m.botFlapH }
          }
        ]
      };
    }
    if (params.style === "reft") {
      const m = computeReftMetrics(params);
      const outerWingTop = m.yBaseTop + m.wallTrimZ;
      const outerWingBot = m.yBaseBot - m.wallTrimZ;
      const innerWingTop = m.yBaseTop + m.innerWingTrimZ;
      const innerWingBot = m.yBaseBot - m.innerWingTrimZ;
      const earFrontClear = 2 * m.T + 0.5;
      const earBackClear = m.T + 0.5;
      const isCherry = m.lockType === "cherry";
      const flapL = isCherry ? -m.cherryHingeX : m.xBaseLeft + m.frontFlapInset;
      const flapR = isCherry ? m.cherryHingeX : m.xBaseRight - m.frontFlapInset;
      const tabL0 = -m.frontSlotCenterX - m.frontLockTabW / 2;
      const tabL1 = -m.frontSlotCenterX + m.frontLockTabW / 2;
      const tabR0 = m.frontSlotCenterX - m.frontLockTabW / 2;
      const tabR1 = m.frontSlotCenterX + m.frontLockTabW / 2;
      const yCherryTop = m.yLidEnd - m.cherryTopClear;
      const cherryShR = computeCherryWingShoulderR(m);
      const tuckOutline = [];
      if (isCherry) {
        tuckOutline.push([m.xBaseLeft, m.yLidEnd], [flapL, m.yLidEnd], [flapL, yCherryTop]);
        tuckOutline.push([flapL - m.cherryLockW + cherryShR, yCherryTop]);
        for (let i2 = 1; i2 <= 8; i2++) {
          const ang = Math.PI / 2 + Math.PI / 2 * (i2 / 8);
          tuckOutline.push([
            flapL - m.cherryLockW + cherryShR + cherryShR * Math.cos(ang),
            yCherryTop - cherryShR + cherryShR * Math.sin(ang)
          ]);
        }
        const cherryArcH = Math.max(2, yCherryTop - cherryShR - m.yFrontFlapEnd);
        for (let i2 = 1; i2 <= 14; i2++) {
          const t2 = Math.PI / 2 * (i2 / 14);
          tuckOutline.push([
            flapL - m.cherryLockW * Math.cos(t2),
            yCherryTop - cherryShR - cherryArcH * Math.sin(t2)
          ]);
        }
        for (let i2 = 1; i2 <= 14; i2++) {
          const t2 = Math.PI / 2 * (1 - i2 / 14);
          tuckOutline.push([
            flapR + m.cherryLockW * Math.cos(t2),
            yCherryTop - cherryShR - cherryArcH * Math.sin(t2)
          ]);
        }
        for (let i2 = 1; i2 <= 8; i2++) {
          const ang = Math.PI / 2 * (i2 / 8);
          tuckOutline.push([
            flapR + m.cherryLockW - cherryShR + cherryShR * Math.cos(ang),
            yCherryTop - cherryShR + cherryShR * Math.sin(ang)
          ]);
        }
        tuckOutline.push([flapR, yCherryTop], [flapR, m.yLidEnd], [m.xBaseRight, m.yLidEnd]);
      } else {
        tuckOutline.push(
          [m.xBaseLeft, m.yLidEnd],
          [flapL, m.yLidEnd],
          [flapL, m.yFrontFlapEnd],
          [tabL0, m.yFrontFlapEnd],
          [tabL0 + 0.8, m.yFrontLockEnd],
          [tabL1 - 0.8, m.yFrontLockEnd],
          [tabL1, m.yFrontFlapEnd],
          [tabR0, m.yFrontFlapEnd],
          [tabR0 + 0.8, m.yFrontLockEnd],
          [tabR1 - 0.8, m.yFrontLockEnd],
          [tabR1, m.yFrontFlapEnd],
          [flapR, m.yFrontFlapEnd],
          [flapR, m.yLidEnd],
          [m.xBaseRight, m.yLidEnd]
        );
      }
      const outline = [
        ...tuckOutline,
        [m.xBaseRight, m.yLidEnd + earFrontClear],
        [m.xBaseRight + m.earW, m.yLidEnd + earFrontClear + m.earTopDrop],
        [m.xBaseRight + m.earW, m.yBackEnd - earBackClear - m.earShoulder],
        [m.xBaseRight, m.yBackEnd - earBackClear],
        [m.xBaseRight, m.yBackEnd],
        [m.xBaseRight + m.dustW, m.yBackEnd + m.dustInsetTop],
        [m.xBaseRight + m.dustW, m.yBaseTop - m.dustInsetTop],
        [m.xBaseRight, outerWingTop],
        [m.xRRoll1, outerWingTop],
        [m.xRRoll2, innerWingTop],
        [m.xRTab, innerWingTop],
        [m.xRTab, innerWingBot],
        [m.xRRoll2, innerWingBot],
        [m.xRRoll1, outerWingBot],
        [m.xBaseRight, outerWingBot],
        [m.xBaseRight + m.dustW, m.yBaseBot + m.dustInsetTop],
        [m.xBaseRight + m.dustW, m.yFrontEnd],
        [m.xBaseLeft - m.dustW, m.yFrontEnd],
        [m.xBaseLeft - m.dustW, m.yBaseBot + m.dustInsetTop],
        [m.xBaseLeft, outerWingBot],
        [m.xLRoll1, outerWingBot],
        [m.xLRoll2, innerWingBot],
        [m.xLTab, innerWingBot],
        [m.xLTab, innerWingTop],
        [m.xLRoll2, innerWingTop],
        [m.xLRoll1, outerWingTop],
        [m.xBaseLeft, outerWingTop],
        [m.xBaseLeft - m.dustW, m.yBaseTop - m.dustInsetTop],
        [m.xBaseLeft - m.dustW, m.yBackEnd + m.dustInsetTop],
        [m.xBaseLeft, m.yBackEnd],
        [m.xBaseLeft, m.yBackEnd - earBackClear],
        [m.xBaseLeft - m.earW, m.yBackEnd - earBackClear - m.earShoulder],
        [m.xBaseLeft - m.earW, m.yLidEnd + earFrontClear + m.earTopDrop],
        [m.xBaseLeft, m.yLidEnd + earFrontClear]
      ];
      return {
        targetId: "carton",
        title: "Roll-End Front Tuck (REFT) Print Sheet",
        partCode: "REFT-01",
        sheetWidth: m.totalW,
        sheetHeight: m.totalH,
        bleed: params.bleed,
        turnIn: 0,
        wrapOutline: outline,
        foldLines: [
          [m.xBaseLeft, m.yBaseBot, m.xBaseRight, m.yBaseBot],
          [m.xBaseLeft, m.yBaseTop, m.xBaseRight, m.yBaseTop],
          [m.xBaseLeft, m.yBackEnd, m.xBaseRight, m.yBackEnd],
          [flapL, m.yLidEnd, flapR, m.yLidEnd],
          ...isCherry ? [
            [flapL, yCherryTop, flapL, m.yFrontFlapEnd],
            [flapR, yCherryTop, flapR, m.yFrontFlapEnd]
          ] : [
            [tabL0, m.yFrontFlapEnd, tabL1, m.yFrontFlapEnd],
            [tabR0, m.yFrontFlapEnd, tabR1, m.yFrontFlapEnd]
          ],
          [m.xBaseLeft, outerWingTop, m.xBaseLeft, outerWingBot],
          [m.xBaseRight, outerWingTop, m.xBaseRight, outerWingBot],
          [m.xLRoll1, outerWingTop, m.xLRoll1, outerWingBot],
          [m.xLRoll2, innerWingTop, m.xLRoll2, innerWingBot],
          [m.xRRoll1, outerWingTop, m.xRRoll1, outerWingBot],
          [m.xRRoll2, innerWingTop, m.xRRoll2, innerWingBot],
          [m.xBaseLeft, m.yBaseBot + m.dustInsetTop, m.xBaseLeft, m.yFrontEnd],
          [m.xBaseRight, m.yBaseBot + m.dustInsetTop, m.xBaseRight, m.yFrontEnd],
          [m.xBaseLeft, m.yBackEnd + m.dustInsetTop, m.xBaseLeft, m.yBaseTop - m.dustInsetTop],
          [m.xBaseRight, m.yBackEnd + m.dustInsetTop, m.xBaseRight, m.yBaseTop - m.dustInsetTop],
          [m.xBaseLeft, m.yLidEnd + earFrontClear, m.xBaseLeft, m.yBackEnd - earBackClear],
          [m.xBaseRight, m.yLidEnd + earFrontClear, m.xBaseRight, m.yBackEnd - earBackClear]
        ],
        panels: [
          {
            id: "top",
            label: "Top Lid",
            role: "top",
            x: m.xBaseLeft,
            y: m.yLidEnd,
            w: m.baseW,
            h: m.lidDepth,
            advertInset: 4,
            uprightRotation: 180
          },
          {
            id: "front",
            label: "Front Wall",
            role: "front",
            x: m.xBaseLeft,
            y: m.yBaseBot,
            w: m.baseW,
            h: m.wallH,
            advertInset: 3,
            uprightRotation: 180
          },
          {
            id: "back",
            label: "Back Wall",
            role: "back",
            x: m.xBaseLeft,
            y: m.yBackEnd,
            w: m.baseW,
            h: m.wallH,
            advertInset: 3,
            uprightRotation: 0
          },
          {
            id: "left",
            label: "Left Side Wall",
            role: "left",
            x: m.xLRoll1,
            y: outerWingTop,
            w: m.wallH,
            h: outerWingBot - outerWingTop,
            advertInset: 3,
            uprightRotation: -90
          },
          {
            id: "right",
            label: "Right Side Wall",
            role: "right",
            x: m.xBaseRight,
            y: outerWingTop,
            w: m.wallH,
            h: outerWingBot - outerWingTop,
            advertInset: 3,
            uprightRotation: 90
          },
          {
            id: "bottom",
            label: "Box Base",
            role: "bottom",
            x: m.xBaseLeft,
            y: m.yBaseTop,
            w: m.baseW,
            h: m.baseD,
            advertInset: 4,
            uprightRotation: 0
          },
          {
            id: "tuck",
            label: "Front Tuck Flap",
            role: "flap",
            x: flapL,
            y: m.yFrontFlapEnd,
            w: flapR - flapL,
            h: m.frontFlapH,
            advertInset: 2,
            uprightRotation: 180
          }
        ],
        shadowZones: [
          {
            id: "reft-tuck",
            label: "Front Tuck (Hidden Inside)",
            kind: "tuck",
            rect: { x: flapL, y: m.yFrontLockEnd, w: flapR - flapL, h: m.yLidEnd - m.yFrontLockEnd }
          },
          {
            id: "reft-ear-l",
            label: "Lid Ear (Tucked)",
            kind: "tuck",
            rect: { x: m.xBaseLeft - m.earW, y: m.yLidEnd, w: m.earW, h: m.yBackEnd - m.yLidEnd }
          },
          {
            id: "reft-ear-r",
            label: "Lid Ear (Tucked)",
            kind: "tuck",
            rect: { x: m.xBaseRight, y: m.yLidEnd, w: m.earW, h: m.yBackEnd - m.yLidEnd }
          },
          {
            id: "reft-roll-l",
            label: "Roll-Over Inner Wall (Inside)",
            kind: "fold-under",
            rect: { x: m.xLTab, y: outerWingTop, w: m.xLRoll1 - m.xLTab, h: outerWingBot - outerWingTop }
          },
          {
            id: "reft-roll-r",
            label: "Roll-Over Inner Wall (Inside)",
            kind: "fold-under",
            rect: { x: m.xRRoll1, y: outerWingTop, w: m.xRTab - m.xRRoll1, h: outerWingBot - outerWingTop }
          },
          {
            id: "reft-dust-fl",
            label: "Dust Flap (Tucked)",
            kind: "tuck",
            rect: { x: m.xBaseLeft - m.dustW, y: m.yBaseBot, w: m.dustW, h: m.yFrontEnd - m.yBaseBot }
          },
          {
            id: "reft-dust-fr",
            label: "Dust Flap (Tucked)",
            kind: "tuck",
            rect: { x: m.xBaseRight, y: m.yBaseBot, w: m.dustW, h: m.yFrontEnd - m.yBaseBot }
          }
        ]
      };
    }
    if (params.style === "cylinder") {
      const m = computeCylinderMetrics(params);
      const isLid = targetId === "lid";
      const w = isLid ? m.circLid : m.circBase;
      const h = isLid ? m.lidH : m.bodyH;
      const bleed = Math.max(2, params.bleed || 3);
      const hw = w / 2;
      const hh = h / 2;
      return {
        targetId: isLid ? "lid" : "base",
        title: isLid ? "Cylinder Lid Wrap" : "Cylinder Base Wrap",
        partCode: isLid ? "TUBE-LID" : "TUBE-BASE",
        sheetWidth: w + bleed * 2,
        sheetHeight: h + bleed * 2,
        bleed,
        turnIn: 0,
        wrapOutline: [
          [-hw, -hh],
          [hw, -hh],
          [hw, hh],
          [-hw, hh]
        ],
        foldLines: [[0, -hh, 0, hh]],
        panels: [
          {
            id: isLid ? "cyl-lid-front" : "cyl-base-front",
            label: isLid ? "Lid Front Arc" : "Base Front Arc",
            role: "front",
            x: -hw,
            y: -hh,
            w: hw,
            h,
            uprightRotation: 0,
            advertInset: 0
          },
          {
            id: isLid ? "cyl-lid-back" : "cyl-base-back",
            label: isLid ? "Lid Back Arc" : "Base Back Arc",
            role: "back",
            x: 0,
            y: -hh,
            w: hw,
            h,
            uprightRotation: 0,
            advertInset: 0
          }
        ]
      };
    }
    if (params.style === "pillow") {
      const m = computePillowMetrics(params);
      const bleed = Math.max(2, params.bleed || 3);
      const x0 = -m.totalBlankW / 2;
      const x1 = x0 + m.glueLap;
      const x2 = x1 + m.panelW;
      const yTop = -m.bodyL / 2;
      const yBot = m.bodyL / 2;
      const hw = m.totalBlankW / 2;
      const hh = m.totalBlankH / 2;
      return {
        targetId: "carton",
        title: "Pillow Gift Box",
        partCode: "PILLOW",
        sheetWidth: m.totalBlankW + bleed * 2,
        sheetHeight: m.totalBlankH + bleed * 2,
        bleed,
        turnIn: 0,
        wrapOutline: [
          [-hw, -hh],
          [hw, -hh],
          [hw, hh],
          [-hw, hh]
        ],
        foldLines: [
          [x1, yTop, x1, yBot],
          [x2, yTop, x2, yBot]
        ],
        panels: [
          {
            id: "pillow-front",
            label: "Front Face",
            role: "front",
            x: x1,
            y: yTop,
            w: m.panelW,
            h: m.bodyL,
            uprightRotation: 0,
            advertInset: 0
          },
          {
            id: "pillow-back",
            label: "Back Face",
            role: "back",
            x: x2,
            y: yTop,
            w: m.panelW,
            h: m.bodyL,
            uprightRotation: 0,
            advertInset: 0
          }
        ]
      };
    }
    if (params.style === "polygon") {
      const m = computePolygonMetrics(params);
      const bleed = Math.max(2, params.bleed || 3);
      const totalH = m.bodyH + m.apothem * 4 + m.tuckH;
      const hw = m.totalStripW / 2;
      const hh = totalH / 2;
      const stripX = -hw + m.glueLap;
      const yTop = -hh + m.apothem * 2 + m.tuckH;
      const yBot = yTop + m.bodyH;
      const foldLines = [];
      for (let i2 = 0; i2 < m.sides; i2++) {
        foldLines.push([stripX + i2 * m.faceW, yTop, stripX + i2 * m.faceW, yBot]);
      }
      const panels = Array.from({ length: m.sides }, (_, i2) => ({
        id: `poly-face-${i2 + 1}`,
        label: `Face ${i2 + 1}`,
        role: i2 === m.centerIdx ? "front" : i2 < m.centerIdx ? "left" : "right",
        x: stripX + i2 * m.faceW,
        y: yTop,
        w: m.faceW,
        h: m.bodyH,
        uprightRotation: 0,
        advertInset: 0
      }));
      return {
        targetId: "carton",
        title: m.sides === 8 ? "Octagon Folding Box" : "Hexagon Folding Box",
        partCode: m.sides === 8 ? "OCT-8" : "HEX-6",
        sheetWidth: m.totalStripW + bleed * 2,
        sheetHeight: totalH + bleed * 2,
        bleed,
        turnIn: 0,
        wrapOutline: [
          [-hw, -hh],
          [hw, -hh],
          [hw, hh],
          [-hw, hh]
        ],
        foldLines,
        panels
      };
    }
    if (params.style === "pizza") {
      const m = computePizzaMetrics(params);
      const bleed = Math.max(2, params.bleed || 3);
      const hw = m.totalBlankW / 2;
      const hh = m.totalBlankH / 2;
      const xL = -m.L / 2;
      const xR = m.L / 2;
      const yLidTop = -hh + m.frontFlapH;
      const yRearTop = yLidTop + m.lidW;
      const yBaseTop = yRearTop + m.rearH;
      const yBaseBot = yBaseTop + m.W;
      return {
        targetId: "carton",
        title: "Flat Hinged Pizza Box (FEFCO 0426)",
        partCode: "FEFCO-0426",
        sheetWidth: m.totalBlankW + bleed * 2,
        sheetHeight: m.totalBlankH + bleed * 2,
        bleed,
        turnIn: 0,
        wrapOutline: [
          [-hw, -hh],
          [hw, -hh],
          [hw, hh],
          [-hw, hh]
        ],
        foldLines: [
          [xL, yLidTop, xR, yLidTop],
          [xL, yRearTop, xR, yRearTop],
          [xL, yBaseTop, xR, yBaseTop],
          [xL, yBaseBot, xR, yBaseBot],
          [xL, yLidTop, xL, yRearTop],
          [xR, yLidTop, xR, yRearTop],
          [xL, yBaseTop, xL, yBaseBot],
          [xR, yBaseTop, xR, yBaseBot]
        ],
        panels: [
          {
            id: "pizza-lid-top",
            label: "Lid Top Panel",
            role: "top",
            x: xL,
            y: yLidTop,
            w: m.L,
            h: m.lidW,
            uprightRotation: 0,
            advertInset: 0
          },
          {
            id: "pizza-rear-wall",
            label: "Rear Hinge Wall",
            role: "back",
            x: xL,
            y: yRearTop,
            w: m.L,
            h: m.rearH,
            uprightRotation: 0,
            advertInset: 0
          },
          {
            id: "pizza-base",
            label: "Base Panel",
            role: "bottom",
            x: xL,
            y: yBaseTop,
            w: m.L,
            h: m.W,
            uprightRotation: 0,
            advertInset: 0
          },
          {
            id: "pizza-front-wall",
            label: "Front Wall",
            role: "front",
            x: xL,
            y: yBaseBot,
            w: m.L,
            h: m.H,
            uprightRotation: 0,
            advertInset: 0
          }
        ]
      };
    }
    if (params.style === "gable") {
      const m = computeGableMetrics(params);
      const hornBaseY = m.yRidgeTop - m.hornShoulderH;
      const { neckR, tipR, valleyR } = computeGableHornRadii(m);
      const sampleOpenFillet = (pts, radii, segs = 8) => {
        var _a;
        const out = [pts[0]];
        for (let i2 = 1; i2 < pts.length - 1; i2++) {
          const prev = pts[i2 - 1];
          const curr = pts[i2];
          const next = pts[i2 + 1];
          const r2 = (_a = radii[i2]) != null ? _a : 0;
          const v1x = prev[0] - curr[0];
          const v1y = prev[1] - curr[1];
          const v2x = next[0] - curr[0];
          const v2y = next[1] - curr[1];
          const l1 = Math.hypot(v1x, v1y);
          const l2 = Math.hypot(v2x, v2y);
          if (r2 < 0.05 || l1 < 0.05 || l2 < 0.05) {
            out.push(curr);
            continue;
          }
          const u1x = v1x / l1;
          const u1y = v1y / l1;
          const u2x = v2x / l2;
          const u2y = v2y / l2;
          const dot = Math.max(-0.9999, Math.min(0.9999, u1x * u2x + u1y * u2y));
          const half = Math.acos(dot) / 2;
          const tanHalf = Math.tan(half);
          if (tanHalf < 1e-4) {
            out.push(curr);
            continue;
          }
          const maxT = Math.min(l1, l2) * 0.45;
          const t2 = Math.min(r2 / tanHalf, maxT);
          const effR = t2 * tanHalf;
          const dCenter = effR / Math.sin(half);
          let bx = u1x + u2x;
          let by = u1y + u2y;
          const bl = Math.hypot(bx, by);
          if (bl < 1e-5) {
            out.push(curr);
            continue;
          }
          bx /= bl;
          by /= bl;
          const cx = curr[0] + bx * dCenter;
          const cy = curr[1] + by * dCenter;
          const p1x = curr[0] + u1x * t2;
          const p1y = curr[1] + u1y * t2;
          const p2x = curr[0] + u2x * t2;
          const p2y = curr[1] + u2y * t2;
          const a1 = Math.atan2(p1y - cy, p1x - cx);
          const a2 = Math.atan2(p2y - cy, p2x - cx);
          let dAng = a2 - a1;
          while (dAng > Math.PI) dAng -= Math.PI * 2;
          while (dAng < -Math.PI) dAng += Math.PI * 2;
          for (let s2 = 0; s2 <= segs; s2++) {
            const ang = a1 + dAng * (s2 / segs);
            out.push([cx + Math.cos(ang) * effR, cy + Math.sin(ang) * effR]);
          }
        }
        out.push(pts[pts.length - 1]);
        return out;
      };
      const topLoop = (panelL, panelR) => {
        const ridgeL = panelL + m.roofTaper;
        const ridgeR = panelR - m.roofTaper;
        const pts = [
          [panelL, m.yEavesTop],
          [ridgeL, m.yRidgeTop],
          [ridgeL, hornBaseY],
          [ridgeL - m.earStepOut, m.yHandleTop],
          [ridgeL + m.notchInset, m.yHandleBar],
          [ridgeR - m.notchInset, m.yHandleBar],
          [ridgeR + m.earStepOut, m.yHandleTop],
          [ridgeR, hornBaseY],
          [ridgeR, m.yRidgeTop],
          [panelR, m.yEavesTop]
        ];
        return sampleOpenFillet(pts, [0, 0, neckR, tipR, valleyR, valleyR, tipR, neckR, 0, 0], 8);
      };
      const rightMidX = (m.x2 + m.x3) / 2;
      const leftMidX = (m.x4 + m.x5) / 2;
      const notchMid3 = m.x4 - m.botNotchApexOffsetFromRight;
      const notchL3 = notchMid3 - m.botNotchSpan * 0.5;
      const notchR3 = notchMid3 + m.botNotchSpan * 0.5;
      const notchMid1 = m.x2 - m.botNotchApexOffsetFromRight;
      const notchL1 = notchMid1 - m.botNotchSpan * 0.5;
      const notchR1 = notchMid1 + m.botNotchSpan * 0.5;
      const wrapOutline = [
        ...topLoop(m.x1, m.x2),
        [rightMidX, m.yEavesTop - m.triApexH],
        ...topLoop(m.x3, m.x4),
        [leftMidX, m.yEavesTop - m.triApexH],
        [m.x5, m.yEavesTop],
        [m.x5, m.yBotCrease],
        [m.x5 - m.botSideChamfer, m.yBotSideEdge],
        [m.x4 + 0.8, m.yBotSideEdge],
        [m.x4 + 0.4, m.yBotCrease],
        [m.x4, m.yBotCrease],
        [m.x4 - 0.3, m.yBotMainEdge],
        [notchR3, m.yBotMainEdge],
        [notchMid3, m.yBotMainEdge - m.botNotchDepth],
        [notchL3, m.yBotMainEdge],
        [m.x3 + 0.3, m.yBotMainEdge],
        [m.x3, m.yBotCrease],
        [m.x3 - m.botSideChamfer, m.yBotSideEdge],
        [m.x2 + 0.8, m.yBotSideEdge],
        [m.x2 + 0.4, m.yBotCrease],
        [m.x2, m.yBotCrease],
        [m.x2 - 0.3, m.yBotMainEdge],
        [notchR1, m.yBotMainEdge],
        [notchMid1, m.yBotMainEdge - m.botNotchDepth],
        [notchL1, m.yBotMainEdge],
        [m.x1 + 0.3, m.yBotMainEdge],
        [m.x1, m.yBotCrease],
        ...m.glueLap > 0 ? [
          [m.x0, m.yBotCrease - m.glueTaper],
          [m.x0, m.yEavesTop + m.glueTaper]
        ] : []
      ];
      return {
        targetId: "carton",
        title: "Gable Box Direct Print Sheet",
        partCode: "GABLE-01",
        sheetWidth: m.totalW,
        sheetHeight: m.totalH,
        bleed: params.bleed,
        turnIn: 0,
        wrapOutline,
        foldLines: [
          ...m.glueLap > 0 ? [[m.x1, m.yEavesTop, m.x1, m.yBotCrease]] : [],
          [m.x2, m.yEavesTop, m.x2, m.yBotCrease],
          [m.x3, m.yEavesTop, m.x3, m.yBotCrease],
          [m.x4, m.yEavesTop, m.x4, m.yBotCrease],
          [m.x1, m.yEavesTop, m.x5, m.yEavesTop],
          [m.x1, m.yBotCrease, m.x5, m.yBotCrease],
          [m.x1 + m.roofTaper, m.yRidgeTop, m.x2 - m.roofTaper, m.yRidgeTop],
          [m.x3 + m.roofTaper, m.yRidgeTop, m.x4 - m.roofTaper, m.yRidgeTop],
          [m.x2, m.yBotCrease, notchMid1, m.yBotMainEdge - m.botNotchDepth],
          [m.x4, m.yBotCrease, notchMid3, m.yBotMainEdge - m.botNotchDepth]
        ],
        panels: [
          {
            id: "front",
            label: "Front Panel",
            role: "front",
            x: m.x1,
            y: m.yEavesTop,
            w: m.pMain,
            h: m.bodyH,
            advertInset: 3,
            uprightRotation: 0
          },
          {
            id: "front-roof",
            label: "Front Gable Roof",
            role: "top",
            x: m.x1 + m.roofTaper,
            y: m.yRidgeTop,
            w: m.ridgeW,
            h: m.gableSlant,
            advertInset: 3,
            uprightRotation: 0
          },
          {
            id: "right",
            label: "Right End Panel",
            role: "right",
            x: m.x2,
            y: m.yEavesTop,
            w: m.pSide,
            h: m.bodyH,
            advertInset: 2.5,
            uprightRotation: 0
          },
          {
            id: "back",
            label: "Back Panel",
            role: "back",
            x: m.x3,
            y: m.yEavesTop,
            w: m.pMain,
            h: m.bodyH,
            advertInset: 3,
            uprightRotation: 0
          },
          {
            id: "left",
            label: "Left End Panel",
            role: "left",
            x: m.x4,
            y: m.yEavesTop,
            w: m.pSide,
            h: m.bodyH,
            advertInset: 2.5,
            uprightRotation: 0
          },
          ...m.glueLap > 0 ? [
            {
              id: "glue",
              label: "Side Glue Flap",
              role: "flap",
              x: m.x0,
              y: m.yEavesTop,
              w: m.glueLap,
              h: m.bodyH,
              advertInset: 1.5,
              uprightRotation: 0
            }
          ] : []
        ],
        shadowZones: [
          ...m.glueLap > 0 ? [
            {
              id: "gable-glue",
              label: "Glue Seam (Hidden)",
              kind: "glue",
              rect: { x: m.x0, y: m.yEavesTop, w: m.glueLap, h: m.bodyH }
            }
          ] : [],
          {
            id: "gable-gusset-r",
            label: "Side Gusset (Folded In)",
            kind: "fold-under",
            polygon: [
              [m.x2, m.yEavesTop],
              [rightMidX, m.yEavesTop - m.triApexH],
              [m.x3, m.yEavesTop]
            ]
          },
          {
            id: "gable-gusset-l",
            label: "Side Gusset (Folded In)",
            kind: "fold-under",
            polygon: [
              [m.x4, m.yEavesTop],
              [leftMidX, m.yEavesTop - m.triApexH],
              [m.x5, m.yEavesTop]
            ]
          },
          {
            id: "gable-bot",
            label: "Bottom Interlock Flaps (Underneath)",
            kind: "fold-under",
            rect: { x: m.x1, y: m.yBotCrease, w: m.x5 - m.x1, h: m.yBotMainEdge - m.yBotCrease }
          }
        ]
      };
    }
    if (params.style === "telescoping") {
      if (targetId === "lid") {
        const lidInnerOffset = T + wT + clear;
        const lidInnerL = params.length + 2 * lidInnerOffset + 2 * T;
        const lidInnerW = params.width + 2 * lidInnerOffset;
        return buildTrayWrapLayout(
          "lid",
          "Telescoping Lid Wrap",
          "LID-01",
          lidInnerL,
          lidInnerW,
          params.lidHeight,
          params,
          true
        );
      }
      return buildTrayWrapLayout(
        "base",
        "Base Rigid Tray Wrap",
        "BASE-01",
        params.length,
        params.width,
        params.height,
        params,
        false
      );
    }
    if (params.style === "shoulder") {
      const neckWrapClear = wT + clear * 0.5;
      const baseInnerL = params.length + 2 * T + 2 * neckWrapClear + 2 * T;
      const baseInnerW = params.width + 2 * T + 2 * neckWrapClear + 2 * T;
      if (targetId === "lid") {
        return buildTrayWrapLayout(
          "lid",
          "Flush Shoulder Lid Wrap",
          "LID-01",
          baseInnerL,
          baseInnerW,
          params.lidHeight,
          params,
          true
        );
      }
      if (targetId === "neck") {
        const neckH = Math.max(
          15,
          params.height + params.shoulderReveal + params.lidHeight - 2.5
        );
        return buildTrayWrapLayout(
          "neck",
          "Shoulder Neck Collar Wrap",
          "NECK-01",
          params.length,
          params.width,
          neckH,
          params,
          false
        );
      }
      return buildTrayWrapLayout(
        "base",
        "Shoulder Base Tray Wrap",
        "BASE-01",
        baseInnerL,
        baseInnerW,
        params.height,
        params,
        false
      );
    }
    if (params.style === "magnetic" && targetId === "case") {
      const trayOuterL = params.length + 2 * T;
      const trayOuterW = params.width + 2 * T;
      const trayOuterH = params.height + T;
      const lip = Math.max(4, T + 2 * wT + params.fitClearance + 1.2);
      const coverL = trayOuterL + 2 * lip;
      const coverW = trayOuterW + lip;
      const spineW = trayOuterH + 2 * T + 2 * wT + params.fitClearance;
      const flapW = Math.max(25, params.magneticFlap);
      const hingeGutter = 2 * T + 0.6;
      const totalBoardH = coverW + hingeGutter + spineW + hingeGutter + coverW + hingeGutter + flapW;
      const sheetWidth = coverL + 2 * turnIn;
      const sheetHeight = totalBoardH + 2 * turnIn;
      const wx0 = -sheetWidth / 2;
      const wx1 = sheetWidth / 2;
      const wy0 = -sheetHeight / 2;
      const wy1 = sheetHeight / 2;
      const cTrim = 4;
      const bx0 = -coverL / 2;
      const bx1 = coverL / 2;
      const backY0 = wy0 + turnIn;
      const backY1 = backY0 + coverW;
      const spineY0 = backY1 + hingeGutter;
      const spineY1 = spineY0 + spineW;
      const frontY0 = spineY1 + hingeGutter;
      const frontY1 = frontY0 + coverW;
      const flapY0 = frontY1 + hingeGutter;
      const flapY1 = flapY0 + flapW;
      return {
        targetId: "case",
        title: "Magnetic Book Case Wrap",
        partCode: "CASE-01",
        sheetWidth,
        sheetHeight,
        bleed: params.bleed,
        turnIn,
        wrapOutline: [
          [wx0 + cTrim, wy0],
          [wx1 - cTrim, wy0],
          [wx1, wy0 + cTrim],
          [wx1, wy1 - cTrim],
          [wx1 - cTrim, wy1],
          [wx0 + cTrim, wy1],
          [wx0, wy1 - cTrim],
          [wx0, wy0 + cTrim]
        ],
        foldLines: [
          [bx0, backY0, bx1, backY0],
          [bx0, backY1, bx1, backY1],
          [wx0, backY1 + hingeGutter / 2, wx1, backY1 + hingeGutter / 2],
          [bx0, spineY0, bx1, spineY0],
          [bx0, spineY1, bx1, spineY1],
          [wx0, spineY1 + hingeGutter / 2, wx1, spineY1 + hingeGutter / 2],
          [bx0, frontY0, bx1, frontY0],
          [bx0, frontY1, bx1, frontY1],
          [wx0, frontY1 + hingeGutter / 2, wx1, frontY1 + hingeGutter / 2],
          [bx0, flapY0, bx1, flapY0],
          [bx0, flapY1, bx1, flapY1],
          [bx0, backY0, bx0, flapY1],
          [bx1, backY0, bx1, flapY1]
        ],
        panels: [
          {
            id: "front",
            label: "Front Cover",
            role: "top",
            x: bx0,
            y: frontY0,
            w: coverL,
            h: coverW,
            advertInset: 3,
            uprightRotation: 0
          },
          {
            id: "spine",
            label: "Spine",
            role: "spine",
            x: bx0,
            y: spineY0,
            w: coverL,
            h: spineW,
            advertInset: 3,
            uprightRotation: 180
          },
          {
            id: "back",
            label: "Back Cover",
            role: "bottom",
            x: bx0,
            y: backY0,
            w: coverL,
            h: coverW,
            advertInset: 3,
            uprightRotation: 180
          },
          {
            id: "flap",
            label: "Magnetic Flap",
            role: "flap",
            x: bx0,
            y: flapY0,
            w: coverL,
            h: flapW,
            advertInset: 3,
            uprightRotation: 0
          }
        ],
        shadowZones: [
          {
            id: "case-turn-top",
            label: "Turn-In (Covered by Liner)",
            kind: "turn-in",
            rect: { x: wx0, y: wy0, w: sheetWidth, h: turnIn }
          },
          {
            id: "case-turn-bot",
            label: "Turn-In (Covered by Liner)",
            kind: "turn-in",
            rect: { x: wx0, y: wy1 - turnIn, w: sheetWidth, h: turnIn }
          },
          {
            id: "case-turn-left",
            label: "Turn-In (Covered by Liner)",
            kind: "turn-in",
            rect: { x: wx0, y: wy0 + turnIn, w: turnIn, h: sheetHeight - 2 * turnIn }
          },
          {
            id: "case-turn-right",
            label: "Turn-In (Covered by Liner)",
            kind: "turn-in",
            rect: { x: wx1 - turnIn, y: wy0 + turnIn, w: turnIn, h: sheetHeight - 2 * turnIn }
          }
        ]
      };
    }
    if (params.style === "drawer" && targetId === "sleeve") {
      const dm = computeDrawerMetrics(params);
      const { sleeveLength, panelTopOuter: pTop, panelSideOuter: pSide } = dm;
      const coreW = pTop + pSide + pTop + pSide;
      const sheetWidth = coreW + 2 * turnIn;
      const sheetHeight = sleeveLength + 2 * turnIn;
      const xBase = -coreW / 2;
      const x0 = xBase;
      const x1 = x0 + pTop;
      const x2 = x1 + pSide;
      const x3 = x2 + pTop;
      const x4 = x3 + pSide;
      const y0 = -sleeveLength / 2;
      const y1 = sleeveLength / 2;
      const wx0 = -sheetWidth / 2;
      const wx1 = sheetWidth / 2;
      const wy0 = -sheetHeight / 2;
      const wy1 = sheetHeight / 2;
      return {
        targetId: "sleeve",
        title: "Drawer Outer Sleeve Wrap",
        partCode: "SLEEVE-01",
        sheetWidth,
        sheetHeight,
        bleed: params.bleed,
        turnIn,
        wrapOutline: [
          [wx0, wy0],
          [wx1, wy0],
          [wx1, wy1],
          [wx0, wy1]
        ],
        foldLines: [
          [x0, y0, x4, y0],
          [x0, y1, x4, y1],
          [x0, y0, x0, y1],
          [x1, y0, x1, y1],
          [x2, y0, x2, y1],
          [x3, y0, x3, y1],
          [x4, y0, x4, y1]
        ],
        panels: [
          {
            id: "top",
            label: "Sleeve Top",
            role: "top",
            x: x0,
            y: y0,
            w: pTop,
            h: sleeveLength,
            advertInset: 3,
            uprightRotation: 0
          },
          {
            id: "right",
            label: "Right Wall",
            role: "right",
            x: x1,
            y: y0,
            w: pSide,
            h: sleeveLength,
            advertInset: 3,
            uprightRotation: -90
          },
          {
            id: "bottom",
            label: "Sleeve Base",
            role: "bottom",
            x: x2,
            y: y0,
            w: pTop,
            h: sleeveLength,
            advertInset: 3,
            uprightRotation: 180
          },
          {
            id: "left",
            label: "Left Wall",
            role: "left",
            x: x3,
            y: y0,
            w: pSide,
            h: sleeveLength,
            advertInset: 3,
            uprightRotation: 90
          }
        ],
        shadowZones: [
          {
            id: "sleeve-turn-top",
            label: "Turn-In Cuff (Inside Sleeve)",
            kind: "turn-in",
            rect: { x: wx0, y: wy0, w: sheetWidth, h: turnIn }
          },
          {
            id: "sleeve-turn-bot",
            label: "Turn-In Cuff (Inside Sleeve)",
            kind: "turn-in",
            rect: { x: wx0, y: y1, w: sheetWidth, h: turnIn }
          },
          {
            id: "sleeve-turn-left",
            label: "Wrap Overlap Margin",
            kind: "glue",
            rect: { x: wx0, y: y0, w: turnIn, h: sleeveLength }
          },
          {
            id: "sleeve-turn-right",
            label: "Wrap Overlap Margin",
            kind: "glue",
            rect: { x: x4, y: y0, w: turnIn, h: sleeveLength }
          }
        ]
      };
    }
    return buildTrayWrapLayout(
      "base",
      params.style === "magnetic" ? "Magnetic Inner Tray Wrap" : "Drawer Inner Tray Wrap",
      params.style === "magnetic" ? "TRAY-01" : "DRAWER-01",
      params.length,
      params.width,
      params.height,
      params,
      false
    );
  }

  // src/engine/creaserFormat.ts
  var CREASER_DOCUMENT_FORMAT = "creaser-document";
  var CREASER_SCHEMA_VERSION = 1;
  function computeStructureSignature(entities) {
    let hash = 2166136261;
    const feed = (s2) => {
      for (let i2 = 0; i2 < s2.length; i2++) {
        hash ^= s2.charCodeAt(i2);
        hash = Math.imul(hash, 16777619) >>> 0;
      }
    };
    let structuralCount = 0;
    for (const e2 of entities) {
      if (e2.layer !== "CUT" && e2.layer !== "WRAP_CUT" && e2.layer !== "CREASE" && e2.layer !== "FOLD") {
        continue;
      }
      structuralCount++;
      if (e2.kind === "line") {
        feed(`L|${e2.layer}|${e2.x1.toFixed(1)},${e2.y1.toFixed(1)},${e2.x2.toFixed(1)},${e2.y2.toFixed(1)};`);
      } else if (e2.kind === "arc") {
        feed(
          `A|${e2.layer}|${e2.cx.toFixed(1)},${e2.cy.toFixed(1)},${e2.r.toFixed(1)},${e2.startAngle.toFixed(2)},${e2.endAngle.toFixed(2)};`
        );
      } else if (e2.kind === "circle") {
        feed(`C|${e2.layer}|${e2.cx.toFixed(1)},${e2.cy.toFixed(1)},${e2.r.toFixed(1)};`);
      }
    }
    return `${structuralCount}-${hash.toString(16).padStart(8, "0")}`;
  }
  function buildCreaserDocument(input) {
    const {
      source,
      fileName,
      params,
      wrapTarget,
      layout,
      entities,
      artwork = [],
      structureModified,
      structureNotes
    } = input;
    let cutCount = 0;
    let creaseCount = 0;
    for (const e2 of entities) {
      if (e2.layer === "CUT" || e2.layer === "WRAP_CUT") cutCount++;
      else if (e2.layer === "CREASE" || e2.layer === "FOLD") creaseCount++;
    }
    const panels = layout.panels.map((p2) => ({
      id: p2.id,
      targetId: wrapTarget,
      label: p2.label,
      role: p2.role,
      x: Number(p2.x.toFixed(3)),
      y: Number(p2.y.toFixed(3)),
      w: Number(p2.w.toFixed(3)),
      h: Number(p2.h.toFixed(3)),
      advertInset: Number(p2.advertInset.toFixed(3)),
      uprightRotation: p2.uprightRotation
    }));
    return __spreadProps(__spreadValues(__spreadValues({
      format: CREASER_DOCUMENT_FORMAT,
      schemaVersion: CREASER_SCHEMA_VERSION,
      app: "Creaser",
      source,
      fileName,
      savedAt: (/* @__PURE__ */ new Date()).toISOString(),
      template: params.style,
      dimensions: {
        length: params.length,
        width: params.width,
        height: params.height,
        unit: params.unit
      },
      params,
      wrapTarget,
      panels,
      geometry: {
        sheetWidth: Number(layout.sheetWidth.toFixed(3)),
        sheetHeight: Number(layout.sheetHeight.toFixed(3)),
        bleed: Number(layout.bleed.toFixed(3)),
        turnIn: Number(layout.turnIn.toFixed(3)),
        cutCount,
        creaseCount,
        structureSignature: computeStructureSignature(entities)
      }
    }, structureModified ? { structureModified: true } : {}), structureNotes ? { structureNotes } : {}), {
      artwork
    });
  }

  // figma-plugin/code.ts
  var MM_TO_PX = 72 / 25.4;
  var PLUGIN_KEY_ROOT = "creaserRoot";
  var PLUGIN_KEY_PARAMS = "creaserParams";
  var PLUGIN_KEY_WRAP_TARGET = "creaserWrapTarget";
  var PLUGIN_KEY_SIG = "creaserStructureSig";
  var PLUGIN_KEY_STRUCT_HASH = "creaserVectorCheck";
  var PLUGIN_KEY_PANEL_ID = "creaserPanelId";
  var PLUGIN_KEY_PANEL_META = "creaserPanelMeta";
  var PLUGIN_KEY_HANDOFF = "creaserHandoffMeta";
  var STORAGE_KEY_APP_URL = "creaserAppUrl";
  var STORAGE_KEY_THEME = "creaserTheme";
  var DEFAULT_APP_URL = "https://creaser-rigid-box.vercel.app";
  var DIELINE_MASK_NAME = "Dieline Mask (Cut Line)";
  function normalizeAppUrl(raw) {
    const trimmed = String(raw || "").trim().replace(/\/+$/, "");
    const m = trimmed.match(/^(https:\/\/[a-zA-Z0-9.-]+(?::\d+)?|http:\/\/localhost(?::\d+)?)(?:\/.*)?$/);
    return m ? m[1] : null;
  }
  function readHandoffMeta(root) {
    try {
      const raw = root.getPluginData(PLUGIN_KEY_HANDOFF);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (typeof parsed.id === "string" && typeof parsed.editToken === "string" && typeof parsed.appUrl === "string") {
        return { id: parsed.id, editToken: parsed.editToken, appUrl: parsed.appUrl };
      }
      return null;
    } catch (e2) {
      return null;
    }
  }
  var BASE64_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  function bytesToBase64(bytes) {
    let out = "";
    const len = bytes.length;
    for (let i2 = 0; i2 < len; i2 += 3) {
      const b0 = bytes[i2];
      const b1 = i2 + 1 < len ? bytes[i2 + 1] : 0;
      const b2 = i2 + 2 < len ? bytes[i2 + 2] : 0;
      out += BASE64_CHARS[b0 >> 2];
      out += BASE64_CHARS[(b0 & 3) << 4 | b1 >> 4];
      out += i2 + 1 < len ? BASE64_CHARS[(b1 & 15) << 2 | b2 >> 6] : "=";
      out += i2 + 2 < len ? BASE64_CHARS[b2 & 63] : "=";
    }
    return out;
  }
  function utf8ToBase64(str) {
    const bytes = [];
    for (let i2 = 0; i2 < str.length; i2++) {
      let code = str.charCodeAt(i2);
      if (code < 128) {
        bytes.push(code);
      } else if (code < 2048) {
        bytes.push(192 | code >> 6, 128 | code & 63);
      } else if (code < 55296 || code >= 57344) {
        bytes.push(224 | code >> 12, 128 | code >> 6 & 63, 128 | code & 63);
      } else {
        i2++;
        code = 65536 + ((code & 1023) << 10 | str.charCodeAt(i2) & 1023);
        bytes.push(
          240 | code >> 18,
          128 | code >> 12 & 63,
          128 | code >> 6 & 63,
          128 | code & 63
        );
      }
    }
    return bytesToBase64(new Uint8Array(bytes));
  }
  function fmt(n2) {
    return (Math.round(n2 * 100) / 100).toString();
  }
  function arcToCubicCommands(cx, cy, r2, startAngle, endAngle, counterClockwise = false) {
    let delta = endAngle - startAngle;
    if (counterClockwise && delta > 0) delta -= Math.PI * 2;
    if (!counterClockwise && delta < 0) delta += Math.PI * 2;
    if (Math.abs(delta) < 1e-5) return "";
    const segs = Math.max(1, Math.ceil(Math.abs(delta) / (Math.PI / 2)));
    const step = delta / segs;
    let a0 = startAngle;
    let d2 = `M ${fmt(cx + r2 * Math.cos(a0))} ${fmt(cy + r2 * Math.sin(a0))}`;
    for (let i2 = 0; i2 < segs; i2++) {
      const a1 = a0 + step;
      const k = 4 / 3 * Math.tan(step / 4);
      const cos0 = Math.cos(a0);
      const sin0 = Math.sin(a0);
      const cos1 = Math.cos(a1);
      const sin1 = Math.sin(a1);
      const x1 = cx + r2 * (cos0 - k * sin0);
      const y1 = cy + r2 * (sin0 + k * cos0);
      const x2 = cx + r2 * (cos1 + k * sin1);
      const y2 = cy + r2 * (sin1 - k * cos1);
      const ex = cx + r2 * cos1;
      const ey = cy + r2 * sin1;
      d2 += ` C ${fmt(x1)} ${fmt(y1)} ${fmt(x2)} ${fmt(y2)} ${fmt(ex)} ${fmt(ey)}`;
      a0 = a1;
    }
    return d2;
  }
  function buildLayerVectorPathData(entities, layers, offsetX, offsetY) {
    const parts = [];
    for (const e2 of entities) {
      if (!layers.includes(e2.layer)) continue;
      if (e2.kind === "line") {
        const x1 = (e2.x1 - offsetX) * MM_TO_PX;
        const y1 = (e2.y1 - offsetY) * MM_TO_PX;
        const x2 = (e2.x2 - offsetX) * MM_TO_PX;
        const y2 = (e2.y2 - offsetY) * MM_TO_PX;
        parts.push(`M ${fmt(x1)} ${fmt(y1)} L ${fmt(x2)} ${fmt(y2)}`);
      } else if (e2.kind === "arc") {
        const cx = (e2.cx - offsetX) * MM_TO_PX;
        const cy = (e2.cy - offsetY) * MM_TO_PX;
        const r2 = e2.r * MM_TO_PX;
        const arc = arcToCubicCommands(cx, cy, r2, e2.startAngle, e2.endAngle, e2.counterClockwise);
        if (arc) parts.push(arc);
      } else if (e2.kind === "circle") {
        const cx = (e2.cx - offsetX) * MM_TO_PX;
        const cy = (e2.cy - offsetY) * MM_TO_PX;
        const r2 = e2.r * MM_TO_PX;
        parts.push(arcToCubicCommands(cx, cy, r2, 0, Math.PI * 2, false) + " Z");
      }
    }
    return parts.join(" ");
  }
  function hexToRgb(hex) {
    const clean = hex.replace("#", "");
    const n2 = parseInt(clean.length === 3 ? clean.replace(/(.)/g, "$1$1") : clean, 16);
    return {
      r: (n2 >> 16 & 255) / 255,
      g: (n2 >> 8 & 255) / 255,
      b: (n2 & 255) / 255
    };
  }
  function styleLabel(style) {
    var _a;
    const map = {
      rsc: "RSC 0201",
      telescoping: "Telescoping Lid & Base",
      shoulder: "Neck / Shoulder",
      magnetic: "Magnetic Book",
      drawer: "Drawer Sleeve",
      rte: "Reverse Tuck End",
      ste: "Straight Tuck End",
      crashlock: "Crash-Lock Bottom",
      reft: "Roll-End Front Tuck",
      bag: "Paper Bag",
      gable: "Gable Box"
    };
    return (_a = map[style]) != null ? _a : style;
  }
  function buildWrapOutlinePathData(outline, sheetWidth, sheetHeight) {
    if (outline.length < 3) {
      const w = sheetWidth * MM_TO_PX;
      const h = sheetHeight * MM_TO_PX;
      return `M 0 0 L ${fmt(w)} 0 L ${fmt(w)} ${fmt(h)} L 0 ${fmt(h)} Z`;
    }
    const cmds = [];
    for (let i2 = 0; i2 < outline.length; i2++) {
      const x = (outline[i2][0] + sheetWidth / 2) * MM_TO_PX;
      const y = (outline[i2][1] + sheetHeight / 2) * MM_TO_PX;
      cmds.push(`${i2 === 0 ? "M" : "L"} ${fmt(x)} ${fmt(y)}`);
    }
    cmds.push("Z");
    return cmds.join(" ");
  }
  function createDielineMaskVector(outline, sheetWidth, sheetHeight, name = DIELINE_MASK_NAME) {
    const mask = figma.createVector();
    mask.name = name;
    mask.vectorPaths = [
      {
        windingRule: "NONZERO",
        data: buildWrapOutlinePathData(outline, sheetWidth, sheetHeight)
      }
    ];
    mask.fills = [{ type: "SOLID", color: { r: 1, g: 1, b: 1 } }];
    mask.strokes = [];
    mask.isMask = true;
    try {
      mask.maskType = "VECTOR";
    } catch (e2) {
    }
    return mask;
  }
  function getVisibleFills(node) {
    if (!("fills" in node) || !Array.isArray(node.fills)) return [];
    return node.fills.filter((p2) => p2.visible !== false);
  }
  function clonePaints(paints) {
    return paints.map((paint) => {
      const copy = JSON.parse(JSON.stringify(paint));
      delete copy.boundVariables;
      return copy;
    });
  }
  function cloneEffects(effects) {
    return effects.filter((ef) => ef.visible !== false).map((ef) => {
      const copy = JSON.parse(JSON.stringify(ef));
      delete copy.boundVariables;
      return copy;
    });
  }
  function applyContainerStyle(src, dst, includeStrokes = true) {
    try {
      dst.opacity = typeof src.opacity === "number" ? src.opacity : 1;
    } catch (e2) {
    }
    try {
      if ("blendMode" in src && src.blendMode) {
        dst.blendMode = src.blendMode;
      }
    } catch (e2) {
    }
    try {
      if (Array.isArray(src.effects) && src.effects.length > 0) {
        dst.effects = cloneEffects(src.effects);
      }
    } catch (e2) {
    }
    if (includeStrokes) {
      try {
        if (Array.isArray(src.strokes) && src.strokes.length > 0) {
          const visibleStrokes = src.strokes.filter((s2) => s2.visible !== false);
          if (visibleStrokes.length > 0) {
            dst.strokes = clonePaints(visibleStrokes);
            if (typeof src.strokeWeight === "number") dst.strokeWeight = src.strokeWeight;
            if (src.strokeAlign) dst.strokeAlign = src.strokeAlign;
            if (Array.isArray(src.dashPattern)) dst.dashPattern = [...src.dashPattern];
          }
        }
      } catch (e2) {
      }
    }
  }
  function rectsOverlap(a2, b) {
    return a2.x < b.x + b.width && a2.x + a2.width > b.x && a2.y < b.y + b.height && a2.y + a2.height > b.y;
  }
  function getSheetTransformInfo(root, sheetX, sheetY, sheetW, sheetH) {
    const rt = root.absoluteTransform;
    const sheetAbsX = rt[0][2] + sheetX;
    const sheetAbsY = rt[1][2] + sheetY;
    return {
      rootAbsX: rt[0][2],
      rootAbsY: rt[1][2],
      sheetAbsRect: {
        x: sheetAbsX,
        y: sheetAbsY,
        width: sheetW,
        height: sheetH
      }
    };
  }
  function findOverlappingExternalLayers(root, sheetAbsRect) {
    const parent = root.parent;
    if (!parent || !("children" in parent)) return { behind: [], front: [] };
    const rootIndex = parent.children.indexOf(root);
    const behind = [];
    const front = [];
    for (let i2 = 0; i2 < parent.children.length; i2++) {
      if (i2 === rootIndex) continue;
      const node = parent.children[i2];
      if (!node.visible) continue;
      if ("isMask" in node && node.isMask) continue;
      if (node.type === "FRAME" && node.getPluginData(PLUGIN_KEY_ROOT) === "1") continue;
      const bb2 = node.absoluteBoundingBox;
      if (!bb2 || bb2.width <= 0 || bb2.height <= 0) continue;
      if (rectsOverlap(bb2, sheetAbsRect)) {
        if (i2 < rootIndex) behind.push(node);
        else front.push(node);
      }
    }
    return { behind, front };
  }
  function isDefaultWhiteFills(fills) {
    var _a;
    if (fills.length === 0) return true;
    if (fills.length !== 1) return false;
    const f2 = fills[0];
    if (f2.type !== "SOLID") return false;
    if (((_a = f2.opacity) != null ? _a : 1) < 0.999) return false;
    return f2.color.r >= 0.995 && f2.color.g >= 0.995 && f2.color.b >= 0.995;
  }
  function isDefaultPanelGuideStroke(node) {
    var _a;
    if (!Array.isArray(node.strokes) || node.strokes.length !== 1) return false;
    const s2 = node.strokes[0];
    if (s2.type !== "SOLID") return false;
    const op = (_a = s2.opacity) != null ? _a : 1;
    if (Math.abs(op - 0.25) > 0.03) return false;
    if (typeof node.strokeWeight !== "number" || node.strokeWeight > 1.05) return false;
    if (!Array.isArray(node.dashPattern) || node.dashPattern.length !== 2) return false;
    return node.dashPattern[0] === 3 && node.dashPattern[1] === 3;
  }
  function makeVectorNode(name, pathData, colorHex, strokeWeight, dashPattern) {
    if (!pathData.trim()) return null;
    const vec2 = figma.createVector();
    vec2.name = name;
    vec2.vectorPaths = [{ windingRule: "NONZERO", data: pathData }];
    vec2.fills = [];
    vec2.strokes = [{ type: "SOLID", color: hexToRgb(colorHex) }];
    vec2.strokeWeight = strokeWeight;
    vec2.strokeJoin = "ROUND";
    vec2.strokeCap = "ROUND";
    if (dashPattern && dashPattern.length > 0) {
      vec2.dashPattern = dashPattern;
    }
    return vec2;
  }
  function findActiveCreaserRoot() {
    const sel = figma.currentPage.selection;
    for (const node of sel) {
      let cur = node;
      while (cur && cur.type !== "PAGE") {
        if (cur.type === "FRAME" && cur.getPluginData(PLUGIN_KEY_ROOT) === "1") {
          return cur;
        }
        cur = cur.parent;
      }
    }
    const found = figma.currentPage.children.find(
      (n2) => n2.type === "FRAME" && n2.getPluginData(PLUGIN_KEY_ROOT) === "1"
    );
    return found != null ? found : null;
  }
  function computeVectorCheckString(root) {
    const sigParts = [];
    for (const layerName of ["Cut Lines", "Crease Lines"]) {
      const group = root.findOne((n2) => n2.name === layerName && n2.type === "FRAME");
      if (!group || group.type !== "FRAME") continue;
      for (const child of group.children) {
        if (child.type === "VECTOR") {
          const vp = child.vectorPaths.map((p2) => p2.data.length).join(",");
          sigParts.push(
            `${layerName}:${Math.round(child.x)},${Math.round(child.y)},${Math.round(child.width)},${Math.round(child.height)},${vp}`
          );
        }
      }
    }
    return sigParts.join("|");
  }
  var RESERVED_GROUP_NAMES = /* @__PURE__ */ new Set([
    "Bleed",
    "Safe Area",
    "Glue Areas",
    "Panel Artwork",
    "Crease Lines",
    "Cut Lines",
    "Dimensions",
    "Notes"
  ]);
  var WRAP_BG_LAYER_NAME = "Wrap Background (Fill / Gradient)";
  function inspectRoot(root) {
    var _a;
    const rawParams = root.getPluginData(PLUGIN_KEY_PARAMS);
    const wrapTarget = root.getPluginData(PLUGIN_KEY_WRAP_TARGET) || "carton";
    const origCheck = root.getPluginData(PLUGIN_KEY_STRUCT_HASH);
    const curCheck = computeVectorCheckString(root);
    const structureModified = Boolean(origCheck && curCheck && origCheck !== curCheck);
    const panels = [];
    const artGroup = root.findOne((n2) => n2.name === "Panel Artwork" && n2.type === "FRAME");
    let hasSheetArtwork = !isDefaultWhiteFills(getVisibleFills(root));
    if (artGroup && artGroup.type === "FRAME") {
      if (getVisibleFills(artGroup).length > 0) {
        hasSheetArtwork = true;
      }
      for (const child of artGroup.children) {
        if (!child.visible) continue;
        if ("isMask" in child && child.isMask) continue;
        if (child.type === "FRAME") {
          const panelId = child.getPluginData(PLUGIN_KEY_PANEL_ID);
          if (panelId) {
            let meta = {};
            try {
              meta = JSON.parse(child.getPluginData(PLUGIN_KEY_PANEL_META) || "{}");
            } catch (e2) {
              meta = {};
            }
            const panelHasArt = child.children.length > 0 || getVisibleFills(child).length > 0;
            if (panelHasArt) hasSheetArtwork = true;
            panels.push({
              id: panelId,
              label: meta.label || child.name,
              w: meta.w || Number((child.width / MM_TO_PX).toFixed(1)),
              h: meta.h || Number((child.height / MM_TO_PX).toFixed(1)),
              hasArtwork: panelHasArt
            });
            continue;
          }
        }
        if (child.name === WRAP_BG_LAYER_NAME) {
          if (getVisibleFills(child).length > 0) hasSheetArtwork = true;
        } else {
          hasSheetArtwork = true;
        }
      }
    }
    for (const child of root.children) {
      if (!child.visible || RESERVED_GROUP_NAMES.has(child.name)) continue;
      hasSheetArtwork = true;
      break;
    }
    let params = null;
    try {
      params = rawParams ? JSON.parse(rawParams) : null;
    } catch (e2) {
      params = null;
    }
    let overlappingLayerCount = 0;
    if (params) {
      try {
        const dieline = generateRigidBoxDieline(params);
        const layout = getWrapTemplateLayout(params, wrapTarget);
        const padMm = 18;
        const minX = dieline.bounds.minX - padMm;
        const minY = dieline.bounds.minY - padMm;
        const placement = (_a = dieline.wrapPlacements.find((p2) => p2.targetId === wrapTarget)) != null ? _a : dieline.wrapPlacements[0];
        const anchorX = placement ? placement.centerX : dieline.bounds.minX + dieline.bounds.width / 2;
        const anchorY = placement ? placement.centerY : dieline.bounds.minY + dieline.bounds.height / 2;
        const sheetX = (anchorX - layout.sheetWidth / 2 - minX) * MM_TO_PX;
        const sheetY = (anchorY - layout.sheetHeight / 2 - minY) * MM_TO_PX;
        const sheetW = Math.max(4, layout.sheetWidth * MM_TO_PX);
        const sheetH = Math.max(4, layout.sheetHeight * MM_TO_PX);
        const { sheetAbsRect } = getSheetTransformInfo(root, sheetX, sheetY, sheetW, sheetH);
        const ext = findOverlappingExternalLayers(root, sheetAbsRect);
        overlappingLayerCount = ext.behind.length + ext.front.length;
        if (overlappingLayerCount > 0) hasSheetArtwork = true;
      } catch (e2) {
        overlappingLayerCount = 0;
      }
    }
    const handoff = readHandoffMeta(root);
    const handoffPreviewUrl = handoff ? `${handoff.appUrl}/?import=${handoff.id}` : null;
    return {
      rootName: root.name,
      params,
      wrapTarget,
      structureModified,
      hasSheetArtwork,
      overlappingLayerCount,
      handoffPreviewUrl,
      handoffAppUrl: handoff ? handoff.appUrl : null,
      panels
    };
  }
  var cachedAppUrl = DEFAULT_APP_URL;
  var cachedTheme = "light";
  function postSelectionStatus() {
    const root = findActiveCreaserRoot();
    if (!root) {
      figma.ui.postMessage({ type: "status", hasRoot: false, appUrl: cachedAppUrl, theme: cachedTheme });
      return;
    }
    const info = inspectRoot(root);
    figma.ui.postMessage(__spreadValues({
      type: "status",
      hasRoot: true,
      appUrl: cachedAppUrl,
      theme: cachedTheme
    }, info));
  }
  async function generateDielineFrame(rawParams, requestedTarget, includeGuides = true) {
    var _a, _b;
    await figma.loadFontAsync({ family: "Inter", style: "Regular" });
    await figma.loadFontAsync({ family: "Inter", style: "Medium" });
    const params = __spreadValues(__spreadValues({}, DEFAULT_BOX_PARAMS), rawParams);
    const dieline = generateRigidBoxDieline(params);
    const availableTargets = getAvailableWrapTargets(params.style);
    const wrapTarget = requestedTarget && availableTargets.some((t2) => t2.id === requestedTarget) ? requestedTarget : getDefaultWrapTargetForStyle(params.style);
    const layout = getWrapTemplateLayout(params, wrapTarget);
    const padMm = 18;
    const minX = dieline.bounds.minX - padMm;
    const minY = dieline.bounds.minY - padMm;
    const totalW = Math.max(100, dieline.bounds.width + padMm * 2);
    const totalH = Math.max(100, dieline.bounds.height + padMm * 2);
    const root = figma.createFrame();
    root.name = `Creaser \u2014 ${styleLabel(params.style)} (${params.length}\xD7${params.width}\xD7${params.height} ${params.unit})`;
    root.resize(totalW * MM_TO_PX, totalH * MM_TO_PX);
    root.fills = [{ type: "SOLID", color: { r: 1, g: 1, b: 1 } }];
    root.strokes = [{ type: "SOLID", color: hexToRgb("#cbd5e1") }];
    root.strokeWeight = 1;
    root.clipsContent = false;
    const makeGroup = (name) => {
      const f2 = figma.createFrame();
      f2.name = name;
      f2.resize(root.width, root.height);
      f2.fills = [];
      f2.clipsContent = false;
      root.appendChild(f2);
      return f2;
    };
    const bleedGroup = makeGroup("Bleed");
    const safeGroup = makeGroup("Safe Area");
    const glueGroup = makeGroup("Glue Areas");
    const artGroup = makeGroup("Panel Artwork");
    const creaseGroup = makeGroup("Crease Lines");
    const cutGroup = makeGroup("Cut Lines");
    const dimGroup = makeGroup("Dimensions");
    const notesGroup = makeGroup("Notes");
    const bleedVec = makeVectorNode(
      "Bleed Outline",
      buildLayerVectorPathData(dieline.entities, ["BLEED"], minX, minY),
      "#16a34a",
      1,
      [4, 4]
    );
    if (bleedVec) bleedGroup.appendChild(bleedVec);
    bleedGroup.visible = includeGuides;
    const safeVec = makeVectorNode(
      "Safe Zone Outline",
      buildLayerVectorPathData(dieline.entities, ["ADVERT_ZONE"], minX, minY),
      "#15803d",
      0.85,
      [6, 3]
    );
    if (safeVec) safeGroup.appendChild(safeVec);
    safeGroup.visible = includeGuides;
    const creaseVec = makeVectorNode(
      "Crease & Fold Lines",
      buildLayerVectorPathData(dieline.entities, ["CREASE", "FOLD"], minX, minY),
      "#1d4ed8",
      1,
      [5, 4]
    );
    if (creaseVec) creaseGroup.appendChild(creaseVec);
    const cutVec = makeVectorNode(
      "Cut Lines",
      buildLayerVectorPathData(dieline.entities, ["CUT", "WRAP_CUT"], minX, minY),
      "#dc2626",
      1.25
    );
    if (cutVec) cutGroup.appendChild(cutVec);
    const placement = (_a = dieline.wrapPlacements.find((p2) => p2.targetId === wrapTarget)) != null ? _a : dieline.wrapPlacements[0];
    const anchorX = placement ? placement.centerX : dieline.bounds.minX + dieline.bounds.width / 2;
    const anchorY = placement ? placement.centerY : dieline.bounds.minY + dieline.bounds.height / 2;
    const sheetX = (anchorX - layout.sheetWidth / 2 - minX) * MM_TO_PX;
    const sheetY = (anchorY - layout.sheetHeight / 2 - minY) * MM_TO_PX;
    const sheetW = Math.max(4, layout.sheetWidth * MM_TO_PX);
    const sheetH = Math.max(4, layout.sheetHeight * MM_TO_PX);
    artGroup.x = sheetX;
    artGroup.y = sheetY;
    artGroup.resize(sheetW, sheetH);
    artGroup.clipsContent = true;
    const liveMask = createDielineMaskVector(
      layout.wrapOutline,
      layout.sheetWidth,
      layout.sheetHeight
    );
    liveMask.locked = true;
    artGroup.appendChild(liveMask);
    const bgRect = figma.createRectangle();
    bgRect.name = WRAP_BG_LAYER_NAME;
    bgRect.x = 0;
    bgRect.y = 0;
    bgRect.resize(sheetW, sheetH);
    bgRect.fills = [];
    bgRect.strokes = [];
    artGroup.appendChild(bgRect);
    for (const p2 of layout.panels) {
      const pf = figma.createFrame();
      pf.name = `${p2.label} [${p2.id}]`;
      pf.x = (p2.x + layout.sheetWidth / 2) * MM_TO_PX;
      pf.y = (p2.y + layout.sheetHeight / 2) * MM_TO_PX;
      pf.resize(Math.max(4, p2.w * MM_TO_PX), Math.max(4, p2.h * MM_TO_PX));
      pf.fills = [];
      pf.strokes = [{ type: "SOLID", color: hexToRgb("#1d4ed8"), opacity: 0.25 }];
      pf.strokeWeight = 0.75;
      pf.dashPattern = [3, 3];
      pf.clipsContent = false;
      pf.setPluginData(PLUGIN_KEY_PANEL_ID, p2.id);
      pf.setPluginData(
        PLUGIN_KEY_PANEL_META,
        JSON.stringify({
          id: p2.id,
          targetId: wrapTarget,
          label: p2.label,
          role: p2.role,
          x: p2.x,
          y: p2.y,
          w: p2.w,
          h: p2.h
        })
      );
      artGroup.appendChild(pf);
      const lbl = figma.createText();
      lbl.fontName = { family: "Inter", style: "Regular" };
      lbl.fontSize = Math.max(8, Math.min(11, Math.min(pf.width, pf.height) * 0.1));
      lbl.characters = `${p2.label} (${Math.round(p2.w)}\xD7${Math.round(p2.h)})`;
      lbl.fills = [{ type: "SOLID", color: hexToRgb("#1e40af"), opacity: 0.65 }];
      lbl.x = sheetX + pf.x + 6;
      lbl.y = sheetY + pf.y + 6;
      dimGroup.appendChild(lbl);
    }
    for (const sz of (_b = layout.shadowZones) != null ? _b : []) {
      if (sz.kind === "glue" && sz.rect) {
        const gr = figma.createRectangle();
        gr.name = sz.label;
        gr.x = (anchorX + sz.rect.x - minX) * MM_TO_PX;
        gr.y = (anchorY + sz.rect.y - minY) * MM_TO_PX;
        gr.resize(Math.max(2, sz.rect.w * MM_TO_PX), Math.max(2, sz.rect.h * MM_TO_PX));
        gr.fills = [{ type: "SOLID", color: hexToRgb("#304bb6"), opacity: 0.08 }];
        gr.strokes = [{ type: "SOLID", color: hexToRgb("#304bb6"), opacity: 0.35 }];
        gr.strokeWeight = 0.75;
        glueGroup.appendChild(gr);
      }
    }
    const note = figma.createText();
    note.fontName = { family: "Inter", style: "Medium" };
    note.fontSize = 10;
    note.fills = [{ type: "SOLID", color: hexToRgb("#334155") }];
    note.characters = [
      `CREASER \u2014 ${styleLabel(params.style).toUpperCase()}`,
      `L\xD7W\xD7H: ${params.length}\xD7${params.width}\xD7${params.height} ${params.unit} | Board: ${params.boardThickness} mm | Wrap: ${params.wrapThickness} mm`,
      `Artwork inside "Panel Artwork" is clipped automatically to the cut line. Bleeds, gradients, and textures export directly to 3D.`
    ].join("\n");
    note.x = 14;
    note.y = root.height - 52;
    notesGroup.appendChild(note);
    cutGroup.locked = true;
    creaseGroup.locked = true;
    bleedGroup.locked = true;
    safeGroup.locked = true;
    glueGroup.locked = true;
    dimGroup.locked = true;
    notesGroup.locked = true;
    const sig = computeStructureSignature(dieline.entities);
    root.setPluginData(PLUGIN_KEY_ROOT, "1");
    root.setPluginData(PLUGIN_KEY_PARAMS, JSON.stringify(params));
    root.setPluginData(PLUGIN_KEY_WRAP_TARGET, wrapTarget);
    root.setPluginData(PLUGIN_KEY_SIG, sig);
    root.setPluginData(PLUGIN_KEY_STRUCT_HASH, computeVectorCheckString(root));
    const vp = figma.viewport.center;
    root.x = vp.x - root.width / 2;
    root.y = vp.y - root.height / 2;
    figma.currentPage.appendChild(root);
    figma.currentPage.selection = [root];
    figma.viewport.scrollAndZoomIntoView([root]);
    postSelectionStatus();
    figma.notify(`Generated ${styleLabel(params.style)} dieline (${layout.panels.length} panels).`);
  }
  async function exportCreaserJson(format, mode = "download", targetAppUrl = DEFAULT_APP_URL) {
    var _a;
    const root = findActiveCreaserRoot();
    if (!root) {
      figma.ui.postMessage({ type: "error", message: "Select or generate a Creaser dieline frame first." });
      return;
    }
    const info = inspectRoot(root);
    if (!info.params) {
      figma.ui.postMessage({ type: "error", message: "Missing structural metadata on this Creaser frame." });
      return;
    }
    const dieline = generateRigidBoxDieline(info.params);
    const layout = getWrapTemplateLayout(info.params, info.wrapTarget);
    const artwork = [];
    const padMm = 18;
    const minX = dieline.bounds.minX - padMm;
    const minY = dieline.bounds.minY - padMm;
    const placement = (_a = dieline.wrapPlacements.find((p2) => p2.targetId === info.wrapTarget)) != null ? _a : dieline.wrapPlacements[0];
    const anchorX = placement ? placement.centerX : dieline.bounds.minX + dieline.bounds.width / 2;
    const anchorY = placement ? placement.centerY : dieline.bounds.minY + dieline.bounds.height / 2;
    const sheetX = (anchorX - layout.sheetWidth / 2 - minX) * MM_TO_PX;
    const sheetY = (anchorY - layout.sheetHeight / 2 - minY) * MM_TO_PX;
    const sheetW = Math.max(4, layout.sheetWidth * MM_TO_PX);
    const sheetH = Math.max(4, layout.sheetHeight * MM_TO_PX);
    const artGroup = root.findOne((n2) => n2.name === "Panel Artwork" && n2.type === "FRAME");
    const exportFrame = figma.createFrame();
    exportFrame.name = "__CreaserExportTemp__";
    exportFrame.resize(sheetW, sheetH);
    exportFrame.x = root.x + root.width + 200;
    exportFrame.y = root.y;
    exportFrame.fills = [];
    exportFrame.strokes = [];
    exportFrame.clipsContent = true;
    let hasExportContent = false;
    try {
      const clipMask = createDielineMaskVector(
        layout.wrapOutline,
        layout.sheetWidth,
        layout.sheetHeight,
        "__CreaserCutMask__"
      );
      exportFrame.appendChild(clipMask);
      const { rootAbsX, rootAbsY, sheetAbsRect } = getSheetTransformInfo(root, sheetX, sheetY, sheetW, sheetH);
      const externalLayers = findOverlappingExternalLayers(root, sheetAbsRect);
      const rootFills = getVisibleFills(root);
      const rootHasCustomStroke = Array.isArray(root.strokes) && root.strokes.some((s2) => s2.visible !== false && !(s2.type === "SOLID" && s2.color.r > 0.78 && s2.color.g > 0.82 && s2.color.b > 0.86));
      if (!isDefaultWhiteFills(rootFills) || rootHasCustomStroke) {
        const rootBg = figma.createRectangle();
        rootBg.x = -sheetX;
        rootBg.y = -sheetY;
        rootBg.resize(root.width, root.height);
        rootBg.fills = !isDefaultWhiteFills(rootFills) ? clonePaints(rootFills) : [];
        rootBg.strokes = [];
        applyContainerStyle(root, rootBg, rootHasCustomStroke);
        exportFrame.appendChild(rootBg);
        hasExportContent = true;
      }
      for (const extNode of externalLayers.behind) {
        const clone = extNode.clone();
        clone.locked = false;
        const et = extNode.absoluteTransform;
        clone.x = et[0][2] - rootAbsX - sheetX;
        clone.y = et[1][2] - rootAbsY - sheetY;
        exportFrame.appendChild(clone);
        hasExportContent = true;
      }
      if (artGroup && artGroup.type === "FRAME") {
        const artSubFrame = figma.createFrame();
        artSubFrame.name = "__CreaserArtLayer__";
        artSubFrame.x = artGroup.x - sheetX;
        artSubFrame.y = artGroup.y - sheetY;
        artSubFrame.resize(artGroup.width, artGroup.height);
        artSubFrame.clipsContent = false;
        const artFills = getVisibleFills(artGroup);
        artSubFrame.fills = artFills.length > 0 ? clonePaints(artFills) : [];
        artSubFrame.strokes = [];
        applyContainerStyle(artGroup, artSubFrame, true);
        let artHasContent = artFills.length > 0;
        if (Array.isArray(artSubFrame.strokes) && artSubFrame.strokes.length > 0) {
          artHasContent = true;
        }
        for (const child of artGroup.children) {
          if (!child.visible) continue;
          if (child.name === DIELINE_MASK_NAME) continue;
          if (child.type === "FRAME" && child.getPluginData(PLUGIN_KEY_PANEL_ID)) {
            const panelFills = getVisibleFills(child);
            const hasCustomStroke = Array.isArray(child.strokes) && child.strokes.length > 0 && !isDefaultPanelGuideStroke(child);
            const hasEffects = Array.isArray(child.effects) && child.effects.some((ef) => ef.visible !== false);
            if (child.children.length === 0 && panelFills.length === 0 && !hasCustomStroke && !hasEffects) {
              continue;
            }
            const clone2 = child.clone();
            clone2.locked = false;
            clone2.x = child.x;
            clone2.y = child.y;
            clone2.clipsContent = false;
            if (!hasCustomStroke) {
              clone2.strokes = [];
            }
            artSubFrame.appendChild(clone2);
            artHasContent = true;
            continue;
          }
          if (child.name === WRAP_BG_LAYER_NAME && getVisibleFills(child).length === 0) {
            continue;
          }
          const clone = child.clone();
          clone.locked = false;
          clone.x = child.x;
          clone.y = child.y;
          artSubFrame.appendChild(clone);
          artHasContent = true;
        }
        if (artHasContent) {
          exportFrame.appendChild(artSubFrame);
          hasExportContent = true;
        } else {
          artSubFrame.remove();
        }
      }
      for (const child of root.children) {
        if (!child.visible || RESERVED_GROUP_NAMES.has(child.name)) continue;
        if (child.name === DIELINE_MASK_NAME) continue;
        const clone = child.clone();
        clone.locked = false;
        clone.x = child.x - sheetX;
        clone.y = child.y - sheetY;
        exportFrame.appendChild(clone);
        hasExportContent = true;
      }
      for (const extNode of externalLayers.front) {
        const clone = extNode.clone();
        clone.locked = false;
        const et = extNode.absoluteTransform;
        clone.x = et[0][2] - rootAbsX - sheetX;
        clone.y = et[1][2] - rootAbsY - sheetY;
        exportFrame.appendChild(clone);
        hasExportContent = true;
      }
      if (hasExportContent) {
        let imageDataUrl = "";
        let isSvg = false;
        if (format === "SVG") {
          const svgStr = await exportFrame.exportAsync({
            format: "SVG_STRING",
            svgOutlineText: true,
            svgIdAttribute: false
          });
          imageDataUrl = `data:image/svg+xml;base64,${utf8ToBase64(svgStr)}`;
          isSvg = true;
        } else {
          const maxSide = Math.max(exportFrame.width, exportFrame.height, 1);
          const capTargets = mode === "handoff" ? [2400, 1700, 1280] : [2400];
          for (let i2 = 0; i2 < capTargets.length; i2++) {
            const cap = capTargets[i2];
            const scale2 = Math.max(0.5, Math.min(2, cap / maxSide));
            const pngBytes = await exportFrame.exportAsync({
              format: "PNG",
              constraint: { type: "SCALE", value: scale2 }
            });
            imageDataUrl = `data:image/png;base64,${bytesToBase64(pngBytes)}`;
            if (mode !== "handoff" || imageDataUrl.length < 39e5 || i2 === capTargets.length - 1) {
              break;
            }
          }
          isSvg = false;
        }
        artwork.push({
          id: `figma-sheet-${info.wrapTarget}`,
          panelId: "__sheet__",
          targetId: info.wrapTarget,
          label: `${styleLabel(info.params.style)} Wrap (Figma)`,
          x: 0,
          y: 0,
          width: Number(layout.sheetWidth.toFixed(3)),
          height: Number(layout.sheetHeight.toFixed(3)),
          rotation: 0,
          opacity: 1,
          imageDataUrl,
          isSvg
        });
      }
    } finally {
      exportFrame.remove();
    }
    const safeBase = `${info.params.style}-${info.params.length}x${info.params.width}x${info.params.height}`.toLowerCase();
    const doc = buildCreaserDocument({
      source: "figma-plugin",
      fileName: `${safeBase}.creaser.json`,
      params: info.params,
      wrapTarget: info.wrapTarget,
      layout,
      entities: dieline.entities,
      artwork,
      structureModified: info.structureModified,
      structureNotes: info.structureModified ? "Cut Lines or Crease Lines were edited manually in Figma. Review the fold structure in Creaser before production." : void 0
    });
    const json = JSON.stringify(doc);
    if (mode === "handoff") {
      const existing = readHandoffMeta(root);
      const reuse = existing && existing.appUrl === targetAppUrl ? existing : null;
      figma.ui.postMessage({
        type: "handoff-payload",
        appUrl: targetAppUrl,
        fileName: doc.fileName,
        json,
        id: reuse ? reuse.id : void 0,
        editToken: reuse ? reuse.editToken : void 0,
        artworkCount: artwork.length,
        structureModified: info.structureModified
      });
      return;
    }
    figma.ui.postMessage({
      type: "export-ready",
      fileName: doc.fileName,
      json: JSON.stringify(doc, null, 2),
      artworkCount: artwork.length,
      structureModified: info.structureModified
    });
  }
  figma.showUI(__html__, { width: 320, height: 640, title: "Creaser" });
  void (async () => {
    try {
      const storedUrl = await figma.clientStorage.getAsync(STORAGE_KEY_APP_URL);
      const valid = typeof storedUrl === "string" ? normalizeAppUrl(storedUrl) : null;
      if (valid) cachedAppUrl = valid;
      const storedTheme = await figma.clientStorage.getAsync(STORAGE_KEY_THEME);
      if (storedTheme === "dark" || storedTheme === "light") {
        cachedTheme = storedTheme;
      }
    } catch (e2) {
    }
    postSelectionStatus();
  })();
  figma.on("selectionchange", () => postSelectionStatus());
  figma.ui.onmessage = async (msg) => {
    try {
      if (msg.type === "set-theme" && (msg.theme === "light" || msg.theme === "dark")) {
        cachedTheme = msg.theme;
        await figma.clientStorage.setAsync(STORAGE_KEY_THEME, msg.theme).catch(() => {
        });
        return;
      }
      if (msg.type === "generate" && msg.params) {
        await generateDielineFrame(msg.params, msg.wrapTarget, msg.includeGuides !== false);
      } else if (msg.type === "refresh-status") {
        postSelectionStatus();
      } else if (msg.type === "focus-layer" && msg.layerName) {
        const root = findActiveCreaserRoot();
        if (!root) return;
        const target = root.findOne((n2) => n2.name === msg.layerName);
        if (target) {
          figma.currentPage.selection = [target];
          figma.viewport.scrollAndZoomIntoView([target]);
        }
      } else if (msg.type === "toggle-structure-lock") {
        const root = findActiveCreaserRoot();
        if (!root) return;
        const lock = Boolean(msg.locked);
        for (const name of ["Cut Lines", "Crease Lines", "Bleed", "Safe Area", "Glue Areas"]) {
          const node = root.findOne((n2) => n2.name === name && n2.type === "FRAME");
          if (node && node.type === "FRAME") node.locked = lock;
        }
        figma.notify(lock ? "Structural lines locked." : "Structural lines unlocked for editing.");
      } else if (msg.type === "export") {
        await exportCreaserJson(msg.format === "PNG" ? "PNG" : "SVG", "download", cachedAppUrl);
      } else if (msg.type === "handoff-prepare") {
        const cleanUrl = normalizeAppUrl(msg.appUrl || cachedAppUrl);
        if (!cleanUrl) {
          figma.ui.postMessage({
            type: "error",
            message: "Enter a valid https:// Creaser URL (or http://localhost:3000)."
          });
          return;
        }
        cachedAppUrl = cleanUrl;
        await figma.clientStorage.setAsync(STORAGE_KEY_APP_URL, cleanUrl).catch(() => {
        });
        await exportCreaserJson(msg.format === "PNG" ? "PNG" : "SVG", "handoff", cleanUrl);
      } else if (msg.type === "handoff-saved" && msg.id && msg.editToken && msg.appUrl) {
        const root = findActiveCreaserRoot();
        const cleanUrl = normalizeAppUrl(msg.appUrl);
        if (root && cleanUrl) {
          const meta = { id: msg.id, editToken: msg.editToken, appUrl: cleanUrl };
          root.setPluginData(PLUGIN_KEY_HANDOFF, JSON.stringify(meta));
        }
        const previewUrl = cleanUrl ? `${cleanUrl}/?import=${msg.id}` : "";
        if (previewUrl) {
          figma.openExternal(previewUrl);
        }
        figma.notify(msg.updated ? "Updated Creaser 3D preview link." : "Sent design to Creaser 3D preview.");
        postSelectionStatus();
      } else if (msg.type === "open-external" && msg.previewUrl) {
        const clean = normalizeAppUrl(msg.previewUrl);
        if (clean && msg.previewUrl.startsWith(clean)) {
          figma.openExternal(msg.previewUrl);
        }
      } else if (msg.type === "import-creaser" && msg.params) {
        await generateDielineFrame(msg.params, msg.wrapTarget);
        figma.ui.postMessage({
          type: "imported",
          params: __spreadValues(__spreadValues({}, DEFAULT_BOX_PARAMS), msg.params),
          wrapTarget: msg.wrapTarget
        });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unexpected plugin error.";
      figma.ui.postMessage({ type: "error", message });
      figma.notify(message, { error: true });
    }
  };
})();
/*! Bundled license information:

splaytree/dist/splaytree.js:
  (**
   * splaytree v3.2.4
   * Fast Splay tree for Node and browser
   *
   * @author Alexander Milevski <alex@milevski.co>
   * @license MIT
   * @preserve
   *)
*/

import { WrapElement, WrapSurfaceDesign } from '../types/dieline';
import { WrapUvPanel } from './wrapUvEngine';

export interface WrapFontOption {
  label: string;
  value: string;
  category: 'Modern Sans' | 'Luxury Serif' | 'Display' | 'Script' | 'Monospace' | 'Local Fonts';
  isLocal?: boolean;
}

export const CURATED_WRAP_FONTS: WrapFontOption[] = [
  // Modern Sans
  { label: 'Inter', value: "'Inter', sans-serif", category: 'Modern Sans' },
  { label: 'Plus Jakarta Sans', value: "'Plus Jakarta Sans', sans-serif", category: 'Modern Sans' },
  { label: 'IBM Plex Sans', value: "'IBM Plex Sans', sans-serif", category: 'Modern Sans' },
  { label: 'DM Sans', value: "'DM Sans', sans-serif", category: 'Modern Sans' },
  { label: 'Outfit', value: "'Outfit', sans-serif", category: 'Modern Sans' },
  { label: 'Montserrat', value: "'Montserrat', sans-serif", category: 'Modern Sans' },
  { label: 'Poppins', value: "'Poppins', sans-serif", category: 'Modern Sans' },
  { label: 'Manrope', value: "'Manrope', sans-serif", category: 'Modern Sans' },
  { label: 'Raleway', value: "'Raleway', sans-serif", category: 'Modern Sans' },
  { label: 'Syne', value: "'Syne', sans-serif", category: 'Modern Sans' },
  // Luxury Serif
  { label: 'Playfair Display', value: "'Playfair Display', serif", category: 'Luxury Serif' },
  { label: 'Cormorant Garamond', value: "'Cormorant Garamond', serif", category: 'Luxury Serif' },
  { label: 'DM Serif Display', value: "'DM Serif Display', serif", category: 'Luxury Serif' },
  { label: 'Fraunces', value: "'Fraunces', serif", category: 'Luxury Serif' },
  { label: 'Bodoni Moda', value: "'Bodoni Moda', serif", category: 'Luxury Serif' },
  { label: 'Cinzel', value: "'Cinzel', serif", category: 'Luxury Serif' },
  { label: 'Lora', value: "'Lora', serif", category: 'Luxury Serif' },
  { label: 'Merriweather', value: "'Merriweather', serif", category: 'Luxury Serif' },
  { label: 'Georgia', value: 'Georgia, serif', category: 'Luxury Serif' },
  // Display
  { label: 'Bebas Neue', value: "'Bebas Neue', sans-serif", category: 'Display' },
  { label: 'Oswald', value: "'Oswald', sans-serif", category: 'Display' },
  { label: 'Archivo Black', value: "'Archivo Black', sans-serif", category: 'Display' },
  { label: 'Space Grotesk', value: "'Space Grotesk', sans-serif", category: 'Display' },
  // Script
  { label: 'Great Vibes', value: "'Great Vibes', cursive", category: 'Script' },
  { label: 'Dancing Script', value: "'Dancing Script', cursive", category: 'Script' },
  { label: 'Pacifico', value: "'Pacifico', cursive", category: 'Script' },
  // Monospace
  { label: 'IBM Plex Mono', value: "'IBM Plex Mono', monospace", category: 'Monospace' },
  { label: 'JetBrains Mono', value: "'JetBrains Mono', monospace", category: 'Monospace' },
];

export async function loadLocalFontFile(file: File): Promise<WrapFontOption> {
  const rawName = file.name.replace(/\.(ttf|otf|woff2?|eot)$/i, '').replace(/[_-]+/g, ' ').trim();
  const safeFamily = rawName.replace(/[^a-zA-Z0-9\s-]/g, '').trim() || `LocalFont${Date.now()}`;
  const buffer = await file.arrayBuffer();
  const face = new FontFace(safeFamily, buffer);
  const loaded = await face.load();
  document.fonts.add(loaded);
  return {
    label: rawName || safeFamily,
    value: `'${safeFamily}', sans-serif`,
    category: 'Local Fonts',
    isLocal: true,
  };
}

export interface FigmaWrapTemplate {
  id: string;
  name: string;
  tag: string;
  previewBg: string;
  previewAccent: string;
  previewText: string;
  paperFinish: WrapSurfaceDesign['paperFinish'];
  build: (panel: WrapUvPanel, sheetW: number, sheetH: number) => WrapSurfaceDesign;
}

const uid = (p: string, i: number) => `tpl-${p}-${Date.now()}-${i}`;

export const FIGMA_WRAP_TEMPLATES: FigmaWrapTemplate[] = [
  {
    id: 'minimal-luxury',
    name: 'Minimal Luxury',
    tag: 'Editorial',
    previewBg: '#F6F2EA',
    previewAccent: '#8C6D46',
    previewText: '#1F1B16',
    paperFinish: 'linen',
    build: (p) => {
      const cx = p.x + p.w / 2;
      const cy = p.y + p.h / 2;
      const rot = p.uprightRotation ?? 0;
      const minSide = Math.min(p.w, p.h);
      const elements: WrapElement[] = [
        {
          id: uid('ml', 1),
          kind: 'rect',
          x: cx,
          y: cy,
          width: p.w * 0.86,
          height: p.h * 0.82,
          rotation: rot,
          opacity: 0.9,
          color: 'transparent',
          strokeColor: '#8C6D46',
          strokeWidth: 0.45,
          label: 'Hairline Frame',
        },
        {
          id: uid('ml', 2),
          kind: 'text',
          x: cx,
          y: cy - p.h * 0.08,
          width: p.w * 0.78,
          height: minSide * 0.2,
          rotation: rot,
          opacity: 1,
          color: '#1F1B16',
          text: 'MAISON AURA',
          fontFamily: "'Cinzel', serif",
          fontWeight: '600',
          fontSize: Math.max(4, minSide * 0.14),
          letterSpacing: 1.6,
          textAlign: 'center',
          label: 'Wordmark',
        },
        {
          id: uid('ml', 3),
          kind: 'line',
          x: cx,
          y: cy + p.h * 0.05,
          width: p.w * 0.26,
          height: 0.4,
          rotation: rot,
          opacity: 0.8,
          color: '#8C6D46',
          label: 'Accent Rule',
        },
        {
          id: uid('ml', 4),
          kind: 'text',
          x: cx,
          y: cy + p.h * 0.16,
          width: p.w * 0.7,
          height: minSide * 0.1,
          rotation: rot,
          opacity: 0.85,
          color: '#5D4D38',
          text: 'BOTANICAL EDITION · 50 ML',
          fontFamily: "'IBM Plex Mono', monospace",
          fontWeight: '400',
          fontSize: Math.max(2.2, minSide * 0.052),
          letterSpacing: 0.9,
          textAlign: 'center',
          label: 'Subtitle',
        },
      ];
      return { paperColor: '#F6F2EA', paperFinish: 'linen', elements };
    },
  },
  {
    id: 'swiss-grid',
    name: 'Swiss Grid',
    tag: 'Modernist',
    previewBg: '#F4F3EF',
    previewAccent: '#D9381E',
    previewText: '#111111',
    paperFinish: 'matte',
    build: (p) => {
      const cx = p.x + p.w / 2;
      const cy = p.y + p.h / 2;
      const rot = p.uprightRotation ?? 0;
      const minSide = Math.min(p.w, p.h);
      const elements: WrapElement[] = [
        {
          id: uid('sw', 1),
          kind: 'rect',
          x: cx,
          y: cy - p.h * 0.36,
          width: p.w * 0.9,
          height: p.h * 0.16,
          rotation: rot,
          opacity: 1,
          color: '#D9381E',
          label: 'Top Red Band',
        },
        {
          id: uid('sw', 2),
          kind: 'text',
          x: cx - p.w * 0.02,
          y: cy - p.h * 0.36,
          width: p.w * 0.8,
          height: minSide * 0.1,
          rotation: rot,
          opacity: 1,
          color: '#FFFFFF',
          text: 'OBJECT 01 / STUDIO SYSTEM',
          fontFamily: "'JetBrains Mono', monospace",
          fontWeight: '600',
          fontSize: Math.max(2.1, minSide * 0.05),
          letterSpacing: 0.6,
          textAlign: 'left',
          label: 'Index Bar',
        },
        {
          id: uid('sw', 3),
          kind: 'text',
          x: cx,
          y: cy + p.h * 0.01,
          width: p.w * 0.84,
          height: minSide * 0.25,
          rotation: rot,
          opacity: 1,
          color: '#111111',
          text: 'FORMA\nDESIGN',
          fontFamily: "'Space Grotesk', sans-serif",
          fontWeight: '700',
          fontSize: Math.max(4.5, minSide * 0.19),
          lineHeight: 0.96,
          letterSpacing: -0.2,
          textAlign: 'left',
          label: 'Headline',
        },
        {
          id: uid('sw', 4),
          kind: 'line',
          x: cx,
          y: cy + p.h * 0.26,
          width: p.w * 0.84,
          height: 0.6,
          rotation: rot,
          opacity: 1,
          color: '#111111',
          label: 'Grid Rule',
        },
        {
          id: uid('sw', 5),
          kind: 'text',
          x: cx,
          y: cy + p.h * 0.35,
          width: p.w * 0.84,
          height: minSide * 0.08,
          rotation: rot,
          opacity: 0.78,
          color: '#111111',
          text: 'ZÜRICH · EDITION 2025 · 100% RECYCLED',
          fontFamily: "'Inter', sans-serif",
          fontWeight: '600',
          fontSize: Math.max(2.0, minSide * 0.044),
          letterSpacing: 0.5,
          textAlign: 'left',
          label: 'Meta Line',
        },
      ];
      return { paperColor: '#F4F3EF', paperFinish: 'matte', elements };
    },
  },
  {
    id: 'kraft-apothecary',
    name: 'Kraft Apothecary',
    tag: 'Organic',
    previewBg: '#C4A076',
    previewAccent: '#F8F2E4',
    previewText: '#2A2118',
    paperFinish: 'kraft',
    build: (p) => {
      const cx = p.x + p.w / 2;
      const cy = p.y + p.h / 2;
      const rot = p.uprightRotation ?? 0;
      const minSide = Math.min(p.w, p.h);
      const elements: WrapElement[] = [
        {
          id: uid('ka', 1),
          kind: 'rect',
          x: cx,
          y: cy,
          width: p.w * 0.72,
          height: p.h * 0.68,
          rotation: rot,
          opacity: 0.98,
          color: '#F8F2E4',
          borderRadius: 2.5,
          strokeColor: '#2A2118',
          strokeWidth: 0.6,
          label: 'Label Card',
        },
        {
          id: uid('ka', 2),
          kind: 'text',
          x: cx,
          y: cy - p.h * 0.16,
          width: p.w * 0.6,
          height: minSide * 0.07,
          rotation: rot,
          opacity: 0.85,
          color: '#5D4D38',
          text: 'NO. 04 · SMALL BATCH',
          fontFamily: "'IBM Plex Mono', monospace",
          fontWeight: '500',
          fontSize: Math.max(2.0, minSide * 0.046),
          letterSpacing: 0.8,
          textAlign: 'center',
          label: 'Batch Code',
        },
        {
          id: uid('ka', 3),
          kind: 'text',
          x: cx,
          y: cy,
          width: p.w * 0.62,
          height: minSide * 0.18,
          rotation: rot,
          opacity: 1,
          color: '#2A2118',
          text: 'Cedar & Vetiver',
          fontFamily: "'Cormorant Garamond', serif",
          fontWeight: '700',
          fontSize: Math.max(4.0, minSide * 0.155),
          letterSpacing: 0.2,
          textAlign: 'center',
          label: 'Title',
        },
        {
          id: uid('ka', 4),
          kind: 'line',
          x: cx,
          y: cy + p.h * 0.13,
          width: p.w * 0.48,
          height: 0.4,
          rotation: rot,
          opacity: 0.6,
          color: '#2A2118',
          label: 'Divider',
        },
        {
          id: uid('ka', 5),
          kind: 'text',
          x: cx,
          y: cy + p.h * 0.22,
          width: p.w * 0.6,
          height: minSide * 0.08,
          rotation: rot,
          opacity: 0.85,
          color: '#2A2118',
          text: 'HAND-POURED SOY WAX · 240 G',
          fontFamily: "'IBM Plex Sans', sans-serif",
          fontWeight: '500',
          fontSize: Math.max(1.9, minSide * 0.042),
          letterSpacing: 0.6,
          textAlign: 'center',
          label: 'Details',
        },
      ];
      return { paperColor: '#C4A076', paperFinish: 'kraft', elements };
    },
  },
  {
    id: 'editorial-obsidian',
    name: 'Obsidian Gold',
    tag: 'Fragrance',
    previewBg: '#121210',
    previewAccent: '#D4AF37',
    previewText: '#F8F5EE',
    paperFinish: 'satin',
    build: (p) => {
      const cx = p.x + p.w / 2;
      const cy = p.y + p.h / 2;
      const rot = p.uprightRotation ?? 0;
      const minSide = Math.min(p.w, p.h);
      const elements: WrapElement[] = [
        {
          id: uid('og', 1),
          kind: 'rect',
          x: cx,
          y: cy,
          width: p.w * 0.88,
          height: p.h * 0.84,
          rotation: rot,
          opacity: 0.88,
          color: 'transparent',
          strokeColor: '#D4AF37',
          strokeWidth: 0.45,
          label: 'Outer Gold Rule',
        },
        {
          id: uid('og', 2),
          kind: 'ellipse',
          x: cx,
          y: cy - p.h * 0.18,
          width: minSide * 0.16,
          height: minSide * 0.16,
          rotation: rot,
          opacity: 1,
          color: 'transparent',
          strokeColor: '#D4AF37',
          strokeWidth: 0.55,
          label: 'Crest Ring',
        },
        {
          id: uid('og', 3),
          kind: 'text',
          x: cx,
          y: cy + p.h * 0.02,
          width: p.w * 0.78,
          height: minSide * 0.18,
          rotation: rot,
          opacity: 1,
          color: '#F8F5EE',
          text: 'NOIR VELVET',
          fontFamily: "'Playfair Display', serif",
          fontWeight: '600',
          fontSize: Math.max(4.0, minSide * 0.145),
          letterSpacing: 1.4,
          textAlign: 'center',
          label: 'Brand Name',
        },
        {
          id: uid('og', 4),
          kind: 'text',
          x: cx,
          y: cy + p.h * 0.19,
          width: p.w * 0.65,
          height: minSide * 0.09,
          rotation: rot,
          opacity: 0.9,
          color: '#D4AF37',
          text: 'EAU DE PARFUM · 100 ML',
          fontFamily: "'Montserrat', sans-serif",
          fontWeight: '600',
          fontSize: Math.max(2.0, minSide * 0.045),
          letterSpacing: 1.4,
          textAlign: 'center',
          label: 'Subline',
        },
      ];
      return { paperColor: '#121210', paperFinish: 'satin', elements };
    },
  },
  {
    id: 'bold-colorblock',
    name: 'Bold Colorblock',
    tag: 'Retail',
    previewBg: '#1D2939',
    previewAccent: '#E06D44',
    previewText: '#FFF8F0',
    paperFinish: 'matte',
    build: (p, sheetW) => {
      const cx = p.x + p.w / 2;
      const cy = p.y + p.h / 2;
      const rot = p.uprightRotation ?? 0;
      const minSide = Math.min(p.w, p.h);
      const elements: WrapElement[] = [
        {
          id: uid('bc', 1),
          kind: 'rect',
          x: cx,
          y: cy + p.h * 0.25,
          width: Math.max(p.w * 1.05, sheetW),
          height: p.h * 0.55,
          rotation: rot,
          opacity: 1,
          color: '#E06D44',
          label: 'Lower Color Block',
        },
        {
          id: uid('bc', 2),
          kind: 'text',
          x: cx,
          y: cy - p.h * 0.1,
          width: p.w * 0.85,
          height: minSide * 0.3,
          rotation: rot,
          opacity: 1,
          color: '#FFF8F0',
          text: 'PURE ROAST',
          fontFamily: "'Bebas Neue', sans-serif",
          fontWeight: '700',
          fontSize: Math.max(5.5, minSide * 0.26),
          letterSpacing: 1.2,
          textAlign: 'center',
          label: 'Display Title',
        },
        {
          id: uid('bc', 3),
          kind: 'text',
          x: cx,
          y: cy + p.h * 0.22,
          width: p.w * 0.72,
          height: minSide * 0.1,
          rotation: rot,
          opacity: 0.95,
          color: '#1D2939',
          text: 'SINGLE ORIGIN · WHOLE BEAN',
          fontFamily: "'DM Sans', sans-serif",
          fontWeight: '700',
          fontSize: Math.max(2.2, minSide * 0.056),
          letterSpacing: 1.0,
          textAlign: 'center',
          label: 'Origin Line',
        },
      ];
      return { paperColor: '#1D2939', paperFinish: 'matte', elements };
    },
  },
  {
    id: 'tech-hardware',
    name: 'Tech Hardware',
    tag: 'Minimal Tech',
    previewBg: '#1C1F24',
    previewAccent: '#38BDF8',
    previewText: '#F1F5F9',
    paperFinish: 'satin',
    build: (p) => {
      const cx = p.x + p.w / 2;
      const cy = p.y + p.h / 2;
      const rot = p.uprightRotation ?? 0;
      const minSide = Math.min(p.w, p.h);
      const elements: WrapElement[] = [
        {
          id: uid('th', 1),
          kind: 'text',
          x: cx,
          y: cy - p.h * 0.14,
          width: p.w * 0.82,
          height: minSide * 0.18,
          rotation: rot,
          opacity: 1,
          color: '#F1F5F9',
          text: 'KINETIC ONE',
          fontFamily: "'Syne', sans-serif",
          fontWeight: '700',
          fontSize: Math.max(4.0, minSide * 0.145),
          letterSpacing: 0.6,
          textAlign: 'left',
          label: 'Product Name',
        },
        {
          id: uid('th', 2),
          kind: 'line',
          x: cx,
          y: cy + p.h * 0.04,
          width: p.w * 0.82,
          height: 0.7,
          rotation: rot,
          opacity: 1,
          color: '#38BDF8',
          label: 'Signal Line',
        },
        {
          id: uid('th', 3),
          kind: 'rect',
          x: cx - p.w * 0.25,
          y: cy + p.h * 0.2,
          width: p.w * 0.32,
          height: minSide * 0.12,
          rotation: rot,
          opacity: 1,
          color: 'transparent',
          strokeColor: '#475569',
          strokeWidth: 0.45,
          borderRadius: 1.5,
          label: 'Spec Pill',
        },
        {
          id: uid('th', 4),
          kind: 'text',
          x: cx - p.w * 0.25,
          y: cy + p.h * 0.2,
          width: p.w * 0.3,
          height: minSide * 0.08,
          rotation: rot,
          opacity: 0.9,
          color: '#94A3B8',
          text: 'MK-II · USB-C',
          fontFamily: "'JetBrains Mono', monospace",
          fontWeight: '600',
          fontSize: Math.max(2.0, minSide * 0.046),
          textAlign: 'center',
          label: 'Model Badge',
        },
      ];
      return { paperColor: '#1C1F24', paperFinish: 'satin', elements };
    },
  },
  {
    id: 'artisan-bakery',
    name: 'Artisan Script',
    tag: 'Bakery / Gift',
    previewBg: '#FAF3E7',
    previewAccent: '#B85C38',
    previewText: '#3A261C',
    paperFinish: 'linen',
    build: (p) => {
      const cx = p.x + p.w / 2;
      const cy = p.y + p.h / 2;
      const rot = p.uprightRotation ?? 0;
      const minSide = Math.min(p.w, p.h);
      const elements: WrapElement[] = [
        {
          id: uid('ab', 1),
          kind: 'ellipse',
          x: cx,
          y: cy,
          width: minSide * 0.72,
          height: minSide * 0.72,
          rotation: rot,
          opacity: 0.16,
          color: '#B85C38',
          label: 'Warm Disc',
        },
        {
          id: uid('ab', 2),
          kind: 'text',
          x: cx,
          y: cy - p.h * 0.04,
          width: p.w * 0.78,
          height: minSide * 0.24,
          rotation: rot,
          opacity: 1,
          color: '#3A261C',
          text: 'Sweet Atelier',
          fontFamily: "'Great Vibes', cursive",
          fontWeight: '400',
          fontSize: Math.max(5.5, minSide * 0.22),
          textAlign: 'center',
          label: 'Script Logo',
        },
        {
          id: uid('ab', 3),
          kind: 'text',
          x: cx,
          y: cy + p.h * 0.19,
          width: p.w * 0.7,
          height: minSide * 0.08,
          rotation: rot,
          opacity: 0.85,
          color: '#B85C38',
          text: 'HANDCRAFTED CONFECTIONS',
          fontFamily: "'Outfit', sans-serif",
          fontWeight: '600',
          fontSize: Math.max(2.0, minSide * 0.045),
          letterSpacing: 1.0,
          textAlign: 'center',
          label: 'Tagline',
        },
      ];
      return { paperColor: '#FAF3E7', paperFinish: 'linen', elements };
    },
  },
  {
    id: 'modern-geo',
    name: 'Geometric Sand',
    tag: 'Cosmetics',
    previewBg: '#EFE7DA',
    previewAccent: '#6B7F62',
    previewText: '#252019',
    paperFinish: 'matte',
    build: (p) => {
      const cx = p.x + p.w / 2;
      const cy = p.y + p.h / 2;
      const rot = p.uprightRotation ?? 0;
      const minSide = Math.min(p.w, p.h);
      const elements: WrapElement[] = [
        {
          id: uid('mg', 1),
          kind: 'ellipse',
          x: cx + p.w * 0.24,
          y: cy - p.h * 0.16,
          width: minSide * 0.42,
          height: minSide * 0.42,
          rotation: rot,
          opacity: 0.88,
          color: '#6B7F62',
          label: 'Sage Circle',
        },
        {
          id: uid('mg', 2),
          kind: 'rect',
          x: cx - p.w * 0.22,
          y: cy + p.h * 0.22,
          width: p.w * 0.36,
          height: minSide * 0.14,
          rotation: rot,
          opacity: 0.85,
          color: '#C79B6E',
          borderRadius: minSide * 0.07,
          label: 'Pill Accent',
        },
        {
          id: uid('mg', 3),
          kind: 'text',
          x: cx,
          y: cy - p.h * 0.02,
          width: p.w * 0.78,
          height: minSide * 0.2,
          rotation: rot,
          opacity: 1,
          color: '#252019',
          text: 'solstice',
          fontFamily: "'Fraunces', serif",
          fontWeight: '600',
          fontSize: Math.max(4.5, minSide * 0.18),
          letterSpacing: 0.3,
          textAlign: 'left',
          label: 'Wordmark',
        },
      ];
      return { paperColor: '#EFE7DA', paperFinish: 'matte', elements };
    },
  },
];

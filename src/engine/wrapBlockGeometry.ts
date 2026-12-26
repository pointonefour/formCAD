import { WrapContentBlock, WrapElement } from '../types/dieline';

export interface ComputedBlockLine {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  opacity: number;
  strokeWidth: number;
}

export interface ComputedBlockText {
  text: string;
  x: number;
  y: number;
  fontSize: number;
  fontFamily: string;
  fontWeight: '400' | '600' | '700';
  align: 'left' | 'right';
  letterSpacing?: number;
  opacity?: number;
}

export interface ComputedContentBlockGeometry {
  lines: ComputedBlockLine[];
  texts: ComputedBlockText[];
  textColor: string;
}

function wrapTextToWidth(text: string, maxCharsPerLine: number): string[] {
  const limit = Math.max(12, Math.floor(maxCharsPerLine));
  const paragraphs = (text || '').split('\n');
  const out: string[] = [];

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      out.push('');
      continue;
    }
    const words = trimmed.split(/\s+/);
    let line = '';
    for (const word of words) {
      if (!line) {
        line = word;
      } else if (line.length + 1 + word.length <= limit) {
        line += ' ' + word;
      } else {
        out.push(line);
        line = word;
      }
    }
    if (line) out.push(line);
  }
  return out;
}

/**
 * Computes normalized element-local coordinates (centered at 0,0 within [-w/2..w/2, -h/2..h/2])
 * for Ingredient Tables, Direction of Use containers, and About containers so SVG, Canvas2D, SVG export,
 * and PDF export stay geometrically identical.
 */
export function computeContentBlockGeometry(el: WrapElement): ComputedContentBlockGeometry | null {
  const block: WrapContentBlock | undefined = el.contentBlock;
  if (!block) return null;

  const w = Math.max(12, el.width);
  const h = Math.max(10, el.height);
  const padX = Math.max(2.2, Math.min(5.5, w * 0.08));
  const padY = Math.max(2.2, Math.min(5.0, h * 0.09));
  const innerW = Math.max(8, w - padX * 2);
  const leftX = -w / 2 + padX;
  const rightX = w / 2 - padX;
  const topY = -h / 2 + padY;
  const botY = h / 2 - padY;

  const fontFamily = block.fontFamily ?? "'Plus Jakarta Sans', sans-serif";
  const bodySize = Math.max(1.5, Math.min(7, block.fontSize ?? Math.min(3.0, Math.max(1.9, w * 0.044))));
  const headingSize = Math.max(bodySize * 1.08, Math.min(8.5, bodySize * 1.24));
  const textColor = block.textColor || '#252019';

  const lines: ComputedBlockLine[] = [];
  const texts: ComputedBlockText[] = [];

  const headingY = topY + headingSize * 0.52;
  texts.push({
    text: (block.heading || '').toUpperCase(),
    x: leftX,
    y: headingY,
    fontSize: headingSize,
    fontFamily,
    fontWeight: '700',
    align: 'left',
    letterSpacing: Math.max(0.15, headingSize * 0.14),
    opacity: 0.96,
  });

  const dividerY = headingY + headingSize * 0.85;
  lines.push({
    x1: leftX,
    y1: dividerY,
    x2: rightX,
    y2: dividerY,
    opacity: 0.42,
    strokeWidth: Math.max(0.22, Math.min(0.45, bodySize * 0.1)),
  });

  const contentStartY = dividerY + bodySize * 0.95;

  if (block.kind === 'ingredients') {
    const rows = block.rows ?? [];
    const availH = Math.max(2, botY - contentStartY);
    const step = rows.length > 0 ? Math.min(bodySize * 1.9, availH / rows.length) : bodySize * 1.6;
    const effBody = Math.min(bodySize, Math.max(1.4, step * 0.58));

    rows.forEach((row, idx) => {
      const cy = contentStartY + idx * step + effBody * 0.35;
      if (cy > botY + 0.3) return;
      texts.push({
        text: row.name,
        x: leftX,
        y: cy,
        fontSize: effBody,
        fontFamily,
        fontWeight: '400',
        align: 'left',
        opacity: 0.92,
      });
      if (row.amount) {
        texts.push({
          text: row.amount,
          x: rightX,
          y: cy,
          fontSize: effBody,
          fontFamily: "'IBM Plex Mono', monospace",
          fontWeight: '600',
          align: 'right',
          opacity: 0.85,
        });
      }
      if (idx < rows.length - 1) {
        const ruleY = contentStartY + (idx + 1) * step - step * 0.12;
        if (ruleY < botY) {
          lines.push({
            x1: leftX,
            y1: ruleY,
            x2: rightX,
            y2: ruleY,
            opacity: 0.18,
            strokeWidth: 0.18,
          });
        }
      }
    });
  } else {
    const avgCharW = bodySize * 0.52;
    const maxChars = innerW / Math.max(0.8, avgCharW);
    const wrapped = wrapTextToWidth(block.bodyText ?? '', maxChars);
    const lineH = bodySize * 1.38;
    wrapped.forEach((lineStr, idx) => {
      const cy = contentStartY + idx * lineH + bodySize * 0.32;
      if (cy > botY + 0.4) return;
      if (!lineStr) return;
      texts.push({
        text: lineStr,
        x: leftX,
        y: cy,
        fontSize: bodySize,
        fontFamily,
        fontWeight: '400',
        align: 'left',
        opacity: 0.9,
      });
    });
  }

  return { lines, texts, textColor };
}

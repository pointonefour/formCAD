import QRCode from 'qrcode';
import JsBarcode from 'jsbarcode';
import { WrapCodeMeta } from '../types/dieline';

export interface GeneratedCodeSvgResult {
  dataUrl: string;
  aspect: number;
  effectivePayload: string;
  warning?: string;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildQrSvg(meta: WrapCodeMeta): GeneratedCodeSvgResult {
  const payload = meta.payload.trim() || 'https://formacad.app';
  const qr = QRCode.create(payload, { errorCorrectionLevel: 'M' });
  const size = qr.modules.size;
  const margin = 2;
  const total = size + margin * 2;
  const fg = meta.fgColor || '#0F172A';
  const bg = meta.bgColor;

  let pathD = '';
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (qr.modules.get(r, c)) {
        pathD += `M${c + margin},${r + margin}h1v1h-1z`;
      }
    }
  }

  const bgRect =
    bg && bg !== 'transparent'
      ? `<rect x="0" y="0" width="${total}" height="${total}" fill="${escapeXml(bg)}" />`
      : '';

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="240" height="240" shape-rendering="crispEdges">${bgRect}<path d="${pathD}" fill="${escapeXml(
    fg
  )}" /></svg>`;

  return {
    dataUrl: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
    aspect: 1,
    effectivePayload: payload,
  };
}

function normalizeBarcodePayload(
  raw: string,
  format: WrapCodeMeta['format']
): { value: string; format: NonNullable<WrapCodeMeta['format']>; warning?: string } {
  const fmt = format ?? 'CODE128';
  const trimmed = raw.trim() || 'FORMACAD-01';
  if (fmt === 'EAN13') {
    const digits = trimmed.replace(/\D/g, '');
    if (digits.length === 12 || digits.length === 13) {
      return { value: digits, format: 'EAN13' };
    }
    const padded = (digits || '890123456789').padEnd(12, '0').slice(0, 12);
    return {
      value: padded,
      format: 'EAN13',
      warning: 'EAN-13 expects 12–13 digits; padded numeric sequence.',
    };
  }
  if (fmt === 'UPC') {
    const digits = trimmed.replace(/\D/g, '');
    if (digits.length === 11 || digits.length === 12) {
      return { value: digits, format: 'UPC' };
    }
    const padded = (digits || '01234567890').padEnd(11, '0').slice(0, 11);
    return {
      value: padded,
      format: 'UPC',
      warning: 'UPC expects 11–12 digits; padded numeric sequence.',
    };
  }
  if (fmt === 'CODE39') {
    const cleaned = trimmed.toUpperCase().replace(/[^0-9A-Z\- .$/+%]/g, '');
    return {
      value: cleaned || 'FORMACAD',
      format: 'CODE39',
    };
  }
  return { value: trimmed, format: 'CODE128' };
}

function buildBarcodeSvg(meta: WrapCodeMeta): GeneratedCodeSvgResult {
  const { value, format, warning } = normalizeBarcodePayload(meta.payload, meta.format);
  const svgEl = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svgEl.setAttribute('xmlns', 'http://www.w3.org/2000/svg');

  const fg = meta.fgColor || '#0F172A';
  const bg = meta.bgColor && meta.bgColor !== 'transparent' ? meta.bgColor : '#FFFFFF';

  try {
    JsBarcode(svgEl, value, {
      format,
      lineColor: fg,
      background: bg,
      width: 2,
      height: 64,
      margin: 8,
      displayValue: true,
      font: 'JetBrains Mono, monospace',
      fontSize: 13,
      fontOptions: '600',
      textMargin: 4,
    });
  } catch {
    JsBarcode(svgEl, value || 'FORMACAD-01', {
      format: 'CODE128',
      lineColor: fg,
      background: bg,
      width: 2,
      height: 64,
      margin: 8,
      displayValue: true,
      font: 'JetBrains Mono, monospace',
      fontSize: 13,
    });
  }

  const wAttr = parseFloat(svgEl.getAttribute('width') || '220');
  const hAttr = parseFloat(svgEl.getAttribute('height') || '96');
  const aspect = Math.max(0.5, wAttr / Math.max(1, hAttr));

  if (!svgEl.getAttribute('viewBox')) {
    svgEl.setAttribute('viewBox', `0 0 ${wAttr} ${hAttr}`);
  }

  const serialized = new XMLSerializer().serializeToString(svgEl);
  return {
    dataUrl: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(serialized)}`,
    aspect,
    effectivePayload: value,
    warning,
  };
}

export function generateWrapCodeSvg(meta: WrapCodeMeta): GeneratedCodeSvgResult {
  if (meta.kind === 'barcode') {
    return buildBarcodeSvg(meta);
  }
  return buildQrSvg(meta);
}

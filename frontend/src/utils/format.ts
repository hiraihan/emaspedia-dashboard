export function formatIDR(value: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Math.round(value));
}

export function formatNumberID(value: number): string {
  return new Intl.NumberFormat('id-ID').format(Math.round(value));
}

export function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}m ${s.toString().padStart(2, '0')}d`;
}

export function stripPurityPercent(label: string): string {
  return String(label ?? '')
    .replace(/\(\s*(?:kadar\s*)?\d+(?:[.,]\d+)?\s*%\s*\)/gi, ' ')
    .replace(/\bkadar\s+\d+(?:[.,]\d+)?\s*%/gi, ' ')
    .replace(/\d+(?:[.,]\d+)?\s*%/g, ' ')
    .replace(/([·•–—/|]|(?<=\s)-(?=\s))(?:\s*(?:[·•–—/|]|(?<=\s)-(?=\s)))+/g, '$1')
    .replace(/^[\s·•\-–—/|]+|[\s·•\-–—/|]+$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

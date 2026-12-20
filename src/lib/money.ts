/**
 * Exact fixed-precision currency helpers using integer paise (BigInt).
 * Prevents binary floating-point rounding drift during aggregation (SRS §2.3, §4.2).
 */

export const MAX_AMOUNT_PAISE = 10_000_000_00n; // ₹10,000,000.00 (FR-06)

const AMOUNT_PATTERN = /^(?:\d+|\d*\.\d{1,2})$/;

export function parseAmountToPaise(input: string | number): bigint | null {
  const raw = typeof input === 'number' ? input.toFixed(2) : input;
  if (typeof raw !== 'string') return null;

  // Strip commas and surrounding whitespace only; reject currency symbols or stray chars
  const cleaned = raw.trim().replaceAll(',', '');
  if (!cleaned) return null;
  if (cleaned.startsWith('-') || cleaned.startsWith('+')) return null;
  if (!AMOUNT_PATTERN.test(cleaned)) return null;

  const [wholePart = '0', fracPart = ''] = cleaned.split('.');
  const paddedFrac = fracPart.padEnd(2, '0');
  try {
    return BigInt(wholePart) * 100n + BigInt(paddedFrac);
  } catch {
    return null;
  }
}

export function paiseToDecimalString(paise: bigint): string {
  const negative = paise < 0n;
  const abs = negative ? -paise : paise;
  const whole = abs / 100n;
  const frac = (abs % 100n).toString().padStart(2, '0');
  return `${negative ? '-' : ''}${whole.toString()}.${frac}`;
}

export function decimalStringToPaise(decimal: string | null | undefined): bigint {
  if (!decimal) return 0n;
  const parsed = parseAmountToPaise(decimal);
  return parsed ?? 0n;
}

export function sumPaise(values: Iterable<bigint>): bigint {
  let total = 0n;
  for (const v of values) {
    total += v;
  }
  return total;
}

/**
 * Formats integer paise into Indian numbering system (e.g., ₹1,23,456.78).
 */
export function formatINRFromPaise(paise: bigint, options: { hideDecimalsIfZero?: boolean } = {}): string {
  const negative = paise < 0n;
  const abs = negative ? -paise : paise;
  const whole = (abs / 100n).toString();
  const frac = (abs % 100n).toString().padStart(2, '0');

  let grouped = whole;
  if (whole.length > 3) {
    const lastThree = whole.slice(-3);
    const rest = whole.slice(0, -3);
    const groupedRest = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',');
    grouped = `${groupedRest},${lastThree}`;
  }

  const decimalSuffix = options.hideDecimalsIfZero && frac === '00' ? '' : `.${frac}`;
  return `${negative ? '-' : ''}₹${grouped}${decimalSuffix}`;
}

export function formatINR(decimal: string | null | undefined, options: { hideDecimalsIfZero?: boolean } = {}): string {
  return formatINRFromPaise(decimalStringToPaise(decimal), options);
}

/**
 * Converts paise to a numeric value solely for charting display (never for ledger totals).
 */
export function paiseToChartNumber(paise: bigint): number {
  return Number(paise) / 100;
}

export function averagePaise(total: bigint, count: number): bigint {
  if (count <= 0) return 0n;
  return (total + BigInt(count) / 2n) / BigInt(count);
}

/**
 * Strips commas and non-numeric characters while keeping at most one decimal point
 * and up to 2 decimal digits. Always returns a clean numeric string safe for state & APIs.
 * Examples:
 *   "3,400"     -> "3400"
 *   "16,999.50" -> "16999.50"
 *   "0034"      -> "34"
 *   "0.5"       -> "0.5"
 */
export function sanitizePriceInput(raw: string): string {
  if (!raw) return '';

  // Remove everything except digits and dots
  const cleaned = raw.replace(/[^\d.]/g, '');
  if (!cleaned) return '';

  const firstDotIndex = cleaned.indexOf('.');
  let intPart = firstDotIndex === -1 ? cleaned : cleaned.slice(0, firstDotIndex);
  const decPart =
    firstDotIndex === -1
      ? null
      : cleaned.slice(firstDotIndex + 1).replace(/\./g, '').slice(0, 2);

  // Strip unnecessary leading zeros on the integer part while keeping single "0"
  if (intPart.length > 1) {
    intPart = intPart.replace(/^0+/, '') || '0';
  } else if (intPart === '' && decPart !== null) {
    intPart = '0';
  }

  return decPart === null ? intPart : `${intPart}.${decPart}`;
}

/**
 * Formats a raw numeric price string/number with thousand-separator commas for display.
 * Preserves an in-progress trailing decimal point or decimal digits while typing.
 * Examples:
 *   "3400"     -> "3,400"
 *   "16999"    -> "16,999"
 *   "12999."   -> "12,999."
 *   "12999.50" -> "12,999.50"
 *   ""         -> ""
 */
export function formatPriceWithCommas(raw: string | number | null | undefined): string {
  if (raw === null || raw === undefined || raw === '') return '';
  const sanitized = sanitizePriceInput(String(raw));
  if (!sanitized) return '';

  const dotIndex = sanitized.indexOf('.');
  const intPart = dotIndex === -1 ? sanitized : sanitized.slice(0, dotIndex);
  const decPart = dotIndex === -1 ? null : sanitized.slice(dotIndex + 1);

  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return decPart === null ? formattedInt : `${formattedInt}.${decPart}`;
}


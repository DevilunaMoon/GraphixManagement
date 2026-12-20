/**
 * IMEI validation and helper utilities
 */

/**
 * Validates whether a string is a valid 15-digit IMEI.
 * Standard IMEI consists of exactly 15 numerical digits.
 */
export function validateImeiFormat(imei: string): { valid: boolean; error?: string; cleanImei: string } {
  if (!imei || !String(imei).trim()) {
    return { valid: false, error: 'Device Unique ID / IMEI is required.', cleanImei: '' };
  }

  const raw = String(imei).trim();

  // 1. Check if it matches Unique Device ID format (e.g., IP11PM-TAG-A01, SAM-S24-A01)
  if (/^[A-Za-z0-9]+(-[A-Za-z0-9]+)+$/.test(raw)) {
    return { valid: true, cleanImei: raw.toUpperCase() };
  }

  // 2. Check if it's a numeric 15-digit IMEI (standard cellular IMEI)
  const numericOnly = raw.replace(/[-\s]/g, '');
  if (/^\d{14,16}$/.test(numericOnly)) {
    return { valid: true, cleanImei: numericOnly };
  }

  // 3. General serial / alphanumeric unique identifier (at least 6 characters)
  if (/^[A-Za-z0-9-_]{6,32}$/.test(raw)) {
    return { valid: true, cleanImei: raw.toUpperCase() };
  }

  return { 
    valid: false, 
    error: 'Device ID must be a valid Unique ID (e.g. IP11PM-TAG-A01) or a 15-digit IMEI number.', 
    cleanImei: raw 
  };
}

/**
 * Checks Luhn checksum (MOD 10) for extra validity.
 */
export function checkLuhnChecksum(imei: string): boolean {
  if (!/^\d{15}$/.test(imei)) return false;
  let sum = 0;
  for (let i = 0; i < 15; i++) {
    let digit = parseInt(imei.charAt(i), 10);
    if (i % 2 !== 0) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
  }
  return sum % 10 === 0;
}

/**
 * Checks if a device or product name is an iPhone / Apple phone unit.
 */
export function isIPhoneProduct(item: any): boolean {
  if (!item) return false;
  const name = typeof item === 'string' ? item : (item.name || item.deviceName || '');
  const cat = typeof item === 'object' ? (item.category?.name || item.category || '') : '';
  const lowerName = String(name).toLowerCase();
  const lowerCat = String(cat).toLowerCase();
  return (
    lowerName.includes('iphone') || 
    lowerName.includes('apple') || 
    lowerCat.includes('iphone') || 
    lowerCat.includes('apple')
  );
}

/**
 * Returns true if the product is an accessory (exempt from mandatory IMEI/Color per-unit enforcement).
 * Phones, smartphones, tablets, and mobile devices return false (IMEI & Color strictly required).
 */
export function isAccessoryProduct(
  categoryName?: string | null,
  deviceType?: string | null,
  productName?: string | null
): boolean {
  const combined = `${categoryName || ''} ${deviceType || ''} ${productName || ''}`.toLowerCase();
  if (!combined.trim()) return false;
  return /\b(accessor|charger|cable|cord|case|cover|tempered|protector|earphone|earbud|headset|headphone|airpod|powerbank|power bank|adapter|adaptor|speaker|soundbar|tv|television|audio|wearable|strap|band|stand|holder|dock|stylus|pencil|keyboard|mouse|sleeve|pouch|film|glass)\b/i.test(
    combined
  );
}

export interface UnitValidationResult {
  valid: boolean;
  error?: string;
  invalidFields: string[];
}

/**
 * Strictly validates that every physical phone/device unit has a valid 14-16 digit IMEI
 * (unique within the submission) and a non-empty Color.
 */
export function validateRequiredPhoneUnits(
  variants: Array<{
    name?: string;
    storage?: string;
    color?: string;
    unitDetails?: Array<{ imei?: string; color?: string }>;
  }>,
  getCount: (variant: any) => number
): UnitValidationResult {
  const invalidFields: string[] = [];
  const seenImeis = new Map<string, string>();
  const missingImeiUnits: string[] = [];
  const invalidImeiUnits: string[] = [];
  const duplicateImeiUnits: string[] = [];
  const missingColorUnits: string[] = [];

  variants.forEach((v, vIdx) => {
    const count = Math.max(0, getCount(v) || 0);
    const label = v.name?.trim() || v.storage?.trim() || `Variant #${vIdx + 1}`;
    for (let uIdx = 0; uIdx < count; uIdx++) {
      const detail = v.unitDetails?.[uIdx] || {};
      const rawImei = String(detail.imei || '').trim();
      const numericImei = rawImei.replace(/[-\s]/g, '');
      const rawColor = String(detail.color ?? v.color ?? '').trim();
      const unitLabel = `${label} (Unit #${uIdx + 1})`;

      if (!rawImei) {
        invalidFields.push(`imei-${vIdx}-${uIdx}`);
        missingImeiUnits.push(unitLabel);
      } else if (!/^\d{14,16}$/.test(numericImei)) {
        invalidFields.push(`imei-${vIdx}-${uIdx}`);
        invalidImeiUnits.push(unitLabel);
      } else if (seenImeis.has(numericImei)) {
        invalidFields.push(`imei-${vIdx}-${uIdx}`);
        duplicateImeiUnits.push(`${unitLabel} duplicates ${seenImeis.get(numericImei)}`);
      } else {
        seenImeis.set(numericImei, unitLabel);
      }

      if (!rawColor) {
        invalidFields.push(`color-${vIdx}-${uIdx}`);
        missingColorUnits.push(unitLabel);
      }
    }
  });

  if (invalidFields.length === 0) {
    return { valid: true, invalidFields: [] };
  }

  const parts: string[] = [];
  if (missingImeiUnits.length > 0) {
    parts.push(`Missing IMEI on: ${missingImeiUnits.slice(0, 3).join(', ')}${missingImeiUnits.length > 3 ? ` (+${missingImeiUnits.length - 3} more)` : ''}`);
  }
  if (invalidImeiUnits.length > 0) {
    parts.push(`Invalid IMEI (must be 14–16 digits) on: ${invalidImeiUnits.slice(0, 3).join(', ')}${invalidImeiUnits.length > 3 ? ` (+${invalidImeiUnits.length - 3} more)` : ''}`);
  }
  if (duplicateImeiUnits.length > 0) {
    parts.push(`Duplicate IMEI: ${duplicateImeiUnits[0]}`);
  }
  if (missingColorUnits.length > 0) {
    parts.push(`Missing Color on: ${missingColorUnits.slice(0, 3).join(', ')}${missingColorUnits.length > 3 ? ` (+${missingColorUnits.length - 3} more)` : ''}`);
  }

  return {
    valid: false,
    error: `Cannot save product — required IMEI and Color fields must be filled for every unit. ${parts.join(' • ')}.`,
    invalidFields
  };
}

export interface RamStorageOption {
  value: string;
  label: string;
}

export const RAM_PRESET_OPTIONS: RamStorageOption[] = [
  { value: '', label: 'None' },
  { value: '3 GB', label: '3 GB' },
  { value: '4 GB', label: '4 GB' },
  { value: '6 GB', label: '6 GB' },
  { value: '8 GB', label: '8 GB' },
  { value: '12 GB', label: '12 GB' },
  { value: '16 GB', label: '16 GB' },
  { value: '24 GB', label: '24 GB' },
];

export const STORAGE_PRESET_OPTIONS: RamStorageOption[] = [
  { value: '32 GB', label: '32 GB' },
  { value: '64 GB', label: '64 GB' },
  { value: '128 GB', label: '128 GB' },
  { value: '256 GB', label: '256 GB' },
  { value: '512 GB', label: '512 GB' },
  { value: '1 TB', label: '1 TB' },
  { value: 'Standard', label: 'Standard' },
];

function normalizeRamPreset(raw?: string | null): string {
  const clean = String(raw || '').trim();
  if (!clean) return '';
  const lower = clean.toLowerCase();
  if (lower === 'none' || lower === 'n/a' || lower === 'na' || lower === '-' || lower === '—') {
    return '';
  }
  const match = clean.match(/^(\d+)\s*GB$/i);
  if (match && match[1]) {
    return `${parseInt(match[1], 10)} GB`;
  }
  return clean;
}

function normalizeStoragePreset(raw?: string | null): string {
  const clean = String(raw || '').trim();
  if (!clean) return 'Standard';
  if (clean.toLowerCase() === 'standard' || clean.toLowerCase() === 'std') {
    return 'Standard';
  }
  const match = clean.match(/^(\d+)\s*(GB|TB)$/i);
  if (match && match[1] && match[2]) {
    return `${parseInt(match[1], 10)} ${match[2].toUpperCase()}`;
  }
  return clean;
}

function toCompactUnit(val: string): string {
  return val.replace(/\s+/g, '').toUpperCase();
}

export function getStorageCapacityGb(storage?: string | null): number {
  const clean = String(storage || '').trim();
  const match = clean.match(/(\d+(?:\.\d+)?)\s*(TB|GB)/i);
  if (!match || !match[1] || !match[2]) return 0;
  const num = parseFloat(match[1]);
  return match[2].toUpperCase() === 'TB' ? num * 1024 : num;
}

export function getRamCapacityGb(ram?: string | null): number {
  const clean = normalizeRamPreset(ram);
  if (!clean) return 0;
  const match = clean.match(/(\d+(?:\.\d+)?)/);
  return match && match[1] ? parseFloat(match[1]) : 0;
}

/**
 * Formats an optional RAM + Storage pair into a clean canonical label.
 * - With RAM:    ("4 GB", "128 GB") -> "4GB / 128GB"
 * - Without RAM: ("", "128 GB")     -> "128 GB"
 */
export function formatRamStorageLabel(ram?: string | null, storage?: string | null): string {
  const normRam = normalizeRamPreset(ram);
  const normStorage = normalizeStoragePreset(storage);
  if (!normRam) {
    return normStorage;
  }
  if (normStorage.toLowerCase() === 'standard') {
    return `${toCompactUnit(normRam)} / Standard`;
  }
  return `${toCompactUnit(normRam)} / ${toCompactUnit(normStorage)}`;
}

/**
 * Parses a saved variation name into { ram, storage }.
 * Supports both new "4GB / 128GB" labels and legacy "128 GB" / "128GB" / "Standard" labels.
 */
export function parseRamStorageLabel(rawName?: string | null): { ram: string; storage: string } {
  const clean = String(rawName || '').trim();
  if (!clean) return { ram: '', storage: 'Standard' };

  const comboMatch = clean.match(/^(\d+\s*GB)\s*[/+]\s*(\d+\s*(?:GB|TB)|Standard)$/i);
  if (comboMatch && comboMatch[1] && comboMatch[2]) {
    return {
      ram: normalizeRamPreset(comboMatch[1]),
      storage: normalizeStoragePreset(comboMatch[2]),
    };
  }

  return {
    ram: '',
    storage: normalizeStoragePreset(clean),
  };
}

/**
 * Ensures a legacy non-preset value still appears inside the locked dropdown options list.
 */
export function ensureOptionExists<T extends RamStorageOption>(
  options: T[],
  currentVal?: string | null
): T[] {
  const clean = String(currentVal || '').trim();
  if (!clean) return options;
  if (options.some((opt) => opt.value.toLowerCase() === clean.toLowerCase())) {
    return options;
  }
  return [{ value: clean, label: clean } as T, ...options];
}

/**
 * Returns the next unused (ram, storage) preset combo for "+ Add Unit".
 */
export function getNextUnusedRamStorage(
  existing: Array<{ ram?: string | null; storage?: string | null; name?: string | null }>
): { ram: string; storage: string; name: string } {
  const used = new Set(
    existing.map((item) => {
      const parsed =
        item.storage !== undefined && item.ram !== undefined
          ? { ram: normalizeRamPreset(item.ram), storage: normalizeStoragePreset(item.storage || item.name) }
          : parseRamStorageLabel(item.name || item.storage);
      return formatRamStorageLabel(parsed.ram, parsed.storage).toLowerCase();
    })
  );

  // First try unused storage presets with no RAM (starting from 512 GB, 1 TB, then smaller)
  const preferredStorages = ['512 GB', '1 TB', '32 GB', '64 GB', '128 GB', '256 GB', 'Standard'];
  for (const st of preferredStorages) {
    const label = formatRamStorageLabel('', st);
    if (!used.has(label.toLowerCase())) {
      return { ram: '', storage: st, name: label };
    }
  }

  // Otherwise suggest an unused (RAM, Storage) combination
  const ramValues = ['4 GB', '6 GB', '8 GB', '12 GB', '16 GB', '3 GB', '24 GB'];
  const storageValues = ['128 GB', '256 GB', '512 GB', '64 GB', '1 TB', '32 GB'];
  for (const st of storageValues) {
    for (const r of ramValues) {
      const label = formatRamStorageLabel(r, st);
      if (!used.has(label.toLowerCase())) {
        return { ram: r, storage: st, name: label };
      }
    }
  }

  return { ram: '', storage: '512 GB', name: '512 GB' };
}

/**
 * Sorts variation names by Storage capacity ascending, then RAM ascending (None first).
 */
export function compareRamStorage(aName?: string | null, bName?: string | null): number {
  const a = parseRamStorageLabel(aName);
  const b = parseRamStorageLabel(bName);
  const storageDiff = getStorageCapacityGb(a.storage) - getStorageCapacityGb(b.storage);
  if (storageDiff !== 0) return storageDiff;
  const ramDiff = getRamCapacityGb(a.ram) - getRamCapacityGb(b.ram);
  if (ramDiff !== 0) return ramDiff;
  return String(aName || '').localeCompare(String(bName || ''));
}

/**
 * Finds duplicate canonical RAM + Storage labels in a variant list.
 */
export function findDuplicateRamStorageLabels(
  variants: Array<{ ram?: string | null; storage?: string | null; name?: string | null }>
): string[] {
  const seen = new Set<string>();
  const duplicates = new Set<string>();

  for (const v of variants) {
    const label =
      v.storage !== undefined && v.ram !== undefined
        ? formatRamStorageLabel(v.ram, v.storage)
        : formatRamStorageLabel(parseRamStorageLabel(v.name).ram, parseRamStorageLabel(v.name).storage);
    const key = label.toLowerCase();
    if (seen.has(key)) {
      duplicates.add(label);
    } else {
      seen.add(key);
    }
  }

  return Array.from(duplicates);
}

/**
 * Returns true for non-storage retail categories (Speaker, TV, Accessories, etc.)
 * where RAM, GB Storage, and per-unit IMEI fields should stay hidden.
 */
export function isNonStorageDeviceType(deviceType?: string | null): boolean {
  const clean = String(deviceType || '').trim().toLowerCase();
  if (!clean) return false;
  return (
    clean === 'speaker' ||
    clean === 'speakers' ||
    clean === 'tv' ||
    clean === 'television' ||
    clean === 'accessories' ||
    clean === 'accessory' ||
    clean === 'phone accessories' ||
    clean === 'audio' ||
    clean === 'wearables' ||
    clean === 'audio & wearables'
  );
}

/**
 * Finds duplicate option names (e.g. two "Black" or two "Standard" rows) for non-storage products.
 */
export function findDuplicateOptionNames(
  variants: Array<{ name?: string | null }>
): string[] {
  const seen = new Set<string>();
  const duplicates = new Set<string>();

  for (const v of variants) {
    const label = String(v.name || '').trim() || 'Standard';
    const key = label.toLowerCase();
    if (seen.has(key)) {
      duplicates.add(label);
    } else {
      seen.add(key);
    }
  }

  return Array.from(duplicates);
}


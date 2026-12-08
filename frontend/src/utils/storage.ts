import { SAMPLE_EQUIPMENT } from '../data/sampleEquipment';
import { Equipment } from '../types/equipment';
import { EQUIPMENT_CATEGORIES, EQUIPMENT_STATUSES } from './validation';

export const STORAGE_KEY = 'pitronix_equipment_records_v1';
export const SEEDED_KEY = 'pitronix_equipment_seeded_v1';

export interface StorageLoadResult {
  records: Equipment[];
  error: string | null;
}

export interface StorageSaveResult {
  ok: boolean;
  error: string | null;
}

function isValidEquipmentRecord(item: unknown): item is Equipment {
  if (!item || typeof item !== 'object') return false;
  const candidate = item as Record<string, unknown>;
  return (
    typeof candidate.id === 'string' &&
    candidate.id.trim().length > 0 &&
    typeof candidate.name === 'string' &&
    typeof candidate.serialNumber === 'string' &&
    typeof candidate.category === 'string' &&
    EQUIPMENT_CATEGORIES.includes(candidate.category as Equipment['category']) &&
    typeof candidate.status === 'string' &&
    EQUIPMENT_STATUSES.includes(candidate.status as Equipment['status']) &&
    typeof candidate.location === 'string' &&
    typeof candidate.createdAt === 'string'
  );
}

/**
 * Generate a unique readable Equipment ID, using crypto.randomUUID when available.
 */
export function generateEquipmentId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `EQ-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  }
  return `EQ-${Date.now().toString(36).toUpperCase()}-${Math.random()
    .toString(36)
    .slice(2, 6)
    .toUpperCase()}`;
}

export function loadEquipmentFromStorage(): StorageLoadResult {
  try {
    const storage = window.localStorage;
    const isSeeded = storage.getItem(SEEDED_KEY) === 'true';

    if (!isSeeded) {
      const initialRecords = SAMPLE_EQUIPMENT.map((item) => ({ ...item }));
      const saveResult = saveEquipmentToStorage(initialRecords);
      try {
        storage.setItem(SEEDED_KEY, 'true');
      } catch {
        // Handled via saveResult error or fallback warning below
      }
      return {
        records: initialRecords,
        error: saveResult.error,
      };
    }

    const raw = storage.getItem(STORAGE_KEY);
    if (raw === null) {
      return { records: [], error: null };
    }

    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return {
        records: [],
        error:
          'Stored equipment data was invalid and could not be loaded. Saving a new record will reset storage.',
      };
    }

    const validRecords = parsed.filter(isValidEquipmentRecord);
    if (validRecords.length !== parsed.length) {
      return {
        records: validRecords,
        error:
          'Some saved equipment entries were corrupted and skipped while loading from browser storage.',
      };
    }

    return { records: validRecords, error: null };
  } catch {
    return {
      records: SAMPLE_EQUIPMENT.map((item) => ({ ...item })),
      error:
        'Could not read from browser localStorage (storage may be blocked or corrupted). Loaded sample records in memory; changes may not persist after refresh.',
    };
  }
}

export function saveEquipmentToStorage(
  records: Equipment[]
): StorageSaveResult {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
    return { ok: true, error: null };
  } catch {
    return {
      ok: false,
      error:
        'Could not save changes to browser localStorage (storage may be full or disabled). Changes remain visible in this session but will not persist after refresh.',
    };
  }
}

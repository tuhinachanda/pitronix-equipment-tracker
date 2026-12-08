import {
  Equipment,
  EquipmentCategory,
  EquipmentFieldErrors,
  EquipmentFormValues,
  EquipmentStatus,
} from '../types/equipment';

export const EQUIPMENT_CATEGORIES: EquipmentCategory[] = [
  'Electrical',
  'Mechanical',
  'Other',
];

export const EQUIPMENT_STATUSES: EquipmentStatus[] = [
  'Active',
  'Under Maintenance',
  'Inactive',
];

export const MAX_NAME_LENGTH = 100;

/**
 * Normalize serial numbers for case-insensitive uniqueness comparison.
 * Rule: Serial numbers preserve their display casing, but duplicates are
 * rejected regardless of letter case (e.g., "sn-el-1001" == "SN-EL-1001").
 */
export function normalizeSerialNumber(serialNumber: string): string {
  return serialNumber.trim().toLowerCase();
}

export function validateEquipmentForm(
  values: EquipmentFormValues,
  existingRecords: Equipment[],
  editingId?: string
): EquipmentFieldErrors {
  const errors: EquipmentFieldErrors = {};

  const trimmedName = values.name.trim();
  if (!trimmedName) {
    errors.name = 'Equipment name is required.';
  } else if (trimmedName.length > MAX_NAME_LENGTH) {
    errors.name = `Equipment name must be ${MAX_NAME_LENGTH} characters or fewer (currently ${trimmedName.length}).`;
  }

  const trimmedSerial = values.serialNumber.trim();
  if (!trimmedSerial) {
    errors.serialNumber = 'Serial number is required.';
  } else {
    const normalizedInput = normalizeSerialNumber(trimmedSerial);
    const duplicate = existingRecords.find(
      (record) =>
        record.id !== editingId &&
        normalizeSerialNumber(record.serialNumber) === normalizedInput
    );
    if (duplicate) {
      errors.serialNumber = `Serial number "${trimmedSerial}" is already in use by "${duplicate.name}" (checked case-insensitively).`;
    }
  }

  if (!EQUIPMENT_CATEGORIES.includes(values.category)) {
    errors.category = 'Please choose a valid category.';
  }

  if (!EQUIPMENT_STATUSES.includes(values.status)) {
    errors.status = 'Please choose a valid status.';
  }

  const trimmedLocation = values.location.trim();
  if (!trimmedLocation) {
    errors.location = 'Location is required.';
  }

  return errors;
}

export function hasValidationErrors(errors: EquipmentFieldErrors): boolean {
  return Object.values(errors).some(Boolean);
}

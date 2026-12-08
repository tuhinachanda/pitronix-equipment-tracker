const VALID_CATEGORIES = ['Electrical', 'Mechanical', 'Other'];
const VALID_STATUSES = ['Active', 'Under Maintenance', 'Inactive'];
const MAX_NAME_LENGTH = 100;
const MUTABLE_FIELDS = ['name', 'serial_number', 'category', 'status', 'location'];

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function validateStringField(value, fieldName, options = {}) {
  if (typeof value !== 'string') {
    return { error: `${fieldName} must be a string` };
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return { error: `${fieldName} is required and cannot be empty` };
  }
  if (options.maxLength && trimmed.length > options.maxLength) {
    return {
      error: `${fieldName} must be at most ${options.maxLength} characters`,
    };
  }
  return { value: trimmed };
}

function validateEnumField(value, allowedValues, fieldName) {
  if (typeof value !== 'string' || !allowedValues.includes(value)) {
    return {
      error: `${fieldName} must be one of: ${allowedValues.join(', ')}`,
    };
  }
  return { value };
}

/**
 * Validate payload for POST /equipment.
 * @param {unknown} body
 * @returns {{ errors: string[], data: Record<string, string> | null }}
 */
function validateCreateEquipment(body) {
  if (!isPlainObject(body)) {
    return { errors: ['Request body must be a JSON object'], data: null };
  }

  const errors = [];
  const data = {};

  const nameRes = validateStringField(body.name, 'name', {
    maxLength: MAX_NAME_LENGTH,
  });
  if (nameRes.error) errors.push(nameRes.error);
  else data.name = nameRes.value;

  const serialRes = validateStringField(body.serial_number, 'serial_number');
  if (serialRes.error) errors.push(serialRes.error);
  else data.serial_number = serialRes.value;

  const categoryRes = validateEnumField(
    body.category,
    VALID_CATEGORIES,
    'category'
  );
  if (categoryRes.error) errors.push(categoryRes.error);
  else data.category = categoryRes.value;

  const statusRes = validateEnumField(body.status, VALID_STATUSES, 'status');
  if (statusRes.error) errors.push(statusRes.error);
  else data.status = statusRes.value;

  const locationRes = validateStringField(body.location, 'location');
  if (locationRes.error) errors.push(locationRes.error);
  else data.location = locationRes.value;

  return { errors, data: errors.length === 0 ? data : null };
}

/**
 * Validate partial payload for PATCH /equipment/:id.
 * `id` and `created_at` are intentionally ignored so they remain immutable.
 * @param {unknown} body
 * @returns {{ errors: string[], data: Record<string, string> | null }}
 */
function validateUpdateEquipment(body) {
  if (!isPlainObject(body)) {
    return { errors: ['Request body must be a JSON object'], data: null };
  }

  const errors = [];
  const data = {};

  const hasField = (field) =>
    Object.prototype.hasOwnProperty.call(body, field) &&
    body[field] !== undefined;

  if (hasField('name')) {
    const res = validateStringField(body.name, 'name', {
      maxLength: MAX_NAME_LENGTH,
    });
    if (res.error) errors.push(res.error);
    else data.name = res.value;
  }

  if (hasField('serial_number')) {
    const res = validateStringField(body.serial_number, 'serial_number');
    if (res.error) errors.push(res.error);
    else data.serial_number = res.value;
  }

  if (hasField('category')) {
    const res = validateEnumField(body.category, VALID_CATEGORIES, 'category');
    if (res.error) errors.push(res.error);
    else data.category = res.value;
  }

  if (hasField('status')) {
    const res = validateEnumField(body.status, VALID_STATUSES, 'status');
    if (res.error) errors.push(res.error);
    else data.status = res.value;
  }

  if (hasField('location')) {
    const res = validateStringField(body.location, 'location');
    if (res.error) errors.push(res.error);
    else data.location = res.value;
  }

  const hasAnyMutableField = MUTABLE_FIELDS.some((field) => hasField(field));
  if (!hasAnyMutableField) {
    errors.push(
      `At least one updatable field (${MUTABLE_FIELDS.join(', ')}) must be provided`
    );
  }

  return { errors, data: errors.length === 0 ? data : null };
}

module.exports = {
  VALID_CATEGORIES,
  VALID_STATUSES,
  MAX_NAME_LENGTH,
  validateCreateEquipment,
  validateUpdateEquipment,
};

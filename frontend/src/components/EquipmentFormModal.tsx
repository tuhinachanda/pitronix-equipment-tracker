import React, { useEffect, useRef, useState } from 'react';
import {
  Equipment,
  EquipmentFieldErrors,
  EquipmentFormValues,
} from '../types/equipment';
import {
  EQUIPMENT_CATEGORIES,
  EQUIPMENT_STATUSES,
  MAX_NAME_LENGTH,
  hasValidationErrors,
  validateEquipmentForm,
} from '../utils/validation';
import { formatEquipmentDate } from '../utils/formatters';
import { AlertIcon, CloseIcon } from './Icons';

interface EquipmentFormModalProps {
  isOpen: boolean;
  editingItem: Equipment | null;
  existingRecords: Equipment[];
  onClose: () => void;
  onSubmit: (values: EquipmentFormValues) => void;
}

const DEFAULT_FORM_VALUES: EquipmentFormValues = {
  name: '',
  serialNumber: '',
  category: 'Electrical',
  status: 'Active',
  location: '',
};

export const EquipmentFormModal: React.FC<EquipmentFormModalProps> = ({
  isOpen,
  editingItem,
  existingRecords,
  onClose,
  onSubmit,
}) => {
  const [values, setValues] = useState<EquipmentFormValues>(DEFAULT_FORM_VALUES);
  const [errors, setErrors] = useState<EquipmentFieldErrors>({});
  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    if (editingItem) {
      setValues({
        name: editingItem.name,
        serialNumber: editingItem.serialNumber,
        category: editingItem.category,
        status: editingItem.status,
        location: editingItem.location,
      });
    } else {
      setValues(DEFAULT_FORM_VALUES);
    }
    setErrors({});

    const timer = window.setTimeout(() => {
      nameInputRef.current?.focus();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [isOpen, editingItem]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isEditing = Boolean(editingItem);
  const modalTitle = isEditing ? 'Edit Equipment' : 'Add Equipment';

  const handleFieldChange = <K extends keyof EquipmentFormValues>(
    field: K,
    value: EquipmentFormValues[K]
  ) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validationErrors = validateEquipmentForm(
      values,
      existingRecords,
      editingItem?.id
    );
    if (hasValidationErrors(validationErrors)) {
      setErrors(validationErrors);
      return;
    }

    onSubmit({
      name: values.name.trim(),
      serialNumber: values.serialNumber.trim(),
      category: values.category,
      status: values.status,
      location: values.location.trim(),
    });
  };

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="modal-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="equipment-modal-title"
      >
        <div className="modal-header">
          <h2 id="equipment-modal-title">{modalTitle}</h2>
          <button
            type="button"
            className="btn-icon"
            onClick={onClose}
            aria-label="Close modal"
          >
            <CloseIcon className="icon" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="modal-form">
          {isEditing && editingItem ? (
            <div className="immutable-meta-grid">
              <div className="meta-readonly">
                <span className="meta-label">Equipment ID (Immutable)</span>
                <code className="meta-value">{editingItem.id}</code>
              </div>
              <div className="meta-readonly">
                <span className="meta-label">Created Date (Unchanged)</span>
                <span className="meta-value">
                  {formatEquipmentDate(editingItem.createdAt)}
                </span>
              </div>
            </div>
          ) : (
            <p className="helper-banner">
              Equipment ID and Created Date are generated automatically when you
              save.
            </p>
          )}

          <div className="form-field">
            <div className="label-row">
              <label htmlFor="eq-name">
                Name <span className="required-mark">*</span>
              </label>
              <span
                className={`char-counter ${
                  values.name.trim().length > MAX_NAME_LENGTH ? 'over-limit' : ''
                }`}
              >
                {values.name.trim().length}/{MAX_NAME_LENGTH}
              </span>
            </div>
            <input
              ref={nameInputRef}
              id="eq-name"
              name="name"
              type="text"
              value={values.name}
              onChange={(e) => handleFieldChange('name', e.target.value)}
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? 'eq-name-error' : undefined}
              placeholder="e.g., Rigol DS1054Z Oscilloscope"
              required
            />
            {errors.name && (
              <p id="eq-name-error" className="field-error" role="alert">
                <AlertIcon className="error-icon" />
                <span>{errors.name}</span>
              </p>
            )}
          </div>

          <div className="form-field">
            <label htmlFor="eq-serial">
              Serial Number <span className="required-mark">*</span>
            </label>
            <input
              id="eq-serial"
              name="serialNumber"
              type="text"
              value={values.serialNumber}
              onChange={(e) => handleFieldChange('serialNumber', e.target.value)}
              aria-invalid={Boolean(errors.serialNumber)}
              aria-describedby={
                errors.serialNumber
                  ? 'eq-serial-error eq-serial-hint'
                  : 'eq-serial-hint'
              }
              placeholder="e.g., SN-EL-1001"
              required
            />
            <p id="eq-serial-hint" className="field-hint">
              Must be unique across all records (checked case-insensitively).
            </p>
            {errors.serialNumber && (
              <p id="eq-serial-error" className="field-error" role="alert">
                <AlertIcon className="error-icon" />
                <span>{errors.serialNumber}</span>
              </p>
            )}
          </div>

          <div className="form-row-two">
            <div className="form-field">
              <label htmlFor="eq-category">
                Category <span className="required-mark">*</span>
              </label>
              <select
                id="eq-category"
                name="category"
                value={values.category}
                onChange={(e) =>
                  handleFieldChange(
                    'category',
                    e.target.value as EquipmentFormValues['category']
                  )
                }
                aria-invalid={Boolean(errors.category)}
                aria-describedby={
                  errors.category ? 'eq-category-error' : undefined
                }
              >
                {EQUIPMENT_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
              {errors.category && (
                <p id="eq-category-error" className="field-error" role="alert">
                  <AlertIcon className="error-icon" />
                  <span>{errors.category}</span>
                </p>
              )}
            </div>

            <div className="form-field">
              <label htmlFor="eq-status">
                Status <span className="required-mark">*</span>
              </label>
              <select
                id="eq-status"
                name="status"
                value={values.status}
                onChange={(e) =>
                  handleFieldChange(
                    'status',
                    e.target.value as EquipmentFormValues['status']
                  )
                }
                aria-invalid={Boolean(errors.status)}
                aria-describedby={errors.status ? 'eq-status-error' : undefined}
              >
                {EQUIPMENT_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
              {errors.status && (
                <p id="eq-status-error" className="field-error" role="alert">
                  <AlertIcon className="error-icon" />
                  <span>{errors.status}</span>
                </p>
              )}
            </div>
          </div>

          <div className="form-field">
            <label htmlFor="eq-location">
              Location <span className="required-mark">*</span>
            </label>
            <input
              id="eq-location"
              name="location"
              type="text"
              value={values.location}
              onChange={(e) => handleFieldChange('location', e.target.value)}
              aria-invalid={Boolean(errors.location)}
              aria-describedby={
                errors.location ? 'eq-location-error' : undefined
              }
              placeholder="e.g., Lab A - Bench 2"
              required
            />
            {errors.location && (
              <p id="eq-location-error" className="field-error" role="alert">
                <AlertIcon className="error-icon" />
                <span>{errors.location}</span>
              </p>
            )}
          </div>

          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              {isEditing ? 'Save Changes' : 'Add Equipment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

import React from 'react';
import { Equipment } from '../types/equipment';
import { formatEquipmentDate } from '../utils/formatters';
import { CategoryBadge } from './CategoryBadge';
import { EditIcon, MapPinIcon, SortArrowsIcon, TrashIcon } from './Icons';
import { StatusBadge } from './StatusBadge';

interface EquipmentTableProps {
  records: Equipment[];
  onEdit: (item: Equipment) => void;
  onRequestDelete: (item: Equipment) => void;
}

export const EquipmentTable: React.FC<EquipmentTableProps> = ({
  records,
  onEdit,
  onRequestDelete,
}) => {
  return (
    <div className="table-card">
      <table className="equipment-table">
        <thead>
          <tr>
            <th scope="col">
              <span className="th-inner">
                <span>Equipment ID</span>
                <SortArrowsIcon className="th-sort-icon" />
              </span>
            </th>
            <th scope="col">
              <span className="th-inner">
                <span>Name</span>
                <SortArrowsIcon className="th-sort-icon" />
              </span>
            </th>
            <th scope="col">
              <span className="th-inner">
                <span>Serial Number</span>
                <SortArrowsIcon className="th-sort-icon" />
              </span>
            </th>
            <th scope="col">
              <span className="th-inner">
                <span>Category</span>
                <SortArrowsIcon className="th-sort-icon" />
              </span>
            </th>
            <th scope="col">
              <span className="th-inner">
                <span>Status</span>
                <SortArrowsIcon className="th-sort-icon" />
              </span>
            </th>
            <th scope="col">
              <span className="th-inner">
                <span>Location</span>
              </span>
            </th>
            <th scope="col">
              <span className="th-inner">
                <span>Created Date</span>
                <SortArrowsIcon className="th-sort-icon" />
              </span>
            </th>
            <th scope="col" className="actions-col">
              Actions
            </th>
          </tr>
        </thead>
        <tbody>
          {records.map((item) => (
            <tr key={item.id}>
              <td data-label="Equipment ID">
                <code className="mono-pill mono-pill-id">{item.id}</code>
              </td>
              <td data-label="Name" className="name-cell">
                {item.name}
              </td>
              <td data-label="Serial Number">
                <code className="mono-pill mono-pill-serial">
                  {item.serialNumber}
                </code>
              </td>
              <td data-label="Category">
                <CategoryBadge category={item.category} />
              </td>
              <td data-label="Status">
                <StatusBadge status={item.status} />
              </td>
              <td data-label="Location">
                <span className="location-cell">
                  <MapPinIcon className="location-pin-icon" />
                  <span>{item.location}</span>
                </span>
              </td>
              <td data-label="Created Date" className="date-cell">
                {formatEquipmentDate(item.createdAt)}
              </td>
              <td data-label="Actions" className="actions-cell">
                <div className="row-actions">
                  <button
                    type="button"
                    className="btn btn-sm btn-secondary btn-row-edit"
                    onClick={() => onEdit(item)}
                    aria-label={`Edit ${item.name}`}
                  >
                    <EditIcon className="btn-icon-svg" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-danger-outline btn-row-delete"
                    onClick={() => onRequestDelete(item)}
                    aria-label={`Delete ${item.name}`}
                  >
                    <TrashIcon className="btn-icon-svg" />
                    <span>Delete</span>
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

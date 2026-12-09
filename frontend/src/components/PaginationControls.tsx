import React from 'react';
import { ChevronLeftIcon, ChevronRightIcon } from './Icons';

interface PaginationControlsProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (page: number) => void;
}

export const PaginationControls: React.FC<PaginationControlsProps> = ({
  currentPage,
  totalPages,
  totalItems,
  pageSize,
  onPageChange,
}) => {
  const startItem = (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(currentPage * pageSize, totalItems);

  return (
    <nav className="pagination-bar" aria-label="Equipment pagination">
      <div className="pagination-summary">
        Showing{' '}
        <strong>
          {startItem}–{endItem}
        </strong>{' '}
        of <strong>{totalItems}</strong>
      </div>

      <div className="pagination-controls">
        <button
          type="button"
          className="btn btn-sm btn-secondary pagination-btn"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage <= 1}
        >
          <ChevronLeftIcon className="btn-icon-svg" />
          <span>Previous</span>
        </button>

        <span className="pagination-indicator" aria-live="polite">
          Page <strong>{currentPage}</strong> of <strong>{totalPages}</strong>
        </span>

        <button
          type="button"
          className="btn btn-sm btn-secondary pagination-btn"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage >= totalPages}
        >
          <span>Next</span>
          <ChevronRightIcon className="btn-icon-svg" />
        </button>
      </div>
    </nav>
  );
};

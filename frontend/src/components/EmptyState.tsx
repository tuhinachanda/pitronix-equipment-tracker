import React from 'react';
import { CategoryFilter, StatusFilter } from '../types/equipment';
import { EmptyBoxIcon, PlusIcon, SearchIcon } from './Icons';

interface EmptyStateProps {
  variant: 'empty-inventory' | 'no-results';
  searchQuery: string;
  statusFilter: StatusFilter;
  categoryFilter: CategoryFilter;
  onAddEquipment: () => void;
  onClearFilters: () => void;
  onRestoreSamples?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  variant,
  searchQuery,
  statusFilter,
  categoryFilter,
  onAddEquipment,
  onClearFilters,
  onRestoreSamples,
}) => {
  if (variant === 'empty-inventory') {
    return (
      <section className="empty-state" aria-label="Empty equipment inventory">
        <div className="empty-icon-wrap">
          <EmptyBoxIcon className="empty-icon" />
        </div>
        <h2>No equipment tracked yet</h2>
        <p>
          Your equipment inventory is currently empty. Add your first piece of
          equipment to start tracking serial numbers, status, and locations.
        </p>
        <div className="empty-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={onAddEquipment}
          >
            <PlusIcon className="btn-icon-svg" />
            <span>Add First Equipment</span>
          </button>
          {onRestoreSamples && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onRestoreSamples}
            >
              Load Sample Records
            </button>
          )}
        </div>
      </section>
    );
  }

  return (
    <section className="empty-state" aria-label="No matching equipment">
      <div className="empty-icon-wrap">
        <SearchIcon className="empty-icon" />
      </div>
      <h2>No matching equipment found</h2>
      <p>
        No records match
        {searchQuery.trim() ? (
          <>
            {' '}
            search <strong>&ldquo;{searchQuery.trim()}&rdquo;</strong>
          </>
        ) : null}
        {searchQuery.trim() && statusFilter !== 'All' ? ' and' : ''}
        {statusFilter !== 'All' ? (
          <>
            {' '}
            status <strong>{statusFilter}</strong>
          </>
        ) : null}
        {(searchQuery.trim() || statusFilter !== 'All') &&
        categoryFilter !== 'All'
          ? ' in'
          : ''}
        {categoryFilter !== 'All' ? (
          <>
            {' '}
            category <strong>{categoryFilter}</strong>
          </>
        ) : null}
        . Try adjusting your search term or resetting active filters.
      </p>
      <div className="empty-actions">
        <button
          type="button"
          className="btn btn-secondary"
          onClick={onClearFilters}
        >
          Reset Search &amp; Filters
        </button>
      </div>
    </section>
  );
};

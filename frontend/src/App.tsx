import React, { useEffect, useMemo, useRef, useState } from 'react';
import { DeleteConfirmModal } from './components/DeleteConfirmModal';
import { EmptyState } from './components/EmptyState';
import { EquipmentFormModal } from './components/EquipmentFormModal';
import { EquipmentTable } from './components/EquipmentTable';
import { PaginationControls } from './components/PaginationControls';
import {
  ActivityIcon,
  AlertIcon,
  CheckCircleIcon,
  CloseIcon,
  CpuIcon,
  LayersIcon,
  MoonIcon,
  PlusIcon,
  SearchIcon,
  TagIcon,
  WrenchIcon,
} from './components/Icons';
import { SAMPLE_EQUIPMENT } from './data/sampleEquipment';
import {
  CategoryFilter,
  Equipment,
  EquipmentFormValues,
  FeedbackBanner,
  StatusFilter,
} from './types/equipment';
import {
  SEEDED_KEY,
  generateEquipmentId,
  loadEquipmentFromStorage,
  saveEquipmentToStorage,
} from './utils/storage';
import {
  EQUIPMENT_CATEGORIES,
  EQUIPMENT_STATUSES,
} from './utils/validation';

export const ITEMS_PER_PAGE = 4;

export function App() {
  const initialLoadRef = useRef<ReturnType<
    typeof loadEquipmentFromStorage
  > | null>(null);
  if (!initialLoadRef.current) {
    initialLoadRef.current = loadEquipmentFromStorage();
  }

  const [records, setRecords] = useState<Equipment[]>(
    () => initialLoadRef.current!.records
  );
  const [banner, setBanner] = useState<FeedbackBanner | null>(() =>
    initialLoadRef.current!.error
      ? {
          id: Date.now(),
          type: 'error',
          message: initialLoadRef.current!.error,
        }
      : null
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('All');
  const [currentPage, setCurrentPage] = useState(1);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Equipment | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Equipment | null>(null);

  const triggerReturnFocusRef = useRef<HTMLElement | null>(null);

  const restoreFocus = () => {
    const el = triggerReturnFocusRef.current;
    triggerReturnFocusRef.current = null;
    if (el && typeof el.focus === 'function') {
      window.setTimeout(() => el.focus(), 0);
    }
  };

  const showBanner = (type: FeedbackBanner['type'], message: string) => {
    setBanner({ id: Date.now(), type, message });
  };

  const persistAndSetRecords = (
    nextRecords: Equipment[],
    successMessage: string
  ) => {
    setRecords(nextRecords);
    const saveResult = saveEquipmentToStorage(nextRecords);
    if (!saveResult.ok && saveResult.error) {
      showBanner('error', saveResult.error);
    } else {
      showBanner('success', successMessage);
    }
  };

  const filteredRecords = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return records.filter((item) => {
      const matchesStatus =
        statusFilter === 'All' || item.status === statusFilter;
      const matchesCategory =
        categoryFilter === 'All' || item.category === categoryFilter;
      const matchesSearch =
        query === '' ||
        item.name.toLowerCase().includes(query) ||
        item.serialNumber.toLowerCase().includes(query);
      return matchesStatus && matchesCategory && matchesSearch;
    });
  }, [records, searchQuery, statusFilter, categoryFilter]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredRecords.length / ITEMS_PER_PAGE)
  );
  const safePage = Math.min(currentPage, totalPages);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const paginatedRecords = useMemo(() => {
    const startIndex = (safePage - 1) * ITEMS_PER_PAGE;
    return filteredRecords.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [filteredRecords, safePage]);

  const counts = useMemo(() => {
    return records.reduce(
      (acc, item) => {
        acc.total += 1;
        if (item.status === 'Active') acc.active += 1;
        else if (item.status === 'Under Maintenance') acc.maintenance += 1;
        else if (item.status === 'Inactive') acc.inactive += 1;
        return acc;
      },
      { total: 0, active: 0, maintenance: 0, inactive: 0 }
    );
  }, [records]);

  const openAddModal = (event?: React.MouseEvent<HTMLElement>) => {
    triggerReturnFocusRef.current =
      (event?.currentTarget as HTMLElement) || null;
    setEditingItem(null);
    setIsFormOpen(true);
  };

  const openEditModal = (item: Equipment) => {
    triggerReturnFocusRef.current =
      (document.activeElement as HTMLElement) || null;
    setEditingItem(item);
    setIsFormOpen(true);
  };

  const closeFormModal = () => {
    setIsFormOpen(false);
    setEditingItem(null);
    restoreFocus();
  };

  const handleFormSubmit = (values: EquipmentFormValues) => {
    if (editingItem) {
      const updatedRecords = records.map((item) =>
        item.id === editingItem.id
          ? {
              ...item,
              // id and createdAt remain immutable on edit
              name: values.name,
              serialNumber: values.serialNumber,
              category: values.category,
              status: values.status,
              location: values.location,
            }
          : item
      );
      setIsFormOpen(false);
      setEditingItem(null);
      persistAndSetRecords(
        updatedRecords,
        `Updated "${values.name}" (${values.serialNumber}).`
      );
      restoreFocus();
      return;
    }

    const newRecord: Equipment = {
      id: generateEquipmentId(),
      name: values.name,
      serialNumber: values.serialNumber,
      category: values.category,
      status: values.status,
      location: values.location,
      createdAt: new Date().toISOString(),
    };
    const nextRecords = [newRecord, ...records];
    setIsFormOpen(false);
    setEditingItem(null);
    setCurrentPage(1);
    persistAndSetRecords(
      nextRecords,
      `Added "${newRecord.name}" (ID: ${newRecord.id}).`
    );
    restoreFocus();
  };

  const handleRequestDelete = (item: Equipment) => {
    triggerReturnFocusRef.current =
      (document.activeElement as HTMLElement) || null;
    setDeleteTarget(item);
  };

  const handleCancelDelete = () => {
    setDeleteTarget(null);
    restoreFocus();
  };

  const handleConfirmDelete = (item: Equipment) => {
    const nextRecords = records.filter((rec) => rec.id !== item.id);
    setDeleteTarget(null);
    persistAndSetRecords(
      nextRecords,
      `Deleted "${item.name}" (${item.serialNumber}).`
    );
    restoreFocus();
  };

  const handleClearFilters = () => {
    setSearchQuery('');
    setStatusFilter('All');
    setCategoryFilter('All');
    setCurrentPage(1);
  };

  const handleRestoreSamples = () => {
    const sampleCopy = SAMPLE_EQUIPMENT.map((item) => ({ ...item }));
    try {
      window.localStorage.setItem(SEEDED_KEY, 'true');
    } catch {
      // Save helper below surfaces persistence warnings cleanly
    }
    setCurrentPage(1);
    persistAndSetRecords(
      sampleCopy,
      `Loaded ${sampleCopy.length} sample equipment records.`
    );
  };

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    statusFilter !== 'All' ||
    categoryFilter !== 'All';

  const activePercent =
    counts.total > 0 ? Math.round((counts.active / counts.total) * 100) : 0;
  const inactivePercent =
    counts.total > 0 ? Math.round((counts.inactive / counts.total) * 100) : 0;

  return (
    <div className="app-shell">
      <header className="top-header-bar">
        <div className="top-header-inner">
          <div className="brand-lockup">
            <span className="brand-mark" aria-hidden="true">
              <CpuIcon className="brand-mark-icon" />
            </span>
            <span className="brand-wordmark">PITRONIX</span>
            <span className="brand-pipe" aria-hidden="true">
              |
            </span>
            <span className="brand-product">Equipment Tracker</span>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-add-top"
            onClick={openAddModal}
          >
            <PlusIcon className="btn-icon-svg" />
            <span>Add Equipment</span>
          </button>
        </div>
      </header>

      <main className="app-main">
        <section className="page-title-section" aria-label="Page overview">
          <p className="editorial-eyebrow">Asset Management</p>
          <h1>Equipment Tracker</h1>
          <p className="editorial-subtitle">
            Track lab and workshop hardware, serial numbers, maintenance
            status, and locations.
          </p>
        </section>

        {banner && (
          <div
            className={`feedback-banner ${
              banner.type === 'error' ? 'banner-error' : 'banner-success'
            }`}
            role={banner.type === 'error' ? 'alert' : 'status'}
            aria-live={banner.type === 'error' ? 'assertive' : 'polite'}
          >
            <div className="banner-content">
              {banner.type === 'error' ? (
                <AlertIcon className="banner-icon" />
              ) : (
                <CheckCircleIcon className="banner-icon" />
              )}
              <p>
                <strong>
                  {banner.type === 'error' ? 'Error:' : 'Success:'}
                </strong>{' '}
                {banner.message}
              </p>
            </div>
            <button
              type="button"
              className="btn-icon banner-dismiss"
              onClick={() => setBanner(null)}
              aria-label="Dismiss notification"
            >
              <CloseIcon className="icon" />
            </button>
          </div>
        )}

        <section className="stats-grid" aria-label="Equipment summary">
          <div className="stat-card stat-card-total">
            <div className="stat-header">
              <span className="stat-label">Total Equipment</span>
              <span className="stat-icon-badge badge-total" aria-hidden="true">
                <LayersIcon className="stat-icon" />
              </span>
            </div>
            <div className="stat-body">
              <strong className="stat-value">{counts.total}</strong>
              <span className="stat-meta-pill stat-meta-total">
                <LayersIcon className="meta-pill-icon" />
                <span>Active tracking</span>
              </span>
            </div>
          </div>
          <div className="stat-card stat-card-active">
            <div className="stat-header">
              <span className="stat-label">Active</span>
              <span className="stat-icon-badge badge-active" aria-hidden="true">
                <CheckCircleIcon className="stat-icon" />
              </span>
            </div>
            <div className="stat-body">
              <strong className="stat-value">{counts.active}</strong>
              <span className="stat-meta-pill stat-meta-active">
                <CheckCircleIcon className="meta-pill-icon" />
                <span>{activePercent}% of total</span>
              </span>
            </div>
          </div>
          <div className="stat-card stat-card-maintenance">
            <div className="stat-header">
              <span className="stat-label">Under Maintenance</span>
              <span
                className="stat-icon-badge badge-maintenance"
                aria-hidden="true"
              >
                <WrenchIcon className="stat-icon" />
              </span>
            </div>
            <div className="stat-body">
              <strong className="stat-value">{counts.maintenance}</strong>
              <span className="stat-meta-pill stat-meta-maintenance">
                <WrenchIcon className="meta-pill-icon" />
                <span>
                  {counts.maintenance > 0 ? 'Needs attention' : 'All clear'}
                </span>
              </span>
            </div>
          </div>
          <div className="stat-card stat-card-inactive">
            <div className="stat-header">
              <span className="stat-label">Inactive</span>
              <span
                className="stat-icon-badge badge-inactive"
                aria-hidden="true"
              >
                <MoonIcon className="stat-icon" />
              </span>
            </div>
            <div className="stat-body">
              <strong className="stat-value">{counts.inactive}</strong>
              <span className="stat-meta-pill stat-meta-inactive">
                <MoonIcon className="meta-pill-icon" />
                <span>{inactivePercent}% currently</span>
              </span>
            </div>
          </div>
        </section>

        <section
          className="toolbar-card"
          aria-label="Search and filter controls"
        >
          <div className="controls-bar">
            <div className="search-field">
              <label htmlFor="equipment-search">
                Search by Name or Serial Number
              </label>
              <div className="input-with-icon">
                <SearchIcon className="input-leading-icon" />
                <input
                  id="equipment-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Search e.g. Oscilloscope or SN-EL-1001..."
                />
              </div>
            </div>

            <div className="filter-field">
              <label htmlFor="equipment-category-filter">
                Filter by Category
              </label>
              <div className="select-with-icon">
                <TagIcon className="input-leading-icon" />
                <select
                  id="equipment-category-filter"
                  value={categoryFilter}
                  onChange={(e) => {
                    setCategoryFilter(e.target.value as CategoryFilter);
                    setCurrentPage(1);
                  }}
                >
                  <option value="All">All Categories</option>
                  {EQUIPMENT_CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="filter-field">
              <label htmlFor="equipment-status-filter">Filter by Status</label>
              <div className="select-with-icon">
                <ActivityIcon className="input-leading-icon" />
                <select
                  id="equipment-status-filter"
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value as StatusFilter);
                    setCurrentPage(1);
                  }}
                >
                  <option value="All">All Statuses</option>
                  {EQUIPMENT_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="toolbar-right">
              {hasActiveFilters && (
                <button
                  type="button"
                  className="btn btn-secondary btn-clear-filters"
                  onClick={handleClearFilters}
                >
                  <CloseIcon className="btn-icon-svg" />
                  <span>Clear Filters</span>
                </button>
              )}
              <div className="results-meta" aria-live="polite">
                Showing <strong>{filteredRecords.length}</strong> of{' '}
                <strong>{records.length}</strong> equipment record
                {records.length === 1 ? '' : 's'}
              </div>
            </div>
          </div>
        </section>

        {records.length === 0 ? (
          <EmptyState
            variant="empty-inventory"
            searchQuery={searchQuery}
            statusFilter={statusFilter}
            categoryFilter={categoryFilter}
            onAddEquipment={() => openAddModal()}
            onClearFilters={handleClearFilters}
            onRestoreSamples={handleRestoreSamples}
          />
        ) : filteredRecords.length === 0 ? (
          <EmptyState
            variant="no-results"
            searchQuery={searchQuery}
            statusFilter={statusFilter}
            categoryFilter={categoryFilter}
            onAddEquipment={() => openAddModal()}
            onClearFilters={handleClearFilters}
          />
        ) : (
          <>
            <EquipmentTable
              records={paginatedRecords}
              onEdit={openEditModal}
              onRequestDelete={handleRequestDelete}
            />
            <PaginationControls
              currentPage={safePage}
              totalPages={totalPages}
              totalItems={filteredRecords.length}
              pageSize={ITEMS_PER_PAGE}
              onPageChange={setCurrentPage}
            />
          </>
        )}
      </main>

      <EquipmentFormModal
        isOpen={isFormOpen}
        editingItem={editingItem}
        existingRecords={records}
        onClose={closeFormModal}
        onSubmit={handleFormSubmit}
      />

      <DeleteConfirmModal
        target={deleteTarget}
        onCancel={handleCancelDelete}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}

export default App;

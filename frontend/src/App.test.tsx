import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import App, { ITEMS_PER_PAGE } from './App';
import { SAMPLE_EQUIPMENT } from './data/sampleEquipment';
import { STORAGE_KEY } from './utils/storage';

describe('Pitronix Equipment Tracker UI', () => {
  it('seeds sample equipment on first visit and persists across re-renders', () => {
    const { unmount } = render(<App />);

    expect(screen.getByText('Rigol DS1054Z Oscilloscope')).toBeInTheDocument();
    expect(screen.getByText('SN-EL-1001')).toBeInTheDocument();
    expect(
      screen.getByText(
        (_, node) =>
          Boolean(node?.classList.contains('results-meta')) &&
          node?.textContent ===
            `Showing ${SAMPLE_EQUIPMENT.length} of ${SAMPLE_EQUIPMENT.length} equipment records`
      )
    ).toBeInTheDocument();

    const expectedPageOneCount = Math.min(
      ITEMS_PER_PAGE,
      SAMPLE_EQUIPMENT.length
    );
    expect(
      screen.getAllByRole('button', { name: /^edit /i })
    ).toHaveLength(expectedPageOneCount);
    expect(
      screen.getAllByRole('button', { name: /^delete /i })
    ).toHaveLength(expectedPageOneCount);

    unmount();

    render(<App />);
    expect(screen.getByText('Rigol DS1054Z Oscilloscope')).toBeInTheDocument();
  });

  it('validates fields and prevents case-insensitive duplicate serial numbers on add', () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /add equipment/i }));

    const dialog = screen.getByRole('dialog', { name: /add equipment/i });
    fireEvent.click(
      within(dialog).getByRole('button', { name: /add equipment/i })
    );

    expect(
      within(dialog).getByText('Equipment name is required.')
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText('Serial number is required.')
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText('Location is required.')
    ).toBeInTheDocument();

    // Name > 100 chars
    fireEvent.change(within(dialog).getByLabelText(/^name/i), {
      target: { value: 'X'.repeat(101) },
    });
    // Case-insensitive duplicate serial number
    fireEvent.change(within(dialog).getByLabelText(/serial number/i), {
      target: { value: 'sn-el-1001' },
    });
    fireEvent.change(within(dialog).getByLabelText(/location/i), {
      target: { value: 'Lab C' },
    });

    fireEvent.click(
      within(dialog).getByRole('button', { name: /add equipment/i })
    );

    expect(
      within(dialog).getByText(/100 characters or fewer/i)
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(/already in use.*case-insensitively/i)
    ).toBeInTheDocument();

    // Fix inputs and submit
    fireEvent.change(within(dialog).getByLabelText(/^name/i), {
      target: { value: 'Keysight Function Generator' },
    });
    fireEvent.change(within(dialog).getByLabelText(/serial number/i), {
      target: { value: 'SN-FG-5001' },
    });
    fireEvent.click(
      within(dialog).getByRole('button', { name: /add equipment/i })
    );

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText('Keysight Function Generator')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(
      /Added "Keysight Function Generator"/
    );
  });

  it('edits equipment while keeping id and createdAt unchanged and blocking duplicate serial numbers', () => {
    const { unmount } = render(<App />);

    const initialStored = JSON.parse(
      window.localStorage.getItem(STORAGE_KEY) || '[]'
    );
    const originalFirst = initialStored.find(
      (item: { id: string }) => item.id === 'EQ-1001'
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: /edit rigol ds1054z oscilloscope/i,
      })
    );

    const dialog = screen.getByRole('dialog', { name: /edit equipment/i });
    expect(within(dialog).getByText('EQ-1001')).toBeInTheDocument();

    // Try changing serial number to collide with EQ-1002 case-insensitively
    fireEvent.change(within(dialog).getByLabelText(/serial number/i), {
      target: { value: 'sn-mc-2001' },
    });
    fireEvent.click(
      within(dialog).getByRole('button', { name: /save changes/i })
    );
    expect(
      within(dialog).getByText(/already in use.*case-insensitively/i)
    ).toBeInTheDocument();

    // Update own serial number casing and location
    fireEvent.change(within(dialog).getByLabelText(/serial number/i), {
      target: { value: 'sn-el-1001' },
    });
    fireEvent.change(within(dialog).getByLabelText(/location/i), {
      target: { value: 'Lab A - Bench 9' },
    });
    fireEvent.click(
      within(dialog).getByRole('button', { name: /save changes/i })
    );

    expect(screen.getByText('Lab A - Bench 9')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(/Updated/);

    unmount();
    const afterStored = JSON.parse(
      window.localStorage.getItem(STORAGE_KEY) || '[]'
    );
    const updatedFirst = afterStored.find(
      (item: { id: string }) => item.id === 'EQ-1001'
    );
    expect(updatedFirst.id).toBe(originalFirst.id);
    expect(updatedFirst.createdAt).toBe(originalFirst.createdAt);
    expect(updatedFirst.location).toBe('Lab A - Bench 9');
  });

  it('requires confirmation before deleting and shows empty state when all items are deleted', () => {
    render(<App />);

    // Delete first item via confirmation modal
    fireEvent.click(
      screen.getByRole('button', {
        name: /delete rigol ds1054z oscilloscope/i,
      })
    );

    const confirmDialog = screen.getByRole('dialog', {
      name: /confirm equipment deletion/i,
    });
    expect(confirmDialog).toBeInTheDocument();
    fireEvent.click(
      within(confirmDialog).getByRole('button', { name: /delete equipment/i })
    );

    expect(
      screen.queryByText('Rigol DS1054Z Oscilloscope')
    ).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(/Deleted/);

    // Delete remaining items to verify distinct empty state
    for (let i = 1; i < SAMPLE_EQUIPMENT.length; i += 1) {
      const deleteButtons = screen.getAllByRole('button', {
        name: /^delete /i,
      });
      fireEvent.click(deleteButtons[0]);
      const modal = screen.getByRole('dialog', {
        name: /confirm equipment deletion/i,
      });
      fireEvent.click(
        within(modal).getByRole('button', { name: /delete equipment/i })
      );
    }

    expect(
      screen.getByRole('heading', { name: /no equipment tracked yet/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /add first equipment/i })
    ).toBeInTheDocument();
  });

  it('supports combined search, category dropdown, and status dropdown filters and shows distinct no-results state', () => {
    render(<App />);

    const searchInput = screen.getByLabelText(
      /search by name or serial number/i
    );
    const categorySelect = screen.getByLabelText(/filter by category/i);
    const statusSelect = screen.getByLabelText(/filter by status/i);

    fireEvent.change(searchInput, { target: { value: 'sn-mc' } });
    fireEvent.change(statusSelect, { target: { value: 'Under Maintenance' } });

    expect(
      screen.getByText('Snap-on Digital Torque Wrench')
    ).toBeInTheDocument();
    expect(
      screen.queryByText('Atlas Copco Air Compressor')
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /clear filters/i })
    ).toBeInTheDocument();

    // Category dropdown combines cleanly with active search + status
    fireEvent.change(categorySelect, { target: { value: 'Electrical' } });
    expect(
      screen.getByRole('heading', { name: /no matching equipment found/i })
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: /reset search & filters/i })
    );
    expect(screen.getByText('Rigol DS1054Z Oscilloscope')).toBeInTheDocument();

    // Verify category dropdown alone filters accurately
    fireEvent.change(categorySelect, { target: { value: 'Other' } });
    expect(screen.getByText('FLIR E8 Thermal Camera')).toBeInTheDocument();
    expect(
      screen.queryByText('Rigol DS1054Z Oscilloscope')
    ).not.toBeInTheDocument();
    expect(
      screen.getByText(
        (_, node) =>
          Boolean(node?.classList.contains('results-meta')) &&
          node?.textContent === 'Showing 1 of 6 equipment records'
      )
    ).toBeInTheDocument();
  });

  it('handles localStorage write failures gracefully with visible error feedback', () => {
    render(<App />);

    const setItemSpy = vi
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementation(() => {
        throw new Error('QuotaExceededError');
      });

    try {
      fireEvent.click(screen.getByRole('button', { name: /add equipment/i }));
      const dialog = screen.getByRole('dialog', { name: /add equipment/i });

      fireEvent.change(within(dialog).getByLabelText(/^name/i), {
        target: { value: 'Backup Battery Bank' },
      });
      fireEvent.change(within(dialog).getByLabelText(/serial number/i), {
        target: { value: 'SN-BAT-999' },
      });
      fireEvent.change(within(dialog).getByLabelText(/location/i), {
        target: { value: 'Server Room' },
      });
      fireEvent.click(
        within(dialog).getByRole('button', { name: /add equipment/i })
      );

      expect(screen.getByRole('alert')).toHaveTextContent(
        /could not save changes to browser localstorage/i
      );
      expect(screen.getByText('Backup Battery Bank')).toBeInTheDocument();
    } finally {
      setItemSpy.mockRestore();
    }
  });

  it('paginates records with Previous/Next controls and clamps page when deleting the last item on the final page', () => {
    render(<App />);

    const paginationNav = screen.getByRole('navigation', {
      name: /equipment pagination/i,
    });
    const prevBtn = within(paginationNav).getByRole('button', {
      name: /previous/i,
    });
    const nextBtn = within(paginationNav).getByRole('button', {
      name: /next/i,
    });

    expect(paginationNav).toHaveTextContent('Page 1 of 2');
    expect(prevBtn).toBeDisabled();
    expect(nextBtn).toBeEnabled();
    expect(
      screen.queryByText('Snap-on Digital Torque Wrench')
    ).not.toBeInTheDocument();

    // Navigate to Page 2
    fireEvent.click(nextBtn);
    expect(paginationNav).toHaveTextContent('Page 2 of 2');
    expect(prevBtn).toBeEnabled();
    expect(nextBtn).toBeDisabled();
    expect(
      screen.getByText('Snap-on Digital Torque Wrench')
    ).toBeInTheDocument();

    // Navigate back to Page 1
    fireEvent.click(prevBtn);
    expect(paginationNav).toHaveTextContent('Page 1 of 2');
    expect(screen.getByText('Rigol DS1054Z Oscilloscope')).toBeInTheDocument();

    // Return to Page 2 and delete all items on Page 2 -> clamps back to Page 1 of 1
    fireEvent.click(nextBtn);
    expect(screen.getByText('FLIR E8 Thermal Camera')).toBeInTheDocument();
    expect(
      screen.getByText('Snap-on Digital Torque Wrench')
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', {
        name: /delete flir e8 thermal camera/i,
      })
    );
    let confirmDialog = screen.getByRole('dialog', {
      name: /confirm equipment deletion/i,
    });
    fireEvent.click(
      within(confirmDialog).getByRole('button', { name: /delete equipment/i })
    );
    expect(
      screen.getByRole('navigation', { name: /equipment pagination/i })
    ).toHaveTextContent('Page 2 of 2');

    fireEvent.click(
      screen.getByRole('button', {
        name: /delete snap-on digital torque wrench/i,
      })
    );
    confirmDialog = screen.getByRole('dialog', {
      name: /confirm equipment deletion/i,
    });
    fireEvent.click(
      within(confirmDialog).getByRole('button', { name: /delete equipment/i })
    );

    expect(
      screen.getByRole('navigation', { name: /equipment pagination/i })
    ).toHaveTextContent('Page 1 of 1');
    expect(screen.getByText('Rigol DS1054Z Oscilloscope')).toBeInTheDocument();
  });

  it('resets pagination to Page 1 whenever search query, category filter, or status filter changes', () => {
    render(<App />);

    const paginationNav = screen.getByRole('navigation', {
      name: /equipment pagination/i,
    });
    const nextBtn = within(paginationNav).getByRole('button', {
      name: /next/i,
    });

    // Move to Page 2, then filter by status -> resets to Page 1
    fireEvent.click(nextBtn);
    expect(paginationNav).toHaveTextContent('Page 2 of 2');

    const statusSelect = screen.getByLabelText(/filter by status/i);
    fireEvent.change(statusSelect, { target: { value: 'Active' } });
    expect(paginationNav).toHaveTextContent('Page 1 of 1');

    // Clear filters -> still Page 1 of 2, go to Page 2, then filter by category -> resets to Page 1
    fireEvent.click(screen.getByRole('button', { name: /clear filters/i }));
    fireEvent.click(nextBtn);
    expect(paginationNav).toHaveTextContent('Page 2 of 2');

    const categorySelect = screen.getByLabelText(/filter by category/i);
    fireEvent.change(categorySelect, { target: { value: 'Mechanical' } });
    expect(paginationNav).toHaveTextContent('Page 1 of 1');

    // Clear filters -> go to Page 2, then type search query -> resets to Page 1
    fireEvent.click(screen.getByRole('button', { name: /clear filters/i }));
    fireEvent.click(nextBtn);
    expect(paginationNav).toHaveTextContent('Page 2 of 2');

    const searchInput = screen.getByLabelText(
      /search by name or serial number/i
    );
    fireEvent.change(searchInput, { target: { value: 'Fluke' } });
    expect(paginationNav).toHaveTextContent('Page 1 of 1');
  });
});

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { BillingView } from './components/BillingView';
import { SettingsView } from './components/SettingsView';
import { TenantsView } from './components/TenantsView';
import { TopBar } from './components/TopBar';
import { cloneInitialState } from './data/initialData';
import type {
  ActiveTab,
  MonthlyBook,
  RentalState,
  Room,
  ThemeMode,
} from './types/rental';
import {
  carryOverBook,
  createEmptyRoom,
  createNextMonth,
  findFirstOpenMonthIndex,
  isMeterValid,
  syncFullPayments,
  syncTenantsToLaterMonths,
} from './utils/billing';
import {
  loadInitialTheme,
  loadStoredBook,
  normalizeMonth,
  saveStoredBook,
  saveThemePreference,
} from './utils/storage';

/**
 * Ứng dụng quản lý & tính tiền trọ B65 (Sổ theo tháng).
 * Dữ liệu được tự động lưu trên trình duyệt (localStorage, khóa "tro-b65").
 */
export default function App() {
  const [initial] = useState(() => loadStoredBook());
  const [book, setBook] = useState<MonthlyBook>(initial.book);
  const [viewIndex, setViewIndex] = useState(initial.viewIndex);
  const [activeTab, setActiveTab] = useState<ActiveTab>('bill');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [theme, setTheme] = useState<ThemeMode>(() => loadInitialTheme());
  const [storageError, setStorageError] = useState(false);

  const activeMonthIndex =
    activeTab === 'bill'
      ? Math.min(viewIndex, book.months.length - 1)
      : findFirstOpenMonthIndex(book);
  const currentState = book.months[activeMonthIndex];
  const houseName = (currentState.houseName ?? '').trim() || 'Phòng trọ B65';

  useEffect(() => {
    document.title = houseName;
  }, [houseName]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    saveThemePreference(theme);
  }, [theme]);

  useEffect(() => {
    const saved = saveStoredBook(book, viewIndex);
    setStorageError(!saved);
  }, [book, viewIndex]);

  const commitBook = (
    updater: (prev: MonthlyBook) => MonthlyBook,
    options?: { syncTenantsFrom?: number; syncFullAt?: number }
  ) => {
    setBook((prev) => {
      let next = updater(prev);
      if (options?.syncFullAt !== undefined && next.months[options.syncFullAt]) {
        const idx = options.syncFullAt;
        next = {
          months: next.months.map((m, i) =>
            i === idx ? syncFullPayments(m) : m
          ),
        };
      }
      if (options?.syncTenantsFrom !== undefined) {
        next = syncTenantsToLaterMonths(next, options.syncTenantsFrom);
      }
      return carryOverBook(next);
    });
  };

  const handleUpdateRoom = (roomNumber: number, patch: Partial<Room>) => {
    commitBook(
      (prev) => ({
        months: prev.months.map((month, idx) =>
          idx === activeMonthIndex
            ? {
                ...month,
                rooms: month.rooms.map((room) =>
                  room.room === roomNumber ? { ...room, ...patch } : room
                ),
              }
            : month
        ),
      }),
      {
        syncFullAt: activeMonthIndex,
        syncTenantsFrom: activeTab === 'ten' ? activeMonthIndex : undefined,
      }
    );
  };

  const handleAddRoom = () => {
    commitBook(
      (prev) => ({
        months: prev.months.map((month, idx) =>
          idx === activeMonthIndex
            ? {
                ...month,
                rooms: [
                  ...month.rooms,
                  createEmptyRoom(month.rooms, month.price),
                ],
              }
            : month
        ),
      }),
      { syncTenantsFrom: activeMonthIndex }
    );
  };

  const handleDeleteRoom = (roomNumber: number) => {
    commitBook(
      (prev) => ({
        months: prev.months.map((month, idx) =>
          idx === activeMonthIndex
            ? {
                ...month,
                rooms: month.rooms.filter((r) => r.room !== roomNumber),
              }
            : month
        ),
      }),
      { syncTenantsFrom: activeMonthIndex }
    );
    setSelectedIndex((prev) => Math.max(0, prev - 1));
  };

  const handleReorderRooms = (fromIndex: number, toIndex: number) => {
    commitBook(
      (prev) => ({
        months: prev.months.map((month, idx) => {
          if (idx !== activeMonthIndex) return month;
          const nextRooms = [...month.rooms];
          const [moved] = nextRooms.splice(fromIndex, 1);
          if (!moved) return month;
          nextRooms.splice(toIndex, 0, moved);
          return { ...month, rooms: nextRooms };
        }),
      }),
      { syncTenantsFrom: activeMonthIndex }
    );
    setSelectedIndex((prev) => {
      if (prev === fromIndex) return toIndex;
      if (fromIndex < prev && prev <= toIndex) return prev - 1;
      if (toIndex <= prev && prev < fromIndex) return prev + 1;
      return prev;
    });
  };

  const handleSaveGeneral = (
    patch: Pick<RentalState, 'houseName' | 'owner' | 'acc' | 'bank'>
  ) => {
    setBook((prev) => ({
      months: prev.months.map((month) => ({
        ...month,
        ...patch,
      })),
    }));
  };

  const handleUpdateQrCode = (qrCode: string) => {
    setBook((prev) => ({
      months: prev.months.map((month) => ({
        ...month,
        qrCode,
      })),
    }));
  };

  const handlePrevMonth = () => {
    setViewIndex((prev) => Math.max(0, prev - 1));
  };

  const handleNextMonth = () => {
    if (viewIndex + 1 >= book.months.length) {
      const nextMonth = createNextMonth(book.months[book.months.length - 1]);
      const nextBook = carryOverBook({ months: [...book.months, nextMonth] });
      setBook(nextBook);
      setViewIndex(nextBook.months.length - 1);
      return;
    }
    setViewIndex((prev) => prev + 1);
  };

  const handleToggleClosed = (closed: boolean): string | null => {
    const missing = currentState.rooms.filter((r) => !isMeterValid(r)).length;
    if (closed && missing > 0) {
      return `Còn ${missing} phòng chưa có số điện hợp lệ, chưa chốt được.`;
    }
    commitBook((prev) => ({
      months: prev.months.map((month, idx) =>
        idx === activeMonthIndex ? { ...month, closed } : month
      ),
    }));
    return null;
  };

  const handleRestoreBook = (nextBook: MonthlyBook) => {
    const carried = carryOverBook(nextBook);
    setBook(carried);
    setViewIndex(findFirstOpenMonthIndex(carried));
    setSelectedIndex(0);
  };

  const handleResetDefault = () => {
    const fresh: MonthlyBook = {
      months: [normalizeMonth(cloneInitialState())],
    };
    setBook(carryOverBook(fresh));
    setViewIndex(0);
    setSelectedIndex(0);
  };

  return (
    <div className="min-h-screen bg-[var(--surface-canvas)] text-[var(--text-primary)]">
      <TopBar
        houseName={houseName}
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        theme={theme}
        onToggleTheme={() =>
          setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))
        }
      />

      <main className="mx-auto max-w-[1360px] px-4 py-6 sm:px-6 sm:py-8">
        {storageError && (
          <div className="mb-4 rounded-lg border border-[var(--warning)]/40 bg-[var(--warning-soft)] px-4 py-2.5 text-sm text-[var(--warning)]">
            Không lưu được trên trình duyệt này, hãy vào mục Cài đặt để sao lưu dữ liệu.
          </div>
        )}

        {activeTab === 'bill' && (
          <BillingView
            state={currentState}
            selectedIndex={selectedIndex}
            canPrevMonth={viewIndex > 0}
            onSelectIndex={setSelectedIndex}
            onUpdateRoom={handleUpdateRoom}
            onPrevMonth={handlePrevMonth}
            onNextMonth={handleNextMonth}
            onToggleClosed={handleToggleClosed}
          />
        )}

        {activeTab === 'ten' && (
          <TenantsView
            rooms={currentState.rooms}
            defaultPrice={currentState.price}
            onUpdateRoom={handleUpdateRoom}
            onReorderRooms={handleReorderRooms}
            onAddRoom={handleAddRoom}
            onDeleteRoom={handleDeleteRoom}
          />
        )}

        {activeTab === 'set' && (
          <SettingsView
            state={currentState}
            book={book}
            onSaveGeneral={handleSaveGeneral}
            onUpdateQrCode={handleUpdateQrCode}
            onRestoreBook={handleRestoreBook}
            onResetDefault={handleResetDefault}
          />
        )}
      </main>
    </div>
  );
}

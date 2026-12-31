import { Moon, Sun } from 'lucide-react';
import type { ActiveTab, ThemeMode } from '../types/rental';

interface TopBarProps {
  houseName: string;
  activeTab: ActiveTab;
  onChangeTab: (tab: ActiveTab) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
}

const NAV_ITEMS: Array<{ id: ActiveTab; label: string }> = [
  { id: 'bill', label: 'Tính tiền' },
  { id: 'ten', label: 'Khách thuê' },
  { id: 'set', label: 'Cài đặt' },
];

/**
 * Thanh điều hướng trên cùng: 3 khu vực gọn gàng
 * [Tên nhà trọ] — [3 mục chính] — [Đổi giao diện Sáng / Tối]
 */
export function TopBar({
  houseName,
  activeTab,
  onChangeTab,
  theme,
  onToggleTheme,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-20 border-b border-[var(--border-line)] bg-[var(--surface-card)]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-4 px-4 py-3 sm:gap-8 sm:px-6">
        {/* Khu vực 1: Tên ứng dụng */}
        <button
          type="button"
          onClick={() => onChangeTab('bill')}
          className="cursor-pointer whitespace-nowrap shrink-0 text-left text-lg font-bold tracking-tight text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] rounded"
        >
          {houseName}
        </button>

        {/* Khu vực 2: Điều hướng chính */}
        <nav
          aria-label="Điều hướng chính"
          className="flex items-center gap-1 sm:gap-6"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeTab(item.id)}
                className={`relative min-h-[40px] cursor-pointer whitespace-nowrap shrink-0 px-2.5 py-2 text-sm font-medium transition-colors sm:px-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] rounded ${
                  isActive
                    ? 'text-[var(--accent)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-1 -bottom-[13px] hidden h-0.5 bg-[var(--accent)] sm:block"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Khu vực 3: Chuyển đổi giao diện Sáng / Tối */}
        <div className="flex shrink-0 items-center">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={
              theme === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'
            }
            className="flex min-h-[40px] cursor-pointer items-center gap-2 whitespace-nowrap shrink-0 rounded-lg border border-[var(--border-line)] bg-[var(--surface-card)] px-3 py-2 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Sáng</span>
              </>
            ) : (
              <>
                <Moon className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Tối</span>
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}

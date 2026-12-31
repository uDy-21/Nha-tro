import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { BillingSummary } from '../types/rental';
import { formatNumber, formatVnd } from '../utils/billing';

interface SummaryStripProps {
  monthYear: string;
  totalRooms: number;
  summary: BillingSummary;
  canPrevMonth: boolean;
  isClosed: boolean;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onToggleClosed: (closed: boolean) => void;
}

/**
 * Phần tiêu đề kỳ tính tiền, thanh chuyển tháng (‹ Tháng M/Y › + tick Chốt tháng)
 * và các con số tổng hợp toàn nhà trọ.
 */
export function SummaryStrip({
  monthYear,
  totalRooms,
  summary,
  canPrevMonth,
  isClosed,
  onPrevMonth,
  onNextMonth,
  onToggleClosed,
}: SummaryStripProps) {
  return (
    <section className="space-y-4 border-b border-[var(--border-line)] pb-5">
      {/* Hàng tiêu đề */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] [text-wrap:balance]">
          Tính tiền tháng {monthYear}
        </h1>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          {formatNumber(totalRooms)} phòng · {formatNumber(summary.validCount)} đã nhập điện ·{' '}
          {formatNumber(summary.settledCount)} đã đóng đủ
          {summary.waitingCount > 0 && (
            <span className="font-medium text-[var(--warning)]">
              {' '}
              · {formatNumber(summary.waitingCount)} phòng chờ số điện
            </span>
          )}
        </p>
      </div>

      {/* Thanh chuyển tháng & chốt tháng */}
      <nav
        aria-label="Chọn tháng"
        className="flex flex-wrap items-center justify-center gap-3.5 py-1"
      >
        <button
          type="button"
          onClick={onPrevMonth}
          disabled={!canPrevMonth}
          aria-label="Tháng trước"
          className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-[var(--border-line)] bg-[var(--surface-card)] text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-subtle)] disabled:cursor-not-allowed disabled:opacity-30"
        >
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </button>

        <strong className="font-numeric min-w-[140px] text-center text-base font-semibold text-[var(--text-primary)]">
          Tháng {monthYear}
        </strong>

        <button
          type="button"
          onClick={onNextMonth}
          aria-label="Tháng sau"
          className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-[var(--border-line)] bg-[var(--surface-card)] text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-subtle)]"
        >
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </button>

        <label className="flex h-10 cursor-pointer items-center gap-2 select-none text-sm font-medium text-[var(--text-secondary)]">
          <input
            type="checkbox"
            checked={isClosed}
            onChange={(e) => onToggleClosed(e.target.checked)}
            className="h-[18px] w-[18px] cursor-pointer accent-[var(--accent)]"
          />
          <span>Chốt tháng</span>
        </label>
      </nav>

      {/* Dải 4 chỉ số tài chính */}
      <div className="grid grid-cols-2 gap-x-6 gap-y-4 rounded-xl border border-[var(--border-line)] bg-[var(--surface-card)] p-4 sm:grid-cols-4 sm:p-5">
        <div>
          <div className="text-xs font-medium text-[var(--text-muted)]">
            Phải thu
          </div>
          <div className="font-numeric mt-1 text-lg font-semibold text-[var(--text-primary)] sm:text-xl">
            {formatVnd(summary.due)}
          </div>
        </div>

        <div className="sm:border-l sm:border-[var(--border-line)] sm:pl-6">
          <div className="text-xs font-medium text-[var(--text-muted)]">
            Đã thu
          </div>
          <div className="font-numeric mt-1 text-lg font-semibold text-[var(--accent)] sm:text-xl">
            {formatVnd(summary.paid)}
          </div>
        </div>

        <div className="sm:border-l sm:border-[var(--border-line)] sm:pl-6">
          <div className="text-xs font-medium text-[var(--text-muted)]">
            Còn lại chưa thu
          </div>
          <div
            className={`font-numeric mt-1 text-lg font-semibold sm:text-xl ${
              summary.remaining > 0
                ? 'text-[var(--warning)]'
                : 'text-[var(--text-primary)]'
            }`}
          >
            {formatVnd(summary.remaining)}
          </div>
        </div>

        <div className="sm:border-l sm:border-[var(--border-line)] sm:pl-6">
          <div className="text-xs font-medium text-[var(--text-muted)]">
            Tình trạng thu
          </div>
          <div className="font-numeric mt-1 text-lg font-semibold text-[var(--text-primary)] sm:text-xl">
            {summary.debtCount === 0 && summary.waitingCount === 0
              ? 'Đã thu đủ'
              : `${formatNumber(summary.debtCount)} phòng nợ`}
          </div>
        </div>
      </div>
    </section>
  );
}

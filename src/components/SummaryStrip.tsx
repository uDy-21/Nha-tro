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

      {/* Dải chỉ số tài chính (3 cột cân đối, xếp dọc gọn gàng) */}
      <div className="grid grid-cols-1 gap-x-6 gap-y-4 rounded-xl border border-[var(--border-line)] bg-[var(--surface-card)] p-4 sm:grid-cols-3 sm:p-5">
        {/* Cột 1: Phải thu */}
        <div>
          <div className="text-xs font-medium text-[var(--text-muted)]">
            Phải thu
          </div>
          <div className="font-numeric mt-1.5 space-y-1 text-xs">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-[var(--text-secondary)]">Còn nợ</span>
              <span
                className={
                  summary.debtDue > 0
                    ? 'font-medium text-[var(--warning)]'
                    : 'text-[var(--text-primary)]'
                }
              >
                {formatVnd(summary.debtDue)}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-[var(--text-secondary)]">Tháng này</span>
              <span className="text-[var(--text-primary)]">
                {formatVnd(summary.monthDue)}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-3 border-t border-[var(--border-line)] pt-1">
              <span className="font-semibold text-[var(--text-primary)]">Tổng</span>
              <span className="text-sm font-semibold text-[var(--text-primary)] sm:text-base">
                {formatVnd(summary.due)}
              </span>
            </div>
          </div>
        </div>

        {/* Cột 2: Chi tiết tháng này */}
        <div className="border-t border-[var(--border-line)] pt-3 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-6">
          <div className="text-xs font-medium text-[var(--text-muted)]">
            Chi tiết tháng này
          </div>
          <div className="font-numeric mt-1.5 space-y-1 text-xs">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-[var(--text-secondary)]">Phòng</span>
              <span className="text-[var(--text-primary)]">
                {formatVnd(summary.rentTotal)}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-[var(--text-secondary)]">Điện</span>
              <span className="text-[var(--text-primary)]">
                {formatVnd(summary.electricTotal)}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-[var(--text-secondary)]">Nước & Wifi</span>
              <span className="text-[var(--text-primary)]">
                {formatVnd(summary.waterWifiTotal)}
              </span>
            </div>
            {summary.extraTotal !== 0 && (
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-[var(--text-secondary)]">Phát sinh</span>
                <span className="text-[var(--text-primary)]">
                  {formatVnd(summary.extraTotal)}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Cột 3: Tiến độ thu */}
        <div className="border-t border-[var(--border-line)] pt-3 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-6">
          <div className="text-xs font-medium text-[var(--text-muted)]">
            Tình trạng thu
          </div>
          <div className="font-numeric mt-1.5 space-y-1 text-xs">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-[var(--text-secondary)]">Đã thu</span>
              <span className="font-medium text-[var(--accent)]">
                {formatVnd(summary.paid)}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-[var(--text-secondary)]">Còn lại chưa thu</span>
              <span
                className={
                  summary.remaining > 0
                    ? 'font-medium text-[var(--warning)]'
                    : 'text-[var(--text-primary)]'
                }
              >
                {formatVnd(summary.remaining)}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-3 border-t border-[var(--border-line)] pt-1">
              <span className="font-semibold text-[var(--text-primary)]">Trạng thái</span>
              <span className="text-sm font-semibold text-[var(--text-primary)] sm:text-base">
                {summary.debtCount === 0 && summary.waitingCount === 0
                  ? 'Đã thu đủ'
                  : `${formatNumber(summary.debtCount)} phòng nợ`}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

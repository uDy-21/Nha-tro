import { useMemo, useState } from 'react';
import { Pencil, Search } from 'lucide-react';
import type { RentalState, Room, RoomFilter } from '../types/rental';
import {
  calcBillingSummary,
  calcElectricityUsage,
  calcRoomRemaining,
  calcRoomTotal,
  formatMonthYear,
  formatNumber,
  isMeterValid,
} from '../utils/billing';
import { FormattedNumberInput } from './FormattedNumberInput';
import { InvoicePanel } from './InvoicePanel';
import { SummaryStrip } from './SummaryStrip';

interface BillingViewProps {
  state: RentalState;
  selectedIndex: number;
  canPrevMonth: boolean;
  onSelectIndex: (index: number) => void;
  onUpdateRoom: (roomNumber: number, patch: Partial<Room>) => void;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onToggleClosed: (closed: boolean) => string | null;
}

const FILTER_OPTIONS: Array<{ id: RoomFilter; label: string }> = [
  { id: 'all', label: 'Tất cả' },
  { id: 'unpaid', label: 'Còn nợ' },
  { id: 'settled', label: 'Đã đóng đủ' },
  { id: 'invalid', label: 'Chờ số điện' },
];

/**
 * Màn hình chính "Tính tiền":
 * - Thanh chuyển tháng & tick "Chốt tháng"
 * - Bảng nhập trực tiếp số điện mới, đã đóng (tick / nhập tay), phát sinh & ghi chú
 * - Hóa đơn ảnh kèm mã QR bên dưới (hoặc bên phải trên màn hình rộng >= 1600px)
 */
export function BillingView({
  state,
  selectedIndex,
  canPrevMonth,
  onSelectIndex,
  onUpdateRoom,
  onPrevMonth,
  onNextMonth,
  onToggleClosed,
}: BillingViewProps) {
  const [filter, setFilter] = useState<RoomFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [openPaidEditors, setOpenPaidEditors] = useState<Record<number, boolean>>({});
  const [bannerMessage, setBannerMessage] = useState<{
    text: string;
    isWarning: boolean;
  } | null>(null);

  const summary = useMemo(() => calcBillingSummary(state), [state]);
  const safeIndex = Math.min(selectedIndex, Math.max(0, state.rooms.length - 1));
  const selectedRoom = state.rooms[safeIndex];
  const isLocked = Boolean(state.closed);

  const filteredRows = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return state.rooms
      .map((room, index) => ({ room, index }))
      .filter(({ room }) => {
        if (query) {
          const matchRoom = String(room.room).includes(query);
          const matchName = room.name.toLowerCase().includes(query);
          if (!matchRoom && !matchName) return false;
        }
        const valid = isMeterValid(room);
        if (filter === 'invalid') return !valid;
        if (!valid) return filter === 'all';
        const remaining = calcRoomRemaining(room, state.price);
        if (filter === 'unpaid') return remaining > 0;
        if (filter === 'settled') return remaining <= 0;
        return true;
      });
  }, [state.rooms, state.price, filter, searchQuery]);

  const handleToggleClosed = (checked: boolean) => {
    const err = onToggleClosed(checked);
    if (err) {
      setBannerMessage({ text: err, isWarning: true });
      return;
    }
    setBannerMessage({
      text: checked
        ? `Đã chốt tháng ${formatMonthYear(state)}. Số điện và nợ đã chuyển sang tháng sau.`
        : `Đã mở tháng ${formatMonthYear(state)} để sửa.`,
      isWarning: false,
    });
  };

  const handleTableKeyDown = (e: React.KeyboardEvent<HTMLTableSectionElement>) => {
    const isTab = e.key === 'Tab';
    const isEnter = e.key === 'Enter';
    if (!isTab && !isEnter) return;

    const target = e.target as HTMLElement;
    const col = target.getAttribute('data-col');
    if (!col) return;

    const columnInputs = Array.from(
      e.currentTarget.querySelectorAll<HTMLInputElement>(
        `input[data-col="${col}"]:not(:disabled)`
      )
    );
    const currentIdx = columnInputs.indexOf(target as HTMLInputElement);
    if (currentIdx === -1) return;

    const step = e.shiftKey ? -1 : 1;
    const nextInput = columnInputs[currentIdx + step];
    if (!nextInput) return;

    e.preventDefault();
    nextInput.focus();
    nextInput.select();
  };

  return (
    <div className="space-y-5">
      <SummaryStrip
        monthYear={formatMonthYear(state)}
        totalRooms={state.rooms.length}
        summary={summary}
        canPrevMonth={canPrevMonth}
        isClosed={isLocked}
        onPrevMonth={onPrevMonth}
        onNextMonth={onNextMonth}
        onToggleClosed={handleToggleClosed}
      />

      {bannerMessage && (
        <div
          role="status"
          aria-live="polite"
          className={`flex items-center justify-between gap-3 rounded-lg border px-4 py-2.5 text-sm ${
            bannerMessage.isWarning
              ? 'border-[var(--warning)]/40 bg-[var(--warning-soft)] text-[var(--warning)]'
              : 'border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent)]'
          }`}
        >
          <span>{bannerMessage.text}</span>
          <button
            type="button"
            onClick={() => setBannerMessage(null)}
            className="cursor-pointer whitespace-nowrap shrink-0 text-xs font-medium underline"
          >
            Đóng
          </button>
        </div>
      )}

      {/* Bố cục: 1 cột trên màn thường cho bảng thoáng, 2 cột trên màn >= 1600px */}
      <div className="grid grid-cols-1 items-start gap-5 min-[1600px]:grid-cols-[minmax(0,1.9fr)_minmax(360px,1fr)]">
        {/* Bảng danh sách phòng */}
        <section className="rounded-xl border border-[var(--border-line)] bg-[var(--surface-card)]">
          {/* Thanh tìm kiếm & lọc */}
          <div className="flex flex-col gap-3 border-b border-[var(--border-line)] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 sm:max-w-[240px]">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm số phòng hoặc tên..."
                className="min-h-[38px] w-full rounded-lg border border-[var(--border-line)] bg-[var(--surface-canvas)] py-1.5 pl-9 pr-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/20"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[var(--surface-subtle)] p-1">
              {FILTER_OPTIONS.map((option) => {
                const active = filter === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setFilter(option.id)}
                    className={`min-h-[32px] cursor-pointer whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                      active
                        ? 'bg-[var(--surface-card)] text-[var(--text-primary)] shadow-xs'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bảng phòng trọ */}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-line)] text-xs font-medium text-[var(--text-muted)]">
                  <th className="py-3 pl-3 pr-1.5">Phòng</th>
                  <th className="px-1.5 py-3 text-right">Số cũ</th>
                  <th className="w-[104px] px-1.5 py-3">Số mới</th>
                  <th className="px-1.5 py-3">Đã đóng</th>
                  <th className="w-[90px] px-1.5 py-3">Phát sinh (k)</th>
                  <th className="w-[160px] px-1.5 py-3">Ghi chú</th>
                  <th className="px-1.5 py-3 text-right">Điện</th>
                  <th className="px-1.5 py-3 text-right">Tổng tiền</th>
                  <th className="py-3 pl-1.5 pr-3 text-right">Trạng thái</th>
                </tr>
              </thead>
              <tbody onKeyDown={handleTableKeyDown}>
                {filteredRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={9}
                      className="px-4 py-10 text-center text-sm text-[var(--text-muted)]"
                    >
                      Không tìm thấy phòng phù hợp bộ lọc.
                    </td>
                  </tr>
                ) : (
                  filteredRows.map(({ room, index }) => {
                    const isSelected = index === safeIndex;
                    const valid = isMeterValid(room);
                    const usage = calcElectricityUsage(room);
                    const total = valid ? calcRoomTotal(room, state.price) : 0;
                    const remaining = valid ? total - Number(room.paid) : 0;
                    const hasPartialPaid =
                      valid && Number(room.paid) > 0 && remaining !== 0;
                    const showPaidInput =
                      hasPartialPaid || Boolean(openPaidEditors[room.room]);

                    let statusText = '';
                    let statusClass = 'text-[var(--text-muted)]';
                    if (!valid) {
                      statusText =
                        room.old === ''
                          ? 'Chờ chốt'
                          : room.new === ''
                            ? 'Chưa nhập'
                            : 'Sai số';
                      statusClass = 'font-medium text-[var(--warning)]';
                    } else if (remaining <= 0) {
                      statusText =
                        remaining < 0
                          ? `Dư ${formatNumber(-remaining)}k`
                          : 'Đã đủ';
                      statusClass = 'text-[var(--accent)]';
                    } else {
                      statusText = `Thiếu ${formatNumber(remaining)}k`;
                      statusClass = 'font-medium text-[var(--warning)]';
                    }

                    return (
                      <tr
                        key={room.room}
                        onClick={() => onSelectIndex(index)}
                        className={`cursor-pointer border-b border-[var(--border-line)] transition-colors last:border-b-0 ${
                          isSelected
                            ? 'bg-[var(--surface-active)]'
                            : 'hover:bg-[var(--surface-subtle)]/60'
                        }`}
                      >
                        {/* Phòng & tên khách */}
                        <td className="py-2 pl-3 pr-1.5">
                          <div className="flex items-baseline gap-1.5">
                            <span
                              className={`font-numeric text-sm font-semibold ${
                                isSelected
                                  ? 'text-[var(--accent)]'
                                  : 'text-[var(--text-primary)]'
                              }`}
                            >
                              {room.room}
                            </span>
                            {Number(room.debt) > 0 && (
                              <span className="text-[11px] font-medium text-[var(--warning)]">
                                nợ cũ
                              </span>
                            )}
                          </div>
                          <div className="max-w-[150px] truncate text-xs text-[var(--text-muted)]">
                            {room.name || 'Phòng trống'}
                          </div>
                        </td>

                        {/* Số điện cũ */}
                        <td className="font-numeric px-1.5 py-2 text-right text-[var(--text-secondary)]">
                          {room.old === '' ? '—' : formatNumber(Number(room.old))}
                        </td>

                        {/* Số điện mới */}
                        <td
                          className="px-1.5 py-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <FormattedNumberInput
                            disabled={isLocked}
                            dataCol="new"
                            ariaLabel={`Số điện mới phòng ${room.room}`}
                            value={room.new}
                            showZero
                            onFocus={() => {
                              if (index !== safeIndex) onSelectIndex(index);
                            }}
                            onValueChange={(nextVal) =>
                              onUpdateRoom(room.room, { new: nextVal })
                            }
                            placeholder="Nhập số"
                            className={`font-numeric min-h-[34px] w-[96px] rounded-md border bg-[var(--surface-canvas)] px-2 py-1 text-right text-sm text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-55 focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/20 ${
                              !valid && room.new !== ''
                                ? 'border-[var(--warning)]'
                                : 'border-[var(--border-line)]'
                            }`}
                          />
                        </td>

                        {/* Đã đóng (tick đóng đủ hoặc nút bút chì nhập số lẻ) */}
                        <td
                          className="px-1.5 py-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center gap-1.5 whitespace-nowrap">
                            <input
                              type="checkbox"
                              disabled={isLocked || !valid}
                              checked={valid && remaining <= 0}
                              aria-label={`Phòng ${room.room} đã đóng đủ`}
                              onChange={(e) => {
                                const checked = e.target.checked;
                                onUpdateRoom(room.room, {
                                  full: checked,
                                  paid: checked ? total : 0,
                                });
                              }}
                              className="h-[18px] w-[18px] cursor-pointer accent-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-45"
                            />

                            <button
                              type="button"
                              disabled={isLocked}
                              title="Nhập số tiền đã đóng (đóng thiếu hoặc dư)"
                              aria-label={`Nhập số tiền đã đóng phòng ${room.room}`}
                              onClick={() =>
                                setOpenPaidEditors((prev) => ({
                                  ...prev,
                                  [room.room]: !prev[room.room],
                                }))
                              }
                              className={`flex h-6 w-6 cursor-pointer items-center justify-center rounded border text-[11px] transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                                hasPartialPaid
                                  ? 'border-[#2f8a52] bg-[#86d69c] text-[#0d3b22]'
                                  : 'border-[var(--border-line)] bg-[var(--surface-card)] text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]'
                              }`}
                            >
                              <Pencil className="h-3 w-3" aria-hidden="true" />
                            </button>

                            {showPaidInput && (
                              <FormattedNumberInput
                                disabled={isLocked}
                                dataCol="paid"
                                value={room.paid}
                                placeholder="Số (k)"
                                ariaLabel={`Số tiền đã đóng phòng ${room.room}`}
                                onValueChange={(nextVal) =>
                                  onUpdateRoom(room.room, {
                                    full: false,
                                    paid: nextVal === '' ? 0 : nextVal,
                                  })
                                }
                                className="font-numeric min-h-[32px] w-[84px] rounded-md border border-[var(--border-line)] bg-[var(--surface-canvas)] px-2 py-1 text-right text-xs text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-55 focus:border-[var(--accent)] focus:outline-none"
                              />
                            )}
                          </div>
                        </td>

                        {/* Phát sinh / Tăng giảm (room.adj) */}
                        <td
                          className="px-1.5 py-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <FormattedNumberInput
                            allowNegative
                            disabled={isLocked}
                            dataCol="adj"
                            ariaLabel={`Phí tăng giảm phòng ${room.room}`}
                            value={room.adj}
                            placeholder="0"
                            onFocus={() => {
                              if (index !== safeIndex) onSelectIndex(index);
                            }}
                            onValueChange={(nextVal) =>
                              onUpdateRoom(room.room, {
                                adj: nextVal === '' ? 0 : nextVal,
                              })
                            }
                            className="font-numeric min-h-[34px] w-[82px] rounded-md border border-[var(--border-line)] bg-[var(--surface-canvas)] px-2 py-1 text-right text-sm text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-55 focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/20"
                          />
                        </td>

                        {/* Ghi chú (room.note) */}
                        <td
                          className="px-1.5 py-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <input
                            type="text"
                            disabled={isLocked}
                            data-col="note"
                            aria-label={`Ghi chú phí phòng ${room.room}`}
                            value={room.note || ''}
                            placeholder="Ghi chú"
                            onFocus={() => {
                              if (index !== safeIndex) onSelectIndex(index);
                            }}
                            onChange={(e) =>
                              onUpdateRoom(room.room, { note: e.target.value })
                            }
                            className="min-h-[34px] w-[150px] rounded-md border border-[var(--border-line)] bg-[var(--surface-canvas)] px-2 py-1 text-sm text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-55 focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/20"
                          />
                        </td>

                        {/* Điện tiêu thụ */}
                        <td className="font-numeric px-1.5 py-2 text-right text-[var(--text-secondary)]">
                          {valid ? formatNumber(usage) : '—'}
                        </td>

                        {/* Tổng tiền */}
                        <td
                          className={`font-numeric px-1.5 py-2 text-right font-semibold ${
                            valid
                              ? 'text-[var(--text-primary)]'
                              : 'text-[var(--warning)]'
                          }`}
                        >
                          {valid ? formatNumber(total) : '—'}
                        </td>

                        {/* Trạng thái */}
                        <td
                          className={`font-numeric py-2 pl-1.5 pr-3 text-right text-xs whitespace-nowrap ${statusClass}`}
                        >
                          {statusText}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Xem trước hóa đơn */}
        {selectedRoom && (
          <InvoicePanel room={selectedRoom} state={state} />
        )}
      </div>
    </div>
  );
}

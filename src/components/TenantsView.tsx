import { useRef, useState } from 'react';
import { ChevronDown, GripVertical, Plus, Search, Trash2 } from 'lucide-react';
import type { Room } from '../types/rental';
import { formatDecimalNumber, formatNumber } from '../utils/billing';
import { FormattedNumberInput } from './FormattedNumberInput';

interface TenantsViewProps {
  rooms: Room[];
  defaultPrice: number;
  onUpdateRoom: (roomNumber: number, patch: Partial<Room>) => void;
  onReorderRooms: (fromIndex: number, toIndex: number) => void;
  onAddRoom: () => void;
  onDeleteRoom: (roomNumber: number) => void;
}

interface CardMetric {
  top: number;
  bottom: number;
  height: number;
  centerY: number;
}

interface DragState {
  fromIndex: number;
  toIndex: number;
  dy: number;
  step: number;
}

interface FieldConfig {
  key: keyof Pick<
    Room,
    | 'name'
    | 'phone'
    | 'cccd'
    | 'home'
    | 'moveIn'
    | 'startMeter'
    | 'people'
    | 'price'
    | 'deposit'
    | 'rent'
    | 'water'
    | 'wifi'
  >;
  label: string;
  type: 'text' | 'number' | 'date';
  placeholder?: string;
}

const TENANT_FIELDS: FieldConfig[] = [
  { key: 'name', label: 'Tên người thuê', type: 'text', placeholder: 'Họ và tên' },
  { key: 'phone', label: 'Số điện thoại', type: 'text', placeholder: '09...' },
  { key: 'cccd', label: 'CCCD', type: 'text', placeholder: 'Số căn cước' },
  { key: 'home', label: 'Quê quán', type: 'text', placeholder: 'Tỉnh / thành phố' },
  { key: 'moveIn', label: 'Ngày vào', type: 'date' },
  {
    key: 'startMeter',
    label: 'Số điện ban đầu (tháng vào)',
    type: 'text',
    placeholder: 'Ví dụ: 12.050',
  },
  { key: 'people', label: 'Số người ở', type: 'number' },
  { key: 'price', label: 'Giá điện (k/kWh)', type: 'number' },
  { key: 'deposit', label: 'Tiền cọc (k)', type: 'number' },
  { key: 'rent', label: 'Tiền phòng (k)', type: 'number' },
  { key: 'water', label: 'Tiền nước (k)', type: 'number' },
  { key: 'wifi', label: 'Wifi (k)', type: 'number' },
];

/**
 * Màn hình "Khách thuê":
 * Xem và chỉnh sửa thông tin người thuê, số điện ban đầu, giá điện riêng và chi phí cố định.
 */
export function TenantsView({
  rooms,
  defaultPrice,
  onUpdateRoom,
  onReorderRooms,
  onAddRoom,
  onDeleteRoom,
}: TenantsViewProps) {
  const [expandedRoom, setExpandedRoom] = useState<number | null>(
    rooms[0]?.room ?? null
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [pendingDelete, setPendingDelete] = useState<number | null>(null);
  const [dragState, setDragState] = useState<DragState | null>(null);

  const cardRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const dragSessionRef = useRef<{
    pointerId: number;
    startY: number;
    fromIndex: number;
    toIndex: number;
    step: number;
    metrics: CardMetric[];
  } | null>(null);

  const query = searchQuery.trim().toLowerCase();
  const canReorder = !query && rooms.length > 1;
  const visibleRooms = rooms.filter((room) => {
    if (!query) return true;
    return (
      String(room.room).includes(query) ||
      room.name.toLowerCase().includes(query) ||
      room.phone.toLowerCase().includes(query)
    );
  });

  const toggleRoom = (roomNumber: number) => {
    if (dragSessionRef.current) return;
    setExpandedRoom((prev) => (prev === roomNumber ? null : roomNumber));
    setPendingDelete(null);
  };

  const handleDragStart = (
    e: React.PointerEvent<HTMLButtonElement>,
    index: number
  ) => {
    if (!canReorder || e.button > 0) return;
    e.preventDefault();
    e.stopPropagation();

    const metrics: CardMetric[] = visibleRooms.map((r) => {
      const el = cardRefs.current[r.room];
      const rect = el?.getBoundingClientRect();
      const top = rect?.top ?? 0;
      const height = rect?.height ?? 0;
      return {
        top,
        bottom: top + height,
        height,
        centerY: top + height / 2,
      };
    });

    const gap =
      metrics.length >= 2
        ? Math.max(0, metrics[1].top - metrics[0].bottom)
        : 10;
    const step = (metrics[index]?.height ?? 58) + gap;

    e.currentTarget.setPointerCapture(e.pointerId);
    dragSessionRef.current = {
      pointerId: e.pointerId,
      startY: e.clientY,
      fromIndex: index,
      toIndex: index,
      step,
      metrics,
    };
    setDragState({ fromIndex: index, toIndex: index, dy: 0, step });
  };

  const handleDragMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const session = dragSessionRef.current;
    if (!session || e.pointerId !== session.pointerId) return;

    const dy = e.clientY - session.startY;
    const dragCenterY = session.metrics[session.fromIndex].centerY + dy;

    let nextTo = session.fromIndex;
    for (let i = 0; i < session.metrics.length; i++) {
      if (i === session.fromIndex) continue;
      if (
        session.fromIndex < i &&
        dragCenterY > session.metrics[i].centerY
      ) {
        nextTo = Math.max(nextTo, i);
      } else if (
        session.fromIndex > i &&
        dragCenterY < session.metrics[i].centerY
      ) {
        nextTo = Math.min(nextTo, i);
      }
    }

    session.toIndex = nextTo;
    setDragState({
      fromIndex: session.fromIndex,
      toIndex: nextTo,
      dy,
      step: session.step,
    });
  };

  const handleDragEnd = (e: React.PointerEvent<HTMLButtonElement>) => {
    const session = dragSessionRef.current;
    if (!session || e.pointerId !== session.pointerId) return;

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    const { fromIndex, toIndex } = session;
    dragSessionRef.current = null;
    setDragState(null);

    if (fromIndex !== toIndex) {
      onReorderRooms(fromIndex, toIndex);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 border-b border-[var(--border-line)] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            Danh sách khách thuê
          </h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Bấm vào từng phòng để xem hoặc sửa thông tin. Tiền tính bằng nghìn đồng (k).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1 sm:flex-none">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm phòng, tên, SĐT..."
              className="min-h-[40px] w-full rounded-lg border border-[var(--border-line)] bg-[var(--surface-card)] py-2 pl-9 pr-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/20"
            />
          </div>

          <button
            type="button"
            onClick={onAddRoom}
            className="flex min-h-[40px] cursor-pointer items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--accent-contrast)] transition-colors hover:bg-[var(--accent-hover)]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Thêm phòng</span>
          </button>
        </div>
      </div>

      <div className="max-w-[820px] space-y-2.5">
        {visibleRooms.length === 0 ? (
          <div className="rounded-xl border border-[var(--border-line)] bg-[var(--surface-card)] px-4 py-10 text-center text-sm text-[var(--text-muted)]">
            Không tìm thấy phòng phù hợp.
          </div>
        ) : (
          visibleRooms.map((room, index) => {
            const isOpen = expandedRoom === room.room;
            const isConfirmingDelete = pendingDelete === room.room;
            const isDragging = dragState?.fromIndex === index;

            let offsetY = 0;
            if (dragState) {
              if (isDragging) {
                offsetY = dragState.dy;
              } else if (
                dragState.fromIndex < dragState.toIndex &&
                index > dragState.fromIndex &&
                index <= dragState.toIndex
              ) {
                offsetY = -dragState.step;
              } else if (
                dragState.fromIndex > dragState.toIndex &&
                index < dragState.fromIndex &&
                index >= dragState.toIndex
              ) {
                offsetY = dragState.step;
              }
            }

            return (
              <div
                key={room.room}
                ref={(el) => {
                  cardRefs.current[room.room] = el;
                }}
                style={
                  dragState
                    ? {
                        transform: `translate3d(0, ${offsetY}px, 0)`,
                        transition: isDragging
                          ? 'none'
                          : 'transform 180ms cubic-bezier(0.2, 0, 0, 1)',
                        zIndex: isDragging ? 20 : undefined,
                      }
                    : undefined
                }
                className={`relative overflow-hidden rounded-xl border bg-[var(--surface-card)] ${
                  isDragging
                    ? 'border-[var(--accent)] shadow-xl ring-2 ring-[var(--accent)]/25'
                    : 'border-[var(--border-line)]'
                }`}
              >
                <div className="flex min-h-[56px] w-full items-center transition-colors hover:bg-[var(--surface-subtle)]/50">
                  {canReorder && (
                    <button
                      type="button"
                      aria-label={`Kéo để sắp xếp phòng ${room.room}`}
                      title="Kéo để đổi vị trí"
                      onPointerDown={(e) => handleDragStart(e, index)}
                      onPointerMove={handleDragMove}
                      onPointerUp={handleDragEnd}
                      onPointerCancel={handleDragEnd}
                      className={`flex h-14 w-9 shrink-0 touch-none items-center justify-center self-stretch text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)] ${
                        isDragging ? 'cursor-grabbing text-[var(--accent)]' : 'cursor-grab'
                      }`}
                    >
                      <GripVertical className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => toggleRoom(room.room)}
                    aria-expanded={isOpen}
                    className={`flex min-h-[56px] min-w-0 flex-1 cursor-pointer items-center justify-between gap-4 py-3 pr-4 text-left ${
                      canReorder ? 'pl-1' : 'pl-4'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        <span className="font-numeric text-base font-semibold text-[var(--text-primary)]">
                          Phòng {room.room}
                        </span>
                        <span aria-hidden="true" className="text-[var(--text-muted)]">
                          ·
                        </span>
                        <span className="truncate text-sm font-medium text-[var(--text-secondary)]">
                          {room.name || 'Phòng trống'}
                        </span>
                      </div>
                      <div className="font-numeric mt-0.5 text-xs text-[var(--text-muted)]">
                        Giá phòng {formatNumber(room.rent)}k · {formatNumber(room.people)} người · Điện{' '}
                        {formatDecimalNumber(room.price ?? defaultPrice)}k/kWh
                        {room.deposit > 0 ? ` · Cọc ${formatNumber(room.deposit)}k` : ''}
                        {room.moveIn ? ` · Vào ngày ${room.moveIn}` : ''}
                      </div>
                    </div>

                    <ChevronDown
                      aria-hidden="true"
                      className={`h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                </div>

                {isOpen && (
                  <div className="border-t border-[var(--border-line)] p-4 sm:p-5">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {TENANT_FIELDS.map((field) => {
                        const rawValue =
                          field.key === 'price'
                            ? (room.price ?? defaultPrice)
                            : (room[field.key] ?? '');

                        const isFormattedNumber =
                          field.type === 'number' || field.key === 'startMeter';
                        const isPriceField = field.key === 'price';
                        const inputClassName = `mt-1.5 min-h-[40px] w-full rounded-lg border border-[var(--border-line)] bg-[var(--surface-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] transition-colors focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/20 ${
                          isFormattedNumber ? 'font-numeric' : ''
                        }`;

                        return (
                          <label
                            key={field.key}
                            className="block text-xs font-medium text-[var(--text-secondary)]"
                          >
                            {field.label}
                            {isFormattedNumber ? (
                              <FormattedNumberInput
                                value={rawValue}
                                allowDecimal={isPriceField}
                                showZero={field.type === 'number'}
                                placeholder={field.placeholder}
                                onValueChange={(numeric, rawDigits) => {
                                  if (field.key === 'startMeter') {
                                    onUpdateRoom(room.room, {
                                      startMeter: rawDigits,
                                    });
                                    return;
                                  }
                                  onUpdateRoom(room.room, {
                                    [field.key]: numeric === '' ? 0 : numeric,
                                  });
                                }}
                                className={inputClassName}
                              />
                            ) : (
                              <input
                                type={field.type}
                                placeholder={field.placeholder}
                                value={rawValue}
                                onChange={(e) =>
                                  onUpdateRoom(room.room, {
                                    [field.key]: e.target.value,
                                  })
                                }
                                className={inputClassName}
                              />
                            )}
                          </label>
                        );
                      })}
                    </div>

                    <div className="mt-4 flex items-center justify-end border-t border-[var(--border-line)] pt-3">
                      <button
                        type="button"
                        onClick={() => {
                          if (!isConfirmingDelete) {
                            setPendingDelete(room.room);
                            return;
                          }
                          setPendingDelete(null);
                          onDeleteRoom(room.room);
                        }}
                        className={`flex min-h-[38px] cursor-pointer items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                          isConfirmingDelete
                            ? 'bg-[var(--warning)] text-white'
                            : 'text-[var(--warning)] hover:bg-[var(--warning-soft)]'
                        }`}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {isConfirmingDelete
                            ? `Bấm lần nữa để xóa phòng ${room.room}`
                            : 'Xóa phòng này'}
                        </span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

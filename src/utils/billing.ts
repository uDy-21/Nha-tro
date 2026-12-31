import type {
  BillingSummary,
  InvoiceLine,
  MonthlyBook,
  RentalState,
  Room,
} from '../types/rental';

/** Các trường reset khi tạo tháng mới */
const MONTHLY_RESET_FIELDS: Partial<Room> = {
  baseOld: undefined,
  baseDebt: undefined,
  new: '',
  old: '',
  debt: 0,
  paid: 0,
  full: false,
  extra: 0,
  adj: 0,
  note: '',
};

/** Các trường thông tin khách thuê sẽ đồng bộ sang các tháng sau chưa chốt */
const TENANT_SYNC_KEYS: Array<keyof Room> = [
  'startMeter',
  'name',
  'phone',
  'cccd',
  'home',
  'moveIn',
  'deposit',
  'people',
  'price',
  'rent',
  'water',
  'wifi',
];

/** Định dạng số nguyên theo chuẩn Việt Nam (ví dụ: 11.914 hoặc -1.500) */
export function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return '0';
  const rounded = Math.round(value);
  const sign = rounded < 0 ? '-' : '';
  const digits = String(Math.abs(rounded));
  return sign + digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** Định dạng số có thể có phần thập phân theo chuẩn Việt Nam (ví dụ: 1.234,5) */
export function formatDecimalNumber(value: number): string {
  if (!Number.isFinite(value)) return '0';
  const sign = value < 0 ? '-' : '';
  const [intPart, decPart] = String(Math.abs(value)).split('.');
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return decPart ? `${sign}${formattedInt},${decPart}` : `${sign}${formattedInt}`;
}

/** Định dạng chuỗi số thô (dùng cho ô nhập) theo dạng x.xxx (ví dụ: "12068" -> "12.068") */
export function formatInputNumber(
  raw: string,
  options: { allowNegative?: boolean; allowDecimal?: boolean } = {}
): string {
  const { allowNegative = false, allowDecimal = false } = options;
  if (!raw) return '';

  const isNegative = allowNegative && raw.trimStart().startsWith('-');
  let cleaned = raw.replace(/\./g, '');

  if (allowDecimal) {
    cleaned = cleaned.replace(/[^\d,]/g, '');
    const commaIdx = cleaned.indexOf(',');
    if (commaIdx !== -1) {
      const intPart = cleaned.slice(0, commaIdx).replace(/^0+(?=\d)/, '');
      const decPart = cleaned.slice(commaIdx + 1).replace(/,/g, '');
      const formattedInt = (intPart || '0').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
      return `${isNegative ? '-' : ''}${formattedInt},${decPart}`;
    }
  } else {
    cleaned = cleaned.replace(/\D/g, '');
  }

  if (!cleaned) return isNegative ? '-' : '';

  const normalizedInt = cleaned.replace(/^0+(?=\d)/, '');
  const formattedInt = normalizedInt.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${isNegative ? '-' : ''}${formattedInt}`;
}

/** Chuyển chuỗi số định dạng Việt Nam (ví dụ: "12.068" hoặc "3,5") sang số thực */
export function parseFormattedNumber(formatted: string): number {
  if (!formatted || formatted === '-') return 0;
  const normalized = formatted.replace(/\./g, '').replace(',', '.');
  const num = Number(normalized);
  return Number.isFinite(num) ? num : 0;
}

/** Định dạng tiền từ đơn vị nghìn đồng sang VNĐ đầy đủ (ví dụ: 3.616.000đ) */
export function formatVnd(amountInThousand: number): string {
  return `${formatNumber(amountInThousand * 1000)}đ`;
}

/** Định dạng nhãn tháng/năm (ví dụ: 11/2026) */
export function formatMonthYear(state: Pick<RentalState, 'm' | 'y'>): string {
  return `${state.m}/${state.y}`;
}

/** Lấy đơn giá điện áp dụng cho từng phòng (ưu tiên giá riêng của phòng) */
export function getRoomPrice(room: Room, defaultPrice: number): number {
  return Number(room.price ?? defaultPrice);
}

/** Kiểm tra chỉ số điện cũ & mới của phòng đã hợp lệ hay chưa */
export function isMeterValid(room: Room): boolean {
  return (
    room.new !== '' &&
    room.old !== '' &&
    Number(room.new) >= Number(room.old)
  );
}

/** Tính số điện tiêu thụ trong tháng (kWh) */
export function calcElectricityUsage(room: Room): number {
  if (!isMeterValid(room)) return 0;
  return Number(room.new) - Number(room.old);
}

/** Tính tiền điện tháng này (nghìn đ) */
export function calcElectricityCost(room: Room, defaultPrice: number): number {
  return calcElectricityUsage(room) * getRoomPrice(room, defaultPrice);
}

/** Tính tổng các khoản phát sinh trong tháng này (chưa tính nợ cũ & tăng giảm) */
export function calcMonthSubtotal(room: Room, defaultPrice: number): number {
  return (
    Number(room.rent) +
    Number(room.water) +
    Number(room.wifi) +
    Number(room.extra) +
    calcElectricityCost(room, defaultPrice)
  );
}

/** Tính tổng cộng phải trả (bao gồm nợ cũ và tăng/giảm) */
export function calcRoomTotal(room: Room, defaultPrice: number): number {
  return (
    calcMonthSubtotal(room, defaultPrice) +
    Number(room.debt) +
    Number(room.adj)
  );
}

/** Tính số tiền còn thiếu (hoặc đóng dư nếu âm) */
export function calcRoomRemaining(room: Room, defaultPrice: number): number {
  return calcRoomTotal(room, defaultPrice) - Number(room.paid);
}

/** Danh sách 5 khoản thu chính hiển thị trên hóa đơn */
export function getInvoiceLines(room: Room, defaultPrice: number): InvoiceLine[] {
  const oldMeter = room.old === '' ? 0 : Number(room.old);
  const newMeter = room.new === '' ? oldMeter : Number(room.new);
  const unitPrice = getRoomPrice(room, defaultPrice);
  return [
    {
      label: 'Phòng',
      detail: '',
      amount: Number(room.rent),
    },
    {
      label: 'Điện',
      detail: `(${formatNumber(newMeter)} - ${formatNumber(oldMeter)}) × ${formatDecimalNumber(unitPrice)}k`,
      amount: calcElectricityCost(room, defaultPrice),
    },
    {
      label: 'Nước',
      detail: `Số người ở: ${formatNumber(Number(room.people))}`,
      amount: Number(room.water),
    },
    {
      label: 'Wifi',
      detail: '',
      amount: Number(room.wifi),
    },
    {
      label: 'Phát sinh',
      detail: '',
      amount: Number(room.extra),
    },
  ];
}

/** Tạo nội dung tin nhắn gửi khách qua Zalo */
export function buildZaloMessage(room: Room, state: RentalState): string {
  const lines = getInvoiceLines(room, state.price)
    .filter((item) => Number(item.amount) !== 0)
    .map(
      (item) =>
        `• ${item.label}${item.detail ? ` ${item.detail}` : ''}: ${formatVnd(item.amount)}`
    );

  const extraLines: string[] = [];
  if (Number(room.debt) !== 0) {
    extraLines.push(`• Còn thiếu tháng trước: ${formatVnd(room.debt)}`);
  }
  if (Number(room.adj) !== 0) {
    extraLines.push(`• Tăng giảm: ${formatVnd(room.adj)}`);
  }
  const noteText = (room.note ?? '').trim();
  if (noteText) {
    extraLines.push(`• Ghi chú: ${noteText}`);
  }

  return [
    `THÔNG BÁO TIỀN TRỌ ${formatMonthYear(state)} - Phòng ${room.room}`,
    ...lines,
    ...extraLines,
    `TỔNG CỘNG: ${formatVnd(calcRoomTotal(room, state.price))}`,
    '',
    `CK: ${state.bank} - ${state.acc} - ${state.owner}`,
  ].join('\n');
}

/** Tính toán số liệu tổng hợp toàn nhà trọ trong tháng */
export function calcBillingSummary(state: RentalState): BillingSummary {
  let due = 0;
  let debtDue = 0;
  let monthDue = 0;
  let rentTotal = 0;
  let electricTotal = 0;
  let waterWifiTotal = 0;
  let extraTotal = 0;
  let paid = 0;
  let waitingCount = 0;
  let validCount = 0;
  let settledCount = 0;
  let debtCount = 0;

  for (const room of state.rooms) {
    if (!isMeterValid(room)) {
      waitingCount++;
      continue;
    }
    const roomRent = Number(room.rent);
    const roomElec = calcElectricityCost(room, state.price);
    const roomWaterWifi = Number(room.water) + Number(room.wifi);
    const roomExtra = Number(room.extra) + Number(room.adj);
    const roomDebt = Number(room.debt);
    const roomMonthDue = roomRent + roomElec + roomWaterWifi + roomExtra;
    const roomTotal = roomMonthDue + roomDebt;
    const roomPaid = Number(room.paid);

    validCount++;
    rentTotal += roomRent;
    electricTotal += roomElec;
    waterWifiTotal += roomWaterWifi;
    extraTotal += roomExtra;
    debtDue += roomDebt;
    monthDue += roomMonthDue;
    due += roomTotal;
    paid += roomPaid;
    if (roomPaid >= roomTotal) {
      settledCount++;
    } else {
      debtCount++;
    }
  }

  return {
    due,
    debtDue,
    monthDue,
    rentTotal,
    electricTotal,
    waterWifiTotal,
    extraTotal,
    paid,
    remaining: due - paid,
    waitingCount,
    validCount,
    settledCount,
    debtCount,
  };
}

/** Tìm chỉ số tháng đầu tiên chưa chốt */
export function findFirstOpenMonthIndex(book: MonthlyBook): number {
  const idx = book.months.findIndex((m) => !m.closed);
  return idx < 0 ? book.months.length - 1 : idx;
}

/** Áp dụng số điện ban đầu (startMeter) cho các phòng mới vào đúng tháng này */
function applyStartMeter(month: RentalState): RentalState {
  const monthPrefix = `${month.y}-${String(month.m).padStart(2, '0')}`;
  const rooms = month.rooms.map((room) => {
    const startRaw = String(room.startMeter ?? '').trim();
    const matchesMoveIn =
      startRaw !== '' &&
      !Number.isNaN(Number(startRaw)) &&
      String(room.moveIn || '').startsWith(monthPrefix);

    if (matchesMoveIn) {
      return {
        ...room,
        baseOld: room.baseOld !== undefined ? room.baseOld : room.old,
        baseDebt: room.baseDebt !== undefined ? room.baseDebt : room.debt,
        old: Number(startRaw),
        debt: 0,
      };
    }

    if (room.baseOld !== undefined) {
      const { baseOld, baseDebt, ...rest } = room;
      return {
        ...rest,
        old: baseOld,
        debt: baseDebt ?? 0,
      };
    }

    return room;
  });

  return { ...month, rooms };
}

/** Chuyển số điện cũ & nợ giữa các tháng (chỉ chuyển khi tháng trước đã chốt) */
export function carryOverBook(book: MonthlyBook): MonthlyBook {
  if (book.months.length === 0) return book;
  const nextMonths: RentalState[] = [applyStartMeter(book.months[0])];

  for (let i = 1; i < book.months.length; i++) {
    const prev = nextMonths[i - 1];
    const curr = book.months[i];

    const updatedRooms = curr.rooms.map((room) => {
      const prevRoom = prev.rooms.find((p) => p.room === room.room);
      if (!prevRoom) return room;

      if (prev.closed) {
        const total = calcRoomTotal(prevRoom, prev.price);
        return {
          ...room,
          old: Number(prevRoom.new),
          debt: total - Number(prevRoom.paid),
        };
      }

      if (!curr.closed) {
        return {
          ...room,
          old: '' as const,
          debt: 0,
        };
      }

      return room;
    });

    nextMonths.push(applyStartMeter({ ...curr, rooms: updatedRooms }));
  }

  return { months: nextMonths };
}

/** Đồng bộ số tiền đã đóng đối với các phòng đang tick "đã đóng đủ" */
export function syncFullPayments(month: RentalState): RentalState {
  if (month.closed) return month;
  return {
    ...month,
    rooms: month.rooms.map((room) =>
      room.full && isMeterValid(room)
        ? { ...room, paid: calcRoomTotal(room, month.price) }
        : room
    ),
  };
}

/** Đồng bộ thông tin khách thuê từ tháng nguồn sang tất cả tháng sau chưa chốt */
export function syncTenantsToLaterMonths(
  book: MonthlyBook,
  sourceIndex: number
): MonthlyBook {
  const source = book.months[sourceIndex];
  if (!source) return book;

  const nextMonths = book.months.map((month, idx) => {
    if (idx <= sourceIndex || month.closed) return month;

    const syncedRooms = source.rooms.map((srcRoom) => {
      const existing = month.rooms.find((r) => r.room === srcRoom.room);
      if (!existing) {
        return {
          ...srcRoom,
          ...MONTHLY_RESET_FIELDS,
        } as Room;
      }
      const nextRoom: Room = { ...existing };
      for (const key of TENANT_SYNC_KEYS) {
        if (srcRoom[key] !== undefined) {
          (nextRoom as unknown as Record<string, unknown>)[key] = srcRoom[key];
        }
      }
      return nextRoom;
    });

    return { ...month, rooms: syncedRooms };
  });

  return { months: nextMonths };
}

/** Tạo tháng tiếp theo sau tháng cuối cùng trong sổ */
export function createNextMonth(lastMonth: RentalState): RentalState {
  const nextM = lastMonth.m >= 12 ? 1 : lastMonth.m + 1;
  const nextY = lastMonth.m >= 12 ? lastMonth.y + 1 : lastMonth.y;
  const copied: RentalState = JSON.parse(JSON.stringify(lastMonth));

  return {
    ...copied,
    m: nextM,
    y: nextY,
    closed: false,
    rooms: copied.rooms.map((r) => ({
      ...r,
      ...MONTHLY_RESET_FIELDS,
    })) as Room[],
  };
}

/** Tạo phòng trống mới theo số phòng tiếp theo gợi ý */
export function createEmptyRoom(existingRooms: Room[], defaultPrice = 4): Room {
  const maxRoom = existingRooms.reduce((max, r) => Math.max(max, r.room), 0);
  const suggestedRoom = maxRoom > 0 ? maxRoom + 1 : 101;
  return {
    room: suggestedRoom,
    name: '',
    price: defaultPrice,
    people: 1,
    rent: 2000,
    water: 120,
    wifi: 50,
    extra: 0,
    note: '',
    old: 0,
    new: '',
    debt: 0,
    adj: 0,
    paid: 0,
    full: false,
    moveIn: '',
    deposit: 0,
    phone: '',
    cccd: '',
    home: '',
  };
}

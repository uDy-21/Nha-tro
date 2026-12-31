import { DEFAULT_ROOM_EXTRAS, cloneInitialState } from '../data/initialData';
import type { MonthlyBook, RentalState, Room, ThemeMode } from '../types/rental';
import { findFirstOpenMonthIndex } from './billing';

/** Giữ nguyên khóa lưu trữ "tro-b65" để tương thích dữ liệu từ bản HTML cũ */
const STORAGE_KEY = 'tro-b65';
const THEME_KEY = 'tro-b65-theme';

export interface LoadedBook {
  book: MonthlyBook;
  viewIndex: number;
}

/** Chuẩn hóa dữ liệu phòng (bổ sung trường còn thiếu từ bản sao lưu cũ) */
export function normalizeRoom(raw: Partial<Room>): Room {
  const roomNum = Number(raw.room) || 0;
  const extras = DEFAULT_ROOM_EXTRAS[roomNum] ?? {
    moveIn: '',
    deposit: 0,
    phone: '',
    cccd: '',
    home: '',
  };

  return {
    ...extras,
    room: roomNum,
    name: String(raw.name ?? ''),
    people: Number(raw.people ?? 1),
    price: raw.price !== undefined ? Number(raw.price) : undefined,
    rent: Number(raw.rent ?? 0),
    water: Number(raw.water ?? 0),
    wifi: Number(raw.wifi ?? 0),
    extra: Number(raw.extra ?? 0),
    note: String(raw.note ?? ''),
    old:
      raw.old === '' || raw.old === undefined || raw.old === null
        ? ''
        : Number(raw.old),
    new:
      raw.new === '' || raw.new === undefined || raw.new === null
        ? ''
        : Number(raw.new),
    startMeter: raw.startMeter !== undefined ? String(raw.startMeter) : undefined,
    baseOld: raw.baseOld,
    baseDebt: raw.baseDebt,
    debt: Number(raw.debt ?? 0),
    adj: Number(raw.adj ?? 0),
    paid: Number(raw.paid ?? 0),
    full: Boolean(raw.full),
    moveIn: String(raw.moveIn ?? extras.moveIn),
    deposit: Number(raw.deposit ?? extras.deposit),
    phone: String(raw.phone ?? extras.phone),
    cccd: String(raw.cccd ?? extras.cccd),
    home: String(raw.home ?? extras.home),
  };
}

/** Chuẩn hóa dữ liệu một tháng */
export function normalizeMonth(raw: Partial<RentalState>): RentalState {
  if (!raw || !Array.isArray(raw.rooms) || raw.rooms.length === 0) {
    throw new Error('Dữ liệu phòng không hợp lệ');
  }

  return {
    m: Number(raw.m) || 1,
    y: Number(raw.y) || new Date().getFullYear(),
    price: Number(raw.price) || 4,
    owner: String(raw.owner ?? ''),
    acc: String(raw.acc ?? ''),
    bank: String(raw.bank ?? ''),
    closed: Boolean(raw.closed),
    rooms: raw.rooms.map((r) => normalizeRoom(r)),
  };
}

/** Chuyển đổi dữ liệu kiểu cũ (1 tháng hoặc có archive) sang sổ theo tháng */
export function toMonthlyBook(raw: unknown): MonthlyBook {
  const data = raw as Partial<MonthlyBook> &
    Partial<RentalState> & { archive?: RentalState[] };

  if (data && Array.isArray(data.months) && data.months.length > 0) {
    return { months: data.months.map((m) => normalizeMonth(m)) };
  }

  const archive = Array.isArray(data?.archive) ? data.archive : [];
  const current = normalizeMonth(data);
  return {
    months: [
      ...archive.map((m) => ({ ...normalizeMonth(m), closed: true })),
      { ...current, closed: Boolean(current.closed) },
    ],
  };
}

/** Đọc sổ theo tháng từ localStorage, tự chuyển dữ liệu kiểu cũ nếu có */
export function loadStoredBook(): LoadedBook {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { book: { months: [normalizeMonth(cloneInitialState())] }, viewIndex: 0 };
    }
    const parsed = JSON.parse(raw) as { S?: unknown; view?: number };
    if (parsed?.S) {
      const sObj = parsed.S as { months?: unknown };
      if (!sObj.months) {
        try {
          localStorage.setItem(`${STORAGE_KEY}-v1`, raw);
        } catch {
          // Bỏ qua nếu đầy bộ nhớ
        }
      }
      const book = toMonthlyBook(parsed.S);
      const viewIndex = Math.min(
        parsed.view ?? findFirstOpenMonthIndex(book),
        Math.max(0, book.months.length - 1)
      );
      return { book, viewIndex };
    }
  } catch {
    // Fallback dữ liệu mẫu nếu dữ liệu lưu bị lỗi
  }

  return { book: { months: [normalizeMonth(cloneInitialState())] }, viewIndex: 0 };
}

/** Lưu sổ theo tháng xuống localStorage */
export function saveStoredBook(book: MonthlyBook, viewIndex: number): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ S: book, view: viewIndex }));
    return true;
  } catch {
    return false;
  }
}

/** Đọc giao diện sáng/tối đã lưu hoặc theo hệ thống */
export function loadInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // Bỏ qua lỗi truy cập storage
  }
  if (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  ) {
    return 'dark';
  }
  return 'light';
}

/** Lưu tùy chọn giao diện sáng/tối */
export function saveThemePreference(theme: ThemeMode): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Bỏ qua lỗi truy cập storage
  }
}

/** Sao chép văn bản vào clipboard (có phương án dự phòng) */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      return ok;
    } catch {
      return false;
    }
  }
}

/** Tải file HTML độc lập đã được định dạng sạch sẽ để dùng offline */
export async function downloadStandaloneHtml(): Promise<boolean> {
  const filename = 'Tinh_tien_tro_B65.html';
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}${filename}`);
    if (!response.ok) throw new Error('Không tải được file');
    const htmlContent = await response.text();
    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return true;
  } catch {
    return false;
  }
}

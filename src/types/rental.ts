/**
 * Kiểu dữ liệu dùng chung cho ứng dụng quản lý & tính tiền trọ B65 (Sổ theo tháng).
 * Lưu ý: Tất cả các khoản tiền đều tính bằng đơn vị nghìn đồng (k).
 * Ví dụ: 2800 tương đương 2.800.000 đ.
 */

/** Thông tin một phòng trọ (giữ nguyên tên khóa tương thích với bản sao lưu cũ) */
export interface Room {
  /** Số phòng (ví dụ: 1, 101, 102, ...) */
  room: number;
  /** Tên người thuê / đại diện phòng */
  name: string;
  /** Số người ở */
  people: number;
  /** Đơn giá điện riêng cho phòng (nghìn đ/kWh); nếu trống sẽ dùng giá chung của tháng */
  price?: number;
  /** Tiền phòng cơ bản (nghìn đ/tháng) */
  rent: number;
  /** Tiền nước cố định (nghìn đ/tháng) */
  water: number;
  /** Tiền wifi (nghìn đ/tháng) */
  wifi: number;
  /** Chi phí phát sinh tháng này (nghìn đ) */
  extra: number;
  /** Ghi chú cho khoản tăng / giảm */
  note: string;
  /** Chỉ số điện cũ (kWh) — chuỗi rỗng khi tháng trước chưa chốt */
  old: number | '';
  /** Chỉ số điện mới (kWh) — chuỗi rỗng khi chưa nhập */
  new: number | '';
  /** Chỉ số điện ban đầu khi khách mới vào (áp dụng cho tháng khớp ngày vào) */
  startMeter?: string;
  /** Lưu tạm số điện cũ gốc khi ghi đè bằng startMeter */
  baseOld?: number | '';
  /** Lưu tạm nợ cũ gốc khi ghi đè bằng startMeter */
  baseDebt?: number;
  /** Tiền còn thiếu từ tháng trước (nghìn đ) */
  debt: number;
  /** Khoản phát sinh / tăng giảm (nghìn đ, có thể âm hoặc dương) */
  adj: number;
  /** Số tiền khách đã thanh toán trong tháng (nghìn đ) */
  paid: number;
  /** Đánh dấu phòng đã đóng đủ (tự động cập nhật paid bằng tổng tiền) */
  full?: boolean;
  /** Ngày vào ở (định dạng YYYY-MM-DD) */
  moveIn: string;
  /** Tiền cọc phòng (nghìn đ) */
  deposit: number;
  /** Số điện thoại người thuê */
  phone: string;
  /** Số căn cước công dân */
  cccd: string;
  /** Quê quán */
  home: string;
}

/** Dữ liệu của một tháng trong sổ */
export interface RentalState {
  /** Tên nhà trọ hiển thị trên thanh tiêu đề */
  houseName?: string;
  /** Tháng đang tính tiền (1–12) */
  m: number;
  /** Năm đang tính tiền */
  y: number;
  /** Đơn giá điện mặc định (nghìn đ/kWh) */
  price: number;
  /** Tên chủ tài khoản nhận tiền */
  owner: string;
  /** Số tài khoản ngân hàng */
  acc: string;
  /** Tên ngân hàng */
  bank: string;
  /** Ảnh mã QR tùy chỉnh (undefined: mặc định, "": đã xóa, data URL: ảnh tải lên) */
  qrCode?: string;
  /** Danh sách các phòng */
  rooms: Room[];
  /** Đã chốt tháng hay chưa (chốt rồi sẽ khóa sửa & chuyển số cũ/nợ sang tháng sau) */
  closed?: boolean;
  /** Tương thích ngược với bản cũ */
  archive?: RentalState[];
}

/** Sổ theo tháng: chứa nhiều tháng để chuyển qua lại tự do */
export interface MonthlyBook {
  months: RentalState[];
}

/** Một dòng khoản thu hiển thị trên hóa đơn */
export interface InvoiceLine {
  label: string;
  detail: string;
  amount: number;
}

/** Tổng hợp tài chính toàn nhà trọ trong tháng */
export interface BillingSummary {
  due: number;
  debtDue: number;
  monthDue: number;
  rentTotal: number;
  electricTotal: number;
  waterTotal: number;
  wifiTotal: number;
  paid: number;
  remaining: number;
  waitingCount: number;
  validCount: number;
  settledCount: number;
  debtCount: number;
}

export type ActiveTab = 'bill' | 'ten' | 'set';
export type RoomFilter = 'all' | 'unpaid' | 'settled' | 'invalid';
export type ThemeMode = 'light' | 'dark';

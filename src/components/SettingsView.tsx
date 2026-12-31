import { useRef, useState } from 'react';
import { Download, RotateCcw, Upload } from 'lucide-react';
import { VIETQR_IMAGE_URL } from '../data/initialData';
import type { MonthlyBook, RentalState } from '../types/rental';
import { toMonthlyBook } from '../utils/storage';

interface SettingsViewProps {
  state: RentalState;
  book: MonthlyBook;
  onUpdateBank: (patch: Pick<Partial<RentalState>, 'owner' | 'acc' | 'bank'>) => void;
  onRestoreBook: (nextBook: MonthlyBook) => void;
  onResetDefault: () => void;
}

/**
 * Màn hình "Cài đặt":
 * - Thông tin tài khoản nhận chuyển khoản (đồng bộ tất cả các tháng)
 * - Xem mã QR thanh toán hiện tại
 * - Sao lưu / khôi phục toàn bộ sổ theo tháng (tương thích bản sao lưu cũ)
 */
export function SettingsView({
  state,
  book,
  onUpdateBank,
  onRestoreBook,
  onResetDefault,
}: SettingsViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [statusTone, setStatusTone] = useState<'normal' | 'warn'>('normal');
  const [confirmReset, setConfirmReset] = useState(false);

  const handleDownloadBackup = () => {
    const serialized = JSON.stringify(book, null, 2);
    const blob = new Blob([serialized], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.download = 'sao-luu-tro-b65.json';
    link.href = url;
    link.click();
    URL.revokeObjectURL(url);
    setStatusTone('normal');
    setStatusMessage('Đã tải file sao lưu JSON.');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      const normalized = toMonthlyBook(parsed);
      onRestoreBook(normalized);
      setStatusTone('normal');
      setStatusMessage(
        `Đã khôi phục từ "${file.name}" (${normalized.months.length} tháng).`
      );
    } catch {
      setStatusTone('warn');
      setStatusMessage(
        'File JSON không hợp lệ. Vui lòng chọn đúng file sao lưu.'
      );
    }
  };

  const handleReset = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      setStatusTone('warn');
      setStatusMessage('Bấm lần nữa để xóa hết và đặt lại dữ liệu mẫu.');
      return;
    }
    setConfirmReset(false);
    onResetDefault();
    setStatusTone('normal');
    setStatusMessage('Đã đặt lại dữ liệu mẫu.');
  };

  const inputClass =
    'mt-1.5 min-h-[40px] w-full rounded-lg border border-[var(--border-line)] bg-[var(--surface-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] transition-colors focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/20';

  return (
    <div className="space-y-5">
      <div className="border-b border-[var(--border-line)] pb-5">
        <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
          Cài đặt & sao lưu
        </h1>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          Chỉnh tài khoản nhận tiền và sao lưu dữ liệu trên trình duyệt.
        </p>
      </div>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1.25fr)_320px]">
        <div className="space-y-5">
          {/* Cài đặt chung (chỉ còn thông tin tài khoản) */}
          <section className="rounded-xl border border-[var(--border-line)] bg-[var(--surface-card)] p-4 sm:p-5">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Cài đặt chung
            </h2>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block text-xs font-medium text-[var(--text-secondary)] sm:col-span-2">
                Chủ tài khoản
                <input
                  type="text"
                  value={state.owner}
                  onChange={(e) => onUpdateBank({ owner: e.target.value })}
                  className={inputClass}
                />
              </label>

              <label className="block text-xs font-medium text-[var(--text-secondary)]">
                Số tài khoản
                <input
                  type="text"
                  value={state.acc}
                  onChange={(e) => onUpdateBank({ acc: e.target.value })}
                  className={`${inputClass} font-numeric`}
                />
              </label>

              <label className="block text-xs font-medium text-[var(--text-secondary)]">
                Ngân hàng
                <input
                  type="text"
                  value={state.bank}
                  onChange={(e) => onUpdateBank({ bank: e.target.value })}
                  className={inputClass}
                />
              </label>
            </div>
          </section>

          {/* Sao lưu / Khôi phục */}
          <section className="rounded-xl border border-[var(--border-line)] bg-[var(--surface-card)] p-4 sm:p-5">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Sao lưu & khôi phục dữ liệu
            </h2>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Dùng chung khóa lưu trữ tro-b65, tương thích hoàn toàn với bản sao lưu cũ.
            </p>

            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleDownloadBackup}
                className="flex min-h-[40px] cursor-pointer items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--accent-contrast)] transition-colors hover:bg-[var(--accent-hover)]"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Tải file JSON</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex min-h-[40px] cursor-pointer items-center gap-2 whitespace-nowrap shrink-0 rounded-lg border border-[var(--accent)] bg-[var(--surface-card)] px-4 py-2 text-sm font-medium text-[var(--accent)] transition-colors hover:bg-[var(--accent-soft)]"
              >
                <Upload className="h-4 w-4" aria-hidden="true" />
                <span>Nhập file JSON</span>
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleImportFile}
                className="hidden"
                aria-label="Chọn file sao lưu JSON"
              />
            </div>

            {statusMessage && (
              <p
                role="status"
                aria-live="polite"
                className={`mt-2 text-sm ${
                  statusTone === 'warn'
                    ? 'font-medium text-[var(--warning)]'
                    : 'text-[var(--accent)]'
                }`}
              >
                {statusMessage}
              </p>
            )}

            <div className="mt-4 border-t border-[var(--border-line)] pt-4">
              <button
                type="button"
                onClick={handleReset}
                className={`flex min-h-[38px] cursor-pointer items-center gap-2 whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  confirmReset
                    ? 'bg-[var(--warning)] text-white'
                    : 'text-[var(--warning)] hover:bg-[var(--warning-soft)]'
                }`}
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {confirmReset
                    ? 'Bấm lần nữa để đặt lại dữ liệu mẫu ban đầu'
                    : 'Đặt lại dữ liệu mẫu ban đầu'}
                </span>
              </button>
            </div>
          </section>
        </div>

        <aside className="rounded-xl border border-[var(--border-line)] bg-[var(--surface-card)] p-4 sm:p-5">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Mã QR nhận tiền
          </h2>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Tự động gắn vào góc phải mỗi hóa đơn ảnh.
          </p>
          <div className="mt-3 overflow-hidden rounded-lg border border-[var(--border-line)] bg-white p-2">
            <img
              src={VIETQR_IMAGE_URL}
              alt="Mã QR chuyển khoản Vietcombank B65"
              className="block h-auto w-full rounded"
            />
          </div>
          <div className="mt-3 space-y-1 text-xs text-[var(--text-secondary)]">
            <div className="font-medium text-[var(--text-primary)]">{state.owner}</div>
            <div className="font-numeric">
              {state.acc} · {state.bank}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

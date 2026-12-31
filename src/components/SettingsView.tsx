import { useEffect, useRef, useState } from 'react';
import {
  Download,
  ImagePlus,
  Pencil,
  RotateCcw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { VIETQR_IMAGE_URL } from '../data/initialData';
import type { MonthlyBook, RentalState } from '../types/rental';
import { toMonthlyBook } from '../utils/storage';
import { QrEditorModal } from './QrEditorModal';

type GeneralSettingsPatch = Pick<
  RentalState,
  'houseName' | 'owner' | 'acc' | 'bank'
>;

interface SettingsViewProps {
  state: RentalState;
  book: MonthlyBook;
  onSaveGeneral: (patch: GeneralSettingsPatch) => void;
  onUpdateQrCode: (qrCode: string) => void;
  onRestoreBook: (nextBook: MonthlyBook) => void;
  onResetDefault: () => void;
}

/**
 * Màn hình "Cài đặt":
 * - Tên nhà trọ & thông tin tài khoản nhận chuyển khoản (bấm Lưu để áp dụng cho tất cả các tháng)
 * - Xem mã QR thanh toán hiện tại
 * - Sao lưu / khôi phục toàn bộ sổ theo tháng (tương thích bản sao lưu cũ)
 */
export function SettingsView({
  state,
  book,
  onSaveGeneral,
  onUpdateQrCode,
  onRestoreBook,
  onResetDefault,
}: SettingsViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const qrFileInputRef = useRef<HTMLInputElement | null>(null);
  const [houseNameDraft, setHouseNameDraft] = useState(
    state.houseName || 'Phòng trọ B65'
  );
  const [ownerDraft, setOwnerDraft] = useState(state.owner);
  const [accDraft, setAccDraft] = useState(state.acc);
  const [bankDraft, setBankDraft] = useState(state.bank);
  const [generalMessage, setGeneralMessage] = useState('');
  const [qrMessage, setQrMessage] = useState('');
  const [qrTone, setQrTone] = useState<'normal' | 'warn'>('normal');
  const [editingQrSrc, setEditingQrSrc] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [statusTone, setStatusTone] = useState<'normal' | 'warn'>('normal');
  const [confirmReset, setConfirmReset] = useState(false);

  const qrPreviewSrc =
    state.qrCode === undefined ? VIETQR_IMAGE_URL : state.qrCode;

  // Đồng bộ lại ô nhập khi khôi phục JSON hoặc đặt lại dữ liệu mẫu
  useEffect(() => {
    setHouseNameDraft(state.houseName || 'Phòng trọ B65');
    setOwnerDraft(state.owner);
    setAccDraft(state.acc);
    setBankDraft(state.bank);
  }, [state.houseName, state.owner, state.acc, state.bank]);

  const handleSaveGeneral = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleanedName = houseNameDraft.trim() || 'Phòng trọ B65';
    setHouseNameDraft(cleanedName);
    onSaveGeneral({
      houseName: cleanedName,
      owner: ownerDraft.trim(),
      acc: accDraft.trim(),
      bank: bankDraft.trim(),
    });
    setGeneralMessage('Đã lưu cài đặt chung.');
  };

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

  const handleUploadQrImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setQrTone('warn');
      setQrMessage('Vui lòng chọn đúng file ảnh (PNG, JPG, WebP...).');
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => {
      setQrTone('warn');
      setQrMessage('Không đọc được file ảnh, vui lòng thử lại.');
    };
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      setQrMessage('');
      setEditingQrSrc(dataUrl);
    };
    reader.readAsDataURL(file);
  };

  const handleDeleteQrImage = () => {
    onUpdateQrCode('');
    setQrTone('normal');
    setQrMessage('Đã xóa ảnh QR khỏi hóa đơn.');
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
          Chỉnh tên nhà trọ, tài khoản nhận tiền và sao lưu dữ liệu trên trình duyệt.
        </p>
      </div>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1.25fr)_320px]">
        <div className="space-y-5">
          {/* Cài đặt chung */}
          <form
            onSubmit={handleSaveGeneral}
            className="rounded-xl border border-[var(--border-line)] bg-[var(--surface-card)] p-4 sm:p-5"
          >
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Cài đặt chung
            </h2>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block text-xs font-medium text-[var(--text-secondary)] sm:col-span-2">
                Tên nhà trọ
                <input
                  type="text"
                  value={houseNameDraft}
                  placeholder="Ví dụ: Phòng trọ B65"
                  onChange={(e) => {
                    setHouseNameDraft(e.target.value);
                    if (generalMessage) setGeneralMessage('');
                  }}
                  className={inputClass}
                />
              </label>

              <label className="block text-xs font-medium text-[var(--text-secondary)] sm:col-span-2">
                Chủ tài khoản
                <input
                  type="text"
                  value={ownerDraft}
                  onChange={(e) => {
                    setOwnerDraft(e.target.value);
                    if (generalMessage) setGeneralMessage('');
                  }}
                  className={inputClass}
                />
              </label>

              <label className="block text-xs font-medium text-[var(--text-secondary)]">
                Số tài khoản
                <input
                  type="text"
                  value={accDraft}
                  onChange={(e) => {
                    setAccDraft(e.target.value);
                    if (generalMessage) setGeneralMessage('');
                  }}
                  className={`${inputClass} font-numeric`}
                />
              </label>

              <label className="block text-xs font-medium text-[var(--text-secondary)]">
                Ngân hàng
                <input
                  type="text"
                  value={bankDraft}
                  onChange={(e) => {
                    setBankDraft(e.target.value);
                    if (generalMessage) setGeneralMessage('');
                  }}
                  className={inputClass}
                />
              </label>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-line)] pt-4">
              <p
                role="status"
                aria-live="polite"
                className="text-sm text-[var(--accent)]"
              >
                {generalMessage}
              </p>

              <button
                type="submit"
                className="flex min-h-[40px] cursor-pointer items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--accent-contrast)] transition-colors hover:bg-[var(--accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
              >
                <Save className="h-4 w-4" aria-hidden="true" />
                <span>Lưu thay đổi</span>
              </button>
            </div>
          </form>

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

          <input
            ref={qrFileInputRef}
            type="file"
            accept="image/*"
            onChange={handleUploadQrImage}
            className="hidden"
            aria-label="Chọn ảnh mã QR"
          />

          {qrPreviewSrc ? (
            <div className="group relative mt-3 overflow-hidden rounded-lg border border-[var(--border-line)] bg-white p-2">
              <img
                src={qrPreviewSrc}
                alt="Mã QR chuyển khoản"
                className="block h-auto w-full rounded"
              />
              <div className="pointer-events-auto absolute inset-0 flex items-center justify-center gap-2 rounded-lg bg-black/55 opacity-100 transition-opacity duration-150 sm:pointer-events-none sm:opacity-0 sm:group-hover:pointer-events-auto sm:group-hover:opacity-100 sm:group-focus-within:pointer-events-auto sm:group-focus-within:opacity-100">
                <button
                  type="button"
                  onClick={() => setEditingQrSrc(qrPreviewSrc)}
                  className="flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-[#1c211d] shadow-sm transition-colors hover:bg-[#f0f3ee] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Chỉnh sửa</span>
                </button>
                <button
                  type="button"
                  onClick={handleDeleteQrImage}
                  className="flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg bg-[#b3421c] px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#993616] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Xóa</span>
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => qrFileInputRef.current?.click()}
              className="mt-3 flex min-h-[200px] w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-[var(--border-line)] bg-[var(--surface-canvas)] p-4 text-center text-sm text-[var(--text-muted)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
            >
              <ImagePlus className="h-6 w-6" aria-hidden="true" />
              <span className="font-medium">Tải ảnh mã QR lên</span>
              <span className="text-xs opacity-80">Hỗ trợ PNG, JPG, WebP</span>
            </button>
          )}

          {qrMessage && (
            <p
              role="status"
              aria-live="polite"
              className={`mt-2 text-xs ${
                qrTone === 'warn'
                  ? 'font-medium text-[var(--warning)]'
                  : 'text-[var(--accent)]'
              }`}
            >
              {qrMessage}
            </p>
          )}

          <div className="mt-3 space-y-1 text-xs text-[var(--text-secondary)]">
            <div className="font-medium text-[var(--text-primary)]">{state.owner}</div>
            <div className="font-numeric">
              {state.acc} · {state.bank}
            </div>
          </div>
        </aside>
      </div>

      {editingQrSrc && (
        <QrEditorModal
          imageSrc={editingQrSrc}
          onClose={() => setEditingQrSrc(null)}
          onSave={(croppedDataUrl) => {
            onUpdateQrCode(croppedDataUrl);
            setEditingQrSrc(null);
            setQrTone('normal');
            setQrMessage('Đã lưu ảnh QR.');
          }}
        />
      )}
    </div>
  );
}

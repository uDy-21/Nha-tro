import { useEffect, useRef, useState } from 'react';
import { Copy, Download, MessageSquare } from 'lucide-react';
import { VIETQR_IMAGE_URL } from '../data/initialData';
import type { RentalState, Room } from '../types/rental';
import { buildZaloMessage, isMeterValid } from '../utils/billing';
import { canvasToPngBlob, drawInvoiceCanvas } from '../utils/invoiceCanvas';
import { copyTextToClipboard } from '../utils/storage';

interface InvoicePanelProps {
  room: Room;
  state: RentalState;
}

/**
 * Khung xem trước hóa đơn (Canvas) kèm các nút gửi khách:
 * Copy ảnh hóa đơn, Tải ảnh PNG, Copy / Xem tin nhắn Zalo.
 */
export function InvoicePanel({ room, state }: InvoicePanelProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const qrRef = useRef<HTMLImageElement | null>(null);

  const [qrVersion, setQrVersion] = useState(0);
  const [statusMessage, setStatusMessage] = useState('');
  const [statusTone, setStatusTone] = useState<'normal' | 'warn'>('normal');
  const [fallbackImageUrl, setFallbackImageUrl] = useState<string | null>(null);
  const [showMessageBox, setShowMessageBox] = useState(false);

  const qrSrc = state.qrCode === undefined ? VIETQR_IMAGE_URL : state.qrCode;

  // Tải ảnh mã QR mỗi khi nguồn QR thay đổi hoặc bị xóa
  useEffect(() => {
    if (!qrSrc) {
      qrRef.current = null;
      setQrVersion((v) => v + 1);
      return;
    }
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      qrRef.current = img;
      setQrVersion((v) => v + 1);
    };
    img.onerror = () => {
      if (cancelled) return;
      qrRef.current = null;
      setQrVersion((v) => v + 1);
    };
    img.src = qrSrc;
    return () => {
      cancelled = true;
    };
  }, [qrSrc]);

  // Vẽ lại hóa đơn mỗi khi dữ liệu phòng, cài đặt hoặc ảnh QR thay đổi
  useEffect(() => {
    if (!canvasRef.current) return;
    drawInvoiceCanvas(canvasRef.current, room, state, qrRef.current);
    setFallbackImageUrl(null);
    setStatusMessage('');
  }, [room, state, qrVersion]);

  const messageText = buildZaloMessage(room, state);
  const valid = isMeterValid(room);

  const ensureValid = (): boolean => {
    if (valid) return true;
    setStatusTone('warn');
    setStatusMessage('Nhập số điện mới hợp lệ trước khi sao chép.');
    return false;
  };

  const handleCopyImage = async () => {
    if (!ensureValid() || !canvasRef.current) return;
    try {
      const blob = await canvasToPngBlob(canvasRef.current);
      if (!blob) throw new Error('Không tạo được ảnh');
      await navigator.clipboard.write([
        new ClipboardItem({ 'image/png': blob }),
      ]);
      setFallbackImageUrl(null);
      setStatusTone('normal');
      setStatusMessage(
        `Đã copy ảnh hóa đơn phòng ${room.room}, dán vào Zalo là xong.`
      );
    } catch {
      // Khi trình duyệt chặn ghi ảnh vào clipboard thì hiện ảnh thường để nhấn giữ/chuột phải copy
      setFallbackImageUrl(canvasRef.current.toDataURL('image/png'));
      setStatusTone('warn');
      setStatusMessage(
        'Trình duyệt chặn copy ảnh: nhấn giữ hoặc chuột phải vào ảnh → Sao chép.'
      );
    }
  };

  const handleDownloadImage = () => {
    if (!ensureValid() || !canvasRef.current) return;
    const link = document.createElement('a');
    link.download = `hoa-don-P${room.room}-T${state.m}-${state.y}.png`;
    link.href = canvasRef.current.toDataURL('image/png');
    link.click();
    setStatusTone('normal');
    setStatusMessage(`Đã tải ảnh hóa đơn phòng ${room.room}.`);
  };

  const handleCopyMessage = async () => {
    if (!ensureValid()) return;
    const ok = await copyTextToClipboard(messageText);
    if (ok) {
      setStatusTone('normal');
      setStatusMessage('Đã copy tin nhắn, dán vào Zalo là xong.');
    } else {
      setShowMessageBox(true);
      setStatusTone('warn');
      setStatusMessage('Hãy bôi đen và copy đoạn tin nhắn bên dưới.');
    }
  };

  return (
    <div className="rounded-xl border border-[var(--border-line)] bg-[var(--surface-card)] p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
        <div>
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Hóa đơn phòng {room.room}
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            {room.name || 'Chưa ghi tên người thuê'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowMessageBox((prev) => !prev)}
          className="cursor-pointer text-xs font-medium text-[var(--accent)] hover:underline whitespace-nowrap shrink-0"
        >
          {showMessageBox ? 'Ẩn tin nhắn chữ' : 'Xem tin nhắn chữ'}
        </button>
      </div>

      {/* Nhóm nút thao tác */}
      <div className="flex flex-wrap gap-2 pb-3">
        <button
          type="button"
          onClick={handleCopyImage}
          className="flex min-h-[40px] cursor-pointer items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--accent-contrast)] transition-colors hover:bg-[var(--accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
        >
          <Copy className="h-4 w-4" aria-hidden="true" />
          <span>Copy ảnh hóa đơn</span>
        </button>

        <button
          type="button"
          onClick={handleCopyMessage}
          className="flex min-h-[40px] cursor-pointer items-center gap-2 whitespace-nowrap shrink-0 rounded-lg border border-[var(--accent)] bg-[var(--surface-card)] px-4 py-2 text-sm font-medium text-[var(--accent)] transition-colors hover:bg-[var(--accent-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
        >
          <MessageSquare className="h-4 w-4" aria-hidden="true" />
          <span>Copy tin nhắn</span>
        </button>

        <button
          type="button"
          onClick={handleDownloadImage}
          aria-label="Tải ảnh PNG"
          className="flex min-h-[40px] cursor-pointer items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-[var(--border-line)] bg-[var(--surface-card)] px-3 py-2 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          <span>Tải ảnh</span>
        </button>
      </div>

      {/* Phản hồi sau khi bấm sao chép */}
      {statusMessage && (
        <p
          role="status"
          aria-live="polite"
          className={`mb-3 text-sm ${
            statusTone === 'warn'
              ? 'font-medium text-[var(--warning)]'
              : 'text-[var(--accent)]'
          }`}
        >
          {statusMessage}
        </p>
      )}

      {/* Khung xem trước tin nhắn văn bản */}
      {showMessageBox && (
        <div className="mb-3">
          <textarea
            readOnly
            rows={8}
            value={messageText}
            onFocus={(e) => e.currentTarget.select()}
            className="w-full rounded-lg border border-[var(--border-line)] bg-[var(--surface-canvas)] p-3 text-sm leading-relaxed text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
          />
        </div>
      )}

      {/* Bản vẽ hóa đơn (hoặc ảnh dự phòng nếu clipboard chặn ghi ảnh) */}
      <div className="overflow-hidden rounded-lg border border-[var(--border-line)] bg-white">
        <canvas
          ref={canvasRef}
          className={`block h-auto w-full ${fallbackImageUrl ? 'hidden' : ''}`}
        />
        {fallbackImageUrl && (
          <img
            src={fallbackImageUrl}
            alt={`Hóa đơn phòng ${room.room}`}
            className="block h-auto w-full"
          />
        )}
      </div>
    </div>
  );
}

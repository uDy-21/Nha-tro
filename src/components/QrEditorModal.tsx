import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Minus, Plus, RotateCcw, X } from 'lucide-react';

interface QrEditorModalProps {
  imageSrc: string;
  onSave: (croppedDataUrl: string) => void;
  onClose: () => void;
}

/** Kích thước khung chỉnh trùng khớp 1:1 với ô mã QR trên hóa đơn (286×308) */
const FRAME_W = 286;
const FRAME_H = 308;
const EXPORT_SCALE = 2;
const MIN_ZOOM = 0.5;
const MAX_ZOOM = 3;

/**
 * Hộp thoại kéo thả vị trí và phóng to/thu nhỏ ảnh mã QR.
 * Xuất ra ảnh PNG độ nét gấp đôi (572×616) khớp chính xác khung trên hóa đơn.
 */
export function QrEditorModal({
  imageSrc,
  onSave,
  onClose,
}: QrEditorModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);

  const [currentSrc, setCurrentSrc] = useState(imageSrc);
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(
    null
  );
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const handleImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    imgRef.current = img;
    setNaturalSize({ w: img.naturalWidth, h: img.naturalHeight });
    setErrorMsg('');
  };

  const baseScale = naturalSize
    ? Math.min(FRAME_W / naturalSize.w, FRAME_H / naturalSize.h)
    : 1;
  const drawW = naturalSize ? naturalSize.w * baseScale * zoom : FRAME_W;
  const drawH = naturalSize ? naturalSize.h * baseScale * zoom : FRAME_H;
  const drawLeft = (FRAME_W - drawW) / 2 + offset.x;
  const drawTop = (FRAME_H - drawH) / 2 + offset.y;

  const clampZoom = (next: number) =>
    Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(next * 100) / 100));

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button > 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: offset.x,
      originY: offset.y,
    };
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || e.pointerId !== drag.pointerId) return;
    setOffset({
      x: drag.originX + (e.clientX - drag.startX),
      y: drag.originY + (e.clientY - drag.startY),
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || e.pointerId !== drag.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragRef.current = null;
    setIsDragging(false);
  };

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const step = e.deltaY < 0 ? 0.1 : -0.1;
      setZoom((prev) => clampZoom(prev + step));
    };
    frame.addEventListener('wheel', onWheel, { passive: false });
    return () => frame.removeEventListener('wheel', onWheel);
  }, []);

  const handlePickNewImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Vui lòng chọn đúng file ảnh (PNG, JPG, WebP...).');
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => setErrorMsg('Không đọc được file ảnh.');
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCurrentSrc(reader.result);
        setZoom(1);
        setOffset({ x: 0, y: 0 });
        setErrorMsg('');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleResetView = () => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  };

  const handleConfirm = () => {
    const img = imgRef.current;
    if (!img || !naturalSize) {
      setErrorMsg('Ảnh chưa sẵn sàng, vui lòng thử lại.');
      return;
    }
    try {
      const canvas = document.createElement('canvas');
      canvas.width = FRAME_W * EXPORT_SCALE;
      canvas.height = FRAME_H * EXPORT_SCALE;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('no ctx');

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(
        img,
        drawLeft * EXPORT_SCALE,
        drawTop * EXPORT_SCALE,
        drawW * EXPORT_SCALE,
        drawH * EXPORT_SCALE
      );
      onSave(canvas.toDataURL('image/png'));
    } catch {
      setErrorMsg('Không xuất được ảnh, vui lòng thử đổi sang ảnh khác.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Chỉnh sửa vị trí và kích thước ảnh QR"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[380px] rounded-2xl border border-[var(--border-line)] bg-[var(--surface-card)] p-5 shadow-2xl"
      >
        {/* Tiêu đề */}
        <div className="flex items-center justify-between gap-2 pb-3">
          <div>
            <h3 className="text-base font-semibold text-[var(--text-primary)]">
              Chỉnh sửa ảnh QR
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              Kéo để dịch chuyển, lăn chuột hoặc kéo thanh để thu phóng.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Khung kéo thả & phóng to/thu nhỏ */}
        <div className="flex justify-center py-2">
          <div
            ref={frameRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            style={{ width: FRAME_W, height: FRAME_H }}
            className={`relative touch-none select-none overflow-hidden rounded-lg border-2 border-dashed border-[var(--accent)]/60 bg-white ${
              isDragging ? 'cursor-grabbing' : 'cursor-grab'
            }`}
          >
            <img
              src={currentSrc}
              alt="Xem trước ảnh QR"
              draggable={false}
              onLoad={handleImageLoad}
              style={{
                width: drawW,
                height: drawH,
                left: drawLeft,
                top: drawTop,
              }}
              className="pointer-events-none absolute max-w-none"
            />
          </div>
        </div>

        {/* Thanh thu phóng */}
        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            aria-label="Thu nhỏ"
            onClick={() => setZoom((prev) => clampZoom(prev - 0.15))}
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[var(--border-line)] bg-[var(--surface-canvas)] text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]"
          >
            <Minus className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <input
            type="range"
            min={MIN_ZOOM}
            max={MAX_ZOOM}
            step={0.01}
            value={zoom}
            aria-label="Mức phóng to ảnh QR"
            onChange={(e) => setZoom(clampZoom(Number(e.target.value)))}
            className="h-1.5 flex-1 cursor-pointer accent-[var(--accent)]"
          />
          <button
            type="button"
            aria-label="Phóng to"
            onClick={() => setZoom((prev) => clampZoom(prev + 0.15))}
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[var(--border-line)] bg-[var(--surface-canvas)] text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <span className="font-numeric w-11 text-right text-xs text-[var(--text-muted)]">
            {Math.round(zoom * 100)}%
          </span>
        </div>

        {/* Nút phụ: Đổi ảnh & Căn giữa */}
        <div className="mt-3 flex items-center justify-between gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handlePickNewImage}
            className="hidden"
            aria-label="Chọn ảnh QR khác"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-line)] bg-[var(--surface-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]"
          >
            <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Đổi ảnh</span>
          </button>

          <button
            type="button"
            onClick={handleResetView}
            className="flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Căn giữa</span>
          </button>
        </div>

        {errorMsg && (
          <p className="mt-2 text-xs font-medium text-[var(--warning)]">
            {errorMsg}
          </p>
        )}

        {/* Hành động chính */}
        <div className="mt-4 flex items-center justify-end gap-2 border-t border-[var(--border-line)] pt-3">
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-[38px] cursor-pointer items-center rounded-lg border border-[var(--border-line)] bg-[var(--surface-card)] px-4 py-1.5 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]"
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="flex min-h-[38px] cursor-pointer items-center rounded-lg bg-[var(--accent)] px-4 py-1.5 text-sm font-medium text-[var(--accent-contrast)] transition-colors hover:bg-[var(--accent-hover)]"
          >
            Lưu ảnh
          </button>
        </div>
      </div>
    </div>
  );
}

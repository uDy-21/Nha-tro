import type { RentalState, Room } from '../types/rental';
import {
  calcMonthSubtotal,
  calcRoomTotal,
  formatMonthYear,
  formatNumber,
  getInvoiceLines,
  isMeterValid,
} from './billing';

interface TextOptions {
  bold?: boolean;
  size?: number;
  color?: string;
  align?: CanvasTextAlign;
  maxWidth?: number;
}

/**
 * Vẽ hóa đơn tiền trọ ra thẻ Canvas (kích thước 900×1290px sắc nét để gửi Zalo).
 */
export function drawInvoiceCanvas(
  canvas: HTMLCanvasElement,
  room: Room,
  state: RentalState,
  qrImage: HTMLImageElement | null
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  canvas.width = 900;
  canvas.height = 1290;

  const drawText = (
    text: string,
    x: number,
    y: number,
    options: TextOptions = {}
  ) => {
    const weight = options.bold ? 'bold ' : '';
    const size = options.size ?? 28;
    ctx.font = `${weight}${size}px "Be Vietnam Pro", Arial, sans-serif`;
    ctx.fillStyle = options.color ?? '#1c211d';
    ctx.textAlign = options.align ?? 'left';
    ctx.fillText(text, x, y, options.maxWidth);
  };

  const drawLine = (y: number, color = '#d2d6cf', thickness = 2) => {
    ctx.fillStyle = color;
    ctx.fillRect(48, y, 804, thickness);
  };

  // Nền giấy trắng sạch
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 900, 1290);

  // Dải tiêu đề trên cùng thanh lịch
  ctx.fillStyle = '#17684a';
  ctx.fillRect(0, 0, 900, 14);

  // Tiêu đề hóa đơn
  drawText('THÔNG BÁO TIỀN TRỌ', 450, 78, {
    bold: true,
    size: 42,
    align: 'center',
    color: '#17684a',
  });
  drawText(`Tháng ${formatMonthYear(state)}`, 450, 122, {
    size: 28,
    align: 'center',
    color: '#4e5851',
  });

  // Thông tin người nhận & đơn vị
  drawText(`Gửi đại diện phòng ${room.room}`, 48, 180, {
    bold: true,
    size: 28,
  });
  drawText('Đơn vị: nghìn đồng', 852, 180, {
    align: 'right',
    size: 22,
    color: '#5a645d',
  });
  drawLine(232, '#17684a', 2);

  // Cảnh báo nếu chưa có số điện hợp lệ
  if (!isMeterValid(room)) {
    drawText('Chưa có số điện mới hợp lệ', 450, 440, {
      bold: true,
      size: 32,
      align: 'center',
      color: '#b3421c',
    });
    drawText('Vui lòng nhập số điện mới ≥ số điện cũ', 450, 488, {
      size: 24,
      align: 'center',
      color: '#667069',
    });
    return;
  }

  // Tiêu đề bảng khoản thu
  const headerY = 276;
  drawText('STT', 48, headerY, { bold: true, size: 24, color: '#4e5851' });
  drawText('Khoản thu', 128, headerY, { bold: true, size: 24, color: '#4e5851' });
  drawText('Chi tiết', 320, headerY, { bold: true, size: 24, color: '#4e5851' });
  drawText('Thành tiền', 852, headerY, {
    bold: true,
    size: 24,
    align: 'right',
    color: '#4e5851',
  });
  drawLine(294);

  // Các dòng khoản thu
  const invoiceLines = getInvoiceLines(room, state.price);
  invoiceLines.forEach((line, index) => {
    const rowY = 344 + index * 52;
    drawText(String(index + 1), 60, rowY, { size: 26, color: '#5a645d' });
    drawText(line.label, 128, rowY, { size: 26, bold: true });
    drawText(line.detail, 320, rowY, {
      size: 23,
      color: '#4e5851',
      maxWidth: 370,
    });
    drawText(formatNumber(line.amount), 852, rowY, {
      size: 26,
      align: 'right',
    });
    drawLine(rowY + 18, '#e3e6e0', 1);
  });

  // Phần tổng kết
  const subtotal = calcMonthSubtotal(room, state.price);
  const total = calcRoomTotal(room, state.price);
  const noteSuffix = room.note ? ` (${room.note})` : '';
  const summaryRows: Array<{ label: string; value: number; isTotal?: boolean }> = [
    { label: 'Còn thiếu tháng trước', value: Number(room.debt) },
    { label: `Tăng giảm${noteSuffix}`, value: Number(room.adj) },
    { label: 'Phải trả tháng này', value: subtotal },
    { label: 'TỔNG CỘNG', value: total, isTotal: true },
  ];

  summaryRows.forEach((row, index) => {
    const rowY = 628 + index * 48;
    if (row.isTotal) {
      ctx.fillStyle = '#f0f6f3';
      ctx.fillRect(48, rowY - 38, 804, 56);
      drawText(row.label, 64, rowY, {
        bold: true,
        size: 32,
        color: '#17684a',
      });
      drawText(`${formatNumber(row.value * 1000)} đ`, 836, rowY, {
        bold: true,
        size: 34,
        align: 'right',
        color: '#17684a',
      });
    } else {
      drawText(row.label, 48, rowY, {
        size: 26,
        color: '#3b433e',
        maxWidth: 620,
      });
      drawText(`${formatNumber(row.value * 1000)} đ`, 852, rowY, {
        size: 26,
        align: 'right',
      });
    }
  });

  drawLine(808);

  // Thông tin chuyển khoản & mã QR
  const bankDetails = [
    `Chủ tài khoản: ${state.owner}`,
    `Số tài khoản: ${state.acc}`,
    `Ngân hàng: ${state.bank}`,
  ];
  bankDetails.forEach((line, index) => {
    drawText(line, 48, 862 + index * 46, {
      size: 25,
      bold: index === 1,
      color: '#1c211d',
      maxWidth: 495,
    });
  });

  if (qrImage && qrImage.complete && qrImage.naturalWidth > 0) {
    ctx.drawImage(qrImage, 566, 824, 286, 308);
  }

  // Chữ ký cuối phiếu
  drawText('Quản lý trọ', 200, 1152, {
    size: 24,
    align: 'center',
    color: '#5a645d',
  });
  drawText('Đại diện thuê', 709, 1152, {
    size: 24,
    align: 'center',
    color: '#5a645d',
  });
}

/** Chuyển canvas thành PNG Blob để copy ảnh vào clipboard */
export function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png');
  });
}

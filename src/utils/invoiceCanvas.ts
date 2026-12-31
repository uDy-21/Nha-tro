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

/** Ngắt dòng văn bản theo độ rộng tối đa để ghi chú dài không bị nén chữ */
function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Vẽ hóa đơn tiền trọ ra thẻ Canvas (rộng 900px sắc nét để gửi Zalo).
 */
export function drawInvoiceCanvas(
  canvas: HTMLCanvasElement,
  room: Room,
  state: RentalState,
  qrImage: HTMLImageElement | null
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const noteText = (room.note ?? '').trim();
  const valid = isMeterValid(room);
  const noteMaxWidth = 684;
  const noteLineHeight = 34;

  // Đo trước số dòng ghi chú để tự động nới chiều cao canvas trước khi vẽ
  let noteLines: string[] = [];
  if (valid && noteText) {
    ctx.font = '24px "Be Vietnam Pro", Arial, sans-serif';
    noteLines = wrapCanvasText(ctx, noteText, noteMaxWidth);
  }
  const extraOffset =
    noteLines.length > 0 ? 48 + (noteLines.length - 1) * noteLineHeight : 0;

  const canvasHeight = 1238 + extraOffset;
  canvas.width = 900;
  canvas.height = canvasHeight;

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
  ctx.fillRect(0, 0, 900, canvasHeight);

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
  if (!valid) {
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

  // Các dòng khoản thu (4 khoản: Phòng, Điện, Nước, Wifi)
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

  // Phần tổng kết (gộp room.extra cũ nếu có vào dòng Phát sinh để không mất số liệu)
  const extraAmount = Number(room.extra) + Number(room.adj);
  const coreMonthSubtotal = calcMonthSubtotal(room, state.price) - Number(room.extra);
  const total = calcRoomTotal(room, state.price);
  const summaryStartY = 576;
  const summaryRows: Array<{ label: string; value: number }> = [
    { label: 'Còn nợ', value: Number(room.debt) },
    { label: 'Phát sinh', value: extraAmount },
    { label: 'Tháng này', value: coreMonthSubtotal },
  ];

  summaryRows.forEach((row, index) => {
    const rowY = summaryStartY + index * 48;
    drawText(row.label, 48, rowY, {
      size: 26,
      color: '#3b433e',
      maxWidth: 620,
    });
    drawText(`${formatNumber(row.value * 1000)} đ`, 852, rowY, {
      size: 26,
      align: 'right',
    });
  });

  // Mục ghi chú ngay dưới "Tháng này" (chỉ hiện khi có nội dung)
  if (noteLines.length > 0) {
    const noteStartY = summaryStartY + 3 * 48;
    drawText('Ghi chú:', 48, noteStartY, {
      size: 24,
      bold: true,
      color: '#4e5851',
    });
    noteLines.forEach((line, lineIdx) => {
      drawText(line, 168, noteStartY + lineIdx * noteLineHeight, {
        size: 24,
        color: '#3b433e',
        maxWidth: noteMaxWidth,
      });
    });
  }

  // Dòng TỔNG CỘNG
  const totalY = summaryStartY + 3 * 48 + extraOffset;
  ctx.fillStyle = '#f0f6f3';
  ctx.fillRect(48, totalY - 38, 804, 56);
  drawText('TỔNG CỘNG', 64, totalY, {
    bold: true,
    size: 32,
    color: '#17684a',
  });
  drawText(`${formatNumber(total * 1000)} đ`, 836, totalY, {
    bold: true,
    size: 34,
    align: 'right',
    color: '#17684a',
  });

  drawLine(756 + extraOffset);

  // Thông tin chuyển khoản & mã QR
  const bankDetails = [
    `Chủ tài khoản: ${state.owner}`,
    `Số tài khoản: ${state.acc}`,
    `Ngân hàng: ${state.bank}`,
  ];
  bankDetails.forEach((line, index) => {
    drawText(line, 48, 810 + extraOffset + index * 46, {
      size: 25,
      bold: index === 1,
      color: '#1c211d',
      maxWidth: 495,
    });
  });

  if (qrImage && qrImage.complete && qrImage.naturalWidth > 0) {
    ctx.drawImage(qrImage, 566, 772 + extraOffset, 286, 308);
  }

  // Chữ ký cuối phiếu
  drawText('Quản lý trọ', 200, 1100 + extraOffset, {
    size: 24,
    align: 'center',
    color: '#5a645d',
  });
  drawText('Đại diện thuê', 709, 1100 + extraOffset, {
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

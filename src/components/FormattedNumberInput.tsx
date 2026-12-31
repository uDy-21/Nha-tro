import { useLayoutEffect, useRef, useState } from 'react';
import {
  formatDecimalNumber,
  formatInputNumber,
  formatNumber,
  parseFormattedNumber,
} from '../utils/billing';

interface FormattedNumberInputProps {
  value: number | string;
  onValueChange: (nextValue: number | '', rawDigits: string) => void;
  allowNegative?: boolean;
  allowDecimal?: boolean;
  showZero?: boolean;
  disabled?: boolean;
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
  dataCol?: string;
  onFocus?: () => void;
}

/**
 * Đếm số ký tự có nghĩa (chữ số, dấu âm, dấu phẩy thập phân) trước vị trí con trỏ
 * để giữ nguyên vị trí con trỏ khi tự động chèn/bỏ dấu chấm phân cách hàng nghìn.
 */
function countSignificantChars(text: string, caretPos: number): number {
  let count = 0;
  for (let i = 0; i < Math.min(caretPos, text.length); i++) {
    if (/[\d,-]/.test(text[i])) count++;
  }
  return count;
}

function caretPosForSignificantCount(text: string, targetCount: number): number {
  if (targetCount <= 0) return 0;
  let count = 0;
  for (let i = 0; i < text.length; i++) {
    if (/[\d,-]/.test(text[i])) {
      count++;
      if (count === targetCount) return i + 1;
    }
  }
  return text.length;
}

function valueToDisplay(
  value: number | string,
  allowDecimal: boolean,
  showZero: boolean
): string {
  if (value === '' || value === null || value === undefined) return '';
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return '';
    return formatInputNumber(trimmed.replace('.', allowDecimal ? ',' : '.'), {
      allowNegative: true,
      allowDecimal,
    });
  }
  if (!Number.isFinite(value)) return '';
  if (value === 0 && !showZero) return '';
  return allowDecimal ? formatDecimalNumber(value) : formatNumber(value);
}

/**
 * Ô nhập số tự động phân cách hàng nghìn bằng dấu chấm (x.xxx) ngay khi gõ.
 * Hỗ trợ số âm (phát sinh tăng/giảm) và số thập phân bằng dấu phẩy (đơn giá điện).
 */
export function FormattedNumberInput({
  value,
  onValueChange,
  allowNegative = false,
  allowDecimal = false,
  showZero = false,
  disabled = false,
  placeholder,
  ariaLabel,
  className,
  dataCol,
  onFocus,
}: FormattedNumberInputProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const pendingCaretRef = useRef<number | null>(null);
  const [draft, setDraft] = useState<string | null>(null);

  const externalDisplay = valueToDisplay(value, allowDecimal, showZero);
  const displayValue = draft !== null ? draft : externalDisplay;

  useLayoutEffect(() => {
    if (pendingCaretRef.current !== null && inputRef.current) {
      const pos = pendingCaretRef.current;
      pendingCaretRef.current = null;
      inputRef.current.setSelectionRange(pos, pos);
    }
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawInput = e.target.value;
    const rawCaret = e.target.selectionStart ?? rawInput.length;

    let normalizedRaw = rawInput;
    let caretAdjust = 0;

    // Khi cho phép số thập phân (ví dụ giá điện 3,5), hỗ trợ phím dấu chấm "." cuối chuỗi như dấu phẩy
    if (
      allowDecimal &&
      !rawInput.includes(',') &&
      rawInput.endsWith('.') &&
      !displayValue.endsWith('.') &&
      !displayValue.endsWith(',')
    ) {
      normalizedRaw = `${rawInput.slice(0, -1)},`;
    } else if (
      allowDecimal &&
      !rawInput.includes(',') &&
      rawInput.length === displayValue.length + 1
    ) {
      const insertedChar = rawInput[rawCaret - 1];
      if (insertedChar === '.') {
        normalizedRaw =
          rawInput.slice(0, rawCaret - 1) + ',' + rawInput.slice(rawCaret);
        caretAdjust = 0;
      }
    }

    const sigBefore = countSignificantChars(normalizedRaw, rawCaret + caretAdjust);
    const formatted = formatInputNumber(normalizedRaw, {
      allowNegative,
      allowDecimal,
    });
    const nextCaret = caretPosForSignificantCount(formatted, sigBefore);
    pendingCaretRef.current = nextCaret;

    // Giữ trạng thái tạm khi người dùng mới gõ "-" hoặc dấu "," cuối chuỗi để không bị nuốt ký tự
    const keepDraft =
      (allowNegative && formatted === '-') ||
      (allowDecimal && formatted.includes(',') && formatted.endsWith('0')) ||
      (allowDecimal && formatted.endsWith(','));
    setDraft(keepDraft ? formatted : null);

    if (formatted === '') {
      onValueChange('', '');
      return;
    }

    if (formatted === '-') {
      onValueChange(0, '');
      return;
    }

    const rawDigits = formatted.replace(/\./g, '').replace(',', '.');
    const numeric = parseFormattedNumber(formatted);
    onValueChange(numeric, rawDigits);
  };

  const handleBlur = () => {
    if (draft !== null) {
      setDraft(null);
    }
  };

  return (
    <input
      ref={inputRef}
      type="text"
      inputMode={allowDecimal ? 'decimal' : 'numeric'}
      disabled={disabled}
      aria-label={ariaLabel}
      data-col={dataCol}
      placeholder={placeholder}
      value={displayValue}
      onFocus={onFocus}
      onBlur={handleBlur}
      onChange={handleChange}
      className={className}
    />
  );
}

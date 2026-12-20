import { MAX_AMOUNT_PAISE, paiseToDecimalString, parseAmountToPaise } from './money.ts';

export const TITLE_MAX_LENGTH = 50;
export const NOTES_MAX_LENGTH = 500;
export const CATEGORY_NAME_MAX_LENGTH = 40;

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export interface ExpenseInputPayload {
  title: string;
  amount: string;
  categoryId: number;
  expenseDate: string;
  notes?: string | null;
}

export interface ValidatedExpense {
  title: string;
  amountDecimal: string;
  amountPaise: bigint;
  categoryId: number;
  expenseDate: string;
  notes: string | null;
}

export type ValidationResult<T> =
  | { ok: true; data: T }
  | { ok: false; errors: Record<string, string> };

export function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_RE.test(value)) return false;
  const [yStr, mStr, dStr] = value.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);
  if (year < 2000 || year > 2100) return false;
  if (month < 1 || month > 12) return false;
  if (day < 1 || day > 31) return false;
  const check = new Date(Date.UTC(year, month - 1, day));
  return (
    check.getUTCFullYear() === year &&
    check.getUTCMonth() === month - 1 &&
    check.getUTCDate() === day
  );
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatReadableDate(isoDate: string): string {
  if (!isValidIsoDate(isoDate)) return isoDate;
  const [yStr, mStr, dStr] = isoDate.split('-');
  const dt = new Date(Date.UTC(Number(yStr), Number(mStr) - 1, Number(dStr)));
  return dt.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatMonthLabel(monthKey: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!match) return monthKey;
  const dt = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, 1));
  return dt.toLocaleDateString('en-IN', {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function validateExpenseInput(
  raw: {
    title?: unknown;
    amount?: unknown;
    categoryId?: unknown;
    expenseDate?: unknown;
    notes?: unknown;
  },
  allowedCategoryIds?: Set<number>,
): ValidationResult<ValidatedExpense> {
  const errors: Record<string, string> = {};

  // Title (FR-06: non-blank, max 50 chars)
  const title = typeof raw.title === 'string' ? raw.title.trim() : '';
  if (!title) {
    errors.title = 'Please enter a title for this expense.';
  } else if (title.length > TITLE_MAX_LENGTH) {
    errors.title = `Title must be ${TITLE_MAX_LENGTH} characters or fewer.`;
  }

  // Amount (FR-06: positive decimal <= ₹10,000,000)
  const rawAmount =
    typeof raw.amount === 'string'
      ? raw.amount
      : typeof raw.amount === 'number'
        ? String(raw.amount)
        : '';
  const trimmedAmount = rawAmount.trim();
  let amountPaise: bigint | null = null;
  if (!trimmedAmount) {
    errors.amount = 'Please enter an amount.';
  } else if (trimmedAmount.startsWith('-')) {
    errors.amount = 'Amount must be greater than ₹0.00.';
  } else {
    amountPaise = parseAmountToPaise(trimmedAmount);
    if (amountPaise === null) {
      errors.amount = 'Enter a valid numeric amount with up to 2 decimal places.';
    } else if (amountPaise <= 0n) {
      errors.amount = 'Amount must be greater than ₹0.00.';
    } else if (amountPaise > MAX_AMOUNT_PAISE) {
      errors.amount = 'Amount cannot exceed ₹1,00,00,000.00.';
    }
  }

  // Category (FR-06: valid allowed category)
  const parsedCategoryId =
    typeof raw.categoryId === 'number'
      ? raw.categoryId
      : typeof raw.categoryId === 'string' && /^\d+$/.test(raw.categoryId.trim())
        ? Number(raw.categoryId.trim())
        : NaN;

  if (!Number.isInteger(parsedCategoryId) || parsedCategoryId <= 0) {
    errors.categoryId = 'Please select a valid category.';
  } else if (allowedCategoryIds && !allowedCategoryIds.has(parsedCategoryId)) {
    errors.categoryId = 'Selected category is not available for your account.';
  }

  // Date (FR-12)
  const expenseDate = typeof raw.expenseDate === 'string' ? raw.expenseDate.trim() : '';
  if (!expenseDate) {
    errors.expenseDate = 'Please select an expense date.';
  } else if (!isValidIsoDate(expenseDate)) {
    errors.expenseDate = 'Please enter a valid date (YYYY-MM-DD).';
  }

  // Notes (optional)
  let notes: string | null = null;
  if (typeof raw.notes === 'string') {
    const trimmedNotes = raw.notes.trim();
    if (trimmedNotes.length > NOTES_MAX_LENGTH) {
      errors.notes = `Notes must be ${NOTES_MAX_LENGTH} characters or fewer.`;
    } else {
      notes = trimmedNotes.length > 0 ? trimmedNotes : null;
    }
  }

  if (Object.keys(errors).length > 0 || amountPaise === null) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    data: {
      title,
      amountDecimal: paiseToDecimalString(amountPaise),
      amountPaise,
      categoryId: parsedCategoryId,
      expenseDate,
      notes,
    },
  };
}

export function validateCategoryName(raw: unknown): ValidationResult<string> {
  const name = typeof raw === 'string' ? raw.trim().replace(/\s+/g, ' ') : '';
  if (!name) {
    return { ok: false, errors: { name: 'Please enter a category name.' } };
  }
  if (name.length > CATEGORY_NAME_MAX_LENGTH) {
    return {
      ok: false,
      errors: { name: `Category name must be ${CATEGORY_NAME_MAX_LENGTH} characters or fewer.` },
    };
  }
  if (!/^[A-Za-z0-9 &/'()-]+$/.test(name)) {
    return {
      ok: false,
      errors: { name: 'Use letters, numbers, spaces, or simple punctuation (&, -, /).' },
    };
  }
  return { ok: true, data: name };
}

export function validateMonthlyBudget(raw: unknown): ValidationResult<string | null> {
  if (raw === null || raw === undefined || (typeof raw === 'string' && raw.trim() === '')) {
    return { ok: true, data: null };
  }
  const str = typeof raw === 'string' ? raw : typeof raw === 'number' ? String(raw) : '';
  const parsed = parseAmountToPaise(str);
  if (parsed === null || parsed <= 0n) {
    return { ok: false, errors: { monthlyBudget: 'Budget must be a positive amount or left blank.' } };
  }
  if (parsed > MAX_AMOUNT_PAISE) {
    return { ok: false, errors: { monthlyBudget: 'Budget cannot exceed ₹1,00,00,000.00.' } };
  }
  return { ok: true, data: paiseToDecimalString(parsed) };
}

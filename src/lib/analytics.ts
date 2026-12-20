import { decimalStringToPaise, paiseToDecimalString, sumPaise } from './money.ts';
import type {
  CategorySummaryRow,
  ExpenseFilters,
  ExpenseItem,
  MonthlySummaryRow,
} from './types.ts';
import { formatMonthLabel } from './validation.ts';

export function filterAndSortExpenses(
  items: ExpenseItem[],
  filters: Pick<ExpenseFilters, 'search' | 'categoryId' | 'dateFrom' | 'dateTo' | 'sortBy'>,
): ExpenseItem[] {
  const query = filters.search.trim().toLowerCase();

  const filtered = items.filter((item) => {
    if (filters.categoryId !== 'all' && item.categoryId !== filters.categoryId) {
      return false;
    }
    if (filters.dateFrom && item.expenseDate < filters.dateFrom) {
      return false;
    }
    if (filters.dateTo && item.expenseDate > filters.dateTo) {
      return false;
    }
    if (query) {
      const hayTitle = item.title.toLowerCase();
      const hayNotes = (item.notes ?? '').toLowerCase();
      const hayCat = item.categoryName.toLowerCase();
      if (!hayTitle.includes(query) && !hayNotes.includes(query) && !hayCat.includes(query)) {
        return false;
      }
    }
    return true;
  });

  return [...filtered].sort((a, b) => {
    switch (filters.sortBy) {
      case 'date_asc':
        return a.expenseDate.localeCompare(b.expenseDate) || a.id - b.id;
      case 'amount_desc': {
        const diff = decimalStringToPaise(b.amount) - decimalStringToPaise(a.amount);
        return diff > 0n ? 1 : diff < 0n ? -1 : b.expenseDate.localeCompare(a.expenseDate);
      }
      case 'amount_asc': {
        const diff = decimalStringToPaise(a.amount) - decimalStringToPaise(b.amount);
        return diff > 0n ? 1 : diff < 0n ? -1 : a.expenseDate.localeCompare(b.expenseDate);
      }
      case 'title_asc':
        return a.title.localeCompare(b.title) || b.expenseDate.localeCompare(a.expenseDate);
      case 'date_desc':
      default:
        return b.expenseDate.localeCompare(a.expenseDate) || b.id - a.id;
    }
  });
}

export function paginateExpenses(items: ExpenseItem[], page: number, pageSize: number) {
  const safePageSize = Math.max(1, pageSize);
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safePageSize));
  const currentPage = Math.min(Math.max(1, page), totalPages);
  const start = (currentPage - 1) * safePageSize;
  return {
    rows: items.slice(start, start + safePageSize),
    totalItems,
    totalPages,
    currentPage,
    startIndex: totalItems === 0 ? 0 : start + 1,
    endIndex: Math.min(totalItems, start + safePageSize),
  };
}

export function computeCategorySummary(items: ExpenseItem[]): CategorySummaryRow[] {
  const grouped = new Map<
    number,
    { categoryId: number; categoryName: string; colorToken: ExpenseItem['categoryColorToken']; total: bigint; count: number }
  >();

  for (const item of items) {
    const existing = grouped.get(item.categoryId);
    const itemPaise = decimalStringToPaise(item.amount);
    if (existing) {
      existing.total += itemPaise;
      existing.count += 1;
    } else {
      grouped.set(item.categoryId, {
        categoryId: item.categoryId,
        categoryName: item.categoryName,
        colorToken: item.categoryColorToken,
        total: itemPaise,
        count: 1,
      });
    }
  }

  const grandTotal = sumPaise([...grouped.values()].map((g) => g.total));

  return [...grouped.values()]
    .map((row) => ({
      categoryId: row.categoryId,
      categoryName: row.categoryName,
      colorToken: row.colorToken,
      totalPaise: row.total.toString(),
      totalDecimal: paiseToDecimalString(row.total),
      count: row.count,
      sharePercent:
        grandTotal > 0n ? Number((row.total * 10000n) / grandTotal) / 100 : 0,
    }))
    .sort((a, b) => {
      const diff = BigInt(b.totalPaise) - BigInt(a.totalPaise);
      return diff > 0n ? 1 : diff < 0n ? -1 : a.categoryName.localeCompare(b.categoryName);
    });
}

export function computeMonthlySummary(items: ExpenseItem[], monthsBack = 6): MonthlySummaryRow[] {
  const grouped = new Map<string, { total: bigint; count: number }>();

  for (const item of items) {
    const monthKey = item.expenseDate.slice(0, 7);
    const existing = grouped.get(monthKey);
    const paise = decimalStringToPaise(item.amount);
    if (existing) {
      existing.total += paise;
      existing.count += 1;
    } else {
      grouped.set(monthKey, { total: paise, count: 1 });
    }
  }

  const keys = [...grouped.keys()].sort();
  if (keys.length === 0) return [];

  // Ensure a clean contiguous month axis when monthsBack is specified
  const latestKey = keys[keys.length - 1];
  const [latestY, latestM] = latestKey.split('-').map(Number);
  const axisKeys: string[] = [];
  for (let i = monthsBack - 1; i >= 0; i -= 1) {
    const dt = new Date(Date.UTC(latestY, latestM - 1 - i, 1));
    const y = dt.getUTCFullYear();
    const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
    axisKeys.push(`${y}-${m}`);
  }

  // Include any older keys if there are fewer than monthsBack or explicitly desired
  const finalKeys = [...new Set([...axisKeys])].sort();

  return finalKeys.map((monthKey) => {
    const entry = grouped.get(monthKey);
    const total = entry?.total ?? 0n;
    return {
      monthKey,
      label: formatMonthLabel(monthKey),
      totalPaise: total.toString(),
      totalDecimal: paiseToDecimalString(total),
      count: entry?.count ?? 0,
    };
  });
}

/**
 * Escapes CSV fields and guards against spreadsheet formula injection (=, +, -, @, tab, CR).
 */
export function escapeCsvCell(value: string | number | null | undefined): string {
  const str = value == null ? '' : String(value);
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export function buildExpensesCsv(items: ExpenseItem[]): string {
  const header = ['Date', 'Title', 'Category', 'Amount (INR)', 'Notes'];
  const rows = items.map((item) =>
    [
      escapeCsvCell(item.expenseDate),
      escapeCsvCell(item.title),
      escapeCsvCell(item.categoryName),
      escapeCsvCell(item.amount),
      escapeCsvCell(item.notes ?? ''),
    ].join(','),
  );
  return [header.join(','), ...rows].join('\n');
}

export function computeTotalPaise(items: ExpenseItem[]): bigint {
  return sumPaise(items.map((item) => decimalStringToPaise(item.amount)));
}

export type CategoryColorToken = 'pine' | 'amber' | 'slate' | 'cobalt' | 'plum' | 'teal' | 'rose' | 'stone';

export const DEFAULT_CATEGORIES: ReadonlyArray<{ name: string; colorToken: CategoryColorToken }> = [
  { name: 'Food', colorToken: 'amber' },
  { name: 'Travel', colorToken: 'cobalt' },
  { name: 'Shopping', colorToken: 'plum' },
  { name: 'Bills', colorToken: 'rose' },
  { name: 'Education', colorToken: 'pine' },
  { name: 'Other', colorToken: 'slate' },
] as const;

export const CATEGORY_HEX: Record<CategoryColorToken, string> = {
  pine: '#1B4332',
  amber: '#B45309',
  slate: '#475569',
  cobalt: '#1D4ED8',
  plum: '#6D28D9',
  teal: '#0F766E',
  rose: '#B91C1C',
  stone: '#57534E',
};

export interface CategoryItem {
  id: number;
  name: string;
  isDefault: boolean;
  colorToken: CategoryColorToken;
  usageCount?: number;
}

export interface ExpenseItem {
  id: number;
  title: string;
  amount: string; // Fixed-precision decimal string, e.g. "1250.50"
  categoryId: number;
  categoryName: string;
  categoryColorToken: CategoryColorToken;
  expenseDate: string; // YYYY-MM-DD
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface UserProfile {
  id: number;
  email: string;
  displayName: string | null;
  photoUrl: string | null;
  currency: string;
  monthlyBudget: string | null;
  status: string;
  createdAt: string;
}

export interface ExpenseFilters {
  search: string;
  categoryId: number | 'all';
  dateFrom: string;
  dateTo: string;
  sortBy: 'date_desc' | 'date_asc' | 'amount_desc' | 'amount_asc' | 'title_asc';
  page: number;
  pageSize: number;
}

export interface CategorySummaryRow {
  categoryId: number;
  categoryName: string;
  colorToken: CategoryColorToken;
  totalPaise: string;
  totalDecimal: string;
  count: number;
  sharePercent: number;
}

export interface MonthlySummaryRow {
  monthKey: string; // YYYY-MM
  label: string; // e.g. "Dec 2026"
  totalPaise: string;
  totalDecimal: string;
  count: number;
}

export type AppView =
  | 'landing'
  | 'dashboard'
  | 'expenses'
  | 'add'
  | 'reports'
  | 'about'
  | 'account';

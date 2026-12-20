import { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import {
  computeTotalPaise,
  filterAndSortExpenses,
  paginateExpenses,
} from '../lib/analytics.ts';
import { decimalStringToPaise, formatINRFromPaise } from '../lib/money.ts';
import type { CategoryItem, ExpenseFilters, ExpenseItem } from '../lib/types.ts';
import { formatReadableDate } from '../lib/validation.ts';

interface ExpensesViewProps {
  expenses: ExpenseItem[];
  categories: CategoryItem[];
  loading: boolean;
  onAddExpense: () => void;
  onEditExpense: (expense: ExpenseItem) => void;
  onDeleteExpense: (expense: ExpenseItem) => void;
  onRequestClearAll: () => void;
  onExportCsv: (filters: Omit<ExpenseFilters, 'page' | 'pageSize'>) => void;
}

const DEFAULT_FILTERS: ExpenseFilters = {
  search: '',
  categoryId: 'all',
  dateFrom: '',
  dateTo: '',
  sortBy: 'date_desc',
  page: 1,
  pageSize: 10,
};

export function ExpensesView({
  expenses,
  categories,
  loading,
  onAddExpense,
  onEditExpense,
  onDeleteExpense,
  onRequestClearAll,
  onExportCsv,
}: ExpensesViewProps) {
  const [filters, setFilters] = useState<ExpenseFilters>(DEFAULT_FILTERS);

  const filtered = useMemo(
    () =>
      filterAndSortExpenses(expenses, {
        search: filters.search,
        categoryId: filters.categoryId,
        dateFrom: filters.dateFrom,
        dateTo: filters.dateTo,
        sortBy: filters.sortBy,
      }),
    [expenses, filters.search, filters.categoryId, filters.dateFrom, filters.dateTo, filters.sortBy],
  );

  const filteredTotalPaise = useMemo(() => computeTotalPaise(filtered), [filtered]);
  const paged = useMemo(
    () => paginateExpenses(filtered, filters.page, filters.pageSize),
    [filtered, filters.page, filters.pageSize],
  );

  const hasActiveFilters =
    filters.search.trim() !== '' ||
    filters.categoryId !== 'all' ||
    filters.dateFrom !== '' ||
    filters.dateTo !== '';

  const updateFilter = <K extends keyof ExpenseFilters>(key: K, value: ExpenseFilters[K]) => {
    setFilters((prev) => ({
      ...prev,
      [key]: value,
      page: key === 'page' ? (value as number) : 1,
    }));
  };

  const resetFilters = () => setFilters(DEFAULT_FILTERS);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#111827]">Expenses</h1>
          <p className="mt-1 text-sm text-[#4B5563]">
            Search, filter, sort, edit, or export your personal transactions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() =>
              onExportCsv({
                search: filters.search,
                categoryId: filters.categoryId,
                dateFrom: filters.dateFrom,
                dateTo: filters.dateTo,
                sortBy: filters.sortBy,
              })
            }
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-2 rounded-lg border border-[#CBD1D8] bg-white px-3.5 py-2 text-sm font-medium text-[#111827] transition-colors hover:bg-[#F1F3F5] disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Download className="h-4 w-4" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={onRequestClearAll}
            disabled={expenses.length === 0}
            className="inline-flex items-center gap-2 rounded-lg border border-[#FECACA] bg-white px-3.5 py-2 text-sm font-medium text-[#B91C1C] transition-colors hover:bg-[#FEF2F2] disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Trash2 className="h-4 w-4" />
            <span>Clear all</span>
          </button>
        </div>
      </div>

      {/* Filters Toolbar */}
      <section
        aria-label="Filter expenses"
        className="rounded-xl border border-[#E2E5E9] bg-white p-4"
      >
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-4">
            <label htmlFor="filter-search" className="sr-only">
              Search expenses by title or notes
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
              <input
                id="filter-search"
                type="search"
                value={filters.search}
                onChange={(e) => updateFilter('search', e.target.value)}
                placeholder="Search title, category, or notes..."
                className="w-full rounded-lg border border-[#CBD1D8] bg-white py-2 pl-9 pr-3 text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#1B4332] focus:outline-none"
              />
            </div>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="filter-category" className="sr-only">
              Filter by category
            </label>
            <select
              id="filter-category"
              value={filters.categoryId}
              onChange={(e) =>
                updateFilter(
                  'categoryId',
                  e.target.value === 'all' ? 'all' : Number(e.target.value),
                )
              }
              className="w-full rounded-lg border border-[#CBD1D8] bg-white px-3 py-2 text-sm text-[#111827] focus:border-[#1B4332] focus:outline-none"
            >
              <option value="all">All categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="filter-date-from" className="mb-1 block text-xs font-medium text-[#6B7280] md:sr-only">
              From date
            </label>
            <input
              id="filter-date-from"
              type="date"
              value={filters.dateFrom}
              onChange={(e) => updateFilter('dateFrom', e.target.value)}
              aria-label="From date"
              className="w-full rounded-lg border border-[#CBD1D8] bg-white px-3 py-2 font-mono text-xs text-[#111827] focus:border-[#1B4332] focus:outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <label htmlFor="filter-date-to" className="mb-1 block text-xs font-medium text-[#6B7280] md:sr-only">
              To date
            </label>
            <input
              id="filter-date-to"
              type="date"
              value={filters.dateTo}
              onChange={(e) => updateFilter('dateTo', e.target.value)}
              aria-label="To date"
              className="w-full rounded-lg border border-[#CBD1D8] bg-white px-3 py-2 font-mono text-xs text-[#111827] focus:border-[#1B4332] focus:outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <label htmlFor="filter-sort" className="sr-only">
              Sort order
            </label>
            <select
              id="filter-sort"
              value={filters.sortBy}
              onChange={(e) =>
                updateFilter('sortBy', e.target.value as ExpenseFilters['sortBy'])
              }
              className="w-full rounded-lg border border-[#CBD1D8] bg-white px-3 py-2 text-sm text-[#111827] focus:border-[#1B4332] focus:outline-none"
            >
              <option value="date_desc">Newest first</option>
              <option value="date_asc">Oldest first</option>
              <option value="amount_desc">Highest amount</option>
              <option value="amount_asc">Lowest amount</option>
              <option value="title_asc">Title A–Z</option>
            </select>
          </div>
        </div>

        {/* Summary & Reset Row */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#F1F3F5] pt-3 text-xs text-[#4B5563]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono tabular-nums" data-testid="filtered-count">
              {filtered.length} {filtered.length === 1 ? 'expense' : 'expenses'}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Filtered total:{' '}
              <strong
                data-testid="filtered-total"
                className="font-mono font-semibold text-[#111827] tabular-nums"
              >
                {formatINRFromPaise(filteredTotalPaise)}
              </strong>
            </span>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 font-medium text-[#1B4332] transition-colors hover:text-[#143326]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset filters</span>
            </button>
          )}
        </div>
      </section>

      {/* Content: Loading / Empty / Table (desktop) & Cards (mobile) */}
      {loading ? (
        <div className="space-y-3" aria-busy="true">
          {[0, 1, 2, 3, 4].map((idx) => (
            <div key={idx} className="h-14 animate-pulse rounded-xl border border-[#E2E5E9] bg-white" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <section className="rounded-xl border border-[#E2E5E9] bg-white px-6 py-14 text-center">
          <h2 className="text-lg font-semibold text-[#111827]">
            {expenses.length === 0 ? 'Your ledger is empty' : 'No matching expenses'}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#4B5563]">
            {expenses.length === 0
              ? 'Add your first expense to begin tracking spending across categories.'
              : 'Try clearing your search or adjusting the category and date filters.'}
          </p>
          {expenses.length === 0 ? (
            <button
              type="button"
              onClick={onAddExpense}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#1B4332] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#143326]"
            >
              <Plus className="h-4 w-4" />
              <span>Add first expense</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={resetFilters}
              className="mt-5 inline-flex items-center gap-2 rounded-lg border border-[#CBD1D8] bg-white px-4 py-2 text-sm font-medium text-[#111827] transition-colors hover:bg-[#F1F3F5]"
            >
              Reset filters
            </button>
          )}
        </section>
      ) : (
        <section className="overflow-hidden rounded-xl border border-[#E2E5E9] bg-white">
          {/* Desktop Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#E2E5E9] bg-[#FAFAFB] text-xs font-medium text-[#6B7280]">
                  <th className="px-6 py-3">Title</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F3F5]">
                {paged.rows.map((item) => (
                  <tr key={item.id} className="transition-colors hover:bg-[#F9FAFB]">
                    <td className="px-6 py-3.5">
                      <p className="font-medium text-[#111827]">{item.title}</p>
                      {item.notes && (
                        <p className="mt-0.5 max-w-md truncate text-xs text-[#6B7280]">
                          {item.notes}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-[#4B5563] whitespace-nowrap">
                      {item.categoryName}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-[#6B7280] tabular-nums whitespace-nowrap">
                      {formatReadableDate(item.expenseDate)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono font-medium text-[#111827] tabular-nums whitespace-nowrap">
                      {formatINRFromPaise(decimalStringToPaise(item.amount))}
                    </td>
                    <td className="px-6 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEditExpense(item)}
                          aria-label={`Edit ${item.title}`}
                          className="rounded-md p-1.5 text-[#6B7280] transition-colors hover:bg-[#F1F3F5] hover:text-[#111827]"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteExpense(item)}
                          aria-label={`Delete ${item.title}`}
                          className="rounded-md p-1.5 text-[#6B7280] transition-colors hover:bg-[#FEF2F2] hover:text-[#B91C1C]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <ul className="divide-y divide-[#E2E5E9] md:hidden">
            {paged.rows.map((item) => (
              <li key={item.id} className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-[#111827]">{item.title}</p>
                    <p className="mt-1 text-xs text-[#6B7280]">
                      {item.categoryName} · {formatReadableDate(item.expenseDate)}
                    </p>
                  </div>
                  <p className="font-mono text-sm font-semibold text-[#111827] tabular-nums shrink-0">
                    {formatINRFromPaise(decimalStringToPaise(item.amount))}
                  </p>
                </div>
                {item.notes && (
                  <p className="mt-2 text-xs text-[#4B5563]">{item.notes}</p>
                )}
                <div className="mt-3 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => onEditExpense(item)}
                    aria-label={`Edit ${item.title}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E5E9] px-3 py-1.5 text-xs font-medium text-[#374151] hover:bg-[#F1F3F5]"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteExpense(item)}
                    aria-label={`Delete ${item.title}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#FECACA] px-3 py-1.5 text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              </li>
            ))}
          </ul>

          {/* Pagination */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E5E9] px-6 py-3 text-xs text-[#4B5563]">
            <p className="font-mono tabular-nums">
              Showing {paged.startIndex}–{paged.endIndex} of {paged.totalItems}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={paged.currentPage <= 1}
                onClick={() => updateFilter('page', paged.currentPage - 1)}
                aria-label="Previous page"
                className="inline-flex items-center gap-1 rounded-md border border-[#CBD1D8] bg-white px-2.5 py-1.5 font-medium text-[#111827] hover:bg-[#F1F3F5] disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Prev</span>
              </button>
              <span className="font-mono tabular-nums">
                {paged.currentPage} / {paged.totalPages}
              </span>
              <button
                type="button"
                disabled={paged.currentPage >= paged.totalPages}
                onClick={() => updateFilter('page', paged.currentPage + 1)}
                aria-label="Next page"
                className="inline-flex items-center gap-1 rounded-md border border-[#CBD1D8] bg-white px-2.5 py-1.5 font-medium text-[#111827] hover:bg-[#F1F3F5] disabled:opacity-40"
              >
                <span>Next</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

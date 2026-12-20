import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  computeCategorySummary,
  computeMonthlySummary,
  computeTotalPaise,
} from '../lib/analytics.ts';
import {
  averagePaise,
  decimalStringToPaise,
  formatINRFromPaise,
  paiseToChartNumber,
} from '../lib/money.ts';
import { CATEGORY_HEX, type ExpenseItem } from '../lib/types.ts';
import { formatReadableDate } from '../lib/validation.ts';

type PeriodScope = 'this_month' | 'last_90' | 'all_time';

interface DashboardViewProps {
  expenses: ExpenseItem[];
  monthlyBudget: string | null;
  loading: boolean;
  onAddExpense: () => void;
  onEditExpense: (expense: ExpenseItem) => void;
  onDeleteExpense: (expense: ExpenseItem) => void;
  onViewAllExpenses: () => void;
  onOpenReports: () => void;
}

function getPeriodCutoff(scope: PeriodScope): string | null {
  const now = new Date();
  if (scope === 'this_month') {
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    return `${y}-${m}-01`;
  }
  if (scope === 'last_90') {
    const dt = new Date(now);
    dt.setDate(dt.getDate() - 90);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  }
  return null;
}

export function DashboardView({
  expenses,
  monthlyBudget,
  loading,
  onAddExpense,
  onEditExpense,
  onDeleteExpense,
  onViewAllExpenses,
  onOpenReports,
}: DashboardViewProps) {
  const [period, setPeriod] = useState<PeriodScope>('all_time');

  const scopedExpenses = useMemo(() => {
    const cutoff = getPeriodCutoff(period);
    if (!cutoff) return expenses;
    return expenses.filter((e) => e.expenseDate >= cutoff);
  }, [expenses, period]);

  const totalPaise = useMemo(() => computeTotalPaise(scopedExpenses), [scopedExpenses]);
  const avgPaise = useMemo(
    () => averagePaise(totalPaise, scopedExpenses.length),
    [totalPaise, scopedExpenses.length],
  );
  const categorySummary = useMemo(
    () => computeCategorySummary(scopedExpenses),
    [scopedExpenses],
  );
  const monthlySummary = useMemo(() => computeMonthlySummary(expenses, 6), [expenses]);
  const topCategory = categorySummary[0] ?? null;
  const recentExpenses = useMemo(() => scopedExpenses.slice(0, 6), [scopedExpenses]);

  const currentMonthSpentPaise = useMemo(() => {
    const cutoff = getPeriodCutoff('this_month')!;
    return computeTotalPaise(expenses.filter((e) => e.expenseDate >= cutoff));
  }, [expenses]);

  const budgetPaise = monthlyBudget ? decimalStringToPaise(monthlyBudget) : 0n;
  const budgetPercent =
    budgetPaise > 0n ? Math.min(100, Number((currentMonthSpentPaise * 10000n) / budgetPaise) / 100) : 0;
  const isOverBudget = budgetPaise > 0n && currentMonthSpentPaise > budgetPaise;

  const chartData = useMemo(
    () =>
      monthlySummary.map((row) => ({
        month: row.label,
        total: paiseToChartNumber(BigInt(row.totalPaise)),
        formatted: formatINRFromPaise(BigInt(row.totalPaise)),
        count: row.count,
      })),
    [monthlySummary],
  );

  if (loading) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Loading dashboard">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="h-24 animate-pulse rounded-xl border border-[#E2E5E9] bg-white" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="h-80 animate-pulse rounded-xl border border-[#E2E5E9] bg-white lg:col-span-8" />
          <div className="h-80 animate-pulse rounded-xl border border-[#E2E5E9] bg-white lg:col-span-4" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header & Period Filter */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#111827]">Dashboard</h1>
          <p className="mt-1 text-sm text-[#4B5563]">
            Overview of your recorded INR spending and category totals.
          </p>
        </div>

        <div
          role="group"
          aria-label="Dashboard period filter"
          className="inline-flex items-center gap-1 rounded-lg border border-[#E2E5E9] bg-[#F1F3F5] p-1 self-start sm:self-auto"
        >
          {(
            [
              { id: 'this_month', label: 'This month' },
              { id: 'last_90', label: '90 days' },
              { id: 'all_time', label: 'All time' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setPeriod(tab.id)}
              aria-pressed={period === tab.id}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                period === tab.id
                  ? 'bg-white text-[#111827] shadow-xs'
                  : 'text-[#4B5563] hover:text-[#111827]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Empty State */}
      {expenses.length === 0 ? (
        <section className="rounded-xl border border-[#E2E5E9] bg-white px-6 py-16 text-center">
          <h2 className="text-xl font-semibold text-[#111827]">No expenses recorded yet</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#4B5563]">
            Start your ledger by logging your first transaction. Totals, monthly trends, and
            category breakdowns update immediately.
          </p>
          <button
            type="button"
            onClick={onAddExpense}
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#1B4332] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#143326]"
          >
            <Plus className="h-4 w-4" />
            <span>Add first expense</span>
          </button>
        </section>
      ) : (
        <>
          {/* 4-Column KPI Strip */}
          <section
            aria-label="Spending summary metrics"
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
          >
            <div className="rounded-xl border border-[#E2E5E9] bg-white p-5">
              <p className="text-xs font-medium text-[#6B7280]">Total spending</p>
              <p
                data-testid="kpi-total"
                className="mt-2 font-mono text-2xl font-semibold tracking-tight text-[#111827] tabular-nums"
              >
                {formatINRFromPaise(totalPaise)}
              </p>
            </div>
            <div className="rounded-xl border border-[#E2E5E9] bg-white p-5">
              <p className="text-xs font-medium text-[#6B7280]">Expenses</p>
              <p
                data-testid="kpi-count"
                className="mt-2 font-mono text-2xl font-semibold tracking-tight text-[#111827] tabular-nums"
              >
                {scopedExpenses.length}
              </p>
            </div>
            <div className="rounded-xl border border-[#E2E5E9] bg-white p-5">
              <p className="text-xs font-medium text-[#6B7280]">Average entry</p>
              <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-[#111827] tabular-nums">
                {formatINRFromPaise(avgPaise)}
              </p>
            </div>
            <div className="rounded-xl border border-[#E2E5E9] bg-white p-5">
              <p className="text-xs font-medium text-[#6B7280]">Top category</p>
              <p className="mt-2 truncate font-display text-xl font-semibold tracking-tight text-[#111827]">
                {topCategory ? topCategory.categoryName : '—'}
              </p>
              {topCategory && (
                <p className="mt-0.5 font-mono text-xs text-[#6B7280] tabular-nums">
                  {topCategory.sharePercent.toFixed(1)}% of period
                </p>
              )}
            </div>
          </section>

          {/* Optional Monthly Budget Progress */}
          {budgetPaise > 0n && (
            <section className="rounded-xl border border-[#E2E5E9] bg-white p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                <span className="font-medium text-[#111827]">This month against goal</span>
                <span className="font-mono text-xs text-[#4B5563] tabular-nums">
                  {formatINRFromPaise(currentMonthSpentPaise)} of {formatINRFromPaise(budgetPaise)}
                  {isOverBudget ? ' · Over monthly goal' : ` · ${budgetPercent.toFixed(0)}% used`}
                </span>
              </div>
              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#F1F3F5]">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    isOverBudget ? 'bg-[#B91C1C]' : 'bg-[#1B4332]'
                  }`}
                  style={{ width: `${budgetPercent}%` }}
                />
              </div>
            </section>
          )}

          {/* Main Charts Row */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Monthly Spending Trend */}
            <section className="rounded-xl border border-[#E2E5E9] bg-white p-6 lg:col-span-8">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold text-[#111827]">Monthly spending trend</h2>
                  <p className="mt-0.5 text-xs text-[#6B7280]">
                    Six-month totals across all categories in INR.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenReports}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#1B4332] transition-colors hover:text-[#143326] whitespace-nowrap shrink-0"
                >
                  <span>Full reports</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="mt-6 h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E5E9" vertical={false} />
                    <XAxis
                      dataKey="month"
                      tick={{ fill: '#6B7280', fontSize: 12 }}
                      axisLine={{ stroke: '#E2E5E9' }}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fill: '#6B7280', fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                      width={56}
                      tickFormatter={(v) => `₹${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
                    />
                    <Tooltip
                      cursor={{ fill: '#F1F3F5' }}
                      formatter={(val: unknown) => [
                        `₹${Number(val).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
                        'Total',
                      ]}
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        border: '1px solid #E2E5E9',
                        borderRadius: '8px',
                        fontSize: '12px',
                        fontFamily: 'JetBrains Mono, monospace',
                      }}
                    />
                    <Bar dataKey="total" fill="#1B4332" radius={[4, 4, 0, 0]} maxBarSize={44} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Accessible text summary table for screen readers */}
              <table className="sr-only">
                <caption>Monthly spending trend summary in INR</caption>
                <thead>
                  <tr>
                    <th>Month</th>
                    <th>Expenses</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {chartData.map((row) => (
                    <tr key={row.month}>
                      <td>{row.month}</td>
                      <td>{row.count}</td>
                      <td>{row.formatted}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            {/* Category Breakdown */}
            <section className="rounded-xl border border-[#E2E5E9] bg-white p-6 lg:col-span-4">
              <h2 className="text-base font-semibold text-[#111827]">Category breakdown</h2>
              <p className="mt-0.5 text-xs text-[#6B7280]">
                {period === 'this_month'
                  ? 'This month'
                  : period === 'last_90'
                    ? 'Last 90 days'
                    : 'All recorded entries'}
              </p>

              {categorySummary.length === 0 ? (
                <p className="mt-8 text-sm text-[#6B7280]">
                  No expenses in the selected period.
                </p>
              ) : (
                <ul className="mt-5 space-y-4">
                  {categorySummary.map((row) => (
                    <li key={row.categoryId}>
                      <div className="flex items-baseline justify-between gap-3 text-sm">
                        <span className="truncate font-medium text-[#111827]">
                          {row.categoryName}
                        </span>
                        <span className="font-mono text-xs font-medium text-[#111827] tabular-nums shrink-0">
                          {formatINRFromPaise(BigInt(row.totalPaise))}
                        </span>
                      </div>
                      <div className="mt-1.5 flex items-center gap-3">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#F1F3F5]">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.max(2, row.sharePercent)}%`,
                              backgroundColor: CATEGORY_HEX[row.colorToken],
                            }}
                          />
                        </div>
                        <span className="w-11 text-right font-mono text-[11px] text-[#6B7280] tabular-nums">
                          {row.sharePercent.toFixed(0)}%
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* Recent Transactions */}
          <section className="rounded-xl border border-[#E2E5E9] bg-white">
            <div className="flex items-center justify-between gap-4 border-b border-[#E2E5E9] px-6 py-4">
              <h2 className="text-base font-semibold text-[#111827]">Recent transactions</h2>
              <button
                type="button"
                onClick={onViewAllExpenses}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#1B4332] transition-colors hover:text-[#143326] whitespace-nowrap shrink-0"
              >
                <span>View all</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {recentExpenses.length === 0 ? (
              <div className="px-6 py-10 text-center text-sm text-[#6B7280]">
                No transactions match the selected period.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[540px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#E2E5E9] text-xs font-medium text-[#6B7280]">
                      <th className="px-6 py-3">Title</th>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3 text-right">Amount</th>
                      <th className="px-6 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F3F5]">
                    {recentExpenses.map((item) => (
                      <tr key={item.id} className="transition-colors hover:bg-[#F9FAFB]">
                        <td className="px-6 py-3 font-medium text-[#111827]">{item.title}</td>
                        <td className="px-4 py-3 text-[#4B5563]">{item.categoryName}</td>
                        <td className="px-4 py-3 font-mono text-xs text-[#6B7280] tabular-nums whitespace-nowrap">
                          {formatReadableDate(item.expenseDate)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-medium text-[#111827] tabular-nums whitespace-nowrap">
                          {formatINRFromPaise(decimalStringToPaise(item.amount))}
                        </td>
                        <td className="px-6 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onEditExpense(item)}
                              aria-label={`Edit ${item.title}`}
                              className="rounded-md p-1.5 text-[#6B7280] transition-colors hover:bg-[#F1F3F5] hover:text-[#111827]"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteExpense(item)}
                              aria-label={`Delete ${item.title}`}
                              className="rounded-md p-1.5 text-[#6B7280] transition-colors hover:bg-[#FEF2F2] hover:text-[#B91C1C]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

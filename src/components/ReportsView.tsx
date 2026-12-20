import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download } from 'lucide-react';
import {
  computeCategorySummary,
  computeMonthlySummary,
  computeTotalPaise,
} from '../lib/analytics.ts';
import {
  formatINRFromPaise,
  paiseToChartNumber,
} from '../lib/money.ts';
import { CATEGORY_HEX, type ExpenseFilters, type ExpenseItem } from '../lib/types.ts';

interface ReportsViewProps {
  expenses: ExpenseItem[];
  onExportCsv: (filters: Omit<ExpenseFilters, 'page' | 'pageSize'>) => void;
}

export function ReportsView({ expenses, onExportCsv }: ReportsViewProps) {
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const scoped = useMemo(
    () =>
      expenses.filter((item) => {
        if (dateFrom && item.expenseDate < dateFrom) return false;
        if (dateTo && item.expenseDate > dateTo) return false;
        return true;
      }),
    [expenses, dateFrom, dateTo],
  );

  const totalPaise = useMemo(() => computeTotalPaise(scoped), [scoped]);
  const categories = useMemo(() => computeCategorySummary(scoped), [scoped]);
  const monthly = useMemo(() => computeMonthlySummary(scoped, 6), [scoped]);

  const pieData = useMemo(
    () =>
      categories.map((row) => ({
        name: row.categoryName,
        value: paiseToChartNumber(BigInt(row.totalPaise)),
        color: CATEGORY_HEX[row.colorToken],
      })),
    [categories],
  );

  const monthlyData = useMemo(
    () =>
      monthly.map((row) => ({
        label: row.label,
        total: paiseToChartNumber(BigInt(row.totalPaise)),
      })),
    [monthly],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#111827]">Reports</h1>
          <p className="mt-1 text-sm text-[#4B5563]">
            Category-wise and monthly summaries calculated with exact paise arithmetic.
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            onExportCsv({
              search: '',
              categoryId: 'all',
              dateFrom,
              dateTo,
              sortBy: 'date_desc',
            })
          }
          disabled={scoped.length === 0}
          className="inline-flex items-center gap-2 rounded-lg border border-[#CBD1D8] bg-white px-4 py-2 text-sm font-medium text-[#111827] transition-colors hover:bg-[#F1F3F5] disabled:opacity-50 whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Download className="h-4 w-4" />
          <span>Export period CSV</span>
        </button>
      </div>

      {/* Date Range Filter */}
      <section className="flex flex-wrap items-end gap-4 rounded-xl border border-[#E2E5E9] bg-white p-4">
        <div>
          <label htmlFor="report-from" className="block text-xs font-medium text-[#4B5563]">
            From date
          </label>
          <input
            id="report-from"
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="mt-1 rounded-lg border border-[#CBD1D8] bg-white px-3 py-2 font-mono text-xs text-[#111827] focus:border-[#1B4332] focus:outline-none"
          />
        </div>
        <div>
          <label htmlFor="report-to" className="block text-xs font-medium text-[#4B5563]">
            To date
          </label>
          <input
            id="report-to"
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="mt-1 rounded-lg border border-[#CBD1D8] bg-white px-3 py-2 font-mono text-xs text-[#111827] focus:border-[#1B4332] focus:outline-none"
          />
        </div>
        {(dateFrom || dateTo) && (
          <button
            type="button"
            onClick={() => {
              setDateFrom('');
              setDateTo('');
            }}
            className="py-2 text-xs font-medium text-[#1B4332] hover:text-[#143326]"
          >
            Clear dates
          </button>
        )}
        <div className="ml-auto text-right">
          <p className="text-xs text-[#6B7280]">Period total ({scoped.length} entries)</p>
          <p className="font-mono text-xl font-semibold text-[#111827] tabular-nums">
            {formatINRFromPaise(totalPaise)}
          </p>
        </div>
      </section>

      {scoped.length === 0 ? (
        <section className="rounded-xl border border-[#E2E5E9] bg-white px-6 py-14 text-center">
          <h2 className="text-lg font-semibold text-[#111827]">No data for this date range</h2>
          <p className="mt-2 text-sm text-[#4B5563]">
            Add expenses or widen the date range to generate category and monthly reports.
          </p>
        </section>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <section className="rounded-xl border border-[#E2E5E9] bg-white p-6 lg:col-span-5">
              <h2 className="text-base font-semibold text-[#111827]">Share by category</h2>
              <div className="mt-4 h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={90}
                      paddingAngle={2}
                      isAnimationActive={false}
                    >
                      {pieData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val: unknown) => [
                        `₹${Number(val).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
                        'Amount',
                      ]}
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        border: '1px solid #E2E5E9',
                        borderRadius: '8px',
                        fontSize: '12px',
                        fontFamily: 'JetBrains Mono, monospace',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1.5 text-xs text-[#4B5563]">
                {categories.map((row) => (
                  <span key={row.categoryId} className="inline-flex items-center gap-1.5">
                    <span
                      aria-hidden="true"
                      className="h-2.5 w-2.5 rounded-xs"
                      style={{ backgroundColor: CATEGORY_HEX[row.colorToken] }}
                    />
                    <span>{row.categoryName}</span>
                  </span>
                ))}
              </div>
            </section>

            <section className="rounded-xl border border-[#E2E5E9] bg-white p-6 lg:col-span-7">
              <h2 className="text-base font-semibold text-[#111827]">Monthly comparison</h2>
              <div className="mt-4 h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlyData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E5E9" vertical={false} />
                    <XAxis
                      dataKey="label"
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
                        'Spent',
                      ]}
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        border: '1px solid #E2E5E9',
                        borderRadius: '8px',
                        fontSize: '12px',
                        fontFamily: 'JetBrains Mono, monospace',
                      }}
                    />
                    <Bar dataKey="total" fill="#1B4332" radius={[4, 4, 0, 0]} maxBarSize={42} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          {/* Exact Numeric Tables */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="overflow-hidden rounded-xl border border-[#E2E5E9] bg-white">
              <div className="border-b border-[#E2E5E9] px-6 py-4">
                <h2 className="text-base font-semibold text-[#111827]">Category totals</h2>
              </div>
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E2E5E9] text-xs font-medium text-[#6B7280]">
                    <th className="px-6 py-3">Category</th>
                    <th className="px-4 py-3 text-right">Count</th>
                    <th className="px-4 py-3 text-right">Share</th>
                    <th className="px-6 py-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F3F5]">
                  {categories.map((row) => (
                    <tr key={row.categoryId}>
                      <td className="px-6 py-3 font-medium text-[#111827]">
                        <span
                          aria-hidden="true"
                          className="mr-2 inline-block h-2.5 w-2.5 rounded-xs align-middle"
                          style={{ backgroundColor: CATEGORY_HEX[row.colorToken] }}
                        />
                        {row.categoryName}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-[#6B7280] tabular-nums">
                        {row.count}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-[#6B7280] tabular-nums">
                        {row.sharePercent.toFixed(1)}%
                      </td>
                      <td className="px-6 py-3 text-right font-mono font-medium text-[#111827] tabular-nums">
                        {formatINRFromPaise(BigInt(row.totalPaise))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            <section className="overflow-hidden rounded-xl border border-[#E2E5E9] bg-white">
              <div className="border-b border-[#E2E5E9] px-6 py-4">
                <h2 className="text-base font-semibold text-[#111827]">Monthly totals</h2>
              </div>
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E2E5E9] text-xs font-medium text-[#6B7280]">
                    <th className="px-6 py-3">Month</th>
                    <th className="px-4 py-3 text-right">Entries</th>
                    <th className="px-6 py-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F3F5]">
                  {monthly.map((row) => (
                    <tr key={row.monthKey}>
                      <td className="px-6 py-3 font-medium text-[#111827]">{row.label}</td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-[#6B7280] tabular-nums">
                        {row.count}
                      </td>
                      <td className="px-6 py-3 text-right font-mono font-medium text-[#111827] tabular-nums">
                        {formatINRFromPaise(BigInt(row.totalPaise))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </div>
        </>
      )}
    </div>
  );
}

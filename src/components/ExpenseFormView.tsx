import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, Check } from 'lucide-react';
import type { CategoryItem, ExpenseItem } from '../lib/types.ts';
import {
  NOTES_MAX_LENGTH,
  TITLE_MAX_LENGTH,
  getTodayIsoDate,
  validateExpenseInput,
} from '../lib/validation.ts';

interface ExpenseFormViewProps {
  categories: CategoryItem[];
  editingExpense: ExpenseItem | null;
  submitting: boolean;
  onSubmit: (payload: {
    title: string;
    amount: string;
    categoryId: number;
    expenseDate: string;
    notes: string | null;
  }) => Promise<{ ok: boolean; errors?: Record<string, string>; error?: string }>;
  onCancel: () => void;
}

export function ExpenseFormView({
  categories,
  editingExpense,
  submitting,
  onSubmit,
  onCancel,
}: ExpenseFormViewProps) {
  const defaultCategoryId = editingExpense?.categoryId ?? categories[0]?.id ?? 0;
  const [title, setTitle] = useState(editingExpense?.title ?? '');
  const [amount, setAmount] = useState(editingExpense?.amount ?? '');
  const [categoryId, setCategoryId] = useState<string>(defaultCategoryId ? String(defaultCategoryId) : '');
  const [expenseDate, setExpenseDate] = useState(editingExpense?.expenseDate ?? getTodayIsoDate());
  const [notes, setNotes] = useState(editingExpense?.notes ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);

  useEffect(() => {
    setTitle(editingExpense?.title ?? '');
    setAmount(editingExpense?.amount ?? '');
    setCategoryId(
      editingExpense?.categoryId
        ? String(editingExpense.categoryId)
        : categories[0]?.id
          ? String(categories[0].id)
          : '',
    );
    setExpenseDate(editingExpense?.expenseDate ?? getTodayIsoDate());
    setNotes(editingExpense?.notes ?? '');
    setErrors({});
    setServerError(null);
  }, [editingExpense, categories]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setServerError(null);

    const allowedIds = new Set(categories.map((c) => c.id));
    const validation = validateExpenseInput(
      {
        title,
        amount,
        categoryId,
        expenseDate,
        notes,
      },
      allowedIds,
    );

    if (!validation.ok) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    const result = await onSubmit({
      title: validation.data.title,
      amount: validation.data.amountDecimal,
      categoryId: validation.data.categoryId,
      expenseDate: validation.data.expenseDate,
      notes: validation.data.notes,
    });

    if (!result.ok) {
      if (result.errors) setErrors(result.errors);
      if (result.error) setServerError(result.error);
    }
  };

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-6 flex items-center justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={onCancel}
            className="mb-2 inline-flex items-center gap-1.5 text-sm font-medium text-[#4B5563] transition-colors hover:text-[#111827]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to expenses</span>
          </button>
          <h1 className="text-2xl font-semibold tracking-tight text-[#111827]">
            {editingExpense ? 'Edit expense' : 'Add expense'}
          </h1>
          <p className="mt-1 text-sm text-[#4B5563]">
            Amounts are stored in INR with exact two-decimal precision up to ₹1,00,00,000.00.
          </p>
        </div>
      </div>

      <form
        noValidate
        onSubmit={handleSubmit}
        className="rounded-xl border border-[#E2E5E9] bg-white p-6 md:p-8"
      >
        {serverError && (
          <div
            role="alert"
            className="mb-6 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B]"
          >
            {serverError}
          </div>
        )}

        <div className="space-y-6">
          <div>
            <div className="flex items-baseline justify-between gap-2">
              <label htmlFor="expense-title" className="text-sm font-medium text-[#111827]">
                Title <span className="text-[#B91C1C]">*</span>
              </label>
              <span className="font-mono text-xs text-[#6B7280] tabular-nums">
                {title.length}/{TITLE_MAX_LENGTH}
              </span>
            </div>
            <input
              id="expense-title"
              name="title"
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (errors.title) setErrors((prev) => ({ ...prev, title: '' }));
              }}
              placeholder="e.g., Metro smart card recharge"
              aria-invalid={Boolean(errors.title)}
              aria-describedby={errors.title ? 'expense-title-error' : undefined}
              className={`mt-1.5 w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-[#111827] placeholder:text-[#9CA3AF] transition-colors focus:border-[#1B4332] focus:outline-none ${
                errors.title ? 'border-[#DC2626]' : 'border-[#CBD1D8]'
              }`}
            />
            {errors.title && (
              <p id="expense-title-error" role="alert" className="mt-1.5 text-xs font-medium text-[#B91C1C]">
                {errors.title}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <div>
              <label htmlFor="expense-amount" className="block text-sm font-medium text-[#111827]">
                Amount (INR) <span className="text-[#B91C1C]">*</span>
              </label>
              <div className="relative mt-1.5">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-sm text-[#6B7280]"
                >
                  ₹
                </span>
                <input
                  id="expense-amount"
                  name="amount"
                  type="text"
                  inputMode="decimal"
                  value={amount}
                  onChange={(e) => {
                    setAmount(e.target.value);
                    if (errors.amount) setErrors((prev) => ({ ...prev, amount: '' }));
                  }}
                  placeholder="0.00"
                  aria-invalid={Boolean(errors.amount)}
                  aria-describedby={errors.amount ? 'expense-amount-error' : undefined}
                  className={`w-full rounded-lg border bg-white py-2.5 pl-8 pr-3.5 font-mono text-sm text-[#111827] tabular-nums placeholder:text-[#9CA3AF] transition-colors focus:border-[#1B4332] focus:outline-none ${
                    errors.amount ? 'border-[#DC2626]' : 'border-[#CBD1D8]'
                  }`}
                />
              </div>
              {errors.amount && (
                <p id="expense-amount-error" role="alert" className="mt-1.5 text-xs font-medium text-[#B91C1C]">
                  {errors.amount}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="expense-date" className="block text-sm font-medium text-[#111827]">
                Date <span className="text-[#B91C1C]">*</span>
              </label>
              <input
                id="expense-date"
                name="expenseDate"
                type="date"
                value={expenseDate}
                onChange={(e) => {
                  setExpenseDate(e.target.value);
                  if (errors.expenseDate) setErrors((prev) => ({ ...prev, expenseDate: '' }));
                }}
                aria-invalid={Boolean(errors.expenseDate)}
                aria-describedby={errors.expenseDate ? 'expense-date-error' : undefined}
                className={`mt-1.5 w-full rounded-lg border bg-white px-3.5 py-2.5 font-mono text-sm text-[#111827] tabular-nums transition-colors focus:border-[#1B4332] focus:outline-none ${
                  errors.expenseDate ? 'border-[#DC2626]' : 'border-[#CBD1D8]'
                }`}
              />
              {errors.expenseDate && (
                <p id="expense-date-error" role="alert" className="mt-1.5 text-xs font-medium text-[#B91C1C]">
                  {errors.expenseDate}
                </p>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="expense-category" className="block text-sm font-medium text-[#111827]">
              Category <span className="text-[#B91C1C]">*</span>
            </label>
            <select
              id="expense-category"
              name="categoryId"
              value={categoryId}
              onChange={(e) => {
                setCategoryId(e.target.value);
                if (errors.categoryId) setErrors((prev) => ({ ...prev, categoryId: '' }));
              }}
              aria-invalid={Boolean(errors.categoryId)}
              aria-describedby={errors.categoryId ? 'expense-category-error' : undefined}
              className={`mt-1.5 w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-[#111827] transition-colors focus:border-[#1B4332] focus:outline-none ${
                errors.categoryId ? 'border-[#DC2626]' : 'border-[#CBD1D8]'
              }`}
            >
              <option value="">Select a category</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                  {cat.isDefault ? '' : ' (Custom)'}
                </option>
              ))}
            </select>
            {errors.categoryId && (
              <p id="expense-category-error" role="alert" className="mt-1.5 text-xs font-medium text-[#B91C1C]">
                {errors.categoryId}
              </p>
            )}
          </div>

          <div>
            <div className="flex items-baseline justify-between gap-2">
              <label htmlFor="expense-notes" className="text-sm font-medium text-[#111827]">
                Notes <span className="font-normal text-[#6B7280]">(optional)</span>
              </label>
              <span className="font-mono text-xs text-[#6B7280] tabular-nums">
                {notes.length}/{NOTES_MAX_LENGTH}
              </span>
            </div>
            <textarea
              id="expense-notes"
              name="notes"
              rows={3}
              value={notes}
              onChange={(e) => {
                setNotes(e.target.value);
                if (errors.notes) setErrors((prev) => ({ ...prev, notes: '' }));
              }}
              placeholder="Merchant name, receipt note, or payment context"
              aria-invalid={Boolean(errors.notes)}
              aria-describedby={errors.notes ? 'expense-notes-error' : undefined}
              className={`mt-1.5 w-full resize-y rounded-lg border bg-white px-3.5 py-2.5 text-sm text-[#111827] placeholder:text-[#9CA3AF] transition-colors focus:border-[#1B4332] focus:outline-none ${
                errors.notes ? 'border-[#DC2626]' : 'border-[#CBD1D8]'
              }`}
            />
            {errors.notes && (
              <p id="expense-notes-error" role="alert" className="mt-1.5 text-xs font-medium text-[#B91C1C]">
                {errors.notes}
              </p>
            )}
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-end gap-3 border-t border-[#E2E5E9] pt-6">
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="rounded-lg border border-[#E2E5E9] bg-white px-5 py-2.5 text-sm font-medium text-[#374151] transition-colors hover:bg-[#F1F3F5] disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-lg bg-[#1B4332] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#143326] disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <Check className="h-4 w-4" />
            <span>{submitting ? 'Saving...' : editingExpense ? 'Save changes' : 'Save expense'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}

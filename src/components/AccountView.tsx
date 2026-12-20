import { useState, type FormEvent } from 'react';
import { Download, LogOut, Plus, Trash2 } from 'lucide-react';
import { formatINR } from '../lib/money.ts';
import type { CategoryColorToken, CategoryItem, UserProfile } from '../lib/types.ts';
import { validateCategoryName, validateMonthlyBudget } from '../lib/validation.ts';

interface AccountViewProps {
  user: UserProfile;
  isDemoMode: boolean;
  categories: CategoryItem[];
  expenseCount: number;
  onUpdateBudget: (budget: string | null) => Promise<{ ok: boolean; error?: string }>;
  onCreateCategory: (
    name: string,
    colorToken: CategoryColorToken,
  ) => Promise<{ ok: boolean; error?: string }>;
  onDeleteCategory: (cat: CategoryItem) => void;
  onExportAll: () => void;
  onRequestClearAll: () => void;
  onRequestDeleteAccount: () => void;
  onSignOut: () => void;
  onSignIn: () => void;
}

export function AccountView({
  user,
  isDemoMode,
  categories,
  expenseCount,
  onUpdateBudget,
  onCreateCategory,
  onDeleteCategory,
  onExportAll,
  onRequestClearAll,
  onRequestDeleteAccount,
  onSignOut,
  onSignIn,
}: AccountViewProps) {
  const [budgetInput, setBudgetInput] = useState(user.monthlyBudget ?? '');
  const [budgetError, setBudgetError] = useState<string | null>(null);
  const [budgetSaved, setBudgetSaved] = useState(false);
  const [savingBudget, setSavingBudget] = useState(false);

  const [newCategory, setNewCategory] = useState('');
  const [newColor, setNewColor] = useState<CategoryColorToken>('teal');
  const [catError, setCatError] = useState<string | null>(null);
  const [addingCat, setAddingCat] = useState(false);

  const handleBudgetSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBudgetSaved(false);
    const parsed = validateMonthlyBudget(budgetInput);
    if (!parsed.ok) {
      setBudgetError(parsed.errors.monthlyBudget);
      return;
    }
    setBudgetError(null);
    setSavingBudget(true);
    const res = await onUpdateBudget(parsed.data);
    setSavingBudget(false);
    if (!res.ok) {
      setBudgetError(res.error ?? 'Could not save monthly goal.');
    } else {
      setBudgetInput(parsed.data ?? '');
      setBudgetSaved(true);
    }
  };

  const handleCategorySubmit = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = validateCategoryName(newCategory);
    if (!parsed.ok) {
      setCatError(parsed.errors.name);
      return;
    }
    setCatError(null);
    setAddingCat(true);
    const res = await onCreateCategory(parsed.data, newColor);
    setAddingCat(false);
    if (!res.ok) {
      setCatError(res.error ?? 'Could not add category.');
    } else {
      setNewCategory('');
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#111827]">Account</h1>
        <p className="mt-1 text-sm text-[#4B5563]">
          Manage your monthly spending goal, custom categories, exports, and data controls.
        </p>
      </div>

      {/* Profile Summary */}
      <section className="rounded-xl border border-[#E2E5E9] bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[#111827]">
              {user.displayName ?? user.email}
            </h2>
            <p className="mt-0.5 text-sm text-[#6B7280]">
              {isDemoMode ? 'Demo Workspace (local in-memory session)' : user.email}
            </p>
            <p className="mt-1 text-xs text-[#6B7280]">
              Currency: {user.currency} (₹) · {expenseCount} recorded{' '}
              {expenseCount === 1 ? 'expense' : 'expenses'}
            </p>
          </div>

          {isDemoMode ? (
            <button
              type="button"
              onClick={onSignIn}
              className="rounded-lg bg-[#1B4332] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#143326] whitespace-nowrap shrink-0"
            >
              Sign in with Google
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-2 rounded-lg border border-[#CBD1D8] bg-white px-4 py-2 text-sm font-medium text-[#111827] transition-colors hover:bg-[#F1F3F5] whitespace-nowrap shrink-0"
            >
              <LogOut className="h-4 w-4" />
              <span>Sign out</span>
            </button>
          )}
        </div>
      </section>

      {/* Monthly Goal */}
      <section className="rounded-xl border border-[#E2E5E9] bg-white p-6">
        <h2 className="text-base font-semibold text-[#111827]">Monthly spending goal</h2>
        <p className="mt-1 text-sm text-[#4B5563]">
          Optional INR target shown on your dashboard progress bar. Leave blank to hide it.
        </p>

        <form onSubmit={handleBudgetSubmit} noValidate className="mt-4 flex flex-wrap items-start gap-3">
          <div className="min-w-[200px] flex-1">
            <label htmlFor="monthly-budget-input" className="sr-only">
              Monthly spending goal in INR
            </label>
            <div className="relative">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-sm text-[#6B7280]"
              >
                ₹
              </span>
              <input
                id="monthly-budget-input"
                type="text"
                inputMode="decimal"
                value={budgetInput}
                onChange={(e) => {
                  setBudgetInput(e.target.value);
                  setBudgetError(null);
                  setBudgetSaved(false);
                }}
                placeholder="e.g., 35000.00"
                className="w-full rounded-lg border border-[#CBD1D8] bg-white py-2 pl-7 pr-3 font-mono text-sm text-[#111827] tabular-nums focus:border-[#1B4332] focus:outline-none"
              />
            </div>
            {budgetError && (
              <p role="alert" className="mt-1.5 text-xs font-medium text-[#B91C1C]">
                {budgetError}
              </p>
            )}
            {budgetSaved && (
              <p className="mt-1.5 text-xs font-medium text-[#1B4332]">
                Saved monthly goal{user.monthlyBudget ? `: ${formatINR(user.monthlyBudget)}` : ''}.
              </p>
            )}
          </div>
          <button
            type="submit"
            disabled={savingBudget}
            className="rounded-lg bg-[#1B4332] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#143326] disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {savingBudget ? 'Saving...' : 'Save goal'}
          </button>
        </form>
      </section>

      {/* Custom Categories */}
      <section className="rounded-xl border border-[#E2E5E9] bg-white p-6">
        <h2 className="text-base font-semibold text-[#111827]">Categories</h2>
        <p className="mt-1 text-sm text-[#4B5563]">
          The six default categories are always available. Add custom categories for your own ledger.
        </p>

        <form onSubmit={handleCategorySubmit} noValidate className="mt-4 flex flex-wrap items-start gap-3">
          <div className="min-w-[200px] flex-1">
            <label htmlFor="new-category-name" className="sr-only">
              New category name
            </label>
            <input
              id="new-category-name"
              type="text"
              value={newCategory}
              onChange={(e) => {
                setNewCategory(e.target.value);
                setCatError(null);
              }}
              placeholder="e.g., Health, Rent, Subscriptions"
              className="w-full rounded-lg border border-[#CBD1D8] bg-white px-3 py-2 text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#1B4332] focus:outline-none"
            />
            {catError && (
              <p role="alert" className="mt-1.5 text-xs font-medium text-[#B91C1C]">
                {catError}
              </p>
            )}
          </div>
          <div>
            <label htmlFor="new-category-color" className="sr-only">
              Category color
            </label>
            <select
              id="new-category-color"
              value={newColor}
              onChange={(e) => setNewColor(e.target.value as CategoryColorToken)}
              className="rounded-lg border border-[#CBD1D8] bg-white px-3 py-2 text-sm text-[#111827] focus:border-[#1B4332] focus:outline-none"
            >
              <option value="teal">Teal</option>
              <option value="pine">Pine</option>
              <option value="cobalt">Cobalt</option>
              <option value="amber">Amber</option>
              <option value="plum">Plum</option>
              <option value="rose">Rose</option>
              <option value="stone">Stone</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={addingCat}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B4332] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#143326] disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>Add</span>
          </button>
        </form>

        <ul className="mt-5 divide-y divide-[#F1F3F5] border-t border-[#E2E5E9]">
          {categories.map((cat) => (
            <li key={cat.id} className="flex items-center justify-between gap-4 py-2.5 text-sm">
              <div className="min-w-0">
                <span className="font-medium text-[#111827]">{cat.name}</span>
                <span className="ml-2 text-xs text-[#6B7280]">
                  {cat.isDefault ? 'Default' : 'Custom'}
                </span>
              </div>
              {!cat.isDefault && (
                <button
                  type="button"
                  onClick={() => onDeleteCategory(cat)}
                  aria-label={`Delete category ${cat.name}`}
                  className="rounded-md p-1.5 text-[#6B7280] transition-colors hover:bg-[#FEF2F2] hover:text-[#B91C1C]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>

      {/* Data Controls */}
      <section className="rounded-xl border border-[#E2E5E9] bg-white p-6">
        <h2 className="text-base font-semibold text-[#111827]">Data & privacy controls</h2>
        <div className="mt-4 divide-y divide-[#F1F3F5]">
          <div className="flex flex-wrap items-center justify-between gap-4 py-3">
            <div>
              <p className="text-sm font-medium text-[#111827]">Export all expenses</p>
              <p className="text-xs text-[#6B7280]">Download your full ledger as a CSV file.</p>
            </div>
            <button
              type="button"
              onClick={onExportAll}
              disabled={expenseCount === 0}
              className="inline-flex items-center gap-2 rounded-lg border border-[#CBD1D8] bg-white px-3.5 py-2 text-sm font-medium text-[#111827] hover:bg-[#F1F3F5] disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Download className="h-4 w-4" />
              <span>Export CSV</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 py-3">
            <div>
              <p className="text-sm font-medium text-[#111827]">Clear all expenses</p>
              <p className="text-xs text-[#6B7280]">
                Removes only your own transactions after confirmation.
              </p>
            </div>
            <button
              type="button"
              onClick={onRequestClearAll}
              disabled={expenseCount === 0}
              className="rounded-lg border border-[#FECACA] bg-white px-3.5 py-2 text-sm font-medium text-[#B91C1C] hover:bg-[#FEF2F2] disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              Clear all
            </button>
          </div>

          {!isDemoMode && (
            <div className="flex flex-wrap items-center justify-between gap-4 py-3">
              <div>
                <p className="text-sm font-medium text-[#111827]">Delete account</p>
                <p className="text-xs text-[#6B7280]">
                  Permanently deletes your profile, custom categories, and all expenses.
                </p>
              </div>
              <button
                type="button"
                onClick={onRequestDeleteAccount}
                className="rounded-lg bg-[#B91C1C] px-3.5 py-2 text-sm font-medium text-white hover:bg-[#991B1B] whitespace-nowrap shrink-0"
              >
                Delete account
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

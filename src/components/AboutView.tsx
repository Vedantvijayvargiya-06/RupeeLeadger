import { useState } from 'react';
import { ArrowLeft, BookOpen, ShieldCheck } from 'lucide-react';
import { DEFAULT_CATEGORIES } from '../lib/types.ts';

interface AboutViewProps {
  isStandalone?: boolean;
  onBack?: () => void;
  onSignIn?: () => void;
}

const ABOUT_IMAGE = '/src/assets/images/about_workspace_flatlay_1797797112951.jpg';

export function AboutView({ isStandalone = false, onBack, onSignIn }: AboutViewProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const content = (
    <div className="mx-auto max-w-4xl space-y-10">
      {isStandalone && onBack && (
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#4B5563] transition-colors hover:text-[#111827]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to home</span>
        </button>
      )}

      <div className="grid grid-cols-1 items-stretch gap-8 md:grid-cols-12">
        <div className="flex flex-col justify-center md:col-span-7">
          <p className="text-sm font-medium text-[#1B4332]">About RupeeLedger</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#111827]">
            Built for clear, private personal expense tracking
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-[#4B5563]">
            RupeeLedger evolves the Expense Tracker mini-project baseline into a complete,
            database-backed personal finance workspace. Instead of temporary in-memory lists,
            your transactions persist in PostgreSQL with exact two-decimal currency storage and
            per-account ownership checks on every operation.
          </p>
        </div>
        <div className="md:col-span-5">
          <div className="h-56 overflow-hidden rounded-xl border border-[#E2E5E9] bg-[#E8ECEA] md:h-full">
            {!imgFailed ? (
              <img
                src={ABOUT_IMAGE}
                alt="Minimalist stationery, linen notebook, and metal ruler on stone surface"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center bg-[#E8F0EC] p-6 text-center">
                <BookOpen className="h-8 w-8 text-[#1B4332]" />
                <p className="mt-2 text-sm font-medium text-[#111827]">Documentation</p>
              </div>
            )}
          </div>
        </div>
      </div>

      <section className="rounded-xl border border-[#E2E5E9] bg-white p-6 md:p-8">
        <h2 className="text-lg font-semibold text-[#111827]">Core capabilities</h2>
        <div className="mt-5 grid grid-cols-1 gap-x-8 gap-y-5 text-sm text-[#4B5563] sm:grid-cols-2">
          <div>
            <h3 className="font-medium text-[#111827]">Expense management</h3>
            <p className="mt-1 leading-relaxed">
              Add, edit, view, and delete entries with title (1–50 characters), positive INR
              amount (up to ₹1,00,00,000.00), category, date, and optional notes.
            </p>
          </div>
          <div>
            <h3 className="font-medium text-[#111827]">Search, filter, and sort</h3>
            <p className="mt-1 leading-relaxed">
              Filter by category or date range, search by title or notes, sort by date, amount, or
              title, and browse paginated history.
            </p>
          </div>
          <div>
            <h3 className="font-medium text-[#111827]">Reports and exact math</h3>
            <p className="mt-1 leading-relaxed">
              Track monthly spending trends and category totals calculated with integer paise
              arithmetic and stored as PostgreSQL NUMERIC(12,2).
            </p>
          </div>
          <div>
            <h3 className="font-medium text-[#111827]">Exports and safety</h3>
            <p className="mt-1 leading-relaxed">
              Export your filtered expenses as spreadsheet-safe CSV. Deleting individual entries,
              clearing all records, or removing your account always asks for confirmation first.
            </p>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="rounded-xl border border-[#E2E5E9] bg-white p-6">
          <h2 className="text-lg font-semibold text-[#111827]">Default categories</h2>
          <p className="mt-2 text-sm text-[#4B5563]">
            Six categories match the original Expense Tracker specification. You can add custom
            categories from the Account page without affecting defaults.
          </p>
          <p className="mt-4 text-sm font-medium text-[#111827]">
            {DEFAULT_CATEGORIES.map((c) => c.name).join(' · ')}
          </p>
        </div>

        <div className="rounded-xl border border-[#E2E5E9] bg-white p-6">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[#1B4332]" aria-hidden="true" />
            <h2 className="text-lg font-semibold text-[#111827]">Scope & privacy boundaries</h2>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-[#4B5563]">
            Every signed-in user sees only their own records. This application does not perform
            bank synchronization, process payments, file taxes, or offer investment or regulated
            financial advice.
          </p>
        </div>
      </section>

      <section className="rounded-xl border border-[#E2E5E9] bg-white p-6 md:p-8">
        <h2 className="text-lg font-semibold text-[#111827]">Quick help</h2>
        <ol className="mt-4 space-y-3 text-sm text-[#4B5563]">
          <li>
            <span className="font-medium text-[#111827]">1. Sign in privately.</span> Use Google
            sign-in to connect your personal PostgreSQL ledger, or explore the isolated demo
            workspace first.
          </li>
          <li>
            <span className="font-medium text-[#111827]">2. Record daily expenses.</span> Select
            Add Expense, fill in the required fields, and save. Validation checks prevent blank
            titles, negative amounts, and invalid dates.
          </li>
          <li>
            <span className="font-medium text-[#111827]">3. Review and export.</span> Use the
            Dashboard for monthly trends, Expenses for filtering and edits, and Reports to download
            your filtered CSV summary.
          </li>
        </ol>
      </section>
    </div>
  );

  if (!isStandalone) {
    return content;
  }

  return (
    <div className="min-h-screen bg-[#F6F7F8] text-[#111827]">
      <header className="sticky top-0 z-30 border-b border-[#E2E5E9] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-4">
          <button
            type="button"
            onClick={onBack}
            className="font-display text-lg font-bold tracking-tight text-[#111827] whitespace-nowrap shrink-0"
          >
            RupeeLedger
          </button>
          <div className="flex items-center gap-4">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="text-sm font-medium text-[#4B5563] transition-colors hover:text-[#111827] whitespace-nowrap shrink-0"
              >
                Home
              </button>
            )}
            {onSignIn && (
              <button
                type="button"
                onClick={onSignIn}
                className="rounded-lg bg-[#1B4332] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#143326] whitespace-nowrap shrink-0"
              >
                Sign in
              </button>
            )}
          </div>
        </div>
      </header>
      <main className="px-6 py-10 md:py-14">{content}</main>
    </div>
  );
}

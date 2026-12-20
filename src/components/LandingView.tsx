import { useState } from 'react';
import { ArrowRight, BarChart3, Download, Lock, Wallet } from 'lucide-react';

interface LandingViewProps {
  authError: string | null;
  signingIn: boolean;
  onSignIn: () => void;
  onEnterDemo: () => void;
  onOpenAbout: () => void;
}

const HERO_IMAGE = '/src/assets/images/hero_ledger_desk_1797797112945.jpg';

export function LandingView({
  authError,
  signingIn,
  onSignIn,
  onEnterDemo,
  onOpenAbout,
}: LandingViewProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="min-h-screen bg-[#F6F7F8] text-[#111827]">
      {/* Top Bar Contract: 3 zones, 1-line brand, concise links, 1 primary CTA */}
      <header className="sticky top-0 z-30 border-b border-[#E2E5E9] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-4">
          <a
            href="#overview"
            className="font-display text-lg font-bold tracking-tight text-[#111827] whitespace-nowrap shrink-0"
          >
            RupeeLedger
          </a>
          <nav
            aria-label="Public navigation"
            className="hidden items-center gap-7 text-sm font-medium text-[#4B5563] md:flex"
          >
            <a
              href="#overview"
              className="transition-colors hover:text-[#111827] whitespace-nowrap shrink-0"
            >
              Overview
            </a>
            <a
              href="#features"
              className="transition-colors hover:text-[#111827] whitespace-nowrap shrink-0"
            >
              Features
            </a>
            <a
              href="#privacy"
              className="transition-colors hover:text-[#111827] whitespace-nowrap shrink-0"
            >
              Privacy
            </a>
            <button
              type="button"
              onClick={onOpenAbout}
              className="transition-colors hover:text-[#111827] whitespace-nowrap shrink-0"
            >
              About
            </button>
          </nav>
          <button
            type="button"
            onClick={onSignIn}
            disabled={signingIn}
            className="rounded-lg bg-[#1B4332] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#143326] disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {signingIn ? 'Signing in...' : 'Sign in'}
          </button>
        </div>
      </header>

      <main>
        {/* Hero Split Section */}
        <section id="overview" className="mx-auto max-w-6xl px-6 pb-16 pt-12 md:pb-24 md:pt-16">
          <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="flex flex-col justify-center lg:col-span-6">
              <p className="text-sm font-medium text-[#1B4332]">
                Personal INR expense ledger
              </p>
              <h1 className="mt-3 text-balance text-4xl font-semibold tracking-tight text-[#111827] sm:text-5xl lg:leading-[1.1]">
                Every rupee recorded, organized, and clear.
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-[#4B5563]">
                Track daily spending across six default categories or your own custom ones,
                review monthly trends, and export clean CSV reports. Built with fixed-precision
                PostgreSQL storage so every personal ledger stays private and accurate.
              </p>

              {authError && (
                <div
                  role="alert"
                  className="mt-5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B]"
                >
                  {authError}
                </div>
              )}

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onSignIn}
                  disabled={signingIn}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#1B4332] px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-[#143326] disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  <span>{signingIn ? 'Connecting...' : 'Continue with Google'}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={onEnterDemo}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#CBD1D8] bg-white px-5 py-3 text-sm font-medium text-[#111827] transition-colors hover:bg-[#F1F3F5] whitespace-nowrap shrink-0"
                >
                  Explore demo workspace
                </button>
              </div>
              <p className="mt-3 text-xs text-[#6B7280]">
                Demo workspace runs locally in memory with sample entries. Sign in with Google for persistent cloud storage.
              </p>
            </div>

            <div className="lg:col-span-6">
              <div className="h-72 overflow-hidden rounded-xl border border-[#E2E5E9] bg-[#E8ECEA] sm:h-96 lg:h-full lg:min-h-[400px]">
                {!imgFailed ? (
                  <img
                    src={HERO_IMAGE}
                    alt="Minimalist desk notebook ledger with pen and glasses in soft morning light"
                    referrerPolicy="no-referrer"
                    onError={() => setImgFailed(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#E8F0EC] to-[#E2E5E9] p-8 text-center">
                    <Wallet className="h-10 w-10 text-[#1B4332]" />
                    <p className="mt-3 font-display text-lg font-semibold text-[#111827]">RupeeLedger</p>
                    <p className="mt-1 text-sm text-[#4B5563]">Personal INR expense journal</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 4-Column Quiet Capability Strip below Hero Split */}
          <div className="mt-14 grid grid-cols-2 gap-6 border-t border-[#E2E5E9] pt-8 md:grid-cols-4">
            <div>
              <p className="font-mono text-2xl font-semibold text-[#111827] tabular-nums">6+</p>
              <p className="mt-1 text-sm text-[#4B5563]">Default & custom categories</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-semibold text-[#111827] tabular-nums">INR ₹</p>
              <p className="mt-1 text-sm text-[#4B5563]">Exact two-decimal arithmetic</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-semibold text-[#111827] tabular-nums">CSV</p>
              <p className="mt-1 text-sm text-[#4B5563]">Filtered expense export</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-semibold text-[#111827] tabular-nums">Private</p>
              <p className="mt-1 text-sm text-[#4B5563]">Per-account data isolation</p>
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section id="features" className="border-t border-[#E2E5E9] bg-white py-16 md:py-24">
          <div className="mx-auto max-w-6xl px-6">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-semibold tracking-tight text-[#111827] sm:text-3xl">
                Everything needed for personal expense tracking
              </h2>
              <p className="mt-3 text-base text-[#4B5563]">
                Built around the complete Expense Tracker workflow: fast entry, clear summaries,
                and reliable database persistence.
              </p>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-8 md:grid-cols-3">
              <div className="border-t border-[#E2E5E9] pt-5">
                <Wallet className="h-5 w-5 text-[#1B4332]" aria-hidden="true" />
                <h3 className="mt-4 text-lg font-semibold text-[#111827]">Structured ledger CRUD</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#4B5563]">
                  Add, edit, search, sort, and paginate transactions across Food, Travel, Shopping,
                  Bills, Education, Other, or custom categories with clear validation feedback.
                </p>
              </div>
              <div className="border-t border-[#E2E5E9] pt-5">
                <BarChart3 className="h-5 w-5 text-[#1B4332]" aria-hidden="true" />
                <h3 className="mt-4 text-lg font-semibold text-[#111827]">Category & monthly reports</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#4B5563]">
                  Review monthly spending trends and category breakdowns with accessible charts and
                  matching summary tables powered by exact paise arithmetic.
                </p>
              </div>
              <div className="border-t border-[#E2E5E9] pt-5">
                <Download className="h-5 w-5 text-[#1B4332]" aria-hidden="true" />
                <h3 className="mt-4 text-lg font-semibold text-[#111827]">Filtered CSV exports</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#4B5563]">
                  Download your filtered transaction history as spreadsheet-safe CSV anytime, with
                  explicit confirmation dialogs before destructive actions.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Privacy Section */}
        <section id="privacy" className="border-t border-[#E2E5E9] bg-[#F6F7F8] py-16 md:py-20">
          <div className="mx-auto grid max-w-6xl grid-cols-1 items-start gap-10 px-6 md:grid-cols-12">
            <div className="md:col-span-5">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#E2E5E9] bg-white">
                <Lock className="h-5 w-5 text-[#1B4332]" aria-hidden="true" />
              </div>
              <h2 className="mt-4 text-2xl font-semibold tracking-tight text-[#111827]">
                Private records by design
              </h2>
            </div>
            <div className="space-y-4 text-sm leading-relaxed text-[#4B5563] md:col-span-7">
              <p>
                Every API request verifies your signed Google session token on the server before
                reading or modifying PostgreSQL records. All reads, edits, deletes, exports, and
                summaries are strictly scoped to your account ID.
              </p>
              <p>
                RupeeLedger focuses strictly on manual personal expense tracking—it does not link
                to bank accounts, initiate payments, or provide financial or investment advice.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#E2E5E9] bg-white py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-6 text-sm text-[#6B7280] sm:flex-row sm:items-center">
          <p>RupeeLedger · Personal Expense Tracker</p>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={onOpenAbout}
              className="transition-colors hover:text-[#111827]"
            >
              About & Help
            </button>
            <button
              type="button"
              onClick={onEnterDemo}
              className="transition-colors hover:text-[#111827]"
            >
              Demo workspace
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

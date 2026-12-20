import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import {
  BarChart3,
  BookOpen,
  LayoutDashboard,
  List,
  LogOut,
  Menu,
  Plus,
  User,
  X,
} from 'lucide-react';
import { auth, authFetch, logOut, signInWithGoogle } from './lib/firebase.ts';
import { buildExpensesCsv, filterAndSortExpenses } from './lib/analytics.ts';
import {
  DEMO_CATEGORIES,
  DEMO_USER,
  createInitialDemoExpenses,
} from './lib/demoData.ts';
import type {
  AppView,
  CategoryColorToken,
  CategoryItem,
  ExpenseFilters,
  ExpenseItem,
  UserProfile,
} from './lib/types.ts';
import { LandingView } from './components/LandingView.tsx';
import { AboutView } from './components/AboutView.tsx';
import { DashboardView } from './components/DashboardView.tsx';
import { ExpensesView } from './components/ExpensesView.tsx';
import { ExpenseFormView } from './components/ExpenseFormView.tsx';
import { ReportsView } from './components/ReportsView.tsx';
import { AccountView } from './components/AccountView.tsx';
import { ConfirmDialog } from './components/ConfirmDialog.tsx';

type ToastState = { kind: 'success' | 'error'; message: string } | null;

type ConfirmState =
  | { kind: 'delete_expense'; expense: ExpenseItem }
  | { kind: 'clear_all' }
  | { kind: 'delete_category'; category: CategoryItem }
  | { kind: 'delete_account' }
  | null;

const NAV_ITEMS: Array<{ id: AppView; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'expenses', label: 'Expenses', icon: List },
  { id: 'add', label: 'Add Expense', icon: Plus },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'about', label: 'About', icon: BookOpen },
  { id: 'account', label: 'Account', icon: User },
];

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);

  const [view, setView] = useState<AppView>('landing');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [expenses, setExpenses] = useState<ExpenseItem[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  const [editingExpense, setEditingExpense] = useState<ExpenseItem | null>(null);
  const [submittingExpense, setSubmittingExpense] = useState(false);

  const [confirmState, setConfirmState] = useState<ConfirmState>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [toast, setToast] = useState<ToastState>(null);
  const nextDemoIdRef = useRef(200);
  const nextDemoCatIdRef = useRef(20);

  const showToast = useCallback((kind: 'success' | 'error', message: string) => {
    setToast({ kind, message });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const loadAuthenticatedWorkspace = useCallback(async () => {
    setLoadingData(true);
    setDataError(null);
    try {
      const [meRes, catRes, expRes] = await Promise.all([
        authFetch('/api/me'),
        authFetch('/api/categories'),
        authFetch('/api/expenses'),
      ]);

      if (!meRes.ok || !catRes.ok || !expRes.ok) {
        const failedRes = !meRes.ok ? meRes : !catRes.ok ? catRes : expRes;
        const failedPath = !meRes.ok ? '/api/me' : !catRes.ok ? '/api/categories' : '/api/expenses';
        const body = await failedRes.json().catch(() => null);
        throw new Error(
          body?.error ?? `Failed to load your workspace (${failedPath} returned HTTP ${failedRes.status}).`,
        );
      }

      const meData = await meRes.json();
      const catData = await catRes.json();
      const expData = await expRes.json();

      setUserProfile(meData.user);
      setCategories(catData.categories);
      setExpenses(expData.expenses);
    } catch (error) {
      console.error('Workspace load error:', error);
      setDataError(
        error instanceof Error ? error.message : 'Could not load your account data.',
      );
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const autoDemo = params.get('autostart') === '1';

    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (user) {
        setIsDemoMode(false);
        setAuthError(null);
        setView((prev) => (prev === 'landing' ? 'dashboard' : prev));
        await loadAuthenticatedWorkspace();
      } else if (autoDemo) {
        setIsDemoMode(true);
        setUserProfile(DEMO_USER);
        setCategories(DEMO_CATEGORIES);
        setExpenses(createInitialDemoExpenses());
        setView('dashboard');
      }
    });

    return () => unsub();
  }, [loadAuthenticatedWorkspace]);

  const enterDemoWorkspace = () => {
    setIsDemoMode(true);
    setAuthError(null);
    setDataError(null);
    setUserProfile(DEMO_USER);
    setCategories(DEMO_CATEGORIES);
    setExpenses(createInitialDemoExpenses());
    setEditingExpense(null);
    setView('dashboard');
    setMobileMenuOpen(false);
  };

  const handleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (error) {
      console.error('Google sign-in error:', error);
      const code = (error as { code?: string })?.code ?? '';
      const host = window.location.hostname;
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError(null);
      } else if (code === 'auth/popup-blocked') {
        setAuthError('Sign-in popup was blocked by your browser. Please allow popups for this site and try again.');
      } else if (code === 'auth/unauthorized-domain') {
        setAuthError(
          `Domain "${host}" is not authorized for Google sign-in yet. Add "${host}" in Firebase Console → Authentication → Settings → Authorized domains.`,
        );
      } else if (code === 'auth/operation-not-allowed') {
        setAuthError(
          'Google sign-in is not enabled in Firebase Console. Enable Google under Authentication → Sign-in method.',
        );
      } else if (code === 'auth/network-request-failed') {
        setAuthError('Network error while contacting Google sign-in. Check your connection and try again.');
      } else {
        setAuthError(
          `Unable to complete Google sign-in${code ? ` (${code})` : ''}. You can also explore the demo workspace.`,
        );
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    try {
      if (firebaseUser) {
        await logOut();
      }
      setIsDemoMode(false);
      setUserProfile(null);
      setCategories([]);
      setExpenses([]);
      setEditingExpense(null);
      setView('landing');
      setMobileMenuOpen(false);
    } catch {
      showToast('error', 'Unable to sign out right now.');
    }
  };

  const navigate = (nextView: AppView) => {
    if (nextView === 'add') {
      setEditingExpense(null);
    }
    setView(nextView);
    setMobileMenuOpen(false);
  };

  const handleSaveExpense = async (payload: {
    title: string;
    amount: string;
    categoryId: number;
    expenseDate: string;
    notes: string | null;
  }): Promise<{ ok: boolean; errors?: Record<string, string>; error?: string }> => {
    setSubmittingExpense(true);
    try {
      if (isDemoMode) {
        const cat = categories.find((c) => c.id === payload.categoryId);
        if (!cat) {
          return { ok: false, errors: { categoryId: 'Please select a valid category.' } };
        }
        const nowIso = new Date().toISOString();
        if (editingExpense) {
          setExpenses((prev) =>
            prev.map((item) =>
              item.id === editingExpense.id
                ? {
                    ...item,
                    title: payload.title,
                    amount: payload.amount,
                    categoryId: cat.id,
                    categoryName: cat.name,
                    categoryColorToken: cat.colorToken,
                    expenseDate: payload.expenseDate,
                    notes: payload.notes,
                    updatedAt: nowIso,
                  }
                : item,
            ),
          );
          showToast('success', 'Expense updated.');
        } else {
          const newItem: ExpenseItem = {
            id: nextDemoIdRef.current++,
            title: payload.title,
            amount: payload.amount,
            categoryId: cat.id,
            categoryName: cat.name,
            categoryColorToken: cat.colorToken,
            expenseDate: payload.expenseDate,
            notes: payload.notes,
            createdAt: nowIso,
            updatedAt: nowIso,
          };
          setExpenses((prev) => [newItem, ...prev]);
          showToast('success', 'Expense added.');
        }
        setEditingExpense(null);
        setView('expenses');
        return { ok: true };
      }

      const endpoint = editingExpense ? `/api/expenses/${editingExpense.id}` : '/api/expenses';
      const method = editingExpense ? 'PUT' : 'POST';
      const res = await authFetch(endpoint, {
        method,
        body: JSON.stringify(payload),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        return {
          ok: false,
          errors: body.errors,
          error: body.error ?? 'Could not save expense.',
        };
      }

      if (editingExpense) {
        setExpenses((prev) =>
          prev.map((item) => (item.id === editingExpense.id ? body.expense : item)),
        );
        showToast('success', 'Expense updated.');
      } else {
        setExpenses((prev) => [body.expense, ...prev]);
        showToast('success', 'Expense added.');
      }
      setEditingExpense(null);
      setView('expenses');
      return { ok: true };
    } catch (error) {
      return {
        ok: false,
        error: error instanceof Error ? error.message : 'Unable to save expense.',
      };
    } finally {
      setSubmittingExpense(false);
    }
  };

  const handleConfirmAction = async () => {
    if (!confirmState) return;
    setConfirmBusy(true);
    try {
      if (confirmState.kind === 'delete_expense') {
        const target = confirmState.expense;
        if (isDemoMode) {
          setExpenses((prev) => prev.filter((e) => e.id !== target.id));
          showToast('success', `Deleted "${target.title}".`);
        } else {
          const res = await authFetch(`/api/expenses/${target.id}`, { method: 'DELETE' });
          if (!res.ok) {
            const body = await res.json().catch(() => ({}));
            throw new Error(body.error ?? 'Could not delete expense.');
          }
          setExpenses((prev) => prev.filter((e) => e.id !== target.id));
          showToast('success', `Deleted "${target.title}".`);
        }
      } else if (confirmState.kind === 'clear_all') {
        if (isDemoMode) {
          setExpenses([]);
          showToast('success', 'All demo expenses cleared.');
        } else {
          const res = await authFetch('/api/expenses', {
            method: 'DELETE',
            body: JSON.stringify({ confirm: true }),
          });
          if (!res.ok) {
            const body = await res.json().catch(() => ({}));
            throw new Error(body.error ?? 'Could not clear expenses.');
          }
          setExpenses([]);
          showToast('success', 'All expenses cleared from your ledger.');
        }
      } else if (confirmState.kind === 'delete_category') {
        const cat = confirmState.category;
        if (isDemoMode) {
          const inUse = expenses.some((e) => e.categoryId === cat.id);
          if (inUse) {
            throw new Error('Reassign or delete expenses in this category first.');
          }
          setCategories((prev) => prev.filter((c) => c.id !== cat.id));
          showToast('success', `Removed category "${cat.name}".`);
        } else {
          const res = await authFetch(`/api/categories/${cat.id}`, { method: 'DELETE' });
          if (!res.ok) {
            const body = await res.json().catch(() => ({}));
            throw new Error(body.error ?? 'Could not delete category.');
          }
          setCategories((prev) => prev.filter((c) => c.id !== cat.id));
          showToast('success', `Removed category "${cat.name}".`);
        }
      } else if (confirmState.kind === 'delete_account') {
        const res = await authFetch('/api/me', {
          method: 'DELETE',
          body: JSON.stringify({ confirm: true }),
        });
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.error ?? 'Could not delete account.');
        }
        await logOut();
        setUserProfile(null);
        setCategories([]);
        setExpenses([]);
        setView('landing');
        showToast('success', 'Your account and expenses have been deleted.');
      }
      setConfirmState(null);
    } catch (error) {
      showToast('error', error instanceof Error ? error.message : 'Action failed.');
    } finally {
      setConfirmBusy(false);
    }
  };

  const handleUpdateBudget = async (monthlyBudget: string | null) => {
    if (isDemoMode) {
      setUserProfile((prev) => (prev ? { ...prev, monthlyBudget } : prev));
      return { ok: true };
    }
    try {
      const res = await authFetch('/api/me/budget', {
        method: 'PATCH',
        body: JSON.stringify({ monthlyBudget }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { ok: false, error: body.error ?? 'Could not save monthly goal.' };
      }
      setUserProfile(body.user);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Could not save monthly goal.' };
    }
  };

  const handleCreateCategory = async (name: string, colorToken: CategoryColorToken) => {
    if (isDemoMode) {
      if (categories.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
        return { ok: false, error: 'A category with this name already exists.' };
      }
      const created: CategoryItem = {
        id: nextDemoCatIdRef.current++,
        name,
        isDefault: false,
        colorToken,
        usageCount: 0,
      };
      setCategories((prev) => [...prev, created]);
      showToast('success', `Added category "${name}".`);
      return { ok: true };
    }
    try {
      const res = await authFetch('/api/categories', {
        method: 'POST',
        body: JSON.stringify({ name, colorToken }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { ok: false, error: body.error ?? 'Could not add category.' };
      }
      setCategories((prev) => [...prev, body.category]);
      showToast('success', `Added category "${name}".`);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Could not add category.' };
    }
  };

  const triggerCsvDownload = (csvContent: string) => {
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'rupeeledger-expenses.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportCsv = async (filters: Omit<ExpenseFilters, 'page' | 'pageSize'>) => {
    try {
      if (isDemoMode) {
        const filtered = filterAndSortExpenses(expenses, filters);
        triggerCsvDownload(buildExpensesCsv(filtered));
        showToast('success', `Exported ${filtered.length} expenses to CSV.`);
        return;
      }

      const params = new URLSearchParams();
      if (filters.search) params.set('search', filters.search);
      if (filters.categoryId !== 'all') params.set('categoryId', String(filters.categoryId));
      if (filters.dateFrom) params.set('dateFrom', filters.dateFrom);
      if (filters.dateTo) params.set('dateTo', filters.dateTo);
      if (filters.sortBy) params.set('sortBy', filters.sortBy);

      const res = await authFetch(`/api/expenses/export?${params.toString()}`);
      if (!res.ok) {
        throw new Error('Could not generate CSV export.');
      }
      const csv = await res.text();
      triggerCsvDownload(csv);
      showToast('success', 'CSV export downloaded.');
    } catch (error) {
      showToast('error', error instanceof Error ? error.message : 'CSV export failed.');
    }
  };

  // Loading auth state
  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6F7F8] text-sm text-[#6B7280]">
        Loading RupeeLedger...
      </div>
    );
  }

  const inWorkspace = Boolean(firebaseUser) || isDemoMode;

  // Public views (Landing / standalone About)
  if (!inWorkspace) {
    if (view === 'about') {
      return (
        <AboutView
          isStandalone
          onBack={() => setView('landing')}
          onSignIn={handleSignIn}
        />
      );
    }
    return (
      <LandingView
        authError={authError}
        signingIn={signingIn}
        onSignIn={handleSignIn}
        onEnterDemo={enterDemoWorkspace}
        onOpenAbout={() => setView('about')}
      />
    );
  }

  const activeUser = userProfile ?? DEMO_USER;

  const confirmCopy = (() => {
    if (!confirmState) return null;
    if (confirmState.kind === 'delete_expense') {
      return {
        title: 'Delete expense?',
        description: `Remove "${confirmState.expense.title}" from your ledger? This cannot be undone.`,
        confirmLabel: 'Delete expense',
        destructive: true,
      };
    }
    if (confirmState.kind === 'clear_all') {
      return {
        title: 'Clear all expenses?',
        description: `This will permanently delete all ${expenses.length} expenses in ${isDemoMode ? 'this demo session' : 'your personal account'}. Other users are never affected.`,
        confirmLabel: 'Clear all expenses',
        destructive: true,
      };
    }
    if (confirmState.kind === 'delete_category') {
      return {
        title: `Delete "${confirmState.category.name}"?`,
        description: 'This removes the unused custom category from your account.',
        confirmLabel: 'Delete category',
        destructive: true,
      };
    }
    return {
      title: 'Delete your account?',
      description:
        'This permanently deletes your profile, custom categories, and every recorded expense from PostgreSQL. This cannot be undone.',
      confirmLabel: 'Delete account',
      destructive: true,
    };
  })();

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white">
      <div>
        <div className="flex h-16 items-center justify-between border-b border-[#E2E5E9] px-5">
          <button
            type="button"
            onClick={() => navigate('dashboard')}
            className="font-display text-lg font-bold tracking-tight text-[#111827] whitespace-nowrap shrink-0"
          >
            RupeeLedger
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation menu"
            className="rounded-lg p-1.5 text-[#6B7280] hover:bg-[#F1F3F5] lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav aria-label="Workspace navigation" className="space-y-1 p-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#E8F0EC] text-[#123024]'
                    : 'text-[#4B5563] hover:bg-[#F1F3F5] hover:text-[#111827]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-[#E2E5E9] p-4">
        <div className="mb-3 min-w-0">
          <p className="truncate text-sm font-medium text-[#111827]">
            {activeUser.displayName ?? activeUser.email}
          </p>
          <p className="truncate text-xs text-[#6B7280]">
            {isDemoMode ? 'Demo workspace' : activeUser.email}
          </p>
        </div>
        {isDemoMode ? (
          <div className="space-y-2">
            <button
              type="button"
              onClick={handleSignIn}
              disabled={signingIn}
              className="w-full rounded-lg bg-[#1B4332] px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-[#143326] disabled:opacity-60"
            >
              {signingIn ? 'Connecting...' : 'Sign in with Google'}
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="w-full rounded-lg border border-[#E2E5E9] px-3 py-2 text-xs font-medium text-[#4B5563] transition-colors hover:bg-[#F1F3F5] hover:text-[#111827]"
            >
              Exit demo
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleSignOut}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#E2E5E9] px-3 py-2 text-xs font-medium text-[#4B5563] transition-colors hover:bg-[#F1F3F5] hover:text-[#111827]"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign out</span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F6F7F8] text-[#111827]">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-60 border-r border-[#E2E5E9] lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/35"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="fixed inset-y-0 left-0 z-50 w-64 border-r border-[#E2E5E9] bg-white shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Workspace Column */}
      <div className="lg:pl-60">
        {/* Compact Top Header */}
        <header className="sticky top-0 z-10 flex h-16 items-center justify-between gap-4 border-b border-[#E2E5E9] bg-white/95 px-4 backdrop-blur-sm md:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg p-2 text-[#4B5563] hover:bg-[#F1F3F5] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="truncate font-display text-sm font-semibold text-[#111827]">
              {view === 'dashboard' && 'Dashboard'}
              {view === 'expenses' && 'Expenses'}
              {view === 'add' && (editingExpense ? 'Edit Expense' : 'Add Expense')}
              {view === 'reports' && 'Reports'}
              {view === 'about' && 'About & Help'}
              {view === 'account' && 'Account'}
            </span>
          </div>

          {view !== 'add' && (
            <button
              type="button"
              onClick={() => navigate('add')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B4332] px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-[#143326] whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>Add expense</span>
            </button>
          )}
        </header>

        <main className="mx-auto max-w-6xl px-4 py-6 md:px-8 md:py-8">
          {isDemoMode && (
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#D4DFDA] bg-[#EEF4F1] px-4 py-2.5 text-xs text-[#123024]">
              <p>
                <strong>Demo workspace:</strong> showing sample transactions in memory. Sign in
                with Google to save your own private ledger to PostgreSQL.
              </p>
              <button
                type="button"
                onClick={handleSignIn}
                className="font-semibold underline underline-offset-2 hover:text-[#1B4332] whitespace-nowrap shrink-0"
              >
                Sign in with Google
              </button>
            </div>
          )}

          {authError && (
            <div
              role="alert"
              className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B]"
            >
              <span>{authError}</span>
              <button
                type="button"
                onClick={() => setAuthError(null)}
                aria-label="Dismiss sign-in error"
                className="opacity-70 hover:opacity-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {dataError && (
            <div
              role="alert"
              className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B]"
            >
              <span>{dataError}</span>
              <button
                type="button"
                onClick={loadAuthenticatedWorkspace}
                className="font-medium underline underline-offset-2"
              >
                Retry
              </button>
            </div>
          )}

          {toast && (
            <div
              role="status"
              aria-live="polite"
              className={`mb-6 flex items-center justify-between gap-4 rounded-lg border px-4 py-3 text-sm ${
                toast.kind === 'success'
                  ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#14532D]'
                  : 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
              }`}
            >
              <span>{toast.message}</span>
              <button
                type="button"
                onClick={() => setToast(null)}
                aria-label="Dismiss notification"
                className="opacity-70 hover:opacity-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {view === 'dashboard' && (
            <DashboardView
              expenses={expenses}
              monthlyBudget={activeUser.monthlyBudget}
              loading={loadingData}
              onAddExpense={() => navigate('add')}
              onEditExpense={(item) => {
                setEditingExpense(item);
                setView('add');
              }}
              onDeleteExpense={(item) =>
                setConfirmState({ kind: 'delete_expense', expense: item })
              }
              onViewAllExpenses={() => navigate('expenses')}
              onOpenReports={() => navigate('reports')}
            />
          )}

          {view === 'expenses' && (
            <ExpensesView
              expenses={expenses}
              categories={categories}
              loading={loadingData}
              onAddExpense={() => navigate('add')}
              onEditExpense={(item) => {
                setEditingExpense(item);
                setView('add');
              }}
              onDeleteExpense={(item) =>
                setConfirmState({ kind: 'delete_expense', expense: item })
              }
              onRequestClearAll={() => setConfirmState({ kind: 'clear_all' })}
              onExportCsv={handleExportCsv}
            />
          )}

          {view === 'add' && (
            <ExpenseFormView
              categories={categories}
              editingExpense={editingExpense}
              submitting={submittingExpense}
              onSubmit={handleSaveExpense}
              onCancel={() => {
                setEditingExpense(null);
                setView('expenses');
              }}
            />
          )}

          {view === 'reports' && (
            <ReportsView expenses={expenses} onExportCsv={handleExportCsv} />
          )}

          {view === 'about' && <AboutView />}

          {view === 'account' && (
            <AccountView
              user={activeUser}
              isDemoMode={isDemoMode}
              categories={categories}
              expenseCount={expenses.length}
              onUpdateBudget={handleUpdateBudget}
              onCreateCategory={handleCreateCategory}
              onDeleteCategory={(category) =>
                setConfirmState({ kind: 'delete_category', category })
              }
              onExportAll={() =>
                handleExportCsv({
                  search: '',
                  categoryId: 'all',
                  dateFrom: '',
                  dateTo: '',
                  sortBy: 'date_desc',
                })
              }
              onRequestClearAll={() => setConfirmState({ kind: 'clear_all' })}
              onRequestDeleteAccount={() => setConfirmState({ kind: 'delete_account' })}
              onSignOut={handleSignOut}
              onSignIn={handleSignIn}
            />
          )}
        </main>
      </div>

      <ConfirmDialog
        open={Boolean(confirmState && confirmCopy)}
        title={confirmCopy?.title ?? ''}
        description={confirmCopy?.description ?? ''}
        confirmLabel={confirmCopy?.confirmLabel ?? 'Confirm'}
        destructive={confirmCopy?.destructive}
        busy={confirmBusy}
        onConfirm={handleConfirmAction}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
}

import express, { type Request, type Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';

import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  clearAllExpensesForUser,
  createCustomCategory,
  createExpenseForUser,
  deleteCustomCategory,
  deleteExpenseForUser,
  deleteUserAccount,
  ensureDefaultCategories,
  getExpenseByIdForUser,
  getOrCreateUser,
  listCategoriesForUser,
  listExpensesForUser,
  updateExpenseForUser,
  updateUserBudget,
} from './src/db/repository.ts';
import {
  buildExpensesCsv,
  computeCategorySummary,
  computeMonthlySummary,
  computeTotalPaise,
  filterAndSortExpenses,
} from './src/lib/analytics.ts';
import { averagePaise, paiseToDecimalString } from './src/lib/money.ts';
import {
  isValidIsoDate,
  validateCategoryName,
  validateExpenseInput,
  validateMonthlyBudget,
} from './src/lib/validation.ts';
import type { CategoryColorToken, ExpenseFilters } from './src/lib/types.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_COLORS = new Set<CategoryColorToken>([
  'pine',
  'amber',
  'slate',
  'cobalt',
  'plum',
  'teal',
  'rose',
  'stone',
]);

const ALLOWED_SORTS = new Set<ExpenseFilters['sortBy']>([
  'date_desc',
  'date_asc',
  'amount_desc',
  'amount_asc',
  'title_asc',
]);

let defaultCategoriesEnsured = false;

async function ensureCategoriesReady() {
  if (!defaultCategoriesEnsured) {
    await ensureDefaultCategories();
    defaultCategoriesEnsured = true;
  }
}

async function resolveCurrentUser(req: AuthRequest) {
  await ensureCategoriesReady();
  const decoded = req.user;
  if (!decoded?.uid) {
    throw new Error('Authentication required.');
  }
  const email = decoded.email ?? `${decoded.uid}@users.local`;
  const displayName = typeof decoded.name === 'string' ? decoded.name : null;
  const photoUrl = typeof decoded.picture === 'string' ? decoded.picture : null;
  return await getOrCreateUser({
    uid: decoded.uid,
    email,
    displayName,
    photoUrl,
  });
}

function parseFilterQuery(query: Request['query']): Omit<ExpenseFilters, 'page' | 'pageSize'> {
  const search = typeof query.search === 'string' ? query.search.slice(0, 100) : '';
  const rawCat = typeof query.categoryId === 'string' ? query.categoryId.trim() : 'all';
  const categoryId: number | 'all' =
    rawCat === 'all' || rawCat === ''
      ? 'all'
      : /^\d+$/.test(rawCat)
        ? Number(rawCat)
        : -1;
  const dateFrom = typeof query.dateFrom === 'string' && isValidIsoDate(query.dateFrom) ? query.dateFrom : '';
  const dateTo = typeof query.dateTo === 'string' && isValidIsoDate(query.dateTo) ? query.dateTo : '';
  const rawSort = typeof query.sortBy === 'string' ? query.sortBy : 'date_desc';
  const sortBy: ExpenseFilters['sortBy'] = ALLOWED_SORTS.has(rawSort as ExpenseFilters['sortBy'])
    ? (rawSort as ExpenseFilters['sortBy'])
    : 'date_desc';

  return { search, categoryId, dateFrom, dateTo, sortBy };
}

function parsePositiveIntId(raw: string): number | null {
  if (!/^\d+$/.test(raw)) return null;
  const num = Number(raw);
  if (!Number.isSafeInteger(num) || num <= 0) return null;
  return num;
}

function handleRouteError(res: Response, error: unknown, fallbackMessage: string) {
  console.error(fallbackMessage, error);
  const message = error instanceof Error ? error.message : fallbackMessage;
  res.status(500).json({ error: message });
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '256kb' }));

  // Basic security headers (avoid X-Frame-Options so AI Studio preview iframe works)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Public health endpoint (NFR-09) — intentionally exposes no internal details
  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  // Current user profile & account preferences
  app.get('/api/me', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = await resolveCurrentUser(req);
      res.json({ user });
    } catch (error) {
      handleRouteError(res, error, 'Unable to load account profile.');
    }
  });

  app.patch('/api/me/budget', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = await resolveCurrentUser(req);
      const parsed = validateMonthlyBudget(req.body?.monthlyBudget);
      if (!parsed.ok) {
        res.status(400).json({ error: 'Invalid monthly budget.', errors: parsed.errors });
        return;
      }
      const updated = await updateUserBudget(user.id, parsed.data);
      res.json({ user: updated });
    } catch (error) {
      handleRouteError(res, error, 'Unable to update monthly budget.');
    }
  });

  app.delete('/api/me', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (req.body?.confirm !== true) {
        res.status(400).json({ error: 'Confirmation is required to delete your account.' });
        return;
      }
      const user = await resolveCurrentUser(req);
      await deleteUserAccount(user.id);
      res.json({ deleted: true });
    } catch (error) {
      handleRouteError(res, error, 'Unable to delete account.');
    }
  });

  // Categories
  app.get('/api/categories', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = await resolveCurrentUser(req);
      const items = await listCategoriesForUser(user.id);
      res.json({ categories: items });
    } catch (error) {
      handleRouteError(res, error, 'Unable to load categories.');
    }
  });

  app.post('/api/categories', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = await resolveCurrentUser(req);
      const parsed = validateCategoryName(req.body?.name);
      if (!parsed.ok) {
        res.status(400).json({ error: parsed.errors.name, errors: parsed.errors });
        return;
      }
      const requestedColor = typeof req.body?.colorToken === 'string' ? req.body.colorToken : 'teal';
      const colorToken: CategoryColorToken = ALLOWED_COLORS.has(requestedColor as CategoryColorToken)
        ? (requestedColor as CategoryColorToken)
        : 'teal';
      const created = await createCustomCategory(user.id, parsed.data, colorToken);
      res.status(201).json({ category: created });
    } catch (error) {
      if (error instanceof Error && error.message.includes('already exists')) {
        res.status(409).json({ error: error.message });
        return;
      }
      handleRouteError(res, error, 'Unable to create category.');
    }
  });

  app.delete('/api/categories/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const categoryId = parsePositiveIntId(String(req.params.id ?? ''));
      if (!categoryId) {
        res.status(400).json({ error: 'Invalid category ID.' });
        return;
      }
      const user = await resolveCurrentUser(req);
      const outcome = await deleteCustomCategory(user.id, categoryId);
      if (outcome === 'is_default') {
        res.status(400).json({ error: 'Default categories cannot be deleted.' });
        return;
      }
      if (outcome === 'in_use') {
        res.status(409).json({ error: 'Reassign or delete expenses in this category first.' });
        return;
      }
      if (outcome === 'not_found') {
        res.status(404).json({ error: 'Category not found.' });
        return;
      }
      res.json({ deleted: true });
    } catch (error) {
      handleRouteError(res, error, 'Unable to delete category.');
    }
  });

  // Export filtered expenses as CSV (must be registered BEFORE /api/expenses/:id)
  app.get('/api/expenses/export', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = await resolveCurrentUser(req);
      const filters = parseFilterQuery(req.query);
      const all = await listExpensesForUser(user.id);
      const filtered = filterAndSortExpenses(all, filters);
      const csv = buildExpensesCsv(filtered);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="rupeeledger-expenses.csv"');
      res.send(csv);
    } catch (error) {
      handleRouteError(res, error, 'Unable to export expenses.');
    }
  });

  // List expenses (filtered & sorted; strictly isolated by user_id)
  app.get('/api/expenses', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = await resolveCurrentUser(req);
      const filters = parseFilterQuery(req.query);
      const all = await listExpensesForUser(user.id);
      const filtered = filterAndSortExpenses(all, filters);
      const totalPaise = computeTotalPaise(filtered);
      res.json({
        expenses: filtered,
        totalCount: filtered.length,
        totalDecimal: paiseToDecimalString(totalPaise),
      });
    } catch (error) {
      handleRouteError(res, error, 'Unable to load expenses.');
    }
  });

  app.get('/api/expenses/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const expenseId = parsePositiveIntId(String(req.params.id ?? ''));
      if (!expenseId) {
        res.status(400).json({ error: 'Invalid expense ID.' });
        return;
      }
      const user = await resolveCurrentUser(req);
      const item = await getExpenseByIdForUser(user.id, expenseId);
      if (!item) {
        res.status(404).json({ error: 'Expense not found.' });
        return;
      }
      res.json({ expense: item });
    } catch (error) {
      handleRouteError(res, error, 'Unable to load expense.');
    }
  });

  app.post('/api/expenses', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = await resolveCurrentUser(req);
      const userCategories = await listCategoriesForUser(user.id);
      const allowedIds = new Set(userCategories.map((c) => c.id));
      const parsed = validateExpenseInput(req.body ?? {}, allowedIds);
      if (!parsed.ok) {
        res.status(400).json({ error: 'Please fix the highlighted fields.', errors: parsed.errors });
        return;
      }
      const created = await createExpenseForUser(user.id, parsed.data);
      res.status(201).json({ expense: created });
    } catch (error) {
      handleRouteError(res, error, 'Unable to save expense.');
    }
  });

  app.put('/api/expenses/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const expenseId = parsePositiveIntId(String(req.params.id ?? ''));
      if (!expenseId) {
        res.status(400).json({ error: 'Invalid expense ID.' });
        return;
      }
      const user = await resolveCurrentUser(req);
      const userCategories = await listCategoriesForUser(user.id);
      const allowedIds = new Set(userCategories.map((c) => c.id));
      const parsed = validateExpenseInput(req.body ?? {}, allowedIds);
      if (!parsed.ok) {
        res.status(400).json({ error: 'Please fix the highlighted fields.', errors: parsed.errors });
        return;
      }
      const updated = await updateExpenseForUser(user.id, expenseId, parsed.data);
      if (!updated) {
        res.status(404).json({ error: 'Expense not found.' });
        return;
      }
      res.json({ expense: updated });
    } catch (error) {
      handleRouteError(res, error, 'Unable to update expense.');
    }
  });

  app.delete('/api/expenses/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const expenseId = parsePositiveIntId(String(req.params.id ?? ''));
      if (!expenseId) {
        res.status(400).json({ error: 'Invalid expense ID.' });
        return;
      }
      const user = await resolveCurrentUser(req);
      const deleted = await deleteExpenseForUser(user.id, expenseId);
      if (!deleted) {
        res.status(404).json({ error: 'Expense not found.' });
        return;
      }
      res.json({ deleted: true });
    } catch (error) {
      handleRouteError(res, error, 'Unable to delete expense.');
    }
  });

  app.delete('/api/expenses', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (req.body?.confirm !== true) {
        res.status(400).json({ error: 'Explicit confirmation is required to clear all expenses.' });
        return;
      }
      const user = await resolveCurrentUser(req);
      const removedCount = await clearAllExpensesForUser(user.id);
      res.json({ deleted: true, removedCount });
    } catch (error) {
      handleRouteError(res, error, 'Unable to clear expenses.');
    }
  });

  // Dashboard summary
  app.get('/api/dashboard', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = await resolveCurrentUser(req);
      const filters = parseFilterQuery(req.query);
      const all = await listExpensesForUser(user.id);
      const scoped = filterAndSortExpenses(all, filters);
      const totalPaise = computeTotalPaise(scoped);
      const avgPaise = averagePaise(totalPaise, scoped.length);

      res.json({
        totalDecimal: paiseToDecimalString(totalPaise),
        averageDecimal: paiseToDecimalString(avgPaise),
        expenseCount: scoped.length,
        categorySummary: computeCategorySummary(scoped),
        monthlySummary: computeMonthlySummary(all, 6),
        recentExpenses: scoped.slice(0, 6),
      });
    } catch (error) {
      handleRouteError(res, error, 'Unable to load dashboard summary.');
    }
  });

  // Category & monthly reports
  app.get('/api/reports/category-summary', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = await resolveCurrentUser(req);
      const filters = parseFilterQuery(req.query);
      const all = await listExpensesForUser(user.id);
      const scoped = filterAndSortExpenses(all, filters);
      const totalPaise = computeTotalPaise(scoped);

      res.json({
        totalDecimal: paiseToDecimalString(totalPaise),
        expenseCount: scoped.length,
        categories: computeCategorySummary(scoped),
        monthly: computeMonthlySummary(scoped, 6),
      });
    } catch (error) {
      handleRouteError(res, error, 'Unable to load reports.');
    }
  });

  // Unknown API routes return clean JSON 404
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  const isProd = process.env['NODE_ENV'] === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env['PORT'] ?? 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`RupeeLedger server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});

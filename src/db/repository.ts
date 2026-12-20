import { and, desc, eq, isNull, or, sql } from 'drizzle-orm';
import { db } from './index.ts';
import { categories, expenses, users } from './schema.ts';
import { DEFAULT_CATEGORIES, type CategoryColorToken, type CategoryItem, type ExpenseItem, type UserProfile } from '../lib/types.ts';

function toDbError(context: string, error: unknown): Error {
  console.error(`${context}:`, error);
  return new Error('Unable to complete your request right now. Please try again later.', { cause: error });
}

function mapUserProfile(row: typeof users.$inferSelect): UserProfile {
  return {
    id: row.id,
    email: row.email,
    displayName: row.displayName,
    photoUrl: row.photoUrl,
    currency: row.currency,
    monthlyBudget: row.monthlyBudget,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function getOrCreateUser(input: {
  uid: string;
  email: string;
  displayName?: string | null;
  photoUrl?: string | null;
}): Promise<UserProfile> {
  try {
    const normalizedEmail = input.email.trim().toLowerCase();
    const rows = await db
      .insert(users)
      .values({
        uid: input.uid,
        email: normalizedEmail,
        displayName: input.displayName ?? null,
        photoUrl: input.photoUrl ?? null,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: normalizedEmail,
          displayName: input.displayName ?? sql`${users.displayName}`,
          photoUrl: input.photoUrl ?? sql`${users.photoUrl}`,
          updatedAt: new Date(),
        },
      })
      .returning();

    return mapUserProfile(rows[0]);
  } catch (error) {
    throw toDbError('Database user upsert failed', error);
  }
}

export async function updateUserBudget(
  userId: number,
  monthlyBudget: string | null,
): Promise<UserProfile> {
  try {
    const rows = await db
      .update(users)
      .set({ monthlyBudget, updatedAt: new Date() })
      .where(eq(users.id, userId))
      .returning();
    if (!rows[0]) {
      throw new Error('Account not found.');
    }
    return mapUserProfile(rows[0]);
  } catch (error) {
    if (error instanceof Error && error.message === 'Account not found.') throw error;
    throw toDbError('Database budget update failed', error);
  }
}

export async function deleteUserAccount(userId: number): Promise<void> {
  try {
    await db.delete(users).where(eq(users.id, userId));
  } catch (error) {
    throw toDbError('Database account deletion failed', error);
  }
}

function isUndefinedTableError(error: unknown): boolean {
  let current: unknown = error;
  while (current && typeof current === 'object') {
    if ((current as { code?: string }).code === '42P01') return true;
    current = (current as { cause?: unknown }).cause;
  }
  return false;
}

async function createMissingTables(): Promise<void> {
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "users" (
      "id" serial PRIMARY KEY NOT NULL,
      "uid" text NOT NULL UNIQUE,
      "email" varchar(255) NOT NULL,
      "display_name" varchar(120),
      "photo_url" text,
      "currency" varchar(3) DEFAULT 'INR' NOT NULL,
      "monthly_budget" numeric(12, 2),
      "status" varchar(24) DEFAULT 'active' NOT NULL,
      "created_at" timestamp with time zone DEFAULT now() NOT NULL,
      "updated_at" timestamp with time zone DEFAULT now() NOT NULL
    )
  `);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "categories" (
      "id" serial PRIMARY KEY NOT NULL,
      "user_id" integer REFERENCES "users"("id") ON DELETE CASCADE,
      "name" varchar(40) NOT NULL,
      "is_default" boolean DEFAULT false NOT NULL,
      "color_token" varchar(24) DEFAULT 'slate' NOT NULL,
      "created_at" timestamp with time zone DEFAULT now() NOT NULL
    )
  `);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "expenses" (
      "id" serial PRIMARY KEY NOT NULL,
      "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
      "category_id" integer NOT NULL REFERENCES "categories"("id") ON DELETE RESTRICT,
      "title" varchar(50) NOT NULL,
      "amount" numeric(12, 2) NOT NULL,
      "expense_date" date NOT NULL,
      "notes" text,
      "created_at" timestamp with time zone DEFAULT now() NOT NULL,
      "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
      CONSTRAINT "expenses_amount_positive_check" CHECK ("amount" > 0 AND "amount" <= 10000000.00)
    )
  `);
  await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS "users_email_idx" ON "users" ("email")`);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS "categories_user_id_idx" ON "categories" ("user_id")`);
  await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS "categories_default_name_idx" ON "categories" ("name") WHERE "user_id" IS NULL`);
  await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS "categories_user_name_idx" ON "categories" ("user_id", "name") WHERE "user_id" IS NOT NULL`);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS "expenses_user_id_idx" ON "expenses" ("user_id")`);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS "expenses_user_date_idx" ON "expenses" ("user_id", "expense_date")`);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS "expenses_user_category_idx" ON "expenses" ("user_id", "category_id")`);
}

export async function ensureDefaultCategories(): Promise<void> {
  try {
    let existing: Array<{ name: string }>;
    try {
      existing = await db
        .select({ name: categories.name })
        .from(categories)
        .where(isNull(categories.userId));
    } catch (error) {
      if (!isUndefinedTableError(error)) throw error;
      await createMissingTables();
      existing = await db
        .select({ name: categories.name })
        .from(categories)
        .where(isNull(categories.userId));
    }

    const existingNames = new Set(existing.map((c) => c.name));
    const missing = DEFAULT_CATEGORIES.filter((c) => !existingNames.has(c.name));
    if (missing.length > 0) {
      await db
        .insert(categories)
        .values(
          missing.map((c) => ({
            userId: null,
            name: c.name,
            isDefault: true,
            colorToken: c.colorToken,
          })),
        )
        .onConflictDoNothing();
    }
  } catch (error) {
    throw toDbError('Database default category seed failed', error);
  }
}

export async function listCategoriesForUser(userId: number): Promise<CategoryItem[]> {
  try {
    const rows = await db
      .select({
        id: categories.id,
        name: categories.name,
        isDefault: categories.isDefault,
        colorToken: categories.colorToken,
      })
      .from(categories)
      .where(or(isNull(categories.userId), eq(categories.userId, userId)));

    const usageRows = await db
      .select({
        categoryId: expenses.categoryId,
        count: sql<number>`count(*)::int`,
      })
      .from(expenses)
      .where(eq(expenses.userId, userId))
      .groupBy(expenses.categoryId);

    const usageMap = new Map(usageRows.map((r) => [r.categoryId, r.count]));
    const defaultOrder = new Map<string, number>(DEFAULT_CATEGORIES.map((c, idx) => [c.name, idx]));

    return rows
      .map((row) => ({
        id: row.id,
        name: row.name,
        isDefault: row.isDefault,
        colorToken: row.colorToken as CategoryColorToken,
        usageCount: usageMap.get(row.id) ?? 0,
      }))
      .sort((a, b) => {
        if (a.isDefault !== b.isDefault) return a.isDefault ? -1 : 1;
        if (a.isDefault && b.isDefault) {
          return (defaultOrder.get(a.name) ?? 99) - (defaultOrder.get(b.name) ?? 99);
        }
        return a.name.localeCompare(b.name);
      });
  } catch (error) {
    throw toDbError('Database category list failed', error);
  }
}

export async function createCustomCategory(
  userId: number,
  name: string,
  colorToken: CategoryColorToken = 'teal',
): Promise<CategoryItem> {
  try {
    // Reject duplicates against both defaults and the user's own categories (case-insensitive)
    const available = await listCategoriesForUser(userId);
    const conflict = available.find((c) => c.name.toLowerCase() === name.toLowerCase());
    if (conflict) {
      throw new Error('A category with this name already exists.');
    }

    const inserted = await db
      .insert(categories)
      .values({
        userId,
        name,
        isDefault: false,
        colorToken,
      })
      .returning();

    return {
      id: inserted[0].id,
      name: inserted[0].name,
      isDefault: false,
      colorToken: inserted[0].colorToken as CategoryColorToken,
      usageCount: 0,
    };
  } catch (error) {
    if (error instanceof Error && error.message.includes('already exists')) throw error;
    throw toDbError('Database category create failed', error);
  }
}

export async function deleteCustomCategory(
  userId: number,
  categoryId: number,
): Promise<'deleted' | 'not_found' | 'in_use' | 'is_default'> {
  try {
    const existing = await db
      .select()
      .from(categories)
      .where(and(eq(categories.id, categoryId), eq(categories.userId, userId)))
      .limit(1);

    if (!existing[0]) {
      const defaultRow = await db
        .select({ id: categories.id })
        .from(categories)
        .where(and(eq(categories.id, categoryId), isNull(categories.userId)))
        .limit(1);
      return defaultRow[0] ? 'is_default' : 'not_found';
    }

    const used = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(expenses)
      .where(and(eq(expenses.userId, userId), eq(expenses.categoryId, categoryId)));

    if ((used[0]?.count ?? 0) > 0) {
      return 'in_use';
    }

    await db
      .delete(categories)
      .where(and(eq(categories.id, categoryId), eq(categories.userId, userId)));
    return 'deleted';
  } catch (error) {
    throw toDbError('Database category delete failed', error);
  }
}

export async function listExpensesForUser(userId: number): Promise<ExpenseItem[]> {
  try {
    const rows = await db
      .select({
        id: expenses.id,
        title: expenses.title,
        amount: expenses.amount,
        categoryId: expenses.categoryId,
        categoryName: categories.name,
        categoryColorToken: categories.colorToken,
        expenseDate: expenses.expenseDate,
        notes: expenses.notes,
        createdAt: expenses.createdAt,
        updatedAt: expenses.updatedAt,
      })
      .from(expenses)
      .innerJoin(categories, eq(expenses.categoryId, categories.id))
      .where(eq(expenses.userId, userId))
      .orderBy(desc(expenses.expenseDate), desc(expenses.id));

    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      amount: row.amount,
      categoryId: row.categoryId,
      categoryName: row.categoryName,
      categoryColorToken: row.categoryColorToken as CategoryColorToken,
      expenseDate: row.expenseDate,
      notes: row.notes,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    }));
  } catch (error) {
    throw toDbError('Database expense list failed', error);
  }
}

export async function getExpenseByIdForUser(
  userId: number,
  expenseId: number,
): Promise<ExpenseItem | null> {
  try {
    const rows = await db
      .select({
        id: expenses.id,
        title: expenses.title,
        amount: expenses.amount,
        categoryId: expenses.categoryId,
        categoryName: categories.name,
        categoryColorToken: categories.colorToken,
        expenseDate: expenses.expenseDate,
        notes: expenses.notes,
        createdAt: expenses.createdAt,
        updatedAt: expenses.updatedAt,
      })
      .from(expenses)
      .innerJoin(categories, eq(expenses.categoryId, categories.id))
      .where(and(eq(expenses.id, expenseId), eq(expenses.userId, userId)))
      .limit(1);

    const row = rows[0];
    if (!row) return null;
    return {
      id: row.id,
      title: row.title,
      amount: row.amount,
      categoryId: row.categoryId,
      categoryName: row.categoryName,
      categoryColorToken: row.categoryColorToken as CategoryColorToken,
      expenseDate: row.expenseDate,
      notes: row.notes,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  } catch (error) {
    throw toDbError('Database expense lookup failed', error);
  }
}

export async function createExpenseForUser(
  userId: number,
  input: {
    title: string;
    amountDecimal: string;
    categoryId: number;
    expenseDate: string;
    notes: string | null;
  },
): Promise<ExpenseItem> {
  try {
    const inserted = await db
      .insert(expenses)
      .values({
        userId,
        categoryId: input.categoryId,
        title: input.title,
        amount: input.amountDecimal,
        expenseDate: input.expenseDate,
        notes: input.notes,
      })
      .returning({ id: expenses.id });

    const created = await getExpenseByIdForUser(userId, inserted[0].id);
    if (!created) throw new Error('Unable to load newly created expense.');
    return created;
  } catch (error) {
    throw toDbError('Database expense create failed', error);
  }
}

export async function updateExpenseForUser(
  userId: number,
  expenseId: number,
  input: {
    title: string;
    amountDecimal: string;
    categoryId: number;
    expenseDate: string;
    notes: string | null;
  },
): Promise<ExpenseItem | null> {
  try {
    const updated = await db
      .update(expenses)
      .set({
        title: input.title,
        amount: input.amountDecimal,
        categoryId: input.categoryId,
        expenseDate: input.expenseDate,
        notes: input.notes,
        updatedAt: new Date(),
      })
      .where(and(eq(expenses.id, expenseId), eq(expenses.userId, userId)))
      .returning({ id: expenses.id });

    if (!updated[0]) return null;
    return await getExpenseByIdForUser(userId, updated[0].id);
  } catch (error) {
    throw toDbError('Database expense update failed', error);
  }
}

export async function deleteExpenseForUser(
  userId: number,
  expenseId: number,
): Promise<boolean> {
  try {
    const deleted = await db
      .delete(expenses)
      .where(and(eq(expenses.id, expenseId), eq(expenses.userId, userId)))
      .returning({ id: expenses.id });
    return deleted.length > 0;
  } catch (error) {
    throw toDbError('Database expense delete failed', error);
  }
}

export async function clearAllExpensesForUser(userId: number): Promise<number> {
  try {
    const deleted = await db
      .delete(expenses)
      .where(eq(expenses.userId, userId))
      .returning({ id: expenses.id });
    return deleted.length;
  } catch (error) {
    throw toDbError('Database clear all expenses failed', error);
  }
}

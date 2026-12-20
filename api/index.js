var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// src/server/app.ts
import express from "express";

// src/lib/firebase-admin.ts
import { createVerify } from "node:crypto";

// firebase-applet-config.json
var firebase_applet_config_default = {
  projectId: "rupeeledger-bb984",
  appId: "1:923252558204:web:15209ca4099d4437303cf9",
  apiKey: "AIzaSyA-OqqUJ2rUiRIL4Myg1c1VGUxtLN9UdI4",
  authDomain: "rupeeledger-bb984.firebaseapp.com",
  storageBucket: "rupeeledger-bb984.firebasestorage.app",
  messagingSenderId: "923252558204",
  measurementId: "G-44X56MKV6E",
  oAuthClientId: "",
  recaptchaSiteKey: ""
};

// src/lib/firebase-admin.ts
var GOOGLE_CERTS_URL = "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com";
var CLOCK_SKEW_SECONDS = 5;
var cachedCerts = null;
var certsExpiresAtMs = 0;
function base64UrlToBuffer(input) {
  const normalized = input.replace(/-/g, "+").replace(/_/g, "/");
  const pad = normalized.length % 4;
  const padded = pad === 0 ? normalized : normalized + "=".repeat(4 - pad);
  return Buffer.from(padded, "base64");
}
function decodeBase64UrlJson(segment) {
  const text2 = base64UrlToBuffer(segment).toString("utf8");
  return JSON.parse(text2);
}
function parseMaxAgeSeconds(cacheControl) {
  if (!cacheControl) return 3600;
  const match = /max-age=(\d+)/i.exec(cacheControl);
  const parsed = match ? Number(match[1]) : 3600;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 3600;
}
async function fetchGooglePublicCerts(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && cachedCerts && now < certsExpiresAtMs) {
    return cachedCerts;
  }
  const res = await fetch(GOOGLE_CERTS_URL, {
    headers: { Accept: "application/json" }
  });
  if (!res.ok) {
    throw new Error(`Unable to fetch Google public certificates (HTTP ${res.status}).`);
  }
  const certs = await res.json();
  const maxAgeSec = parseMaxAgeSeconds(res.headers.get("cache-control"));
  cachedCerts = certs;
  certsExpiresAtMs = now + maxAgeSec * 1e3;
  return certs;
}
function verifyFirebaseIdTokenWithCerts(token, certs, projectId, nowSeconds = Math.floor(Date.now() / 1e3)) {
  const parts = token.split(".");
  if (parts.length !== 3) {
    throw new Error("Malformed token.");
  }
  const [headerB64, payloadB64, signatureB64] = parts;
  const header = decodeBase64UrlJson(headerB64);
  if (header.alg !== "RS256") {
    throw new Error("Unsupported token algorithm.");
  }
  if (!header.kid || typeof header.kid !== "string") {
    throw new Error("Token is missing key identifier (kid).");
  }
  const certPem = certs[header.kid];
  if (!certPem) {
    const err = new Error("Unknown signing key identifier.");
    err.code = "UNKNOWN_KID";
    throw err;
  }
  const verifier = createVerify("RSA-SHA256");
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const signature = base64UrlToBuffer(signatureB64);
  if (!verifier.verify(certPem, signature)) {
    throw new Error("Invalid token signature.");
  }
  const payload = decodeBase64UrlJson(payloadB64);
  const expectedIssuer = `https://securetoken.google.com/${projectId}`;
  if (payload["aud"] !== projectId) {
    throw new Error("Invalid token audience.");
  }
  if (payload["iss"] !== expectedIssuer) {
    throw new Error("Invalid token issuer.");
  }
  if (typeof payload["sub"] !== "string" || payload["sub"].length === 0 || payload["sub"].length > 128) {
    throw new Error("Invalid token subject.");
  }
  const exp = payload["exp"];
  const iat = payload["iat"];
  if (typeof exp !== "number" || !Number.isFinite(exp) || exp + CLOCK_SKEW_SECONDS <= nowSeconds) {
    throw new Error("Token has expired.");
  }
  if (typeof iat !== "number" || !Number.isFinite(iat) || iat - CLOCK_SKEW_SECONDS > nowSeconds) {
    throw new Error("Token issued-at time is invalid.");
  }
  const authTime = payload["auth_time"];
  if (authTime !== void 0 && (typeof authTime !== "number" || authTime - CLOCK_SKEW_SECONDS > nowSeconds)) {
    throw new Error("Token auth_time is invalid.");
  }
  return {
    ...payload,
    uid: payload["sub"],
    sub: payload["sub"],
    aud: projectId,
    iss: expectedIssuer,
    exp,
    iat,
    email: typeof payload["email"] === "string" ? payload["email"] : void 0,
    email_verified: typeof payload["email_verified"] === "boolean" ? payload["email_verified"] : void 0,
    name: typeof payload["name"] === "string" ? payload["name"] : void 0,
    picture: typeof payload["picture"] === "string" ? payload["picture"] : void 0
  };
}
var adminAuth = {
  async verifyIdToken(token) {
    const certs = await fetchGooglePublicCerts(false);
    try {
      return verifyFirebaseIdTokenWithCerts(token, certs, firebase_applet_config_default.projectId);
    } catch (error) {
      if (error?.code === "UNKNOWN_KID") {
        const refreshed = await fetchGooglePublicCerts(true);
        return verifyFirebaseIdTokenWithCerts(token, refreshed, firebase_applet_config_default.projectId);
      }
      throw error;
    }
  }
};

// src/middleware/auth.ts
var requireAuth = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({ error: "Authentication required. Please sign in." });
    return;
  }
  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) {
    res.status(401).json({ error: "Authentication token is missing." });
    return;
  }
  try {
    req.user = await adminAuth.verifyIdToken(token);
    next();
  } catch (error) {
    console.error("Firebase token verification failed:", error);
    res.status(401).json({ error: "Your session has expired. Please sign in again." });
  }
};

// src/db/repository.ts
import { and, desc, eq, isNull, or, sql as sql2 } from "drizzle-orm";

// src/db/index.ts
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

// src/db/schema.ts
var schema_exports = {};
__export(schema_exports, {
  categories: () => categories,
  categoriesRelations: () => categoriesRelations,
  expenses: () => expenses,
  expensesRelations: () => expensesRelations,
  users: () => users,
  usersRelations: () => usersRelations
});
import { relations } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
  varchar
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
var users = pgTable(
  "users",
  {
    id: serial("id").primaryKey(),
    uid: text("uid").notNull().unique(),
    email: varchar("email", { length: 255 }).notNull(),
    displayName: varchar("display_name", { length: 120 }),
    photoUrl: text("photo_url"),
    currency: varchar("currency", { length: 3 }).notNull().default("INR"),
    monthlyBudget: numeric("monthly_budget", { precision: 12, scale: 2 }),
    status: varchar("status", { length: 24 }).notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull()
  },
  (table) => [uniqueIndex("users_email_idx").on(table.email)]
);
var categories = pgTable(
  "categories",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 40 }).notNull(),
    isDefault: boolean("is_default").notNull().default(false),
    colorToken: varchar("color_token", { length: 24 }).notNull().default("slate"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull()
  },
  (table) => [
    index("categories_user_id_idx").on(table.userId),
    uniqueIndex("categories_default_name_idx").on(table.name).where(sql`${table.userId} IS NULL`),
    uniqueIndex("categories_user_name_idx").on(table.userId, table.name).where(sql`${table.userId} IS NOT NULL`)
  ]
);
var expenses = pgTable(
  "expenses",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
    categoryId: integer("category_id").references(() => categories.id, { onDelete: "restrict" }).notNull(),
    title: varchar("title", { length: 50 }).notNull(),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    expenseDate: date("expense_date", { mode: "string" }).notNull(),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull()
  },
  (table) => [
    index("expenses_user_id_idx").on(table.userId),
    index("expenses_user_date_idx").on(table.userId, table.expenseDate),
    index("expenses_user_category_idx").on(table.userId, table.categoryId),
    check("expenses_amount_positive_check", sql`${table.amount} > 0 AND ${table.amount} <= 10000000.00`)
  ]
);
var usersRelations = relations(users, ({ many }) => ({
  expenses: many(expenses),
  categories: many(categories)
}));
var categoriesRelations = relations(categories, ({ one, many }) => ({
  owner: one(users, {
    fields: [categories.userId],
    references: [users.id]
  }),
  expenses: many(expenses)
}));
var expensesRelations = relations(expenses, ({ one }) => ({
  user: one(users, {
    fields: [expenses.userId],
    references: [users.id]
  }),
  category: one(categories, {
    fields: [expenses.categoryId],
    references: [categories.id]
  })
}));

// src/db/index.ts
var createPool = () => {
  if (!global._postgresPool) {
    const host = process.env["SQL_HOST"];
    const isUnixSocket = typeof host === "string" && host.startsWith("/");
    const portEnv = process.env["SQL_PORT"];
    const config = {
      host,
      user: process.env["SQL_USER"],
      password: process.env["SQL_PASSWORD"],
      database: process.env["SQL_DB_NAME"],
      max: 10,
      connectionTimeoutMillis: 15e3
    };
    if (!isUnixSocket) {
      config.port = portEnv ? Number(portEnv) : 5432;
      if (process.env["SQL_SSL"] !== "false") {
        config.ssl = { rejectUnauthorized: process.env["SQL_SSL_REJECT_UNAUTHORIZED"] !== "false" };
      }
    }
    global._postgresPool = new Pool(config);
    global._postgresPool.on("error", (err) => {
      console.error("Unexpected error on idle SQL pool client:", err);
    });
  }
  return global._postgresPool;
};
var pool = createPool();
var db = drizzle(pool, { schema: schema_exports });

// src/lib/types.ts
var DEFAULT_CATEGORIES = [
  { name: "Food", colorToken: "amber" },
  { name: "Travel", colorToken: "cobalt" },
  { name: "Shopping", colorToken: "plum" },
  { name: "Bills", colorToken: "rose" },
  { name: "Education", colorToken: "pine" },
  { name: "Other", colorToken: "slate" }
];

// src/db/repository.ts
function toDbError(context, error) {
  console.error(`${context}:`, error);
  return new Error("Unable to complete your request right now. Please try again later.", { cause: error });
}
function mapUserProfile(row) {
  return {
    id: row.id,
    email: row.email,
    displayName: row.displayName,
    photoUrl: row.photoUrl,
    currency: row.currency,
    monthlyBudget: row.monthlyBudget,
    status: row.status,
    createdAt: row.createdAt.toISOString()
  };
}
async function getOrCreateUser(input) {
  try {
    const normalizedEmail = input.email.trim().toLowerCase();
    const rows = await db.insert(users).values({
      uid: input.uid,
      email: normalizedEmail,
      displayName: input.displayName ?? null,
      photoUrl: input.photoUrl ?? null
    }).onConflictDoUpdate({
      target: users.uid,
      set: {
        email: normalizedEmail,
        displayName: input.displayName ?? sql2`${users.displayName}`,
        photoUrl: input.photoUrl ?? sql2`${users.photoUrl}`,
        updatedAt: /* @__PURE__ */ new Date()
      }
    }).returning();
    return mapUserProfile(rows[0]);
  } catch (error) {
    throw toDbError("Database user upsert failed", error);
  }
}
async function updateUserBudget(userId, monthlyBudget) {
  try {
    const rows = await db.update(users).set({ monthlyBudget, updatedAt: /* @__PURE__ */ new Date() }).where(eq(users.id, userId)).returning();
    if (!rows[0]) {
      throw new Error("Account not found.");
    }
    return mapUserProfile(rows[0]);
  } catch (error) {
    if (error instanceof Error && error.message === "Account not found.") throw error;
    throw toDbError("Database budget update failed", error);
  }
}
async function deleteUserAccount(userId) {
  try {
    await db.delete(users).where(eq(users.id, userId));
  } catch (error) {
    throw toDbError("Database account deletion failed", error);
  }
}
function isUndefinedTableError(error) {
  let current = error;
  while (current && typeof current === "object") {
    if (current.code === "42P01") return true;
    current = current.cause;
  }
  return false;
}
async function createMissingTables() {
  await db.execute(sql2`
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
  await db.execute(sql2`
    CREATE TABLE IF NOT EXISTS "categories" (
      "id" serial PRIMARY KEY NOT NULL,
      "user_id" integer REFERENCES "users"("id") ON DELETE CASCADE,
      "name" varchar(40) NOT NULL,
      "is_default" boolean DEFAULT false NOT NULL,
      "color_token" varchar(24) DEFAULT 'slate' NOT NULL,
      "created_at" timestamp with time zone DEFAULT now() NOT NULL
    )
  `);
  await db.execute(sql2`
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
  await db.execute(sql2`CREATE UNIQUE INDEX IF NOT EXISTS "users_email_idx" ON "users" ("email")`);
  await db.execute(sql2`CREATE INDEX IF NOT EXISTS "categories_user_id_idx" ON "categories" ("user_id")`);
  await db.execute(sql2`CREATE UNIQUE INDEX IF NOT EXISTS "categories_default_name_idx" ON "categories" ("name") WHERE "user_id" IS NULL`);
  await db.execute(sql2`CREATE UNIQUE INDEX IF NOT EXISTS "categories_user_name_idx" ON "categories" ("user_id", "name") WHERE "user_id" IS NOT NULL`);
  await db.execute(sql2`CREATE INDEX IF NOT EXISTS "expenses_user_id_idx" ON "expenses" ("user_id")`);
  await db.execute(sql2`CREATE INDEX IF NOT EXISTS "expenses_user_date_idx" ON "expenses" ("user_id", "expense_date")`);
  await db.execute(sql2`CREATE INDEX IF NOT EXISTS "expenses_user_category_idx" ON "expenses" ("user_id", "category_id")`);
}
async function ensureDefaultCategories() {
  try {
    let existing;
    try {
      existing = await db.select({ name: categories.name }).from(categories).where(isNull(categories.userId));
    } catch (error) {
      if (!isUndefinedTableError(error)) throw error;
      await createMissingTables();
      existing = await db.select({ name: categories.name }).from(categories).where(isNull(categories.userId));
    }
    const existingNames = new Set(existing.map((c) => c.name));
    const missing = DEFAULT_CATEGORIES.filter((c) => !existingNames.has(c.name));
    if (missing.length > 0) {
      await db.insert(categories).values(
        missing.map((c) => ({
          userId: null,
          name: c.name,
          isDefault: true,
          colorToken: c.colorToken
        }))
      ).onConflictDoNothing();
    }
  } catch (error) {
    throw toDbError("Database default category seed failed", error);
  }
}
async function listCategoriesForUser(userId) {
  try {
    const rows = await db.select({
      id: categories.id,
      name: categories.name,
      isDefault: categories.isDefault,
      colorToken: categories.colorToken
    }).from(categories).where(or(isNull(categories.userId), eq(categories.userId, userId)));
    const usageRows = await db.select({
      categoryId: expenses.categoryId,
      count: sql2`count(*)::int`
    }).from(expenses).where(eq(expenses.userId, userId)).groupBy(expenses.categoryId);
    const usageMap = new Map(usageRows.map((r) => [r.categoryId, r.count]));
    const defaultOrder = new Map(DEFAULT_CATEGORIES.map((c, idx) => [c.name, idx]));
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      isDefault: row.isDefault,
      colorToken: row.colorToken,
      usageCount: usageMap.get(row.id) ?? 0
    })).sort((a, b) => {
      if (a.isDefault !== b.isDefault) return a.isDefault ? -1 : 1;
      if (a.isDefault && b.isDefault) {
        return (defaultOrder.get(a.name) ?? 99) - (defaultOrder.get(b.name) ?? 99);
      }
      return a.name.localeCompare(b.name);
    });
  } catch (error) {
    throw toDbError("Database category list failed", error);
  }
}
async function createCustomCategory(userId, name, colorToken = "teal") {
  try {
    const available = await listCategoriesForUser(userId);
    const conflict = available.find((c) => c.name.toLowerCase() === name.toLowerCase());
    if (conflict) {
      throw new Error("A category with this name already exists.");
    }
    const inserted = await db.insert(categories).values({
      userId,
      name,
      isDefault: false,
      colorToken
    }).returning();
    return {
      id: inserted[0].id,
      name: inserted[0].name,
      isDefault: false,
      colorToken: inserted[0].colorToken,
      usageCount: 0
    };
  } catch (error) {
    if (error instanceof Error && error.message.includes("already exists")) throw error;
    throw toDbError("Database category create failed", error);
  }
}
async function deleteCustomCategory(userId, categoryId) {
  try {
    const existing = await db.select().from(categories).where(and(eq(categories.id, categoryId), eq(categories.userId, userId))).limit(1);
    if (!existing[0]) {
      const defaultRow = await db.select({ id: categories.id }).from(categories).where(and(eq(categories.id, categoryId), isNull(categories.userId))).limit(1);
      return defaultRow[0] ? "is_default" : "not_found";
    }
    const used = await db.select({ count: sql2`count(*)::int` }).from(expenses).where(and(eq(expenses.userId, userId), eq(expenses.categoryId, categoryId)));
    if ((used[0]?.count ?? 0) > 0) {
      return "in_use";
    }
    await db.delete(categories).where(and(eq(categories.id, categoryId), eq(categories.userId, userId)));
    return "deleted";
  } catch (error) {
    throw toDbError("Database category delete failed", error);
  }
}
async function listExpensesForUser(userId) {
  try {
    const rows = await db.select({
      id: expenses.id,
      title: expenses.title,
      amount: expenses.amount,
      categoryId: expenses.categoryId,
      categoryName: categories.name,
      categoryColorToken: categories.colorToken,
      expenseDate: expenses.expenseDate,
      notes: expenses.notes,
      createdAt: expenses.createdAt,
      updatedAt: expenses.updatedAt
    }).from(expenses).innerJoin(categories, eq(expenses.categoryId, categories.id)).where(eq(expenses.userId, userId)).orderBy(desc(expenses.expenseDate), desc(expenses.id));
    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      amount: row.amount,
      categoryId: row.categoryId,
      categoryName: row.categoryName,
      categoryColorToken: row.categoryColorToken,
      expenseDate: row.expenseDate,
      notes: row.notes,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString()
    }));
  } catch (error) {
    throw toDbError("Database expense list failed", error);
  }
}
async function getExpenseByIdForUser(userId, expenseId) {
  try {
    const rows = await db.select({
      id: expenses.id,
      title: expenses.title,
      amount: expenses.amount,
      categoryId: expenses.categoryId,
      categoryName: categories.name,
      categoryColorToken: categories.colorToken,
      expenseDate: expenses.expenseDate,
      notes: expenses.notes,
      createdAt: expenses.createdAt,
      updatedAt: expenses.updatedAt
    }).from(expenses).innerJoin(categories, eq(expenses.categoryId, categories.id)).where(and(eq(expenses.id, expenseId), eq(expenses.userId, userId))).limit(1);
    const row = rows[0];
    if (!row) return null;
    return {
      id: row.id,
      title: row.title,
      amount: row.amount,
      categoryId: row.categoryId,
      categoryName: row.categoryName,
      categoryColorToken: row.categoryColorToken,
      expenseDate: row.expenseDate,
      notes: row.notes,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString()
    };
  } catch (error) {
    throw toDbError("Database expense lookup failed", error);
  }
}
async function createExpenseForUser(userId, input) {
  try {
    const inserted = await db.insert(expenses).values({
      userId,
      categoryId: input.categoryId,
      title: input.title,
      amount: input.amountDecimal,
      expenseDate: input.expenseDate,
      notes: input.notes
    }).returning({ id: expenses.id });
    const created = await getExpenseByIdForUser(userId, inserted[0].id);
    if (!created) throw new Error("Unable to load newly created expense.");
    return created;
  } catch (error) {
    throw toDbError("Database expense create failed", error);
  }
}
async function updateExpenseForUser(userId, expenseId, input) {
  try {
    const updated = await db.update(expenses).set({
      title: input.title,
      amount: input.amountDecimal,
      categoryId: input.categoryId,
      expenseDate: input.expenseDate,
      notes: input.notes,
      updatedAt: /* @__PURE__ */ new Date()
    }).where(and(eq(expenses.id, expenseId), eq(expenses.userId, userId))).returning({ id: expenses.id });
    if (!updated[0]) return null;
    return await getExpenseByIdForUser(userId, updated[0].id);
  } catch (error) {
    throw toDbError("Database expense update failed", error);
  }
}
async function deleteExpenseForUser(userId, expenseId) {
  try {
    const deleted = await db.delete(expenses).where(and(eq(expenses.id, expenseId), eq(expenses.userId, userId))).returning({ id: expenses.id });
    return deleted.length > 0;
  } catch (error) {
    throw toDbError("Database expense delete failed", error);
  }
}
async function clearAllExpensesForUser(userId) {
  try {
    const deleted = await db.delete(expenses).where(eq(expenses.userId, userId)).returning({ id: expenses.id });
    return deleted.length;
  } catch (error) {
    throw toDbError("Database clear all expenses failed", error);
  }
}

// src/lib/money.ts
var MAX_AMOUNT_PAISE = 1000000000n;
var AMOUNT_PATTERN = /^(?:\d+|\d*\.\d{1,2})$/;
function parseAmountToPaise(input) {
  const raw = typeof input === "number" ? input.toFixed(2) : input;
  if (typeof raw !== "string") return null;
  const cleaned = raw.trim().replaceAll(",", "");
  if (!cleaned) return null;
  if (cleaned.startsWith("-") || cleaned.startsWith("+")) return null;
  if (!AMOUNT_PATTERN.test(cleaned)) return null;
  const [wholePart = "0", fracPart = ""] = cleaned.split(".");
  const paddedFrac = fracPart.padEnd(2, "0");
  try {
    return BigInt(wholePart) * 100n + BigInt(paddedFrac);
  } catch {
    return null;
  }
}
function paiseToDecimalString(paise) {
  const negative = paise < 0n;
  const abs = negative ? -paise : paise;
  const whole = abs / 100n;
  const frac = (abs % 100n).toString().padStart(2, "0");
  return `${negative ? "-" : ""}${whole.toString()}.${frac}`;
}
function decimalStringToPaise(decimal) {
  if (!decimal) return 0n;
  const parsed = parseAmountToPaise(decimal);
  return parsed ?? 0n;
}
function sumPaise(values) {
  let total = 0n;
  for (const v of values) {
    total += v;
  }
  return total;
}
function averagePaise(total, count) {
  if (count <= 0) return 0n;
  return (total + BigInt(count) / 2n) / BigInt(count);
}

// src/lib/validation.ts
var TITLE_MAX_LENGTH = 50;
var NOTES_MAX_LENGTH = 500;
var CATEGORY_NAME_MAX_LENGTH = 40;
var ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
function isValidIsoDate(value) {
  if (!ISO_DATE_RE.test(value)) return false;
  const [yStr, mStr, dStr] = value.split("-");
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);
  if (year < 2e3 || year > 2100) return false;
  if (month < 1 || month > 12) return false;
  if (day < 1 || day > 31) return false;
  const check2 = new Date(Date.UTC(year, month - 1, day));
  return check2.getUTCFullYear() === year && check2.getUTCMonth() === month - 1 && check2.getUTCDate() === day;
}
function formatMonthLabel(monthKey) {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!match) return monthKey;
  const dt = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, 1));
  return dt.toLocaleDateString("en-IN", {
    month: "short",
    year: "numeric",
    timeZone: "UTC"
  });
}
function validateExpenseInput(raw, allowedCategoryIds) {
  const errors = {};
  const title = typeof raw.title === "string" ? raw.title.trim() : "";
  if (!title) {
    errors.title = "Please enter a title for this expense.";
  } else if (title.length > TITLE_MAX_LENGTH) {
    errors.title = `Title must be ${TITLE_MAX_LENGTH} characters or fewer.`;
  }
  const rawAmount = typeof raw.amount === "string" ? raw.amount : typeof raw.amount === "number" ? String(raw.amount) : "";
  const trimmedAmount = rawAmount.trim();
  let amountPaise = null;
  if (!trimmedAmount) {
    errors.amount = "Please enter an amount.";
  } else if (trimmedAmount.startsWith("-")) {
    errors.amount = "Amount must be greater than \u20B90.00.";
  } else {
    amountPaise = parseAmountToPaise(trimmedAmount);
    if (amountPaise === null) {
      errors.amount = "Enter a valid numeric amount with up to 2 decimal places.";
    } else if (amountPaise <= 0n) {
      errors.amount = "Amount must be greater than \u20B90.00.";
    } else if (amountPaise > MAX_AMOUNT_PAISE) {
      errors.amount = "Amount cannot exceed \u20B91,00,00,000.00.";
    }
  }
  const parsedCategoryId = typeof raw.categoryId === "number" ? raw.categoryId : typeof raw.categoryId === "string" && /^\d+$/.test(raw.categoryId.trim()) ? Number(raw.categoryId.trim()) : NaN;
  if (!Number.isInteger(parsedCategoryId) || parsedCategoryId <= 0) {
    errors.categoryId = "Please select a valid category.";
  } else if (allowedCategoryIds && !allowedCategoryIds.has(parsedCategoryId)) {
    errors.categoryId = "Selected category is not available for your account.";
  }
  const expenseDate = typeof raw.expenseDate === "string" ? raw.expenseDate.trim() : "";
  if (!expenseDate) {
    errors.expenseDate = "Please select an expense date.";
  } else if (!isValidIsoDate(expenseDate)) {
    errors.expenseDate = "Please enter a valid date (YYYY-MM-DD).";
  }
  let notes = null;
  if (typeof raw.notes === "string") {
    const trimmedNotes = raw.notes.trim();
    if (trimmedNotes.length > NOTES_MAX_LENGTH) {
      errors.notes = `Notes must be ${NOTES_MAX_LENGTH} characters or fewer.`;
    } else {
      notes = trimmedNotes.length > 0 ? trimmedNotes : null;
    }
  }
  if (Object.keys(errors).length > 0 || amountPaise === null) {
    return { ok: false, errors };
  }
  return {
    ok: true,
    data: {
      title,
      amountDecimal: paiseToDecimalString(amountPaise),
      amountPaise,
      categoryId: parsedCategoryId,
      expenseDate,
      notes
    }
  };
}
function validateCategoryName(raw) {
  const name = typeof raw === "string" ? raw.trim().replace(/\s+/g, " ") : "";
  if (!name) {
    return { ok: false, errors: { name: "Please enter a category name." } };
  }
  if (name.length > CATEGORY_NAME_MAX_LENGTH) {
    return {
      ok: false,
      errors: { name: `Category name must be ${CATEGORY_NAME_MAX_LENGTH} characters or fewer.` }
    };
  }
  if (!/^[A-Za-z0-9 &/'()-]+$/.test(name)) {
    return {
      ok: false,
      errors: { name: "Use letters, numbers, spaces, or simple punctuation (&, -, /)." }
    };
  }
  return { ok: true, data: name };
}
function validateMonthlyBudget(raw) {
  if (raw === null || raw === void 0 || typeof raw === "string" && raw.trim() === "") {
    return { ok: true, data: null };
  }
  const str = typeof raw === "string" ? raw : typeof raw === "number" ? String(raw) : "";
  const parsed = parseAmountToPaise(str);
  if (parsed === null || parsed <= 0n) {
    return { ok: false, errors: { monthlyBudget: "Budget must be a positive amount or left blank." } };
  }
  if (parsed > MAX_AMOUNT_PAISE) {
    return { ok: false, errors: { monthlyBudget: "Budget cannot exceed \u20B91,00,00,000.00." } };
  }
  return { ok: true, data: paiseToDecimalString(parsed) };
}

// src/lib/analytics.ts
function filterAndSortExpenses(items, filters) {
  const query = filters.search.trim().toLowerCase();
  const filtered = items.filter((item) => {
    if (filters.categoryId !== "all" && item.categoryId !== filters.categoryId) {
      return false;
    }
    if (filters.dateFrom && item.expenseDate < filters.dateFrom) {
      return false;
    }
    if (filters.dateTo && item.expenseDate > filters.dateTo) {
      return false;
    }
    if (query) {
      const hayTitle = item.title.toLowerCase();
      const hayNotes = (item.notes ?? "").toLowerCase();
      const hayCat = item.categoryName.toLowerCase();
      if (!hayTitle.includes(query) && !hayNotes.includes(query) && !hayCat.includes(query)) {
        return false;
      }
    }
    return true;
  });
  return [...filtered].sort((a, b) => {
    switch (filters.sortBy) {
      case "date_asc":
        return a.expenseDate.localeCompare(b.expenseDate) || a.id - b.id;
      case "amount_desc": {
        const diff = decimalStringToPaise(b.amount) - decimalStringToPaise(a.amount);
        return diff > 0n ? 1 : diff < 0n ? -1 : b.expenseDate.localeCompare(a.expenseDate);
      }
      case "amount_asc": {
        const diff = decimalStringToPaise(a.amount) - decimalStringToPaise(b.amount);
        return diff > 0n ? 1 : diff < 0n ? -1 : a.expenseDate.localeCompare(b.expenseDate);
      }
      case "title_asc":
        return a.title.localeCompare(b.title) || b.expenseDate.localeCompare(a.expenseDate);
      case "date_desc":
      default:
        return b.expenseDate.localeCompare(a.expenseDate) || b.id - a.id;
    }
  });
}
function computeCategorySummary(items) {
  const grouped = /* @__PURE__ */ new Map();
  for (const item of items) {
    const existing = grouped.get(item.categoryId);
    const itemPaise = decimalStringToPaise(item.amount);
    if (existing) {
      existing.total += itemPaise;
      existing.count += 1;
    } else {
      grouped.set(item.categoryId, {
        categoryId: item.categoryId,
        categoryName: item.categoryName,
        colorToken: item.categoryColorToken,
        total: itemPaise,
        count: 1
      });
    }
  }
  const grandTotal = sumPaise([...grouped.values()].map((g) => g.total));
  return [...grouped.values()].map((row) => ({
    categoryId: row.categoryId,
    categoryName: row.categoryName,
    colorToken: row.colorToken,
    totalPaise: row.total.toString(),
    totalDecimal: paiseToDecimalString(row.total),
    count: row.count,
    sharePercent: grandTotal > 0n ? Number(row.total * 10000n / grandTotal) / 100 : 0
  })).sort((a, b) => {
    const diff = BigInt(b.totalPaise) - BigInt(a.totalPaise);
    return diff > 0n ? 1 : diff < 0n ? -1 : a.categoryName.localeCompare(b.categoryName);
  });
}
function computeMonthlySummary(items, monthsBack = 6) {
  const grouped = /* @__PURE__ */ new Map();
  for (const item of items) {
    const monthKey = item.expenseDate.slice(0, 7);
    const existing = grouped.get(monthKey);
    const paise = decimalStringToPaise(item.amount);
    if (existing) {
      existing.total += paise;
      existing.count += 1;
    } else {
      grouped.set(monthKey, { total: paise, count: 1 });
    }
  }
  const keys = [...grouped.keys()].sort();
  if (keys.length === 0) return [];
  const latestKey = keys[keys.length - 1];
  const [latestY, latestM] = latestKey.split("-").map(Number);
  const axisKeys = [];
  for (let i = monthsBack - 1; i >= 0; i -= 1) {
    const dt = new Date(Date.UTC(latestY, latestM - 1 - i, 1));
    const y = dt.getUTCFullYear();
    const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
    axisKeys.push(`${y}-${m}`);
  }
  const finalKeys = [.../* @__PURE__ */ new Set([...axisKeys])].sort();
  return finalKeys.map((monthKey) => {
    const entry = grouped.get(monthKey);
    const total = entry?.total ?? 0n;
    return {
      monthKey,
      label: formatMonthLabel(monthKey),
      totalPaise: total.toString(),
      totalDecimal: paiseToDecimalString(total),
      count: entry?.count ?? 0
    };
  });
}
function escapeCsvCell(value) {
  const str = value == null ? "" : String(value);
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}
function buildExpensesCsv(items) {
  const header = ["Date", "Title", "Category", "Amount (INR)", "Notes"];
  const rows = items.map(
    (item) => [
      escapeCsvCell(item.expenseDate),
      escapeCsvCell(item.title),
      escapeCsvCell(item.categoryName),
      escapeCsvCell(item.amount),
      escapeCsvCell(item.notes ?? "")
    ].join(",")
  );
  return [header.join(","), ...rows].join("\n");
}
function computeTotalPaise(items) {
  return sumPaise(items.map((item) => decimalStringToPaise(item.amount)));
}

// src/server/app.ts
var ALLOWED_COLORS = /* @__PURE__ */ new Set([
  "pine",
  "amber",
  "slate",
  "cobalt",
  "plum",
  "teal",
  "rose",
  "stone"
]);
var ALLOWED_SORTS = /* @__PURE__ */ new Set([
  "date_desc",
  "date_asc",
  "amount_desc",
  "amount_asc",
  "title_asc"
]);
var defaultCategoriesEnsured = false;
var ensureCategoriesInFlight = null;
async function ensureCategoriesReady() {
  if (defaultCategoriesEnsured) return;
  if (!ensureCategoriesInFlight) {
    ensureCategoriesInFlight = ensureDefaultCategories().then(() => {
      defaultCategoriesEnsured = true;
    }).finally(() => {
      ensureCategoriesInFlight = null;
    });
  }
  await ensureCategoriesInFlight;
}
async function resolveCurrentUser(req) {
  await ensureCategoriesReady();
  const decoded = req.user;
  if (!decoded?.uid) {
    throw new Error("Authentication required.");
  }
  const email = decoded.email ?? `${decoded.uid}@users.local`;
  const displayName = typeof decoded.name === "string" ? decoded.name : null;
  const photoUrl = typeof decoded.picture === "string" ? decoded.picture : null;
  return await getOrCreateUser({
    uid: decoded.uid,
    email,
    displayName,
    photoUrl
  });
}
function parseFilterQuery(query) {
  const search = typeof query.search === "string" ? query.search.slice(0, 100) : "";
  const rawCat = typeof query.categoryId === "string" ? query.categoryId.trim() : "all";
  const categoryId = rawCat === "all" || rawCat === "" ? "all" : /^\d+$/.test(rawCat) ? Number(rawCat) : -1;
  const dateFrom = typeof query.dateFrom === "string" && isValidIsoDate(query.dateFrom) ? query.dateFrom : "";
  const dateTo = typeof query.dateTo === "string" && isValidIsoDate(query.dateTo) ? query.dateTo : "";
  const rawSort = typeof query.sortBy === "string" ? query.sortBy : "date_desc";
  const sortBy = ALLOWED_SORTS.has(rawSort) ? rawSort : "date_desc";
  return { search, categoryId, dateFrom, dateTo, sortBy };
}
function parsePositiveIntId(raw) {
  if (!/^\d+$/.test(raw)) return null;
  const num = Number(raw);
  if (!Number.isSafeInteger(num) || num <= 0) return null;
  return num;
}
function handleRouteError(res, error, fallbackMessage) {
  console.error(fallbackMessage, error);
  const message = error instanceof Error ? error.message : fallbackMessage;
  res.status(500).json({ error: message });
}
function createApiApp() {
  const app2 = express();
  app2.set("trust proxy", 1);
  app2.disable("x-powered-by");
  app2.use(express.json({ limit: "256kb" }));
  app2.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    next();
  });
  app2.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });
  app2.get("/api/me", requireAuth, async (req, res) => {
    try {
      const user = await resolveCurrentUser(req);
      res.json({ user });
    } catch (error) {
      handleRouteError(res, error, "Unable to load account profile.");
    }
  });
  app2.patch("/api/me/budget", requireAuth, async (req, res) => {
    try {
      const user = await resolveCurrentUser(req);
      const parsed = validateMonthlyBudget(req.body?.monthlyBudget);
      if (!parsed.ok) {
        res.status(400).json({ error: "Invalid monthly budget.", errors: parsed.errors });
        return;
      }
      const updated = await updateUserBudget(user.id, parsed.data);
      res.json({ user: updated });
    } catch (error) {
      handleRouteError(res, error, "Unable to update monthly budget.");
    }
  });
  app2.delete("/api/me", requireAuth, async (req, res) => {
    try {
      if (req.body?.confirm !== true) {
        res.status(400).json({ error: "Confirmation is required to delete your account." });
        return;
      }
      const user = await resolveCurrentUser(req);
      await deleteUserAccount(user.id);
      res.json({ deleted: true });
    } catch (error) {
      handleRouteError(res, error, "Unable to delete account.");
    }
  });
  app2.get("/api/categories", requireAuth, async (req, res) => {
    try {
      const user = await resolveCurrentUser(req);
      const items = await listCategoriesForUser(user.id);
      res.json({ categories: items });
    } catch (error) {
      handleRouteError(res, error, "Unable to load categories.");
    }
  });
  app2.post("/api/categories", requireAuth, async (req, res) => {
    try {
      const user = await resolveCurrentUser(req);
      const parsed = validateCategoryName(req.body?.name);
      if (!parsed.ok) {
        res.status(400).json({ error: parsed.errors.name, errors: parsed.errors });
        return;
      }
      const requestedColor = typeof req.body?.colorToken === "string" ? req.body.colorToken : "teal";
      const colorToken = ALLOWED_COLORS.has(requestedColor) ? requestedColor : "teal";
      const created = await createCustomCategory(user.id, parsed.data, colorToken);
      res.status(201).json({ category: created });
    } catch (error) {
      if (error instanceof Error && error.message.includes("already exists")) {
        res.status(409).json({ error: error.message });
        return;
      }
      handleRouteError(res, error, "Unable to create category.");
    }
  });
  app2.delete("/api/categories/:id", requireAuth, async (req, res) => {
    try {
      const categoryId = parsePositiveIntId(String(req.params.id ?? ""));
      if (!categoryId) {
        res.status(400).json({ error: "Invalid category ID." });
        return;
      }
      const user = await resolveCurrentUser(req);
      const outcome = await deleteCustomCategory(user.id, categoryId);
      if (outcome === "is_default") {
        res.status(400).json({ error: "Default categories cannot be deleted." });
        return;
      }
      if (outcome === "in_use") {
        res.status(409).json({ error: "Reassign or delete expenses in this category first." });
        return;
      }
      if (outcome === "not_found") {
        res.status(404).json({ error: "Category not found." });
        return;
      }
      res.json({ deleted: true });
    } catch (error) {
      handleRouteError(res, error, "Unable to delete category.");
    }
  });
  app2.get("/api/expenses/export", requireAuth, async (req, res) => {
    try {
      const user = await resolveCurrentUser(req);
      const filters = parseFilterQuery(req.query);
      const all = await listExpensesForUser(user.id);
      const filtered = filterAndSortExpenses(all, filters);
      const csv = buildExpensesCsv(filtered);
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", 'attachment; filename="rupeeledger-expenses.csv"');
      res.send(csv);
    } catch (error) {
      handleRouteError(res, error, "Unable to export expenses.");
    }
  });
  app2.get("/api/expenses", requireAuth, async (req, res) => {
    try {
      const user = await resolveCurrentUser(req);
      const filters = parseFilterQuery(req.query);
      const all = await listExpensesForUser(user.id);
      const filtered = filterAndSortExpenses(all, filters);
      const totalPaise = computeTotalPaise(filtered);
      res.json({
        expenses: filtered,
        totalCount: filtered.length,
        totalDecimal: paiseToDecimalString(totalPaise)
      });
    } catch (error) {
      handleRouteError(res, error, "Unable to load expenses.");
    }
  });
  app2.get("/api/expenses/:id", requireAuth, async (req, res) => {
    try {
      const expenseId = parsePositiveIntId(String(req.params.id ?? ""));
      if (!expenseId) {
        res.status(400).json({ error: "Invalid expense ID." });
        return;
      }
      const user = await resolveCurrentUser(req);
      const item = await getExpenseByIdForUser(user.id, expenseId);
      if (!item) {
        res.status(404).json({ error: "Expense not found." });
        return;
      }
      res.json({ expense: item });
    } catch (error) {
      handleRouteError(res, error, "Unable to load expense.");
    }
  });
  app2.post("/api/expenses", requireAuth, async (req, res) => {
    try {
      const user = await resolveCurrentUser(req);
      const userCategories = await listCategoriesForUser(user.id);
      const allowedIds = new Set(userCategories.map((c) => c.id));
      const parsed = validateExpenseInput(req.body ?? {}, allowedIds);
      if (!parsed.ok) {
        res.status(400).json({ error: "Please fix the highlighted fields.", errors: parsed.errors });
        return;
      }
      const created = await createExpenseForUser(user.id, parsed.data);
      res.status(201).json({ expense: created });
    } catch (error) {
      handleRouteError(res, error, "Unable to save expense.");
    }
  });
  app2.put("/api/expenses/:id", requireAuth, async (req, res) => {
    try {
      const expenseId = parsePositiveIntId(String(req.params.id ?? ""));
      if (!expenseId) {
        res.status(400).json({ error: "Invalid expense ID." });
        return;
      }
      const user = await resolveCurrentUser(req);
      const userCategories = await listCategoriesForUser(user.id);
      const allowedIds = new Set(userCategories.map((c) => c.id));
      const parsed = validateExpenseInput(req.body ?? {}, allowedIds);
      if (!parsed.ok) {
        res.status(400).json({ error: "Please fix the highlighted fields.", errors: parsed.errors });
        return;
      }
      const updated = await updateExpenseForUser(user.id, expenseId, parsed.data);
      if (!updated) {
        res.status(404).json({ error: "Expense not found." });
        return;
      }
      res.json({ expense: updated });
    } catch (error) {
      handleRouteError(res, error, "Unable to update expense.");
    }
  });
  app2.delete("/api/expenses/:id", requireAuth, async (req, res) => {
    try {
      const expenseId = parsePositiveIntId(String(req.params.id ?? ""));
      if (!expenseId) {
        res.status(400).json({ error: "Invalid expense ID." });
        return;
      }
      const user = await resolveCurrentUser(req);
      const deleted = await deleteExpenseForUser(user.id, expenseId);
      if (!deleted) {
        res.status(404).json({ error: "Expense not found." });
        return;
      }
      res.json({ deleted: true });
    } catch (error) {
      handleRouteError(res, error, "Unable to delete expense.");
    }
  });
  app2.delete("/api/expenses", requireAuth, async (req, res) => {
    try {
      if (req.body?.confirm !== true) {
        res.status(400).json({ error: "Explicit confirmation is required to clear all expenses." });
        return;
      }
      const user = await resolveCurrentUser(req);
      const removedCount = await clearAllExpensesForUser(user.id);
      res.json({ deleted: true, removedCount });
    } catch (error) {
      handleRouteError(res, error, "Unable to clear expenses.");
    }
  });
  app2.get("/api/dashboard", requireAuth, async (req, res) => {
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
        recentExpenses: scoped.slice(0, 6)
      });
    } catch (error) {
      handleRouteError(res, error, "Unable to load dashboard summary.");
    }
  });
  app2.get("/api/reports/category-summary", requireAuth, async (req, res) => {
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
        monthly: computeMonthlySummary(scoped, 6)
      });
    } catch (error) {
      handleRouteError(res, error, "Unable to load reports.");
    }
  });
  app2.use("/api", (_req, res) => {
    res.status(404).json({ error: "API endpoint not found." });
  });
  return app2;
}

// src/server/vercel.ts
var app = createApiApp();
var vercel_default = app;
export {
  vercel_default as default
};

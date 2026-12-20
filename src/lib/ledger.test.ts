import test from 'node:test';
import assert from 'node:assert/strict';
import {
  averagePaise,
  formatINR,
  formatINRFromPaise,
  paiseToDecimalString,
  parseAmountToPaise,
  sumPaise,
} from './money.ts';
import {
  isValidIsoDate,
  validateCategoryName,
  validateExpenseInput,
  validateMonthlyBudget,
} from './validation.ts';
import {
  buildExpensesCsv,
  computeCategorySummary,
  computeMonthlySummary,
  escapeCsvCell,
  filterAndSortExpenses,
  paginateExpenses,
} from './analytics.ts';
import type { ExpenseItem } from './types.ts';

const SAMPLE_EXPENSES: ExpenseItem[] = [
  {
    id: 1,
    title: 'Groceries',
    amount: '0.10',
    categoryId: 1,
    categoryName: 'Food',
    categoryColorToken: 'amber',
    expenseDate: '2026-12-01',
    notes: 'Exact decimal test 1',
    createdAt: '2026-12-01T10:00:00Z',
    updatedAt: '2026-12-01T10:00:00Z',
  },
  {
    id: 2,
    title: 'Tea Stall',
    amount: '0.20',
    categoryId: 1,
    categoryName: 'Food',
    categoryColorToken: 'amber',
    expenseDate: '2026-12-02',
    notes: null,
    createdAt: '2026-12-02T10:00:00Z',
    updatedAt: '2026-12-02T10:00:00Z',
  },
  {
    id: 3,
    title: 'Metro Pass',
    amount: '1250.50',
    categoryId: 2,
    categoryName: 'Travel',
    categoryColorToken: 'cobalt',
    expenseDate: '2026-11-15',
    notes: '=SUM(A1:A5)',
    createdAt: '2026-11-15T10:00:00Z',
    updatedAt: '2026-11-15T10:00:00Z',
  },
  {
    id: 4,
    title: 'Tuition Fee',
    amount: '15000.00',
    categoryId: 5,
    categoryName: 'Education',
    categoryColorToken: 'pine',
    expenseDate: '2026-12-10',
    notes: 'Semester installment',
    createdAt: '2026-12-10T10:00:00Z',
    updatedAt: '2026-12-10T10:00:00Z',
  },
];

test('exact paise arithmetic prevents floating-point drift (0.10 + 0.20 === 0.30)', () => {
  const a = parseAmountToPaise('0.10');
  const b = parseAmountToPaise('0.20');
  assert.equal(a, 10n);
  assert.equal(b, 20n);
  assert.equal(paiseToDecimalString(sumPaise([a!, b!])), '0.30');
});

test('parseAmountToPaise rejects invalid formats and negatives', () => {
  assert.equal(parseAmountToPaise(''), null);
  assert.equal(parseAmountToPaise('-12.50'), null);
  assert.equal(parseAmountToPaise('abc'), null);
  assert.equal(parseAmountToPaise('10.123'), null);
  assert.equal(parseAmountToPaise('1,23,456.78'), 12345678n);
});

test('formatINR uses Indian digit grouping', () => {
  assert.equal(formatINRFromPaise(12345678n), '₹1,23,456.78');
  assert.equal(formatINR('10000000.00'), '₹1,00,00,000.00');
  assert.equal(formatINR('450.00', { hideDecimalsIfZero: true }), '₹450');
  assert.equal(averagePaise(1000n, 3), 333n);
});

test('validateExpenseInput enforces SRS FR-06 and FR-12 rules', () => {
  const allowed = new Set([1, 2, 3, 4, 5, 6]);

  const valid = validateExpenseInput(
    {
      title: '  Coffee  ',
      amount: '180.5',
      categoryId: 1,
      expenseDate: '2026-12-15',
      notes: ' Morning brew ',
    },
    allowed,
  );
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.data.title, 'Coffee');
    assert.equal(valid.data.amountDecimal, '180.50');
    assert.equal(valid.data.notes, 'Morning brew');
  }

  const badTitle = validateExpenseInput(
    { title: '   ', amount: '10', categoryId: 1, expenseDate: '2026-12-15' },
    allowed,
  );
  assert.equal(badTitle.ok, false);

  const tooLong = validateExpenseInput(
    { title: 'a'.repeat(51), amount: '10', categoryId: 1, expenseDate: '2026-12-15' },
    allowed,
  );
  assert.equal(tooLong.ok, false);

  const zeroAmt = validateExpenseInput(
    { title: 'Free', amount: '0', categoryId: 1, expenseDate: '2026-12-15' },
    allowed,
  );
  assert.equal(zeroAmt.ok, false);

  const overMax = validateExpenseInput(
    { title: 'Mansion', amount: '10000000.01', categoryId: 1, expenseDate: '2026-12-15' },
    allowed,
  );
  assert.equal(overMax.ok, false);

  const badCat = validateExpenseInput(
    { title: 'Test', amount: '50', categoryId: 99, expenseDate: '2026-12-15' },
    allowed,
  );
  assert.equal(badCat.ok, false);

  const badDate = validateExpenseInput(
    { title: 'Test', amount: '50', categoryId: 1, expenseDate: '2026-02-30' },
    allowed,
  );
  assert.equal(badDate.ok, false);
});

test('validateCategoryName and validateMonthlyBudget enforce bounds', () => {
  assert.equal(isValidIsoDate('2026-12-20'), true);
  assert.equal(isValidIsoDate('2026-13-01'), false);
  assert.equal(validateCategoryName('Health & Fitness').ok, true);
  assert.equal(validateCategoryName('').ok, false);
  assert.equal(validateCategoryName('Bad<script>').ok, false);
  assert.equal(validateMonthlyBudget('').ok, true);
  assert.equal(validateMonthlyBudget('-500').ok, false);
  assert.equal(validateMonthlyBudget('25000').ok, true);
});

test('filter, sort, and paginate expenses accurately', () => {
  const foodOnly = filterAndSortExpenses(SAMPLE_EXPENSES, {
    search: '',
    categoryId: 1,
    dateFrom: '',
    dateTo: '',
    sortBy: 'amount_desc',
  });
  assert.equal(foodOnly.length, 2);
  assert.equal(foodOnly[0].title, 'Tea Stall');

  const decSearch = filterAndSortExpenses(SAMPLE_EXPENSES, {
    search: 'tuition',
    categoryId: 'all',
    dateFrom: '2026-12-01',
    dateTo: '2026-12-31',
    sortBy: 'date_desc',
  });
  assert.equal(decSearch.length, 1);
  assert.equal(decSearch[0].id, 4);

  const page = paginateExpenses(SAMPLE_EXPENSES, 2, 2);
  assert.equal(page.totalPages, 2);
  assert.equal(page.rows.length, 2);
  assert.equal(page.startIndex, 3);
  assert.equal(page.endIndex, 4);
});

test('category and monthly summaries match exact decimal totals', () => {
  const categories = computeCategorySummary(SAMPLE_EXPENSES);
  assert.equal(categories[0].categoryName, 'Education');
  assert.equal(categories[0].totalDecimal, '15000.00');
  const food = categories.find((c) => c.categoryName === 'Food');
  assert.equal(food?.totalDecimal, '0.30');

  const monthly = computeMonthlySummary(SAMPLE_EXPENSES, 3);
  assert.equal(monthly.length, 3);
  const dec = monthly.find((m) => m.monthKey === '2026-12');
  assert.equal(dec?.totalDecimal, '15000.30');
});

test('CSV export neutralizes formula injection and escapes quotes/commas', () => {
  assert.equal(escapeCsvCell('=SUM(A1:A5)'), "'=SUM(A1:A5)");
  assert.equal(escapeCsvCell('Coffee, "Hot"'), '"Coffee, ""Hot"""');
  const csv = buildExpensesCsv(SAMPLE_EXPENSES);
  const lines = csv.split('\n');
  assert.equal(lines[0], 'Date,Title,Category,Amount (INR),Notes');
  assert.ok(lines[3].includes("'=SUM(A1:A5)"));
});

test('verifyFirebaseIdTokenWithCerts validates signature and Firebase claims', async () => {
  const { generateKeyPairSync, createSign } = await import('node:crypto');
  const { verifyFirebaseIdTokenWithCerts } = await import('./firebase-admin.ts');

  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const pubPem = publicKey.export({ type: 'spki', format: 'pem' }).toString();
  const projectId = 'rupeeledger-test';
  const now = 1_797_800_000;

  const signJwt = (header: object, payload: object) => {
    const h = Buffer.from(JSON.stringify(header)).toString('base64url');
    const p = Buffer.from(JSON.stringify(payload)).toString('base64url');
    const s = createSign('RSA-SHA256').update(`${h}.${p}`).sign(privateKey).toString('base64url');
    return `${h}.${p}.${s}`;
  };

  const valid = signJwt(
    { alg: 'RS256', kid: 'kid-1' },
    {
      aud: projectId,
      iss: `https://securetoken.google.com/${projectId}`,
      sub: 'user-123',
      iat: now - 10,
      exp: now + 3600,
      email: 'alice@example.com',
      name: 'Alice',
    },
  );
  const verified = verifyFirebaseIdTokenWithCerts(valid, { 'kid-1': pubPem }, projectId, now);
  assert.equal(verified.uid, 'user-123');
  assert.equal(verified.email, 'alice@example.com');

  // Expired token rejected
  const expired = signJwt(
    { alg: 'RS256', kid: 'kid-1' },
    { aud: projectId, iss: `https://securetoken.google.com/${projectId}`, sub: 'user-123', iat: now - 100, exp: now - 20 },
  );
  assert.throws(() => verifyFirebaseIdTokenWithCerts(expired, { 'kid-1': pubPem }, projectId, now));

  // Wrong audience rejected
  const wrongAud = signJwt(
    { alg: 'RS256', kid: 'kid-1' },
    { aud: 'other-project', iss: `https://securetoken.google.com/${projectId}`, sub: 'user-123', iat: now - 10, exp: now + 100 },
  );
  assert.throws(() => verifyFirebaseIdTokenWithCerts(wrongAud, { 'kid-1': pubPem }, projectId, now));

  // Tampered payload rejected
  const [h, p, s] = valid.split('.');
  const tamperedPayload = Buffer.from(
    JSON.stringify({
      aud: projectId,
      iss: `https://securetoken.google.com/${projectId}`,
      sub: 'attacker-999',
      iat: now - 10,
      exp: now + 3600,
    }),
  ).toString('base64url');
  assert.notEqual(p, tamperedPayload);
  assert.throws(() =>
    verifyFirebaseIdTokenWithCerts(`${h}.${tamperedPayload}.${s}`, { 'kid-1': pubPem }, projectId, now),
  );
});

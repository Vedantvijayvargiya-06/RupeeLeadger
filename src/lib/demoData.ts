import type { CategoryItem, ExpenseItem, UserProfile } from './types.ts';

export const DEMO_CATEGORIES: CategoryItem[] = [
  { id: 1, name: 'Food', isDefault: true, colorToken: 'amber' },
  { id: 2, name: 'Travel', isDefault: true, colorToken: 'cobalt' },
  { id: 3, name: 'Shopping', isDefault: true, colorToken: 'plum' },
  { id: 4, name: 'Bills', isDefault: true, colorToken: 'rose' },
  { id: 5, name: 'Education', isDefault: true, colorToken: 'pine' },
  { id: 6, name: 'Other', isDefault: true, colorToken: 'slate' },
];

export const DEMO_USER: UserProfile = {
  id: 0,
  email: 'demo@rupeeledger.local',
  displayName: 'Demo Workspace',
  photoUrl: null,
  currency: 'INR',
  monthlyBudget: '35000.00',
  status: 'demo',
  createdAt: '2026-07-01T09:00:00.000Z',
};

function isoDateDaysAgo(days: number): string {
  const dt = new Date();
  dt.setDate(dt.getDate() - days);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createInitialDemoExpenses(): ExpenseItem[] {
  const raw: Array<{
    id: number;
    title: string;
    amount: string;
    categoryId: number;
    daysAgo: number;
    notes: string | null;
  }> = [
    { id: 101, title: 'Weekly Vegetables & Fruit', amount: '1240.50', categoryId: 1, daysAgo: 1, notes: 'Local morning market' },
    { id: 102, title: 'Metro Smart Card Top-up', amount: '800.00', categoryId: 2, daysAgo: 2, notes: 'Commute balance' },
    { id: 103, title: 'Electricity Bill', amount: '2485.00', categoryId: 4, daysAgo: 4, notes: 'Monthly home billing cycle' },
    { id: 104, title: 'Python & SQL Reference Book', amount: '1150.00', categoryId: 5, daysAgo: 6, notes: 'Technical study material' },
    { id: 105, title: 'Coffee & Lunch with Friends', amount: '675.00', categoryId: 1, daysAgo: 8, notes: null },
    { id: 106, title: 'Running Shoes', amount: '3499.00', categoryId: 3, daysAgo: 11, notes: 'Seasonal replacement' },
    { id: 107, title: 'Broadband Fiber Plan', amount: '1178.82', categoryId: 4, daysAgo: 15, notes: '200 Mbps monthly plan' },
    { id: 108, title: 'Auto & Cab Rides', amount: '540.00', categoryId: 2, daysAgo: 18, notes: 'Evening city trips' },
    { id: 109, title: 'Cloud Certification Course', amount: '2999.00', categoryId: 5, daysAgo: 32, notes: 'Online exam prep' },
    { id: 110, title: 'Monthly Grocery Staples', amount: '4120.75', categoryId: 1, daysAgo: 36, notes: 'Rice, dal, oil, pantry items' },
    { id: 111, title: 'Intercity Train Ticket', amount: '1860.00', categoryId: 2, daysAgo: 42, notes: 'Round trip booking' },
    { id: 112, title: 'Phone Recharge (84 Days)', amount: '799.00', categoryId: 4, daysAgo: 64, notes: null },
    { id: 113, title: 'Desk Lamp & Stationery', amount: '1580.00', categoryId: 3, daysAgo: 71, notes: 'Home study upgrade' },
    { id: 114, title: 'Pharmacy & First Aid', amount: '620.00', categoryId: 6, daysAgo: 96, notes: 'Basic supplies' },
    { id: 115, title: 'Electricity Bill (Prev Month)', amount: '2190.00', categoryId: 4, daysAgo: 99, notes: null },
    { id: 116, title: 'Restaurant Dinner', amount: '1480.00', categoryId: 1, daysAgo: 128, notes: 'Family celebration' },
  ];

  const catMap = new Map(DEMO_CATEGORIES.map((c) => [c.id, c]));
  const nowIso = new Date().toISOString();

  return raw.map((item) => {
    const cat = catMap.get(item.categoryId)!;
    return {
      id: item.id,
      title: item.title,
      amount: item.amount,
      categoryId: cat.id,
      categoryName: cat.name,
      categoryColorToken: cat.colorToken,
      expenseDate: isoDateDaysAgo(item.daysAgo),
      notes: item.notes,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  });
}

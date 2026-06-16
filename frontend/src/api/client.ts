const isAndroidEmulator =
  window.location.origin.includes("capacitor") ||
  window.location.origin.includes("file://") ||
  (window.location.hostname === "localhost" && (!window.location.port || window.location.port === ""));

const API_BASE = isAndroidEmulator
  ? "http://localhost:9320"
  : (import.meta.env.VITE_BACKEND_URL as string | undefined)?.replace(/\/$/, "") ??
    new URL(".", window.location.href).toString().replace(/\/$/, "");

type NumberLike = number | string | null;

function toNumber(value: NumberLike): number | null {
  if (value == null) return null;
  const numeric = typeof value === "number" ? value : Number(value);
  return Number.isFinite(numeric) ? numeric : null;
}

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  return response.json() as Promise<T>;
}

export type Report = {
  period: { start: string | null; end: string | null };
  totals: {
    income: number | null;
    expense: number | null;
    opening_balance: number | null;
    closing_balance: number | null;
  };
  categories: Array<{
    category_id: string;
    name: string;
    amount: number;
    transactions_count: number;
  }>;
  uncategorized_count: number;
};

export type Transaction = {
  id: string;
  operation_datetime: string;
  direction: "income" | "expense";
  amount: number;
  merchant_raw: string | null;
  merchant_normalized: string | null;
  description: string;
  category_id: string | null;
  confidence: number | null;
};

export type Category = {
  id: string;
  name: string;
  type: "income" | "expense" | "transfer";
  parent_id: string | null;
};

type RawReport = {
  period: { start: string | null; end: string | null };
  totals: {
    income: NumberLike;
    expense: NumberLike;
    opening_balance: NumberLike;
    closing_balance: NumberLike;
  };
  categories: Array<{
    category_id: string;
    name: string;
    amount: NumberLike;
    transactions_count: number;
  }>;
  uncategorized_count: number;
};

type RawTransaction = Omit<Transaction, "amount" | "confidence"> & {
  amount: NumberLike;
  confidence: NumberLike;
};

export async function fetchReport(uploadId: string): Promise<Report> {
  const raw = await getJson<RawReport>(`${API_BASE}/api/v1/reports/${uploadId}`);
  return {
    period: raw.period,
    totals: {
      income: toNumber(raw.totals.income),
      expense: toNumber(raw.totals.expense),
      opening_balance: toNumber(raw.totals.opening_balance),
      closing_balance: toNumber(raw.totals.closing_balance),
    },
    categories: raw.categories.map((item) => ({
      ...item,
      amount: toNumber(item.amount) ?? 0,
    })),
    uncategorized_count: raw.uncategorized_count,
  };
}

export async function fetchTransactions(uploadId: string, onlyUncategorized = false): Promise<Transaction[]> {
  const url = new URL(`${API_BASE}/api/v1/uploads/${uploadId}/transactions`);
  if (onlyUncategorized) {
    url.searchParams.set("only_uncategorized", "true");
  }
  const raw = await getJson<RawTransaction[]>(url.toString());
  return raw.map((item) => ({
    ...item,
    amount: toNumber(item.amount) ?? 0,
    confidence: toNumber(item.confidence),
  }));
}

export function fetchCategories(): Promise<Category[]> {
  return getJson(`${API_BASE}/api/v1/categories`);
}

export async function updateTransactionCategory(
  transactionId: string,
  categoryId: string,
  createRule: boolean,
): Promise<void> {
  const response = await fetch(`${API_BASE}/api/v1/transactions/${transactionId}/category`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ category_id: categoryId, create_rule: createRule }),
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
}

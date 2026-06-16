import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  ChevronRight,
  Copy,
  Home,
  Layers,
  ListChecks,
  Search,
  Sparkles,
  Wallet,
  X,
} from "lucide-react";

import {
  Category,
  fetchCategories,
  fetchReport,
  fetchTransactions,
  Report,
  Transaction,
  updateTransactionCategory,
} from "./api/client";
import "./styles.css";

type ScreenTab = "overview" | "transactions" | "categorize" | "categories";
type FilterTab = "all" | "expenses" | "income" | "uncategorized";

const DEMO_UPLOAD_ID = "b04d55f6-f671-4453-899e-9b6fff99e8a2";

function formatMoney(value: number | null | undefined, signed = false) {
  if (value == null) return "—";
  const abs = Math.abs(value).toLocaleString("ru-RU", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (!signed) return `${abs} ₽`;
  return `${value < 0 ? "−" : "+"}${abs} ₽`;
}

function formatCompactMoney(value: number | null | undefined) {
  if (value == null) return "—";
  return `${Math.round(value).toLocaleString("ru-RU")} ₽`;
}

function formatDate(value: string) {
  const date = new Date(value);
  return date.toLocaleString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatPeriodDate(value: string | null) {
  if (!value) return "—";
  const [year, month, day] = value.split("-");
  return `${day}.${month}`;
}

function getTransactionTitle(transaction: Transaction) {
  return transaction.merchant_normalized ?? transaction.merchant_raw ?? "Без названия";
}

function getCategoryName(categoryMap: Record<string, string>, transaction: Transaction) {
  if (!transaction.category_id) return "Нераспределённое";
  return categoryMap[transaction.category_id] ?? "Нераспределённое";
}

function isUncategorizedTransaction(categoryMap: Record<string, string>, transaction: Transaction) {
  return getCategoryName(categoryMap, transaction) === "Нераспределённое";
}

function normalizeQuickCategoryName(name: string) {
  const aliases: Record<string, string> = {
    "Кафе и рестораны": "Кафе",
    "API / AI-сервисы": "AI / API",
    "Общественный транспорт": "Транспорт",
  };
  return aliases[name] ?? name;
}

function TransactionModal(props: {
  transaction: Transaction | null;
  categoryMap: Record<string, string>;
  options: Category[];
  saving: boolean;
  onClose: () => void;
  onSave: (transactionId: string, categoryId: string, createRule: boolean) => Promise<void>;
}) {
  const { transaction, categoryMap, options, saving, onClose, onSave } = props;
  const [selectedCategoryId, setSelectedCategoryId] = useState("");
  const [createRule, setCreateRule] = useState(true);

  useEffect(() => {
    setSelectedCategoryId(transaction?.category_id ?? "");
    setCreateRule(true);
  }, [transaction]);

  if (!transaction) return null;

  const currentCategory = getCategoryName(categoryMap, transaction);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/45 px-4 py-6 backdrop-blur-sm" onClick={onClose}>
      <motion.div
        initial={false}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 24 }}
        className="mx-auto flex h-full w-full max-w-xl items-end md:items-center"
      >
        <div
          className="w-full max-h-[90vh] flex flex-col rounded-[32px] border border-white/70 bg-white p-5 shadow-[0_30px_80px_rgba(15,23,42,0.18)]"
          onClick={(event) => event.stopPropagation()}
        >
          <div className="mb-4 flex items-start justify-between gap-4 shrink-0">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-400">Операция</div>
              <h3 className="mt-2 text-2xl font-black tracking-tight text-slate-950">{getTransactionTitle(transaction)}</h3>
              <div className="mt-1 text-sm text-slate-500">{formatDate(transaction.operation_datetime)}</div>
            </div>
            <button
              className="rounded-2xl border border-slate-200 p-2 text-slate-500 transition hover:bg-slate-50 hover:text-slate-800"
              onClick={onClose}
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="overflow-y-auto pr-2 -mr-2">
            <div className="rounded-[24px] border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-400">Сумма</div>
                  <div className={`mt-1 text-2xl font-black select-none pointer-events-none ${transaction.direction === "income" ? "text-emerald-600" : "text-slate-950"}`}>
                    {formatMoney(transaction.direction === "expense" ? -transaction.amount : transaction.amount, true)}
                  </div>
                </div>
                <div className="rounded-full bg-white px-3 py-1 text-xs font-bold text-slate-600 shadow-sm select-none pointer-events-none">
                  {currentCategory}
                </div>
              </div>
              <div className="mt-4 text-sm leading-6 text-slate-600">{transaction.description}</div>
            </div>

            <div className="mt-5">
              <div className="mb-3 text-sm font-bold text-slate-900">Выберите категорию</div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {options.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => setSelectedCategoryId(item.id)}
                    className={`rounded-2xl border px-2 py-2 sm:px-3 sm:py-3 text-left text-sm font-semibold transition ${
                      selectedCategoryId === item.id
                        ? "border-[#6750A4] bg-[#EADDFF] text-[#4F378B]"
                        : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    <span className="line-clamp-2">{item.name}</span>
                  </button>
                ))}
              </div>
            </div>

            <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
              <input
                type="checkbox"
                className="mt-1 h-4 w-4 rounded border-slate-300 text-[#6750A4] focus:ring-[#6750A4]"
                checked={createRule}
                onChange={(event) => setCreateRule(event.target.checked)}
              />
              <span className="text-sm text-slate-700">
                Сохранить правило для похожих операций
                <span className="mt-1 block text-xs text-slate-500">merchant_normalized → category_id</span>
              </span>
            </label>
          </div>

          <div className="shrink-0 mt-5">
            <button
              disabled={!selectedCategoryId || saving}
              className="w-full rounded-[20px] bg-[#6750A4] px-4 py-4 text-sm font-black text-white shadow-[0_12px_30px_rgba(103,80,164,0.35)] transition hover:bg-[#5B4497] disabled:cursor-not-allowed disabled:opacity-60"
              onClick={() => void onSave(transaction.id, selectedCategoryId, createRule)}
            >
              {saving ? "Сохраняю..." : "Сохранить изменения"}
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

export default function App() {
  const uploadId = new URLSearchParams(window.location.search).get("upload_id");
  const [screenTab, setScreenTab] = useState<ScreenTab>("overview");
  const [filterTab, setFilterTab] = useState<FilterTab>("all");
  const [query, setQuery] = useState("");

  const handleCategoryClick = (categoryName: string) => {
    setScreenTab("transactions");
    setFilterTab("all");
    setQuery(categoryName);
  };
  const [report, setReport] = useState<Report | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedTransaction, setSelectedTransaction] = useState<Transaction | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copyState, setCopyState] = useState<"idle" | "done">("idle");

  const categoryMap = useMemo(
    () => Object.fromEntries(categories.map((item) => [item.id, item.name])),
    [categories],
  );

  const leafCategories = useMemo(() => {
    const parentIds = new Set(categories.map((item) => item.parent_id).filter(Boolean));
    return categories.filter((item) => !parentIds.has(item.id) || item.name === "Нераспределённое");
  }, [categories]);

  const expenseCategoryOptions = useMemo(
    () =>
      leafCategories.filter(
        (item) => item.type === "expense" || item.name === "Нераспределённое",
      ),
    [leafCategories],
  );

  const incomeCategoryOptions = useMemo(
    () =>
      leafCategories.filter(
        (item) => item.type === "income" || item.name === "Нераспределённое",
      ),
    [leafCategories],
  );

  useEffect(() => {
    if (!uploadId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    Promise.all([fetchReport(uploadId), fetchTransactions(uploadId), fetchCategories()])
      .then(([reportData, transactionsData, categoriesData]) => {
        setReport(reportData);
        setTransactions(transactionsData);
        setCategories(categoriesData);
      })
      .catch((reason: Error) => {
        setError(reason.message);
      })
      .finally(() => setLoading(false));
  }, [uploadId]);

  const uncategorizedTransactions = useMemo(
    () => transactions.filter((item) => isUncategorizedTransaction(categoryMap, item)),
    [transactions, categoryMap],
  );

  const activeUncategorizedTransaction = uncategorizedTransactions[0] ?? null;

  const quickCategoryOptions = useMemo(() => {
    const preferredNames = [
      "Продукты",
      "Кафе и рестораны",
      "Такси",
      "Каршеринг",
      "Бизнес",
      "Связь",
      "Здоровье",
      "Переводы людям",
    ];
    return preferredNames
      .map((name) => expenseCategoryOptions.find((item) => item.name === name))
      .filter((item): item is Category => Boolean(item));
  }, [expenseCategoryOptions]);

  const filteredTransactions = useMemo(() => {
    const q = query.trim().toLowerCase();
    return transactions.filter((item) => {
      const matchesFilter =
        filterTab === "all" ||
        (filterTab === "expenses" && item.direction === "expense") ||
        (filterTab === "income" && item.direction === "income") ||
        (filterTab === "uncategorized" && isUncategorizedTransaction(categoryMap, item));

      if (!matchesFilter) return false;
      if (!q) return true;

      return [
        getTransactionTitle(item),
        item.merchant_raw,
        item.description,
        getCategoryName(categoryMap, item),
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(q));
    });
  }, [transactions, filterTab, query, categoryMap]);

  async function refreshData() {
    if (!uploadId) return;
    const [nextReport, nextTransactions] = await Promise.all([
      fetchReport(uploadId),
      fetchTransactions(uploadId),
    ]);
    setReport(nextReport);
    setTransactions(nextTransactions);
  }

  async function handleSaveCategory(transactionId: string, categoryId: string, createRule: boolean) {
    setSaving(true);
    try {
      await updateTransactionCategory(transactionId, categoryId, createRule);
      await refreshData();
      setSelectedTransaction(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Не удалось обновить категорию");
    } finally {
      setSaving(false);
    }
  }

  async function handleQuickCategorize(categoryId: string) {
    if (!activeUncategorizedTransaction) return;
    await handleSaveCategory(activeUncategorizedTransaction.id, categoryId, true);
  }

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
    } catch (err) {
      const textArea = document.createElement("textarea");
      textArea.value = window.location.href;
      textArea.style.position = "fixed";
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();
      try {
        document.execCommand("copy");
      } catch (e) {}
      document.body.removeChild(textArea);
    }
    setCopyState("done");
    window.setTimeout(() => setCopyState("idle"), 1500);
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,rgba(234,221,255,0.7),transparent_32%),linear-gradient(180deg,#f4f7fa_0%,#eef3f8_100%)] px-4 py-10">
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-md rounded-[36px] border border-white/70 bg-white/80 p-8 text-center shadow-[0_24px_80px_rgba(15,23,42,0.08)] backdrop-blur">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-[22px] bg-[#EADDFF] text-[#6750A4]">
              <Sparkles className="h-8 w-8 animate-pulse" />
            </div>
            <h1 className="mt-5 text-3xl font-black tracking-tight text-slate-950">DAOOS FinScan</h1>
            <p className="mt-2 text-sm text-slate-500">Собираю категории, операции и сводку по выписке.</p>
          </div>
        </div>
      </div>
    );
  }

  if (!uploadId) {
    return (
      <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,rgba(234,221,255,0.75),transparent_32%),radial-gradient(circle_at_bottom_right,rgba(255,216,228,0.6),transparent_30%),linear-gradient(180deg,#f4f7fa_0%,#eef3f8_100%)] px-4 py-6 md:px-8 md:py-10">
        <div className="mx-auto grid min-h-[calc(100vh-3rem)] max-w-6xl items-center gap-8 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="max-w-2xl">
            <div className="inline-flex rounded-full border border-[#6750A4]/15 bg-[#EADDFF]/60 px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.24em] text-[#6750A4]">
              PDF → категории → Telegram
            </div>
            <h1 className="mt-5 text-5xl font-black tracking-tight text-slate-950 md:text-6xl">
              Разбор банковской выписки без бухгалтерской боли
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-8 text-slate-600">
              Загрузите PDF в <span className="font-bold text-slate-900">@DaoosFinScanBot</span>, получите ссылку на отчёт и быстро разнесите непонятные операции по статьям бюджета.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <a
                href={`?upload_id=${DEMO_UPLOAD_ID}`}
                className="rounded-[22px] bg-[#6750A4] px-6 py-4 text-center text-sm font-black text-white shadow-[0_16px_40px_rgba(103,80,164,0.32)] transition hover:bg-[#5B4497]"
              >
                Открыть демо-разбор
              </a>
              <a
                href="https://t.me/DaoosFinScanBot"
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-[22px] border border-slate-200 bg-white px-6 py-4 text-center text-sm font-black text-slate-800 transition hover:border-slate-300 hover:bg-slate-50"
              >
                Перейти в Telegram-бота
              </a>
            </div>
          </div>

          <div className="mx-auto w-full max-w-[360px] rounded-[42px] border border-slate-200 bg-slate-900 p-3 shadow-[0_30px_120px_rgba(15,23,42,0.18)]">
            <div className="rounded-[34px] bg-[#F9FAFC] p-4">
              <div className="mb-4 flex items-center justify-between text-[11px] font-semibold text-slate-500">
                <span>DAOOS FinScan</span>
                <span>Demo UI</span>
              </div>
              <div className="rounded-[28px] bg-white p-5 shadow-[0_8px_30px_rgba(15,23,42,0.05)]">
                <div className="text-[11px] font-bold uppercase tracking-[0.22em] text-slate-400">Исходящий остаток</div>
                <div className="mt-2 text-4xl font-black tracking-tight text-slate-950">88 419 ₽</div>
                <div className="mt-2 text-sm text-slate-500">01.05–19.05.2026</div>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3">
                {[
                  ["Доходы", "345 649 ₽"],
                  ["Расходы", "264 664 ₽"],
                  ["Разнести", "29 шт."],
                  ["Категорий", "14"],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-[24px] border border-slate-200 bg-white p-4">
                    <div className="text-xs text-slate-500">{label}</div>
                    <div className="mt-2 text-lg font-black text-slate-950">{value}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error || !report) {
    return (
      <div className="min-h-screen bg-[linear-gradient(180deg,#f4f7fa_0%,#eef3f8_100%)] px-4 py-10">
        <div className="mx-auto max-w-xl rounded-[32px] border border-rose-200 bg-white p-8 text-center shadow-[0_24px_80px_rgba(15,23,42,0.08)]">
          <AlertTriangle className="mx-auto h-10 w-10 text-rose-500" />
          <h1 className="mt-4 text-2xl font-black text-slate-950">Не удалось открыть отчёт</h1>
          <p className="mt-2 text-sm text-slate-500">{error ?? "Неизвестная ошибка"}</p>
        </div>
      </div>
    );
  }

  const totalExpenses = report.totals.expense ?? 0;

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,rgba(234,221,255,0.72),transparent_28%),radial-gradient(circle_at_bottom_right,rgba(255,216,228,0.52),transparent_24%),linear-gradient(180deg,#f4f7fa_0%,#eef3f8_100%)] text-[#1D1B20]">
      <div className="mx-auto flex min-h-screen max-w-7xl flex-col px-4 py-4 md:px-6 lg:px-8">
        <header className="mb-5 rounded-[30px] border border-white/70 bg-white/80 px-5 py-4 shadow-[0_12px_40px_rgba(15,23,42,0.05)] backdrop-blur">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-[18px] bg-[#EADDFF] text-[#6750A4]">
                  <Wallet className="h-6 w-6" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-slate-500">DAOOS FinScan</div>
                  <h1 className="text-2xl font-black tracking-tight text-slate-950">Мой бюджет</h1>
                </div>
              </div>
              <div className="mt-3 inline-flex rounded-full border border-[#6750A4]/15 bg-[#EADDFF]/55 px-3 py-1 text-xs font-bold text-[#6750A4]">
                Период: {formatPeriodDate(report.period.start)}–{formatPeriodDate(report.period.end)}
              </div>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <button
                onClick={() => void handleCopyLink()}
                className="inline-flex items-center justify-center gap-2 rounded-[18px] border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
              >
                <Copy className="h-4 w-4" />
                {copyState === "done" ? "Ссылка скопирована" : "Скопировать ссылку"}
              </button>
              <a
                href="https://t.me/DaoosFinScanBot"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-[18px] bg-[#6750A4] px-4 py-3 text-sm font-black text-white shadow-[0_12px_30px_rgba(103,80,164,0.28)] transition hover:bg-[#5B4497]"
              >
                <Sparkles className="h-4 w-4" />
                Загрузить ещё выписку
              </a>
            </div>
          </div>
        </header>

        <div className="grid flex-1 gap-6 lg:grid-cols-[360px_minmax(0,1fr)_340px]">
          <section className="lg:sticky lg:top-8 lg:h-[calc(100vh-4rem)]">
            <div className="mx-auto flex h-full w-full max-w-[360px] flex-col overflow-hidden rounded-[42px] border border-slate-200 bg-slate-900 p-3 shadow-[0_30px_120px_rgba(15,23,42,0.18)]">
              <div className="mb-1 flex items-center justify-between px-4 pt-1 text-[11px] font-semibold text-slate-300">
                <span>12:00</span>
                <span>LTE 85%</span>
              </div>
              <div className="flex h-full flex-col overflow-hidden rounded-[34px] bg-[#F9FAFC]">
                <div className="flex-1 overflow-y-auto p-4">
                  {screenTab === "overview" && (
                    <motion.div initial={false} animate={{ opacity: 1, y: 0 }} className="space-y-4">
                      <div>
                        <div className="text-[11px] font-semibold text-slate-500">DAOOS FinScan</div>
                        <h2 className="font-display text-[28px] font-black tracking-tight text-slate-950">Обзор расходов</h2>
                        <div className="mt-2 inline-flex rounded-full bg-[#EADDFF]/70 px-3 py-1 text-[10px] font-black uppercase tracking-[0.18em] text-[#6750A4]">
                          {formatPeriodDate(report.period.start)}–{formatPeriodDate(report.period.end)}
                        </div>
                      </div>

                      <div className="overflow-hidden rounded-[30px] border border-slate-200 bg-white p-5 shadow-[0_10px_30px_rgba(15,23,42,0.04)]">
                        <div className="text-[10px] font-black uppercase tracking-[0.22em] text-slate-400">Исходящий остаток</div>
                        <div className="mt-2 text-[34px] font-black tracking-tight text-slate-950">
                          {formatMoney(report.totals.closing_balance)}
                        </div>
                        <div className="mt-4 grid grid-cols-2 gap-3">
                          <button onClick={() => { setScreenTab("transactions"); setFilterTab("income"); setQuery(""); }} className="text-left transition hover:opacity-70">
                            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">Доходы</div>
                            <div className="mt-1 text-sm font-black text-emerald-600">{formatMoney(report.totals.income, true)}</div>
                          </button>
                          <button onClick={() => { setScreenTab("transactions"); setFilterTab("expenses"); setQuery(""); }} className="text-left transition hover:opacity-70">
                            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">Расходы</div>
                            <div className="mt-1 text-sm font-black text-[#6750A4]">
                              {formatMoney(-(report.totals.expense ?? 0), true)}
                            </div>
                          </button>
                        </div>
                      </div>

                      {report.uncategorized_count > 0 && (
                        <button
                          onClick={() => setScreenTab("categorize")}
                          className="flex w-full items-start gap-3 rounded-[24px] border border-pink-200 bg-[#FFD8E4] px-4 py-4 text-left shadow-[0_8px_18px_rgba(255,216,228,0.28)] transition hover:bg-[#FFD8E4]/90"
                        >
                          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-pink-700" />
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-black text-pink-950">{uncategorizedTransactions.length} неразмеченных операций</div>
                            <div className="mt-1 text-[11px] leading-5 text-pink-800">
                              Нажмите и быстро обучите правила для похожих списаний.
                            </div>
                          </div>
                          <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-pink-500" />
                        </button>
                      )}

                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between">
                          <h3 className="text-sm font-black text-slate-950">Куда ушли деньги</h3>
                          <span className="rounded-full bg-slate-200/70 px-2 py-1 text-[9px] font-black uppercase tracking-[0.18em] text-slate-500">
                            pdf matrix
                          </span>
                        </div>
                        {report.categories.slice(0, 10).map((item) => {
                          const share = totalExpenses > 0 ? (item.amount / totalExpenses) * 100 : 0;
                          const isUncategorized = item.name === "Нераспределённое";
                          return (
                            <button
                              key={item.category_id}
                              onClick={() => handleCategoryClick(item.name)}
                              className={`w-full text-left transition hover:scale-[0.98] rounded-[22px] border bg-white p-4 shadow-[0_4px_18px_rgba(15,23,42,0.03)] ${
                                isUncategorized ? "border-pink-200 hover:bg-pink-50" : "border-slate-100 hover:bg-slate-50"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-3">
                                <div className="min-w-0">
                                  <div className="truncate text-xs font-bold text-slate-800">{item.name}</div>
                                  <div className="mt-1 text-[10px] font-semibold text-slate-400">
                                    {item.transactions_count} операций
                                  </div>
                                </div>
                                <div className={`text-right text-sm font-black ${isUncategorized ? "text-pink-700" : "text-[#6750A4]"}`}>
                                  {formatCompactMoney(item.amount)}
                                </div>
                              </div>
                              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100">
                                <div
                                  className={`h-full rounded-full ${isUncategorized ? "bg-pink-400" : "bg-[#6750A4]"}`}
                                  style={{ width: `${Math.min(100, Math.max(4, share))}%` }}
                                />
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </motion.div>
                  )}

                  {screenTab === "transactions" && (
                    <motion.div initial={false} animate={{ opacity: 1, y: 0 }} className="space-y-3">
                      <div>
                        <h2 className="font-display text-[28px] font-black tracking-tight text-slate-950">Операции</h2>
                        <p className="text-[11px] font-semibold text-slate-400">История по выписке и поиск по мерчантам</p>
                      </div>

                      <div className="relative">
                        <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
                        <input
                          value={query}
                          onChange={(event) => setQuery(event.target.value)}
                          placeholder="Поиск по операциям"
                          className="w-full rounded-full border border-slate-200 bg-white py-3 pl-10 pr-4 text-sm outline-none transition focus:border-[#6750A4] focus:ring-2 focus:ring-[#6750A4]/15"
                        />
                      </div>

                      <div className="flex gap-2 overflow-x-auto pb-1">
                        {[
                          ["all", "Все"],
                          ["expenses", "Расходы"],
                          ["income", "Доходы"],
                          ["uncategorized", "Нераспределённые"],
                        ].map(([id, label]) => (
                          <button
                            key={id}
                            onClick={() => setFilterTab(id as FilterTab)}
                            className={`shrink-0 rounded-full px-3 py-2 text-[11px] font-black transition ${
                              filterTab === id
                                ? "bg-[#6750A4] text-white"
                                : "border border-slate-200 bg-white text-slate-500"
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>

                      <div className="space-y-2">
                        {filteredTransactions.slice(0, 40).map((item) => {
                          const uncategorized = isUncategorizedTransaction(categoryMap, item);
                          return (
                            <button
                              key={item.id}
                              onClick={() => setSelectedTransaction(item)}
                              className={`flex w-full items-center justify-between gap-3 rounded-[22px] border bg-white p-3 text-left shadow-[0_2px_10px_rgba(15,23,42,0.025)] transition ${
                                uncategorized ? "border-pink-200 hover:border-pink-300" : "border-slate-100 hover:bg-slate-50"
                              }`}
                            >
                              <div className="flex min-w-0 items-center gap-3">
                                <div
                                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-black ${
                                    uncategorized ? "bg-[#FFD8E4] text-pink-700" : "bg-[#EADDFF]/70 text-[#6750A4]"
                                  }`}
                                >
                                  {uncategorized ? "?" : getCategoryName(categoryMap, item).slice(0, 1)}
                                </div>
                                <div className="min-w-0">
                                  <div className="truncate text-sm font-black text-slate-950">{getTransactionTitle(item)}</div>
                                  <div className="mt-1 flex flex-wrap items-center gap-2">
                                    <span className="text-[10px] font-semibold text-slate-400">{formatDate(item.operation_datetime)}</span>
                                    <span
                                      className={`rounded-full px-2 py-1 text-[9px] font-black uppercase tracking-[0.12em] ${
                                        uncategorized ? "bg-pink-100 text-pink-700" : "bg-slate-100 text-slate-500"
                                      }`}
                                    >
                                      {getCategoryName(categoryMap, item)}
                                    </span>
                                  </div>
                                </div>
                              </div>
                              <div className={`shrink-0 text-right text-sm font-black ${item.direction === "income" ? "text-emerald-600" : "text-slate-950"}`}>
                                {formatMoney(item.direction === "expense" ? -item.amount : item.amount, true)}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </motion.div>
                  )}

                  {screenTab === "categorize" && (
                    <motion.div initial={false} animate={{ opacity: 1, y: 0 }} className="flex h-full flex-col gap-4">
                      <div>
                        <h2 className="font-display text-[28px] font-black tracking-tight text-slate-950">Разнести</h2>
                        <p className="text-[11px] font-semibold text-slate-400">Быстрая разметка и запоминание правил</p>
                      </div>

                      <div className="flex flex-1 flex-col justify-between gap-4">
                        <div className="flex flex-1 items-center">
                          <AnimatePresence mode="wait">
                            {activeUncategorizedTransaction ? (
                              <motion.div
                                key={activeUncategorizedTransaction.id}
                                initial={{ opacity: 0, x: 28 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: -28 }}
                                className="w-full rounded-[28px] border border-pink-200 bg-white p-5 shadow-[0_10px_28px_rgba(15,23,42,0.04)]"
                              >
                                <div className="flex items-center justify-between gap-3">
                                  <span className="rounded-full bg-[#FFD8E4] px-3 py-1 text-[10px] font-black uppercase tracking-[0.18em] text-pink-700">
                                    Нераспределено
                                  </span>
                                  <span className="text-[11px] font-semibold text-slate-400">
                                    {formatDate(activeUncategorizedTransaction.operation_datetime)}
                                  </span>
                                </div>
                                <h3 className="mt-4 text-2xl font-black tracking-tight text-slate-950">
                                  {getTransactionTitle(activeUncategorizedTransaction)}
                                </h3>
                                <div className="mt-2 text-[30px] font-black tracking-tight text-pink-700">
                                  {formatMoney(-activeUncategorizedTransaction.amount, true)}
                                </div>
                                <div className="mt-4 rounded-[18px] border border-slate-200 bg-slate-50 p-3 text-[11px] leading-5 text-slate-600">
                                  {activeUncategorizedTransaction.description}
                                </div>
                              </motion.div>
                            ) : (
                              <motion.div
                                initial={{ opacity: 0, scale: 0.95 }}
                                animate={{ opacity: 1, scale: 1 }}
                                className="w-full rounded-[28px] border border-[#6750A4]/20 bg-white p-6 text-center shadow-[0_10px_28px_rgba(15,23,42,0.04)]"
                              >
                                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#EADDFF] text-[#6750A4]">
                                  <CheckCircle2 className="h-7 w-7" />
                                </div>
                                <h3 className="mt-4 text-2xl font-black tracking-tight text-slate-950">Очередь пустая</h3>
                                <p className="mt-2 text-sm leading-6 text-slate-500">
                                  Все операции размечены. Правила уже обучены на текущей выписке.
                                </p>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>

                        {activeUncategorizedTransaction && (
                          <div className="space-y-3">
                            <div className="text-[11px] font-black uppercase tracking-[0.2em] text-slate-400">Быстрые категории</div>
                            <div className="grid grid-cols-2 gap-2">
                              {quickCategoryOptions.map((item) => (
                                <button
                                  key={item.id}
                                  disabled={saving}
                                  onClick={() => void handleQuickCategorize(item.id)}
                                  className="rounded-[18px] border border-slate-200 bg-white px-3 py-3 text-left text-xs font-black text-slate-700 transition hover:border-[#6750A4]/60 hover:bg-[#EADDFF]/25 hover:text-[#6750A4] disabled:opacity-60"
                                >
                                  {normalizeQuickCategoryName(item.name)}
                                </button>
                              ))}
                            </div>
                            <div className="rounded-[18px] border border-slate-200 bg-slate-50 px-3 py-3 text-[11px] leading-5 text-slate-500">
                              Выберите статью, и система создаст правило для похожего мерчанта автоматически.
                            </div>
                          </div>
                        )}
                      </div>
                    </motion.div>
                  )}

                  {screenTab === "categories" && (
                    <motion.div initial={false} animate={{ opacity: 1, y: 0 }} className="space-y-3">
                      <div>
                        <h2 className="font-display text-[28px] font-black tracking-tight text-slate-950">Категории</h2>
                        <p className="text-[11px] font-semibold text-slate-400">Срез по бюджету и активным правилам</p>
                      </div>
                      {report.categories.map((item) => {
                        const share = totalExpenses > 0 ? (item.amount / totalExpenses) * 100 : 0;
                        const uncategorized = item.name === "Нераспределённое";
                        return (
                          <button
                            key={item.category_id}
                            onClick={() => handleCategoryClick(item.name)}
                            className={`w-full text-left transition hover:scale-[0.98] flex items-center justify-between gap-3 rounded-[22px] border bg-white p-4 shadow-[0_2px_10px_rgba(15,23,42,0.025)] ${
                              uncategorized ? "border-pink-200 hover:bg-pink-50" : "border-slate-100 hover:bg-slate-50"
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="truncate text-sm font-black text-slate-900">{item.name}</div>
                              <div className="mt-1 text-[10px] font-semibold text-slate-400">{Math.round(share)}% от расходов</div>
                            </div>
                            <div className="text-right">
                              <div className={`text-sm font-black ${uncategorized ? "text-pink-700" : "text-[#6750A4]"}`}>
                                {formatCompactMoney(item.amount)}
                              </div>
                              <div className={`mt-1 text-[9px] font-black uppercase tracking-[0.16em] ${uncategorized ? "text-pink-500" : "text-slate-400"}`}>
                                {item.transactions_count} ops
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </motion.div>
                  )}
                </div>

                <div className="border-t border-slate-200 bg-white px-2 pb-2 pt-1">
                  <div className="grid grid-cols-4 gap-1">
                    {[
                      { id: "overview", label: "Обзор", icon: Home },
                      { id: "transactions", label: "Операции", icon: Search },
                      { id: "categorize", label: "Разнести", icon: ListChecks, badge: uncategorizedTransactions.length },
                      { id: "categories", label: "Категории", icon: Layers },
                    ].map((item) => {
                      const active = screenTab === item.id;
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.id}
                          onClick={() => setScreenTab(item.id as ScreenTab)}
                          className={`relative flex flex-col items-center justify-center rounded-[18px] py-2 text-[10px] font-black transition ${
                            active ? "text-[#6750A4]" : "text-slate-400 hover:text-slate-600"
                          }`}
                        >
                          <div className="relative">
                            <Icon className="h-5 w-5" />
                            {item.badge ? (
                              <span className="absolute -right-2 -top-1 rounded-full border border-white bg-pink-500 px-1.5 py-0.5 text-[8px] text-white">
                                {item.badge}
                              </span>
                            ) : null}
                          </div>
                          <span className="mt-1">{item.label}</span>
                          {active ? <div className="mt-1 h-1 w-8 rounded-full bg-[#6750A4]" /> : <div className="mt-1 h-1 w-8" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section className="space-y-6">
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              {[
                {
                  label: "Доходы",
                  value: formatMoney(report.totals.income),
                  tone: "bg-emerald-50 text-emerald-700",
                  icon: ArrowUpRight,
                  onClick: () => { setScreenTab("transactions"); setFilterTab("income"); setQuery(""); }
                },
                {
                  label: "Расходы",
                  value: formatMoney(report.totals.expense),
                  tone: "bg-[#EADDFF] text-[#6750A4]",
                  icon: ArrowDownLeft,
                  onClick: () => { setScreenTab("transactions"); setFilterTab("expenses"); setQuery(""); }
                },
                {
                  label: "Входящий",
                  value: formatMoney(report.totals.opening_balance),
                  tone: "bg-slate-100 text-slate-700",
                  icon: Wallet,
                  onClick: () => { setScreenTab("transactions"); setFilterTab("all"); setQuery(""); }
                },
                {
                  label: "Нераспределено",
                  value: `${uncategorizedTransactions.length} шт.`,
                  tone: "bg-pink-100 text-pink-700",
                  icon: AlertTriangle,
                  onClick: () => setScreenTab("categorize")
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button key={item.label} onClick={item.onClick} className="w-full text-left rounded-[30px] border border-white/70 bg-white/80 p-5 shadow-[0_12px_40px_rgba(15,23,42,0.05)] backdrop-blur transition hover:scale-[0.98]">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">{item.label}</div>
                        <div className="mt-3 text-2xl font-black tracking-tight text-slate-950">{item.value}</div>
                      </div>
                      <div className={`rounded-[18px] p-3 ${item.tone}`}>
                        <Icon className="h-5 w-5" />
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="rounded-[34px] border border-white/70 bg-white/80 p-6 shadow-[0_12px_40px_rgba(15,23,42,0.05)] backdrop-blur">
              <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-[0.22em] text-slate-400">Desktop Dashboard</div>
                  <h2 className="mt-2 text-3xl font-black tracking-tight text-slate-950">Расходы по категориям</h2>
                  <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
                    Для веба я перенёс тот же визуальный язык мобильной версии: мягкие карточки, фиолетовый акцент, отдельная тревожная зона для неразмеченных операций и крупная аналитика сверху.
                  </p>
                </div>
                <button
                  onClick={() => setScreenTab("categorize")}
                  className="rounded-[18px] border border-pink-200 bg-[#FFD8E4] px-4 py-3 text-sm font-black text-pink-900 transition hover:bg-[#FFD8E4]/90"
                >
                  Разнести {uncategorizedTransactions.length} операций
                </button>
              </div>

              <div className="mt-6 grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
                {report.categories.map((item) => {
                  const share = totalExpenses > 0 ? (item.amount / totalExpenses) * 100 : 0;
                  const uncategorized = item.name === "Нераспределённое";
                  return (
                    <button
                      key={item.category_id}
                      onClick={() => handleCategoryClick(item.name)}
                      className={`w-full text-left transition hover:scale-[0.98] rounded-[24px] border bg-white p-4 shadow-[0_4px_18px_rgba(15,23,42,0.03)] ${
                        uncategorized ? "border-pink-200 hover:bg-pink-50" : "border-slate-100 hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="truncate text-sm font-black text-slate-950">{item.name}</div>
                          <div className="mt-1 text-xs text-slate-500">{item.transactions_count} операций</div>
                        </div>
                        <div className={`text-right text-base font-black ${uncategorized ? "text-pink-700" : "text-[#6750A4]"}`}>
                          {formatCompactMoney(item.amount)}
                        </div>
                      </div>
                      <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full ${uncategorized ? "bg-pink-400" : "bg-[#6750A4]"}`}
                          style={{ width: `${Math.min(100, Math.max(3, share))}%` }}
                        />
                      </div>
                      <div className="mt-2 flex items-center justify-between text-[11px] font-semibold text-slate-400">
                        <span>Доля расходов</span>
                        <span>{Math.round(share)}%</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          <aside className="space-y-6">
            <div className="rounded-[34px] border border-white/70 bg-white/80 p-6 shadow-[0_12px_40px_rgba(15,23,42,0.05)] backdrop-blur">
              <div className="text-[11px] font-bold uppercase tracking-[0.22em] text-slate-400">Inbox</div>
              <h2 className="mt-2 text-2xl font-black tracking-tight text-slate-950">Нужно разнести</h2>
              <p className="mt-2 text-sm leading-6 text-slate-500">
                Быстрая очередь для ручной разметки. То же поведение потом можно перенести в Android build и Telegram Mini App.
              </p>

              {activeUncategorizedTransaction ? (
                <div className="mt-5 rounded-[26px] border border-pink-200 bg-[#FFF7FA] p-5">
                  <div className="text-[10px] font-black uppercase tracking-[0.18em] text-pink-500">Следующая операция</div>
                  <div className="mt-3 text-xl font-black tracking-tight text-slate-950">
                    {getTransactionTitle(activeUncategorizedTransaction)}
                  </div>
                  <div className="mt-2 text-2xl font-black text-pink-700">
                    {formatMoney(-activeUncategorizedTransaction.amount, true)}
                  </div>
                  <div className="mt-3 text-xs leading-5 text-slate-500">{activeUncategorizedTransaction.description}</div>
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    {quickCategoryOptions.map((item) => (
                      <button
                        key={item.id}
                        disabled={saving}
                        onClick={() => void handleQuickCategorize(item.id)}
                        className="rounded-[18px] border border-white bg-white px-3 py-3 text-left text-xs font-black text-slate-700 shadow-sm transition hover:border-[#6750A4]/50 hover:bg-[#EADDFF]/30 disabled:opacity-60"
                      >
                        {normalizeQuickCategoryName(item.name)}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="mt-5 rounded-[26px] border border-[#6750A4]/15 bg-[#EADDFF]/25 p-5 text-sm leading-6 text-slate-600">
                  Очередь пуста. Все нераспределённые операции уже размечены.
                </div>
              )}
            </div>

            <div className="rounded-[34px] border border-white/70 bg-white/80 p-6 shadow-[0_12px_40px_rgba(15,23,42,0.05)] backdrop-blur">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-[0.22em] text-slate-400">Живые операции</div>
                  <h2 className="mt-2 text-2xl font-black tracking-tight text-slate-950">Последние записи</h2>
                </div>
                <button
                  onClick={() => setScreenTab("transactions")}
                  className="rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-black text-slate-700"
                >
                  Все
                </button>
              </div>

              <div className="mt-5 space-y-3">
                {transactions.slice(0, 8).map((item) => {
                  const uncategorized = isUncategorizedTransaction(categoryMap, item);
                  return (
                    <button
                      key={item.id}
                      onClick={() => setSelectedTransaction(item)}
                      className="flex w-full items-start gap-3 rounded-[22px] border border-slate-100 bg-white p-3 text-left transition hover:bg-slate-50"
                    >
                      <div
                        className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                          item.direction === "income"
                            ? "bg-emerald-50 text-emerald-600"
                            : uncategorized
                              ? "bg-pink-100 text-pink-700"
                              : "bg-[#EADDFF]/70 text-[#6750A4]"
                        }`}
                      >
                        {item.direction === "income" ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownLeft className="h-4 w-4" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-black text-slate-950">{getTransactionTitle(item)}</div>
                        <div className="mt-1 text-[11px] font-semibold text-slate-400">{formatDate(item.operation_datetime)}</div>
                        <div className="mt-2 text-xs font-bold text-slate-500">{getCategoryName(categoryMap, item)}</div>
                      </div>
                      <div className={`shrink-0 text-sm font-black ${item.direction === "income" ? "text-emerald-600" : "text-slate-950"}`}>
                        {formatMoney(item.direction === "expense" ? -item.amount : item.amount, true)}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>
        </div>
      </div>

      <TransactionModal
        transaction={selectedTransaction}
        categoryMap={categoryMap}
        options={
          selectedTransaction?.direction === "income"
            ? incomeCategoryOptions
            : expenseCategoryOptions
        }
        saving={saving}
        onClose={() => setSelectedTransaction(null)}
        onSave={handleSaveCategory}
      />
    </div>
  );
}

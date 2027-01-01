"use client";

import nextDynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CalendarPlus,
  CheckCircle2,
  Download,
  IndianRupee,
  Plus,
  Receipt,
  RefreshCw,
  Wallet,
} from "lucide-react";
import { DataTable, type ColumnDef } from "@/components/data-table/DataTable";
import { FilterBar } from "@/components/data-table/FilterBar";
import { CurrencyDisplay, DateTimeDisplay } from "@/components/domain/DisplayFormatters";
import { KpiCard } from "@/components/domain/KpiCard";
import { StatusBadge } from "@/components/domain/StatusBadge";
import { PageHeader } from "@/components/layout/PageHeader";
import { formatMoneyFromPaise, parseMajorToPaise } from "@/lib/money/paise";
import type {
  FinanceSummaryMetrics,
  InvoiceReconciliationResult,
} from "@/features/finance/services/finance";
import {
  EXPENSE_STATUSES,
  INVOICE_STATUSES,
  type BrandDoc,
  type ExpenseDoc,
  type ExpenseStatus,
  type InvoiceDoc,
  type InvoiceStatus,
  type PaymentDoc,
} from "@/types/domain";

const ModalDialog = nextDynamic(
  () => import("@/components/ui/ModalDialog").then((m) => m.ModalDialog),
  { ssr: false },
);

const R2FileUploader = nextDynamic(
  () => import("@/features/files/components/R2FileTransfer").then((m) => m.R2FileUploader),
  { ssr: false },
);

const R2DownloadButton = nextDynamic(
  () => import("@/features/files/components/R2FileTransfer").then((m) => m.R2DownloadButton),
  { ssr: false },
);

type FinanceTab = "invoices" | "payments" | "expenses" | "reconciliation";

export function FinanceWorkspaceClient({
  summary,
  invoices,
  payments,
  expenses,
  reconciliations,
  brands,
  canCreateInvoice,
  canUpdateInvoice,
  canReadExpenses,
  canCreateExpense,
  canUpdateExpense,
}: {
  summary: FinanceSummaryMetrics;
  invoices: InvoiceDoc[];
  payments: PaymentDoc[];
  expenses: ExpenseDoc[];
  reconciliations: InvoiceReconciliationResult[];
  brands: BrandDoc[];
  canCreateInvoice: boolean;
  canUpdateInvoice: boolean;
  canReadExpenses: boolean;
  canCreateExpense: boolean;
  canUpdateExpense: boolean;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<FinanceTab>("invoices");
  const [brandFilter, setBrandFilter] = useState("");
  const [invoiceStatusFilter, setInvoiceStatusFilter] = useState<"ALL" | InvoiceStatus>("ALL");
  const [expenseStatusFilter, setExpenseStatusFilter] = useState<"ALL" | ExpenseStatus>("ALL");
  const [search, setSearch] = useState("");

  // Sync / Overdue check state
  const [syncing, setSyncing] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  // Monthly rollover modal state
  const [rolloverOpen, setRolloverOpen] = useState(false);
  const [rolloverMonth, setRolloverMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [rolloverMode, setRolloverMode] = useState<"both" | "plans" | "invoices">("both");
  const [rolloverBusy, setRolloverBusy] = useState(false);

  async function handleRunMonthlyRollover(e: FormEvent) {
    e.preventDefault();
    setRolloverBusy(true);
    setSyncNotice(null);
    setError(null);
    try {
      const res = await fetch("/api/v1/jobs/monthly-rollover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ month: rolloverMonth, mode: rolloverMode }),
      });
      const json = (await res.json()) as {
        data?: {
          month: string;
          plansCreated: number;
          plansSkipped: number;
          invoicesCreated: number;
          invoicesSkipped: number;
        };
        error?: { message?: string };
      };
      if (!res.ok || !json.data) {
        throw new Error(json.error?.message || "Monthly rollover failed.");
      }
      setRolloverOpen(false);
      setSyncNotice(
        `Monthly rollover for ${json.data.month}: ${json.data.plansCreated} plans created (${json.data.plansSkipped} skipped), ${json.data.invoicesCreated} draft invoices created (${json.data.invoicesSkipped} skipped).`,
      );
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Monthly rollover failed.");
    } finally {
      setRolloverBusy(false);
    }
  }

  // Create Invoice modal
  const [invOpen, setInvOpen] = useState(false);
  const [invBrandId, setInvBrandId] = useState(brands[0]?.id ?? "");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [billingStart, setBillingStart] = useState(new Date().toISOString().slice(0, 7) + "-01");
  const [billingEnd, setBillingEnd] = useState(new Date().toISOString().slice(0, 10));
  const [dueLocal, setDueLocal] = useState("");
  const [paymentTerms, setPaymentTerms] = useState("Net 15 Days");
  const [taxLabel, setTaxLabel] = useState("GST (18%)");
  const [lineRows, setLineRows] = useState<
    Array<{ description: string; details: string; sacCode: string; qty: string; unitInr: string }>
  >([
    {
      description: "Monthly Social Media Management Retainer",
      details: "",
      sacCode: "998361",
      qty: "1",
      unitInr: "25000",
    },
  ]);
  const [taxInr, setTaxInr] = useState("0");
  const [invoiceFileId, setInvoiceFileId] = useState("");
  const [invNotes, setInvNotes] = useState("");

  // Create Expense modal
  const [expOpen, setExpOpen] = useState(false);
  const [expenseCode, setExpenseCode] = useState("");
  const [expCategory, setExpCategory] = useState("FREELANCE_TALENT");
  const [vendorOrPayee, setVendorOrPayee] = useState("");
  const [expDesc, setExpDesc] = useState("");
  const [expBrandId, setExpBrandId] = useState("");
  const [expAmountInr, setExpAmountInr] = useState("");
  const [expMethod, setExpMethod] = useState("UPI");
  const [expStatus, setExpStatus] = useState<ExpenseStatus>("PAID");
  const [incurredLocal, setIncurredLocal] = useState(
    new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 16),
  );
  const [receiptFileId, setReceiptFileId] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Local lists for instant UI updates on delete/mutate without waiting for refresh
  const [invoiceList, setInvoiceList] = useState<InvoiceDoc[]>(invoices);
  const [paymentList, setPaymentList] = useState<PaymentDoc[]>(payments);
  const [expenseList, setExpenseList] = useState<ExpenseDoc[]>(expenses);
  const [reconciliationList, setReconciliationList] =
    useState<InvoiceReconciliationResult[]>(reconciliations);

  useEffect(() => {
    setInvoiceList(invoices);
  }, [invoices]);
  useEffect(() => {
    setPaymentList(payments);
  }, [payments]);
  useEffect(() => {
    setExpenseList(expenses);
  }, [expenses]);
  useEffect(() => {
    setReconciliationList(reconciliations);
  }, [reconciliations]);

  const liveSummary = useMemo(() => {
    let invoicedValuePaise = 0;
    let collectedCashPaise = 0;
    let outstandingReceivablesPaise = 0;
    let overdueReceivablesPaise = 0;
    let overdueInvoiceCount = 0;
    for (const inv of invoiceList) {
      if (inv.status === "CANCELLED") continue;
      invoicedValuePaise += inv.totalPaise;
      collectedCashPaise += inv.paidPaise;
      outstandingReceivablesPaise += inv.outstandingPaise;
      if (inv.status === "OVERDUE") {
        overdueReceivablesPaise += inv.outstandingPaise;
        overdueInvoiceCount += 1;
      }
    }
    let paidExpensesPaise = 0;
    for (const exp of expenseList) {
      if (exp.status === "PAID") paidExpensesPaise += exp.amountPaise;
    }
    return {
      ...summary,
      invoicedValuePaise,
      collectedCashPaise,
      outstandingReceivablesPaise,
      overdueReceivablesPaise,
      overdueInvoiceCount,
      paidExpensesPaise,
      netRecordedCashMovementPaise: collectedCashPaise - paidExpensesPaise,
    };
  }, [summary, invoiceList, expenseList]);

  const filteredInvoices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoiceList.filter((inv) => {
      if (brandFilter && inv.brandId !== brandFilter) return false;
      if (invoiceStatusFilter !== "ALL" && inv.status !== invoiceStatusFilter) return false;
      if (!q) return true;
      return (
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.brandName.toLowerCase().includes(q)
      );
    });
  }, [invoiceList, brandFilter, invoiceStatusFilter, search]);

  const filteredPayments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return paymentList.filter((p) => {
      if (brandFilter && p.brandId !== brandFilter) return false;
      if (!q) return true;
      return (
        p.invoiceNumber.toLowerCase().includes(q) ||
        p.brandName.toLowerCase().includes(q) ||
        p.transactionReference.toLowerCase().includes(q) ||
        p.method.toLowerCase().includes(q)
      );
    });
  }, [paymentList, brandFilter, search]);

  const filteredExpenses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return expenseList.filter((e) => {
      if (brandFilter && e.brandId !== brandFilter) return false;
      if (expenseStatusFilter !== "ALL" && e.status !== expenseStatusFilter) return false;
      if (!q) return true;
      return (
        e.expenseCode.toLowerCase().includes(q) ||
        e.vendorOrPayee.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q) ||
        e.description.toLowerCase().includes(q)
      );
    });
  }, [expenseList, brandFilter, expenseStatusFilter, search]);

  async function handleSyncOverdueAndReconcile() {
    setSyncing(true);
    setSyncNotice(null);
    setError(null);
    try {
      const res = await fetch("/api/v1/finance/summary", { method: "POST" });
      if (!res.ok) {
        const p = (await res.json()) as { error?: { message?: string } };
        setError(p.error?.message || "Failed to run reconciliation.");
        return;
      }
      const p = (await res.json()) as {
        data?: { markedOverdueCount: number; checkedInvoices: number; mismatchCount: number };
      };
      setSyncNotice(
        `Checked ${p.data?.checkedInvoices ?? 0} invoices: marked ${p.data?.markedOverdueCount ?? 0} overdue; balance mismatches: ${p.data?.mismatchCount ?? 0}.`,
      );
      router.refresh();
    } catch {
      setError("Network error syncing overdue invoices.");
    } finally {
      setSyncing(false);
    }
  }

  async function handleCreateInvoice(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const parsedLines = lineRows.map((row) => ({
        description: row.description.trim(),
        ...(row.details.trim() ? { details: row.details.trim() } : {}),
        ...(row.sacCode.trim() ? { sacCode: row.sacCode.trim() } : {}),
        quantity: Math.max(1, Math.round(Number(row.qty) || 1)),
        unitAmountPaise: parseMajorToPaise(row.unitInr),
      }));
      const taxPaise = taxInr.trim() ? parseMajorToPaise(taxInr) : 0;

      const res = await fetch("/api/v1/finance/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brandId: invBrandId,
          invoiceNumber: invoiceNumber.trim(),
          billingPeriodStart: billingStart,
          billingPeriodEnd: billingEnd,
          ...(dueLocal ? { dueAt: new Date(dueLocal).toISOString() } : {}),
          ...(paymentTerms.trim() ? { paymentTerms: paymentTerms.trim() } : {}),
          ...(taxLabel.trim() ? { taxLabel: taxLabel.trim() } : {}),
          currency: "INR",
          lineItems: parsedLines,
          taxPaise,
          ...(invoiceFileId ? { invoiceFileId } : {}),
          ...(invNotes.trim() ? { notes: invNotes.trim() } : {}),
        }),
      });
      if (!res.ok) {
        const p = (await res.json()) as { error?: { message?: string } };
        setError(p.error?.message || "Failed to create invoice draft.");
        return;
      }

      setInvOpen(false);
      setInvoiceNumber("");
      setInvoiceFileId("");
      setInvNotes("");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create invoice.");
    } finally {
      setSubmitting(false);
    }
  }

  function apply18PercentGst() {
    try {
      let subtotalPaise = 0;
      for (const row of lineRows) {
        const qty = Math.max(1, Math.round(Number(row.qty) || 1));
        subtotalPaise += qty * parseMajorToPaise(row.unitInr || "0");
      }
      const gstPaise = Math.round((subtotalPaise * 18) / 100);
      setTaxInr((gstPaise / 100).toFixed(2));
      setTaxLabel("GST (18%)");
    } catch {
      setError("Enter valid line amounts before calculating 18% GST.");
    }
  }

  async function handleCreateExpense(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const amountPaise = parseMajorToPaise(expAmountInr);
      const res = await fetch("/api/v1/finance/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          expenseCode: expenseCode.trim(),
          category: expCategory.trim(),
          vendorOrPayee: vendorOrPayee.trim(),
          description: expDesc.trim(),
          incurredAt: new Date(incurredLocal).toISOString(),
          amountPaise,
          currency: "INR",
          paymentMethod: expMethod.trim(),
          status: expStatus,
          ...(receiptFileId ? { receiptFileId } : {}),
          ...(expBrandId ? { brandId: expBrandId } : {}),
        }),
      });
      if (!res.ok) {
        const p = (await res.json()) as { error?: { message?: string } };
        setError(p.error?.message || "Failed to record expense.");
        return;
      }

      setExpOpen(false);
      setExpenseCode("");
      setVendorOrPayee("");
      setExpDesc("");
      setExpAmountInr("");
      setReceiptFileId("");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to record expense.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleMarkExpensePaid(expenseId: string) {
    setError(null);
    try {
      const res = await fetch(`/api/v1/finance/expenses/${expenseId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "PAID", paidAt: new Date().toISOString() }),
      });
      if (!res.ok) {
        const p = (await res.json()) as { error?: { message?: string } };
        setError(p.error?.message || "Failed to mark expense paid.");
        return;
      }
      setExpenseList((prev) =>
        prev.map((item) => (item.id === expenseId ? { ...item, status: "PAID" } : item)),
      );
      router.refresh();
    } catch {
      setError("Network error updating expense.");
    }
  }

  async function handleDeleteInvoice(inv: InvoiceDoc) {
    if (
      !window.confirm(
        `Delete invoice ${inv.invoiceNumber} (${inv.brandName})? This also removes its linked payment entries.`,
      )
    ) {
      return;
    }
    setError(null);
    try {
      const res = await fetch(`/api/v1/finance/invoices/${inv.id}`, { method: "DELETE" });
      if (!res.ok) {
        const json = (await res.json()) as { error?: { message?: string } };
        throw new Error(json.error?.message || "Could not delete invoice.");
      }
      setInvoiceList((prev) => prev.filter((item) => item.id !== inv.id));
      setPaymentList((prev) => prev.filter((p) => p.invoiceId !== inv.id));
      setReconciliationList((prev) => prev.filter((r) => r.invoiceId !== inv.id));
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete invoice.");
    }
  }

  async function handleDeleteExpense(exp: ExpenseDoc) {
    if (!window.confirm(`Delete bill/expense "${exp.vendorOrPayee}"? This cannot be undone.`)) {
      return;
    }
    setError(null);
    try {
      const res = await fetch(`/api/v1/finance/expenses/${exp.id}`, { method: "DELETE" });
      if (!res.ok) {
        const json = (await res.json()) as { error?: { message?: string } };
        throw new Error(json.error?.message || "Could not delete bill/expense.");
      }
      setExpenseList((prev) => prev.filter((item) => item.id !== exp.id));
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete bill/expense.");
    }
  }

  const invoiceColumns: ColumnDef<InvoiceDoc>[] = [
    {
      key: "number",
      header: "Invoice #",
      render: (inv) => (
        <div>
          <Link
            href={`/finance/invoices/${inv.id}`}
            className="font-mono text-xs font-semibold text-[var(--tcu-blue)] hover:underline"
          >
            {inv.invoiceNumber}
          </Link>
          <div className="mt-0.5 text-xs text-[var(--text-muted)]">{inv.brandName}</div>
        </div>
      ),
    },
    {
      key: "period",
      header: "Billing Period",
      render: (inv) => (
        <span className="text-xs tabular-nums">
          {inv.billingPeriodStart} → {inv.billingPeriodEnd}
        </span>
      ),
    },
    {
      key: "due",
      header: "Due Date",
      render: (inv) => <DateTimeDisplay value={inv.dueAt} />,
    },
    {
      key: "total",
      header: "Total",
      align: "right",
      render: (inv) => (
        <span className="font-semibold">
          <CurrencyDisplay amountPaise={inv.totalPaise} currency={inv.currency} />
        </span>
      ),
    },
    {
      key: "paid",
      header: "Collected",
      align: "right",
      render: (inv) => (
        <span className="text-emerald-700">
          <CurrencyDisplay amountPaise={inv.paidPaise} currency={inv.currency} />
        </span>
      ),
    },
    {
      key: "outstanding",
      header: "Balance",
      align: "right",
      render: (inv) => (
        <span className={inv.outstandingPaise > 0 ? "font-semibold text-amber-700" : ""}>
          <CurrencyDisplay amountPaise={inv.outstandingPaise} currency={inv.currency} />
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (inv) => <StatusBadge status={inv.status} />,
    },
    {
      key: "open",
      header: "Detail",
      render: (inv) => (
        <div className="flex items-center gap-1.5 whitespace-nowrap">
          <a
            href={`/api/v1/finance/invoices/${inv.id}/pdf`}
            className="shrink-0 rounded-lg border border-[var(--border-subtle)] bg-white px-2 py-1 text-xs font-medium text-[var(--tcu-blue)] hover:bg-[var(--bg-subtle)]"
          >
            PDF
          </a>
          <Link
            href={`/finance/invoices/${inv.id}`}
            className="shrink-0 rounded-lg border border-[var(--border-strong)] bg-white px-2.5 py-1 text-xs font-medium hover:bg-[var(--bg-subtle)]"
          >
            Manage
          </Link>
          {canCreateInvoice ? (
            <button
              type="button"
              onClick={() => void handleDeleteInvoice(inv)}
              className="shrink-0 rounded-lg border border-[#E6C7CA] bg-white px-2 py-1 text-xs font-medium text-[#8C2F39] transition hover:bg-[#F8ECEC]"
            >
              Delete
            </button>
          ) : null}
        </div>
      ),
    },
  ];

  const paymentColumns: ColumnDef<PaymentDoc>[] = [
    {
      key: "paidAt",
      header: "Paid At",
      render: (p) => <DateTimeDisplay value={p.paidAt} />,
    },
    {
      key: "invoice",
      header: "Invoice & Brand",
      render: (p) => (
        <div>
          <Link
            href={`/finance/invoices/${p.invoiceId}`}
            className="font-mono text-xs font-semibold text-[var(--tcu-blue)] hover:underline"
          >
            {p.invoiceNumber}
          </Link>
          <div className="text-[11px] text-[var(--text-muted)]">{p.brandName}</div>
        </div>
      ),
    },
    {
      key: "method",
      header: "Method & Ref",
      render: (p) => (
        <div className="text-xs">
          <div className="font-medium">{p.method}</div>
          <div className="font-mono text-[11px] text-[var(--text-muted)]">
            {p.transactionReference}
          </div>
        </div>
      ),
    },
    {
      key: "amount",
      header: "Amount",
      align: "right",
      render: (p) => (
        <span className={p.status === "REFUNDED" ? "font-semibold text-rose-600" : "font-semibold text-emerald-700"}>
          {p.status === "REFUNDED" ? "-" : ""}
          <CurrencyDisplay amountPaise={p.amountPaise} currency={p.currency} />
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (p) => <StatusBadge status={p.status} />,
    },
  ];

  const expenseColumns: ColumnDef<ExpenseDoc>[] = [
    {
      key: "code",
      header: "Expense",
      render: (e) => (
        <div>
          <div className="font-mono text-xs font-semibold">{e.expenseCode}</div>
          <div className="text-xs text-[var(--text-primary)]">{e.vendorOrPayee}</div>
          <div className="text-[11px] text-[var(--text-muted)]">{e.description}</div>
        </div>
      ),
    },
    {
      key: "category",
      header: "Category & Brand",
      render: (e) => (
        <div className="text-xs">
          <div className="font-medium">{e.category}</div>
          <div className="text-[11px] text-[var(--text-muted)]">
            {e.brandName ?? "Agency Overhead"}
          </div>
        </div>
      ),
    },
    {
      key: "incurredAt",
      header: "Incurred",
      render: (e) => <DateTimeDisplay value={e.incurredAt} />,
    },
    {
      key: "amount",
      header: "Amount",
      align: "right",
      render: (e) => (
        <span className="font-semibold">
          <CurrencyDisplay amountPaise={e.amountPaise} currency={e.currency} />
        </span>
      ),
    },
    {
      key: "receipt",
      header: "Receipt",
      render: (e) =>
        e.receiptFileId ? (
          <R2DownloadButton fileId={e.receiptFileId} label="Receipt" />
        ) : (
          <span className="text-xs text-[var(--text-muted)]">—</span>
        ),
    },
    {
      key: "status",
      header: "Status",
      render: (e) => <StatusBadge status={e.status} />,
    },
    {
      key: "action",
      header: "Action",
      render: (e) => (
        <div className="flex items-center gap-1.5 whitespace-nowrap">
          {canUpdateExpense && (e.status === "PENDING" || e.status === "PLANNED") ? (
            <button
              type="button"
              onClick={() => void handleMarkExpensePaid(e.id)}
              className="shrink-0 rounded bg-[#2E6F5E] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#24594B]"
            >
              Mark Paid
            </button>
          ) : (
            <span className="text-xs text-[var(--text-muted)]">
              {e.paidByName ?? "—"}
            </span>
          )}
          {canCreateExpense ? (
            <button
              type="button"
              onClick={() => void handleDeleteExpense(e)}
              className="shrink-0 rounded-lg border border-[#E6C7CA] bg-white px-2 py-1 text-[11px] font-medium text-[#8C2F39] transition hover:bg-[#F8ECEC]"
            >
              Delete
            </button>
          ) : null}
        </div>
      ),
    },
  ];

  const reconciliationColumns: ColumnDef<InvoiceReconciliationResult>[] = [
    {
      key: "inv",
      header: "Invoice #",
      render: (r) => (
        <Link
          href={`/finance/invoices/${r.invoiceId}`}
          className="font-mono text-xs font-semibold text-[var(--tcu-blue)] hover:underline"
        >
          {r.invoiceNumber}
        </Link>
      ),
    },
    {
      key: "storedPaid",
      header: "Invoice Paid",
      align: "right",
      render: (r) => <CurrencyDisplay amountPaise={r.storedPaidPaise} />,
    },
    {
      key: "computedPaid",
      header: "Ledger Sum",
      align: "right",
      render: (r) => <CurrencyDisplay amountPaise={r.computedPaidPaise} />,
    },
    {
      key: "outstanding",
      header: "Outstanding",
      align: "right",
      render: (r) => <CurrencyDisplay amountPaise={r.computedOutstandingPaise} />,
    },
    {
      key: "balanced",
      header: "Audit Check",
      render: (r) => (
        <span
          className={`rounded px-2 py-0.5 text-xs font-semibold ${
            r.isBalanced ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"
          }`}
        >
          {r.isBalanced ? "BALANCED" : "MISMATCH"}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Finance & Billing"
        description="Integer-paise client invoicing, retry-safe idempotent partial payments, and isolated internal expense tracking."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canUpdateInvoice ? (
              <button
                type="button"
                disabled={syncing}
                onClick={() => void handleSyncOverdueAndReconcile()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-white px-3 py-2 text-xs font-medium hover:bg-[var(--bg-subtle)] disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} />
                Sync Overdue & Audit
              </button>
            ) : null}
            {canCreateExpense ? (
              <button
                type="button"
                onClick={() => setExpOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-white px-3 py-2 text-xs font-medium hover:bg-[var(--bg-subtle)]"
              >
                <Receipt className="h-3.5 w-3.5 text-[var(--tcu-blue)]" />
                Record Expense
              </button>
            ) : null}
            {canCreateInvoice ? (
              <button
                type="button"
                onClick={() => setRolloverOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2 text-xs font-medium hover:bg-[var(--bg-subtle)]"
              >
                <CalendarPlus className="h-3.5 w-3.5 text-[var(--tcu-blue)]" />
                Monthly Rollover
              </button>
            ) : null}
            {canCreateInvoice ? (
              <button
                type="button"
                onClick={() => setInvOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--tcu-blue)] px-3.5 py-2 text-xs font-medium text-white hover:opacity-95"
              >
                <Plus className="h-3.5 w-3.5" />
                New Invoice
              </button>
            ) : null}
          </div>
        }
      />

      {error ? (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-800">
          {error}
        </div>
      ) : null}

      {syncNotice ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          {syncNotice}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <KpiCard
          label="Invoiced Value"
          value={formatMoneyFromPaise(liveSummary.invoicedValuePaise, liveSummary.currency)}
          icon={<IndianRupee className="h-4 w-4" />}
          accent="blue"
        />
        <KpiCard
          label="Collected Cash"
          value={formatMoneyFromPaise(liveSummary.collectedCashPaise, liveSummary.currency)}
          icon={<CheckCircle2 className="h-4 w-4" />}
          accent="green"
        />
        <KpiCard
          label="Outstanding"
          value={formatMoneyFromPaise(liveSummary.outstandingReceivablesPaise, liveSummary.currency)}
          icon={<Wallet className="h-4 w-4" />}
        />
        <KpiCard
          label="Overdue"
          value={formatMoneyFromPaise(liveSummary.overdueReceivablesPaise, liveSummary.currency)}
          hint={`${liveSummary.overdueInvoiceCount} overdue invoice(s)`}
          icon={<AlertTriangle className="h-4 w-4" />}
        />
        {canReadExpenses ? (
          <>
            <KpiCard
              label="Paid Expenses"
              value={formatMoneyFromPaise(liveSummary.paidExpensesPaise, liveSummary.currency)}
              icon={<Receipt className="h-4 w-4" />}
            />
            <KpiCard
              label="Net Cash Movement"
              value={formatMoneyFromPaise(liveSummary.netRecordedCashMovementPaise, liveSummary.currency)}
              hint="Collected - Paid Expenses (non-statutory)"
              icon={<IndianRupee className="h-4 w-4" />}
            />
          </>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: "invoices", label: `Invoices (${invoiceList.length})` },
              { id: "payments", label: `Payments (${paymentList.length})` },
              ...(canReadExpenses
                ? [{ id: "expenses" as const, label: `Internal Expenses (${expenseList.length})` }]
                : []),
              { id: "reconciliation", label: "Balance Audit" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                tab === item.id
                  ? "bg-[var(--tcu-navy)] text-white"
                  : "border border-[var(--border-subtle)] bg-white text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/api/v1/finance/reports/export?type=receivables"
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-1.5 text-xs font-medium hover:bg-[var(--bg-subtle)]"
          >
            <Download className="h-3.5 w-3.5" />
            Receivables CSV
          </a>
          {canReadExpenses ? (
            <a
              href="/api/v1/finance/reports/export?type=expenses"
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-1.5 text-xs font-medium hover:bg-[var(--bg-subtle)]"
            >
              <Download className="h-3.5 w-3.5" />
              Expenses CSV
            </a>
          ) : null}
        </div>
      </div>

      <FilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search invoice #, brand, vendor, or transaction reference..."
      >
        <select
          value={brandFilter}
          onChange={(e) => setBrandFilter(e.target.value)}
          className="rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-2 text-xs"
        >
          <option value="">All Brands</option>
          {brands.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>

        {tab === "invoices" ? (
          <select
            value={invoiceStatusFilter}
            onChange={(e) => setInvoiceStatusFilter(e.target.value as "ALL" | InvoiceStatus)}
            className="rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-2 text-xs"
          >
            <option value="ALL">All Statuses</option>
            {INVOICE_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s.replaceAll("_", " ")}
              </option>
            ))}
          </select>
        ) : null}

        {tab === "expenses" ? (
          <select
            value={expenseStatusFilter}
            onChange={(e) => setExpenseStatusFilter(e.target.value as "ALL" | ExpenseStatus)}
            className="rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-2 text-xs"
          >
            <option value="ALL">All Statuses</option>
            {EXPENSE_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        ) : null}
      </FilterBar>

      {tab === "invoices" ? (
        <DataTable
          rows={filteredInvoices}
          columns={invoiceColumns}
          rowKey={(r) => r.id}
          emptyTitle="No invoices match"
          emptyDescription="Create an invoice draft to start tracking retainers and partial payments."
        />
      ) : null}

      {tab === "payments" ? (
        <DataTable
          rows={filteredPayments}
          columns={paymentColumns}
          rowKey={(r) => r.id}
          emptyTitle="No payments recorded"
          emptyDescription="Payments logged against issued invoices appear chronologically here."
        />
      ) : null}

      {tab === "expenses" && canReadExpenses ? (
        <DataTable
          rows={filteredExpenses}
          columns={expenseColumns}
          rowKey={(r) => r.id}
          emptyTitle="No internal expenses recorded"
          emptyDescription="Record internal agency costs or brand-attributed vendor expenses."
        />
      ) : null}

      {tab === "reconciliation" ? (
        <DataTable
          rows={reconciliationList}
          columns={reconciliationColumns}
          rowKey={(r) => r.invoiceId}
          emptyTitle="No invoices to reconcile"
          emptyDescription="Invoice balance consistency checks appear here."
        />
      ) : null}

      {invOpen ? (
        <ModalDialog
          open
          onClose={() => setInvOpen(false)}
          title="Create Invoice Draft"
          description="Server calculates line totals, tax, and outstanding paise from exact minor units."
        >
          <form onSubmit={handleCreateInvoice} className="space-y-3.5">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium">Brand *</label>
                <select
                  required
                  value={invBrandId}
                  onChange={(e) => setInvBrandId(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
                >
                  {brands.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Invoice Number *</label>
                <input
                  required
                  value={invoiceNumber}
                  onChange={(e) => setInvoiceNumber(e.target.value)}
                  placeholder="TCU-2026-001"
                  className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 font-mono text-xs"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Period Start *</label>
                <input
                  type="date"
                  required
                  value={billingStart}
                  onChange={(e) => setBillingStart(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Period End *</label>
                <input
                  type="date"
                  required
                  value={billingEnd}
                  onChange={(e) => setBillingEnd(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Due Date</label>
                <input
                  type="datetime-local"
                  value={dueLocal}
                  onChange={(e) => setDueLocal(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  Line Items &amp; SAC Codes
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setLineRows((prev) => [
                      ...prev,
                      {
                        description: "",
                        details: "",
                        sacCode: "998361",
                        qty: "1",
                        unitInr: "0",
                      },
                    ])
                  }
                  className="text-xs font-semibold text-[var(--tcu-blue)] hover:underline"
                >
                  + Add Line Item
                </button>
              </div>
              {lineRows.map((row, idx) => (
                <div
                  key={idx}
                  className="space-y-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5"
                >
                  <div className="grid gap-2 sm:grid-cols-6">
                    <div className="sm:col-span-3">
                      <input
                        required
                        value={row.description}
                        onChange={(e) =>
                          setLineRows((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, description: e.target.value } : r)),
                          )
                        }
                        placeholder="Service description"
                        className="w-full rounded-lg border border-[var(--border-strong)] bg-white px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <input
                        value={row.sacCode}
                        onChange={(e) =>
                          setLineRows((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, sacCode: e.target.value } : r)),
                          )
                        }
                        placeholder="SAC 998361"
                        className="w-full rounded-lg border border-[var(--border-strong)] bg-white px-2.5 py-1.5 font-mono text-xs"
                      />
                    </div>
                    <div>
                      <input
                        type="number"
                        min={1}
                        required
                        value={row.qty}
                        onChange={(e) =>
                          setLineRows((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, qty: e.target.value } : r)),
                          )
                        }
                        placeholder="Qty"
                        className="w-full rounded-lg border border-[var(--border-strong)] bg-white px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <input
                        required
                        value={row.unitInr}
                        onChange={(e) =>
                          setLineRows((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, unitInr: e.target.value } : r)),
                          )
                        }
                        placeholder="Rate INR"
                        className="w-full rounded-lg border border-[var(--border-strong)] bg-white px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      value={row.details}
                      onChange={(e) =>
                        setLineRows((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, details: e.target.value } : r)),
                        )
                      }
                      placeholder="Deliverable breakdown subtitle (e.g. 8 Reels, 4 Carousels...)"
                      className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-1 text-[11px]"
                    />
                    {lineRows.length > 1 ? (
                      <button
                        type="button"
                        onClick={() => setLineRows((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-[11px] font-medium text-rose-600 hover:underline"
                      >
                        Remove
                      </button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-xs font-medium">Tax / GST (INR)</label>
                  <button
                    type="button"
                    onClick={apply18PercentGst}
                    className="text-[11px] font-semibold text-[var(--tcu-blue)] hover:underline"
                  >
                    Calc 18%
                  </button>
                </div>
                <input
                  value={taxInr}
                  onChange={(e) => setTaxInr(e.target.value)}
                  placeholder="0.00"
                  className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Tax Label</label>
                <input
                  value={taxLabel}
                  onChange={(e) => setTaxLabel(e.target.value)}
                  placeholder="GST (18%)"
                  className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Payment Terms</label>
                <input
                  value={paymentTerms}
                  onChange={(e) => setPaymentTerms(e.target.value)}
                  placeholder="Net 15 Days"
                  className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div>
              <div className="mb-1 text-xs font-medium">Attach Signed PDF (Cloudflare R2, optional)</div>
              <R2FileUploader
                category="invoices"
                relatedEntityType="invoice"
                relatedEntityId={invoiceNumber.trim() || "draft-invoice"}
                brandId={invBrandId}
                label={invoiceFileId ? "Replace PDF" : "Upload Invoice PDF"}
                onUploaded={({ fileId }) => setInvoiceFileId(fileId)}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium">Notes</label>
              <textarea
                rows={2}
                value={invNotes}
                onChange={(e) => setInvNotes(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setInvOpen(false)}
                className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-[var(--tcu-blue)] px-4 py-1.5 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-50"
              >
                {submitting ? "Creating..." : "Create Draft"}
              </button>
            </div>
          </form>
        </ModalDialog>
      ) : null}

      {expOpen ? (
        <ModalDialog
          open
          onClose={() => setExpOpen(false)}
          title="Record Internal Expense"
          description="Internal expenses stay strictly isolated from client billing and invoices."
        >
          <form onSubmit={handleCreateExpense} className="space-y-3.5">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium">Expense Code *</label>
                <input
                  required
                  value={expenseCode}
                  onChange={(e) => setExpenseCode(e.target.value)}
                  placeholder="EXP-2026-001"
                  className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 font-mono text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Category *</label>
                <input
                  required
                  value={expCategory}
                  onChange={(e) => setExpCategory(e.target.value)}
                  placeholder="FREELANCE_TALENT / STUDIO / GEAR"
                  className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium">Vendor / Payee *</label>
                <input
                  required
                  value={vendorOrPayee}
                  onChange={(e) => setVendorOrPayee(e.target.value)}
                  placeholder="Studio Rental / Editor Name"
                  className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Attributed Brand</label>
                <select
                  value={expBrandId}
                  onChange={(e) => setExpBrandId(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
                >
                  <option value="">Agency Overhead</option>
                  {brands.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Amount (INR) *</label>
                <input
                  required
                  value={expAmountInr}
                  onChange={(e) => setExpAmountInr(e.target.value)}
                  placeholder="4500.00"
                  className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Method *</label>
                <input
                  required
                  value={expMethod}
                  onChange={(e) => setExpMethod(e.target.value)}
                  placeholder="UPI / NEFT"
                  className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Status</label>
                <select
                  value={expStatus}
                  onChange={(e) => setExpStatus(e.target.value as ExpenseStatus)}
                  className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
                >
                  {EXPENSE_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium">Incurred At *</label>
                <input
                  type="datetime-local"
                  required
                  value={incurredLocal}
                  onChange={(e) => setIncurredLocal(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <div className="mb-1 text-xs font-medium">Receipt (Cloudflare R2)</div>
                <R2FileUploader
                  category="receipts"
                  relatedEntityType="expense"
                  relatedEntityId={expenseCode.trim() || "new-expense"}
                  brandId={expBrandId || undefined}
                  label={receiptFileId ? "Replace Receipt" : "Upload Receipt"}
                  onUploaded={({ fileId }) => setReceiptFileId(fileId)}
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium">Description *</label>
              <textarea
                required
                rows={2}
                value={expDesc}
                onChange={(e) => setExpDesc(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setExpOpen(false)}
                className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-[var(--tcu-blue)] px-4 py-1.5 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-50"
              >
                {submitting ? "Recording..." : "Save Expense"}
              </button>
            </div>
          </form>
        </ModalDialog>
      ) : null}

      {rolloverOpen ? (
        <ModalDialog
          open={rolloverOpen}
          onClose={() => setRolloverOpen(false)}
          title="Monthly Rollover"
          description="Idempotently create recurring deliverable plans and/or draft retainer invoices for all active retainer brands."
        >
          <form onSubmit={(e) => void handleRunMonthlyRollover(e)} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                Billing Month (YYYY-MM)
              </label>
              <input
                type="month"
                required
                value={rolloverMonth}
                onChange={(e) => setRolloverMonth(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm focus:border-[var(--tcu-blue)] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                What to Generate
              </label>
              <select
                value={rolloverMode}
                onChange={(e) => setRolloverMode(e.target.value as "both" | "plans" | "invoices")}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm focus:border-[var(--tcu-blue)] focus:outline-none"
              >
                <option value="both">Deliverable plans + draft invoices</option>
                <option value="plans">Deliverable plans only</option>
                <option value="invoices">Draft invoices only</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 border-t border-[var(--border-subtle)] pt-3">
              <button
                type="button"
                onClick={() => setRolloverOpen(false)}
                className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={rolloverBusy}
                className="rounded-lg bg-[var(--tcu-navy)] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[var(--tcu-navy-hover)] disabled:opacity-50"
              >
                {rolloverBusy ? "Generating..." : "Run Rollover"}
              </button>
            </div>
          </form>
        </ModalDialog>
      ) : null}
    </div>
  );
}

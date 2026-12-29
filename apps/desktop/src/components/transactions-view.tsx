import { useMemo, useState } from "react"
import { useMutation, useQuery } from "convex/react"
import { useAuth } from "@clerk/clerk-react"
import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { usePrimaryCurrency } from "@/hooks/use-primary-currency"
import { convertCurrency, formatCurrencyAmount } from "@/lib/currency"
import {
  TransactionType,
  financeCategoryMeta,
  financeCategories,
  currentMonthKey,
  shiftMonth,
} from "@/lib/finance"
import { cn } from "@/lib/utils"
import { toast } from "sonner"

type TxnDoc = {
  _id: string
  type: string
  amount: number
  currency: string
  category: string
  date: string
  note?: string
  accountId?: string
  toAccountId?: string
  subscriptionId?: string
  icon?: string
  color?: string
}

interface TransactionsViewProps {
  onNavigate?: (view: string) => void
}

export function TransactionsView({ onNavigate }: TransactionsViewProps) {
  const { isSignedIn } = useAuth()
  const [month, setMonth] = useState(currentMonthKey())
  const [search, setSearch] = useState("")
  const [typeFilter, setTypeFilter] = useState<"all" | TransactionType>("all")
  const [editing, setEditing] = useState<TxnDoc | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const transactions = useQuery(api.transactions.list, isSignedIn ? { month } : "skip")
  const accounts = useQuery(api.accounts.list, isSignedIn ? {} : "skip")
  const updateMutation = useMutation(api.transactions.update)
  const removeMutation = useMutation(api.transactions.remove)

  const { primaryCurrency, rates } = usePrimaryCurrency()

  const [editAmount, setEditAmount] = useState("")
  const [editDate, setEditDate] = useState("")
  const [editNote, setEditNote] = useState("")
  const [editCategory, setEditCategory] = useState("")
  const [isSaving, setIsSaving] = useState(false)

  const filtered = useMemo(() => {
    let list = [...(transactions || [])]
    if (typeFilter !== "all") list = list.filter((t) => t.type === typeFilter)
    const q = search.trim().toLowerCase()
    if (q) {
      list = list.filter((t) => {
        const meta = financeCategoryMeta(t.category)
        return (
          (t.note || "").toLowerCase().includes(q) ||
          meta.label.toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q) ||
          t.date.includes(q)
        )
      })
    }
    return list.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
  }, [transactions, typeFilter, search])

  const totals = useMemo(() => {
    let income = 0
    let expense = 0
    for (const t of filtered) {
      const converted = convertCurrency(t.amount, t.currency, primaryCurrency, rates)
      if (t.type === "income") income += converted
      else if (t.type === "expense") expense += converted
    }
    return { income, expense, net: income - expense }
  }, [filtered, primaryCurrency, rates])

  const accountName = (id?: string) => accounts?.find((a) => a._id === id)?.name

  const openEdit = (t: TxnDoc) => {
    setEditing(t)
    setConfirmDelete(false)
    setEditAmount(String(t.amount))
    setEditDate(t.date)
    setEditNote(t.note || "")
    setEditCategory(t.category)
  }

  const handleSaveEdit = async () => {
    if (!editing) return
    const parsed = parseFloat(editAmount)
    if (isNaN(parsed) || parsed <= 0) {
      toast.error("Enter a valid amount")
      return
    }
    setIsSaving(true)
    try {
      await updateMutation({
        id: editing._id as Id<"transactions">,
        amount: parsed,
        date: editDate,
        note: editNote || undefined,
        category: editCategory || undefined,
      })
      toast.success("Entry updated")
      setEditing(null)
    } catch {
      toast.error("Failed to update entry")
    } finally {
      setIsSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!editing) return
    setIsSaving(true)
    try {
      await removeMutation({ id: editing._id as Id<"transactions"> })
      toast.success("Entry deleted")
      setConfirmDelete(false)
      setEditing(null)
    } catch {
      toast.error("Failed to delete entry")
    } finally {
      setIsSaving(false)
    }
  }

  const grouped = useMemo(() => {
    const map = new Map<string, TxnDoc[]>()
    for (const t of filtered) {
      const arr = map.get(t.date) || []
      arr.push(t)
      map.set(t.date, arr)
    }
    return [...map.entries()]
  }, [filtered])

  const filters: Array<{ value: "all" | TransactionType; label: string }> = [
    { value: "all", label: "All" },
    { value: "expense", label: "Expenses" },
    { value: "income", label: "Income" },
    { value: "transfer", label: "Transfers" },
  ]

  return (
    <div className="mx-auto flex w-full max-w-[880px] flex-col gap-8 pb-16">
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <div className="flex flex-wrap items-baseline gap-5">
          <h1 className="page-title">Money</h1>
          <div className="flex items-center gap-4">
            <button
              type="button"
              className="inline-tab"
              aria-current="true"
              onClick={() => onNavigate?.("transactions")}
            >
              Ledger
            </button>
            {onNavigate && (
              <button
                type="button"
                className="inline-tab"
                onClick={() => onNavigate("accounts")}
              >
                Accounts
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMonth(shiftMonth(month, -1))}
            aria-label="Previous month"
            className="flex size-8 cursor-pointer items-center justify-center rounded-[6px] text-[var(--fg-muted)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--fg)]"
          >
            <ChevronLeft className="size-3.5" strokeWidth={1.5} />
          </button>
          <span className="mono text-[12px] text-[var(--fg-muted)] whitespace-nowrap">
            {month}
          </span>
          <button
            type="button"
            onClick={() => setMonth(shiftMonth(month, 1))}
            aria-label="Next month"
            className="flex size-8 cursor-pointer items-center justify-center rounded-[6px] text-[var(--fg-muted)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--fg)]"
          >
            <ChevronRight className="size-3.5" strokeWidth={1.5} />
          </button>
        </div>
      </div>

      <div className="mono flex flex-wrap gap-x-5 gap-y-1 text-[12px] text-[var(--fg-muted)]">
        <span>Net {formatCurrencyAmount(totals.net, primaryCurrency)}</span>
        <span className="text-[var(--ok)]">
          In {formatCurrencyAmount(totals.income, primaryCurrency)}
        </span>
        <span>Out {formatCurrencyAmount(totals.expense, primaryCurrency)}</span>
      </div>

      <div className="flex flex-col gap-4">
        <Input
          placeholder="Search ledger"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search ledger"
        />

        <div className="flex flex-wrap items-center gap-4">
          {filters.map((f) => (
            <button
              key={f.value}
              type="button"
              onClick={() => setTypeFilter(f.value)}
              aria-pressed={typeFilter === f.value}
              className="inline-tab"
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {transactions === undefined ? (
        <div className="flex flex-col gap-2">
          <div className="h-14 animate-pulse rounded-[6px] bg-[var(--surface)]" />
          <div className="h-14 animate-pulse rounded-[6px] bg-[var(--surface)]" />
          <div className="h-14 animate-pulse rounded-[6px] bg-[var(--surface)]" />
        </div>
      ) : filtered.length === 0 ? (
        <p className="py-6 text-[13px] text-[var(--fg-subtle)]">
          No matching entries
        </p>
      ) : (
        <div className="flex flex-col">
          {grouped.map(([date, items]) => (
            <div key={date} className="flex flex-col">
              <div className="mono border-b border-[var(--border-subtle)] pb-1.5 pt-5 text-[11px] text-[var(--fg-subtle)] first:pt-0">
                {date}
              </div>
              {items.map((t) => {
                const meta = financeCategoryMeta(t.category)
                const fromAcc = accountName(t.accountId)
                const toAcc = accountName(t.toAccountId)
                const title =
                  t.type === "transfer"
                    ? toAcc
                      ? `Transfer to ${toAcc}`
                      : "Transfer"
                    : t.note || meta.label
                const subtitle =
                  t.type === "transfer"
                    ? fromAcc || "Account transfer"
                    : fromAcc
                      ? `${meta.label}, ${fromAcc}`
                      : meta.label
                return (
                  <button
                    key={t._id}
                    type="button"
                    onClick={() => openEdit(t)}
                    className="zen-row zen-row-hover cursor-pointer"
                  >
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className="truncate text-[14px] text-[var(--fg)]">
                        {title}
                      </span>
                      <span className="truncate text-[12px] text-[var(--fg-subtle)]">
                        {subtitle}
                        {t.subscriptionId ? ", Bill" : ""}
                      </span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span
                        className={cn(
                          "mono block whitespace-nowrap text-[13px]",
                          t.type === "income"
                            ? "text-[var(--ok)]"
                            : t.type === "transfer"
                              ? "text-[var(--fg-muted)]"
                              : "text-[var(--fg)]"
                        )}
                      >
                        {t.type === "income" ? "+" : t.type === "expense" ? "-" : ""}
                        {formatCurrencyAmount(
                          convertCurrency(t.amount, t.currency, primaryCurrency, rates),
                          primaryCurrency
                        )}
                      </span>
                      {t.currency !== primaryCurrency && (
                        <span className="mono block text-[11px] text-[var(--fg-subtle)]">
                          {t.amount} {t.currency}
                        </span>
                      )}
                    </span>
                  </button>
                )
              })}
            </div>
          ))}
        </div>
      )}

      <Dialog
        open={!!editing}
        onOpenChange={(o) => {
          if (!o) {
            setEditing(null)
            setConfirmDelete(false)
          }
        }}
      >
        <DialogContent
          className="max-w-md"
          onClose={() => {
            setEditing(null)
            setConfirmDelete(false)
          }}
        >
          <DialogHeader>
            <DialogTitle>Edit entry</DialogTitle>
            <DialogDescription>
              Update amount, date, category, or note
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3.5">
            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1.5">
                <span className="text-[12px] text-[var(--fg-muted)]">Amount</span>
                <Input
                  type="text"
                  inputMode="decimal"
                  value={editAmount}
                  onChange={(e) => setEditAmount(e.target.value)}
                  className="mono"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-[12px] text-[var(--fg-muted)]">Date</span>
                <Input
                  type="date"
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                  className="mono"
                />
              </label>
            </div>
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] text-[var(--fg-muted)]">Category</span>
              <select
                value={editCategory}
                onChange={(e) => setEditCategory(e.target.value)}
                className="flex h-9 w-full rounded-[6px] border-0 bg-[var(--bg-well)] px-3 text-[13px] text-[var(--fg)]"
              >
                {financeCategories.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] text-[var(--fg-muted)]">Note</span>
              <Input
                value={editNote}
                onChange={(e) => setEditNote(e.target.value)}
                placeholder="Optional note"
              />
            </label>

            <div className="flex items-center justify-between gap-3 pt-2">
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  onClick={handleSaveEdit}
                  disabled={isSaving}
                >
                  {isSaving ? "Saving" : "Save"}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setEditing(null)
                    setConfirmDelete(false)
                  }}
                >
                  Cancel
                </Button>
              </div>

              {confirmDelete ? (
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleDelete}
                    disabled={isSaving}
                    className="cursor-pointer text-[12px] font-medium text-[var(--err)] hover:opacity-80"
                  >
                    Confirm delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="cursor-pointer text-[12px] text-[var(--fg-muted)] hover:text-[var(--fg)]"
                  >
                    Keep
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="cursor-pointer text-[12px] text-[var(--err)] hover:opacity-80"
                >
                  Delete
                </button>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

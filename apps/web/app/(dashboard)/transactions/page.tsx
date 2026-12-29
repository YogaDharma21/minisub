"use client"

import { useMemo, useState } from "react"
import { useMutation, useQuery } from "convex/react"
import { useAuth } from "@clerk/nextjs"
import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { SectionHeader } from "@/components/section-nav"
import { Skeleton } from "@/components/ui/skeleton"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { usePrimaryCurrency } from "@/hooks/use-primary-currency"
import { useDocumentTitle } from "@/hooks/use-document-title"
import { convertCurrency, formatCurrencyAmount } from "@/lib/currency"
import {
  TransactionType,
  currentMonthKey,
  financeCategories,
  financeCategoryMeta,
  shiftMonth,
} from "@/lib/finance"
import { cn } from "@/lib/utils"
import { moneyTabs } from "@/lib/navigation"
import { toast } from "sonner"
import {
  RecurringTransactionSheet,
  recurringApi,
  type RecurringTransactionDoc,
} from "@/components/recurring-transaction-sheet"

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
  recurringTransactionId?: string
  icon?: string
  color?: string
}

type FilterValue = "all" | TransactionType | "recurring"

export default function TransactionsPage() {
  useDocumentTitle("Ledger")
  const { isSignedIn } = useAuth()
  const [month, setMonth] = useState(currentMonthKey())
  const [search, setSearch] = useState("")
  const [filter, setFilter] = useState<FilterValue>("all")
  const [editing, setEditing] = useState<TxnDoc | null>(null)
  const [deleting, setDeleting] = useState<TxnDoc | null>(null)

  // Recurring state
  const [isRecurringSheetOpen, setIsRecurringSheetOpen] = useState(false)
  const [editingRecurring, setEditingRecurring] =
    useState<RecurringTransactionDoc | null>(null)
  const [deletingRecurring, setDeletingRecurring] =
    useState<RecurringTransactionDoc | null>(null)
  const [isDeletingRecurring, setIsDeletingRecurring] = useState(false)

  const transactions = useQuery(
    api.transactions.list,
    isSignedIn ? { month } : "skip"
  )
  const accounts = useQuery(api.accounts.list, isSignedIn ? {} : "skip")
  const updateMutation = useMutation(api.transactions.update)
  const removeMutation = useMutation(api.transactions.remove)

  const recurringTransactions = useQuery(
    recurringApi.list,
    isSignedIn ? {} : "skip"
  ) as RecurringTransactionDoc[] | undefined
  const toggleActiveMutation = useMutation(recurringApi.toggleActive)
  const removeRecurringMutation = useMutation(recurringApi.remove)

  const { primaryCurrency, rates } = usePrimaryCurrency()

  const [editAmount, setEditAmount] = useState("")
  const [editDate, setEditDate] = useState("")
  const [editNote, setEditNote] = useState("")
  const [editCategory, setEditCategory] = useState("")
  const [isSaving, setIsSaving] = useState(false)

  const isRecurringView = filter === "recurring"

  const filtered = useMemo(() => {
    let list = [...(transactions || [])]
    if (filter !== "all" && filter !== "recurring") {
      list = list.filter((t) => t.type === filter)
    }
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
  }, [transactions, filter, search])

  const filteredRecurring = useMemo(() => {
    let list = [...(recurringTransactions || [])]
    const q = search.trim().toLowerCase()
    if (q) {
      list = list.filter((r) => {
        const meta = financeCategoryMeta(r.category)
        return (
          r.name.toLowerCase().includes(q) ||
          (r.note || "").toLowerCase().includes(q) ||
          meta.label.toLowerCase().includes(q) ||
          r.frequency.toLowerCase().includes(q) ||
          r.nextDueDate.includes(q)
        )
      })
    }
    return list.sort((a, b) =>
      a.nextDueDate > b.nextDueDate ? 1 : a.nextDueDate < b.nextDueDate ? -1 : 0
    )
  }, [recurringTransactions, search])

  const totals = useMemo(() => {
    let income = 0
    let expense = 0
    for (const t of transactions || []) {
      const converted = convertCurrency(t.amount, t.currency, primaryCurrency, rates)
      if (t.type === "income") income += converted
      else if (t.type === "expense") expense += converted
    }
    return { income, expense, net: income - expense }
  }, [transactions, primaryCurrency, rates])

  const grouped = useMemo(() => {
    const map = new Map<string, TxnDoc[]>()
    for (const t of filtered) {
      const arr = map.get(t.date) || []
      arr.push(t)
      map.set(t.date, arr)
    }
    return [...map.entries()]
  }, [filtered])

  const accountName = (id?: string) =>
    accounts?.find((a: { _id: string; name: string }) => a._id === id)?.name

  const openEdit = (t: TxnDoc) => {
    setEditing(t)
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
        note: editNote.trim(),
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
    if (!deleting) return
    setIsSaving(true)
    try {
      await removeMutation({ id: deleting._id as Id<"transactions"> })
      toast.success("Entry deleted")
      setDeleting(null)
    } catch {
      toast.error("Failed to delete entry")
    } finally {
      setIsSaving(false)
    }
  }

  const handleToggleActive = async (id: Id<"recurringTransactions">) => {
    try {
      const newState = await toggleActiveMutation({ id })
      toast.success(newState ? "Rule resumed" : "Rule paused")
    } catch {
      toast.error("Failed to update status")
    }
  }

  const handleDeleteRecurring = async () => {
    if (!deletingRecurring) return
    setIsDeletingRecurring(true)
    try {
      await removeRecurringMutation({ id: deletingRecurring._id })
      toast.success("Recurring rule deleted")
      setDeletingRecurring(null)
    } catch {
      toast.error("Failed to delete recurring rule")
    } finally {
      setIsDeletingRecurring(false)
    }
  }

  const filters: Array<{ value: FilterValue; label: string }> = [
    { value: "all", label: "All" },
    { value: "expense", label: "Expenses" },
    { value: "income", label: "Income" },
    { value: "transfer", label: "Transfers" },
    { value: "recurring", label: "Recurring" },
  ]

  return (
    <div className="flex flex-col gap-8">
      <SectionHeader
        title="Money"
        tabs={moneyTabs}
        action={
          isRecurringView ? (
            <button
              type="button"
              onClick={() => {
                setEditingRecurring(null)
                setIsRecurringSheetOpen(true)
              }}
              className="text-[12px] text-fg-muted transition-colors hover:text-fg"
            >
              Add rule
            </button>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setMonth(shiftMonth(month, -1))}
                aria-label="Previous month"
                className="inline-flex size-8 items-center justify-center rounded-[6px] text-fg-muted transition-colors hover:bg-surface hover:text-fg"
              >
                <ChevronLeft className="size-3.5" />
              </button>
              <span className="numeral min-w-[60px] text-center text-[12px] text-fg-muted">
                {month}
              </span>
              <button
                type="button"
                onClick={() => setMonth(shiftMonth(month, 1))}
                aria-label="Next month"
                className="inline-flex size-8 items-center justify-center rounded-[6px] text-fg-muted transition-colors hover:bg-surface hover:text-fg"
              >
                <ChevronRight className="size-3.5" />
              </button>
            </div>
          )
        }
      />

      {!isRecurringView && (
        <div className="numeral flex flex-wrap gap-x-5 gap-y-1.5 text-[12px] text-fg-muted">
          <span>Net {formatCurrencyAmount(totals.net, primaryCurrency)}</span>
          <span className="text-ok">
            In {formatCurrencyAmount(totals.income, primaryCurrency)}
          </span>
          <span>
            Out {formatCurrencyAmount(totals.expense, primaryCurrency)}
          </span>
        </div>
      )}

      <div className="flex flex-col gap-4">
        <Input
          type="text"
          placeholder={isRecurringView ? "Search rules" : "Search ledger"}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label={isRecurringView ? "Search recurring rules" : "Search ledger"}
          className="min-h-[38px] border-0 bg-bg-well text-[13px] text-fg placeholder:text-fg-subtle"
        />

        <div className="flex flex-wrap items-center gap-4">
          {filters.map((f) => (
            <button
              key={f.value}
              type="button"
              onClick={() => setFilter(f.value)}
              aria-pressed={filter === f.value}
              className={cn(
                "inline-flex min-h-[28px] items-center whitespace-nowrap border-b pb-0.5 text-[13px] transition-colors",
                filter === f.value
                  ? "border-fg font-medium text-fg"
                  : "border-transparent text-fg-subtle hover:text-fg"
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {isRecurringView ? (
        recurringTransactions === undefined ? (
          <div className="flex flex-col gap-3">
            <Skeleton className="h-14 w-full rounded-[6px]" />
            <Skeleton className="h-14 w-full rounded-[6px]" />
          </div>
        ) : filteredRecurring.length === 0 ? (
          <p className="py-6 text-[13px] text-fg-subtle">
            {search ? "No matching rules." : "No recurring rules yet."}
          </p>
        ) : (
          <div className="flex flex-col">
            {filteredRecurring.map((r) => {
              const meta = financeCategoryMeta(r.category)
              const converted = convertCurrency(
                r.amount,
                r.currency,
                primaryCurrency,
                rates
              )
              const cadence =
                r.frequency === "bi-weekly"
                  ? "Bi-weekly"
                  : r.frequency.charAt(0).toUpperCase() + r.frequency.slice(1)
              return (
                <div
                  key={r._id}
                  className={cn(
                    "zen-row flex-wrap",
                    !r.isActive && "opacity-65"
                  )}
                >
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <span className="truncate text-[14px] text-fg">{r.name}</span>
                    <span className="text-[12px] text-fg-subtle">
                      {cadence} {meta.label} next {r.nextDueDate}{" "}
                      {r.isActive ? "" : "paused"}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-4">
                    <span
                      className={cn(
                        "numeral whitespace-nowrap text-[13px]",
                        r.type === "income"
                          ? "text-ok"
                          : r.type === "transfer"
                            ? "text-fg-muted"
                            : "text-fg"
                      )}
                    >
                      {r.type === "income" ? "+" : r.type === "expense" ? "-" : ""}
                      {formatCurrencyAmount(converted, primaryCurrency)}
                    </span>
                    <div className="flex items-center gap-3 text-[12px]">
                      <button
                        type="button"
                        onClick={() => handleToggleActive(r._id)}
                        className="text-fg-muted transition-colors hover:text-fg"
                      >
                        {r.isActive ? "Pause" : "Resume"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingRecurring(r)
                          setIsRecurringSheetOpen(true)
                        }}
                        className="text-fg-muted transition-colors hover:text-fg"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingRecurring(r)}
                        className="text-err transition-opacity hover:opacity-80"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )
      ) : transactions === undefined ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-14 w-full rounded-[6px]" />
          <Skeleton className="h-14 w-full rounded-[6px]" />
          <Skeleton className="h-14 w-full rounded-[6px]" />
        </div>
      ) : filtered.length === 0 ? (
        <p className="py-6 text-[13px] text-fg-subtle">No matching entries.</p>
      ) : (
        <div className="flex flex-col">
          {grouped.map(([date, items]) => (
            <div key={date} className="flex flex-col">
              <div className="numeral border-b border-border-subtle pt-5 pb-1.5 text-[11px] text-fg-subtle first:pt-0">
                {date}
              </div>
              {items.map((t) => {
                const meta = financeCategoryMeta(t.category)
                const fromName = accountName(t.accountId)
                const toName = accountName(t.toAccountId)
                const title =
                  t.type === "transfer"
                    ? `Transfer ${fromName ? `from ${fromName}` : ""}${toName ? ` to ${toName}` : ""}`.trim()
                    : t.note || meta.label
                const subtitle =
                  t.type === "transfer"
                    ? meta.label
                    : fromName
                      ? `${meta.label}, ${fromName}`
                      : meta.label
                const converted = convertCurrency(
                  t.amount,
                  t.currency,
                  primaryCurrency,
                  rates
                )
                return (
                  <button
                    key={t._id}
                    type="button"
                    onClick={() => openEdit(t)}
                    className="zen-row zen-row-click"
                  >
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className="truncate text-[14px] text-fg">
                        {title}
                      </span>
                      <span className="truncate text-[12px] text-fg-subtle">
                        {subtitle}
                      </span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span
                        className={cn(
                          "numeral whitespace-nowrap text-[13px]",
                          t.type === "income"
                            ? "text-ok"
                            : t.type === "transfer"
                              ? "text-fg-muted"
                              : "text-fg"
                        )}
                      >
                        {t.type === "income"
                          ? "+"
                          : t.type === "expense"
                            ? "-"
                            : ""}
                        {formatCurrencyAmount(converted, primaryCurrency)}
                      </span>
                      {t.currency !== primaryCurrency && (
                        <span className="numeral block text-[11px] text-fg-subtle">
                          {formatCurrencyAmount(t.amount, t.currency)}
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

      {/* Edit entry dialog */}
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader className="text-left">
            <DialogTitle>Edit entry</DialogTitle>
            <DialogDescription>
              Update amount, date, category, or note.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3 py-1">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5">
                <span className="text-[12px] text-fg-muted">Amount</span>
                <Input
                  type="number"
                  step="0.01"
                  inputMode="decimal"
                  value={editAmount}
                  onChange={(e) => setEditAmount(e.target.value)}
                  className="numeral"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-[12px] text-fg-muted">Date</span>
                <Input
                  type="date"
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                  className="numeral"
                />
              </label>
            </div>
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] text-fg-muted">Category</span>
              <select
                value={editCategory}
                onChange={(e) => setEditCategory(e.target.value)}
                className="flex h-9 w-full rounded-[6px] border-0 bg-bg-well px-3 text-[13px] text-fg"
              >
                {financeCategories.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] text-fg-muted">Note</span>
              <Input
                value={editNote}
                onChange={(e) => setEditNote(e.target.value)}
                maxLength={280}
                placeholder="Optional note"
              />
            </label>
          </div>
          <DialogFooter className="flex-row items-center justify-between gap-3 sm:justify-between">
            <button
              type="button"
              onClick={() => {
                if (!editing) return
                const target = editing
                setEditing(null)
                setDeleting(target)
              }}
              className="text-[12px] text-err transition-opacity hover:opacity-80"
            >
              Delete
            </button>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setEditing(null)}
              >
                Cancel
              </Button>
              <Button size="sm" onClick={handleSaveEdit} disabled={isSaving}>
                {isSaving ? "Saving..." : "Save"}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete entry dialog */}
      <Dialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader className="text-left">
            <DialogTitle>Delete entry</DialogTitle>
            <DialogDescription>
              This permanently removes this entry. You cannot undo this.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setDeleting(null)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleDelete}
              disabled={isSaving}
            >
              {isSaving ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete recurring rule dialog */}
      <Dialog
        open={!!deletingRecurring}
        onOpenChange={(o) => !o && setDeletingRecurring(null)}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader className="text-left">
            <DialogTitle>Delete recurring rule</DialogTitle>
            <DialogDescription>
              This stops future entries for {deletingRecurring?.name}. Past entries remain.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setDeletingRecurring(null)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleDeleteRecurring}
              disabled={isDeletingRecurring}
            >
              {isDeletingRecurring ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <RecurringTransactionSheet
        open={isRecurringSheetOpen}
        onOpenChange={(open) => {
          setIsRecurringSheetOpen(open)
          if (!open) setEditingRecurring(null)
        }}
        editing={editingRecurring}
      />
    </div>
  )
}

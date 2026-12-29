"use client"

import { useState } from "react"
import { useMutation, useQuery } from "convex/react"
import { useAuth } from "@clerk/nextjs"
import type { FunctionReference } from "convex/server"
import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import { X } from "lucide-react"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import { currencies } from "@/lib/constants"
import {
  TransactionType,
  expenseCategories,
  incomeCategories,
  financeCategoryMeta,
  todayKey,
} from "@/lib/finance"

export interface RecurringTransactionDoc {
  _id: Id<"recurringTransactions">
  _creationTime?: number
  userId?: string
  name: string
  type: string
  amount: number
  currency: string
  category: string
  frequency: string
  startDate: string
  nextDueDate: string
  endDate?: string
  accountId?: Id<"accounts">
  toAccountId?: Id<"accounts">
  isActive: boolean
  note?: string
  icon?: string
  color?: string
  lastProcessedDate?: string
}

export type RecurringApiType = {
  list: FunctionReference<"query">
  get: FunctionReference<"query">
  create: FunctionReference<"mutation">
  update: FunctionReference<"mutation">
  remove: FunctionReference<"mutation">
  toggleActive: FunctionReference<"mutation">
}

export const recurringApi = (
  api as unknown as { recurringTransactions: RecurringApiType }
).recurringTransactions

interface RecurringTransactionSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  editing?: RecurringTransactionDoc | null
  defaultType?: TransactionType
}

const FREQUENCY_OPTIONS = [
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "bi-weekly", label: "Bi-weekly" },
  { value: "monthly", label: "Monthly" },
  { value: "yearly", label: "Yearly" },
]

function RecurringFormContent({
  editing,
  defaultType,
  onClose,
}: {
  editing?: RecurringTransactionDoc | null
  defaultType: TransactionType
  onClose: () => void
}) {
  const { isSignedIn } = useAuth()
  const create = useMutation(recurringApi.create)
  const update = useMutation(recurringApi.update)
  const accounts = useQuery(api.accounts.list, isSignedIn ? {} : "skip")

  const [name, setName] = useState(editing?.name || "")
  const [type, setType] = useState<TransactionType>(
    (editing?.type as TransactionType) || defaultType
  )
  const [amount, setAmount] = useState(editing ? String(editing.amount) : "")
  const [currency, setCurrency] = useState(
    editing?.currency || accounts?.[0]?.currency || "USD"
  )
  const [category, setCategory] = useState(
    editing?.category || (defaultType === "income" ? "salary" : "food")
  )
  const [frequency, setFrequency] = useState(editing?.frequency || "monthly")
  const [startDate, setStartDate] = useState(editing?.startDate || todayKey())
  const [nextDueDate, setNextDueDate] = useState(
    editing?.nextDueDate || editing?.startDate || todayKey()
  )
  const [accountId, setAccountId] = useState(
    editing?.accountId ? String(editing.accountId) : ""
  )
  const [toAccountId, setToAccountId] = useState(
    editing?.toAccountId ? String(editing.toAccountId) : ""
  )
  const [note, setNote] = useState(editing?.note || "")
  const [isSaving, setIsSaving] = useState(false)

  const categoryOptions = type === "income" ? incomeCategories : expenseCategories

  const handleTypeChange = (next: TransactionType) => {
    setType(next)
    if (next === "income" && !incomeCategories.some((c) => c.value === category)) {
      setCategory("salary")
    }
    if (next === "expense" && !expenseCategories.some((c) => c.value === category)) {
      setCategory("food")
    }
    if (next === "transfer") {
      setCategory("transfer")
    }
  }

  const handleAccountChange = (accId: string) => {
    setAccountId(accId)
    const acc = accounts?.find((a) => a._id === accId)
    if (acc?.currency && (!currency || (!editing && currency === "USD"))) {
      setCurrency(acc.currency)
    }
  }

  const handleSubmit = async () => {
    const trimmedName = name.trim()
    if (!trimmedName) {
      toast.error("Enter a name")
      return
    }
    const parsed = parseFloat(amount)
    if (isNaN(parsed) || parsed <= 0) {
      toast.error("Enter a valid amount")
      return
    }
    if (!startDate || !nextDueDate) {
      toast.error("Select dates")
      return
    }
    if (type === "transfer") {
      if (!accountId || !toAccountId || accountId === toAccountId) {
        toast.error("Pick two different accounts for a transfer")
        return
      }
    }

    setIsSaving(true)
    try {
      const cat = type === "transfer" ? "transfer" : category
      const meta = financeCategoryMeta(cat)

      if (editing) {
        await update({
          id: editing._id,
          name: trimmedName,
          type,
          amount: parsed,
          currency,
          category: cat,
          frequency,
          startDate,
          nextDueDate,
          accountId: accountId ? (accountId as Id<"accounts">) : null,
          toAccountId:
            type === "transfer" && toAccountId
              ? (toAccountId as Id<"accounts">)
              : null,
          note: note.trim() || null,
          icon: meta.icon,
          color: meta.color,
        })
        toast.success("Rule updated")
      } else {
        await create({
          name: trimmedName,
          type,
          amount: parsed,
          currency,
          category: cat,
          frequency,
          startDate,
          nextDueDate,
          accountId: accountId ? (accountId as Id<"accounts">) : undefined,
          toAccountId:
            type === "transfer" && toAccountId
              ? (toAccountId as Id<"accounts">)
              : undefined,
          note: note.trim() || undefined,
          icon: meta.icon,
          color: meta.color,
          isActive: true,
        })
        toast.success("Rule created")
      }
      onClose()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to save rule"
      toast.error(msg)
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <>
      <SheetHeader className="flex-row items-center justify-between border-b border-border-subtle px-5 py-4">
        <SheetTitle>{editing ? "Edit rule" : "New recurring rule"}</SheetTitle>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={onClose}
          aria-label="Close"
        >
          <X className="size-4" />
        </Button>
      </SheetHeader>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
        <div className="flex items-center gap-5 border-b border-border-subtle pb-3">
          {(
            [
              { value: "expense", label: "Expense" },
              { value: "income", label: "Income" },
              { value: "transfer", label: "Transfer" },
            ] as Array<{ value: TransactionType; label: string }>
          ).map((t) => (
            <button
              key={t.value}
              type="button"
              onClick={() => handleTypeChange(t.value)}
              aria-pressed={type === t.value}
              className={cn(
                "inline-flex min-h-[28px] items-center border-b pb-0.5 text-[13px] transition-colors",
                type === t.value
                  ? "border-fg font-medium text-fg"
                  : "border-transparent text-fg-subtle hover:text-fg"
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="text-[12px] text-fg-muted">Name</span>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Apartment rent"
          />
        </label>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] text-fg-muted">Amount</span>
            <Input
              type="number"
              placeholder="0"
              step="0.01"
              min="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="numeral"
              inputMode="decimal"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] text-fg-muted">Currency</span>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="flex h-[38px] w-full rounded-[6px] border-0 bg-bg-well px-3 text-[13px] text-fg"
            >
              {currencies.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.value}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] text-fg-muted">Frequency</span>
            <select
              value={frequency}
              onChange={(e) => setFrequency(e.target.value)}
              className="flex h-[38px] w-full rounded-[6px] border-0 bg-bg-well px-3 text-[13px] text-fg"
            >
              {FREQUENCY_OPTIONS.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </select>
          </label>
          {type !== "transfer" && (
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] text-fg-muted">Category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="flex h-[38px] w-full rounded-[6px] border-0 bg-bg-well px-3 text-[13px] text-fg"
              >
                {categoryOptions.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        {type === "transfer" ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] text-fg-muted">From account</span>
              <select
                value={accountId}
                onChange={(e) => handleAccountChange(e.target.value)}
                className="flex h-[38px] w-full rounded-[6px] border-0 bg-bg-well px-3 text-[13px] text-fg"
              >
                <option value="">Select source</option>
                {accounts?.map((a) => (
                  <option key={a._id} value={a._id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] text-fg-muted">To account</span>
              <select
                value={toAccountId}
                onChange={(e) => setToAccountId(e.target.value)}
                className="flex h-[38px] w-full rounded-[6px] border-0 bg-bg-well px-3 text-[13px] text-fg"
              >
                <option value="">Select destination</option>
                {accounts?.map((a) => (
                  <option key={a._id} value={a._id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
        ) : (
          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] text-fg-muted">Account</span>
            <select
              value={accountId}
              onChange={(e) => handleAccountChange(e.target.value)}
              className="flex h-[38px] w-full rounded-[6px] border-0 bg-bg-well px-3 text-[13px] text-fg"
            >
              <option value="">None</option>
              {accounts?.map((a) => (
                <option key={a._id} value={a._id}>
                  {a.name}
                </option>
              ))}
            </select>
          </label>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] text-fg-muted">Start date</span>
            <Input
              type="date"
              value={startDate}
              onChange={(e) => {
                const val = e.target.value
                setStartDate(val)
                if (!editing && (!nextDueDate || nextDueDate === startDate)) {
                  setNextDueDate(val)
                }
              }}
              className="numeral"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] text-fg-muted">Next due date</span>
            <Input
              type="date"
              value={nextDueDate}
              onChange={(e) => setNextDueDate(e.target.value)}
              className="numeral"
            />
          </label>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="text-[12px] text-fg-muted">Note</span>
          <Input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Optional note"
          />
        </label>
      </div>

      <div className="flex shrink-0 items-center justify-end gap-2 border-t border-border-subtle px-5 py-4">
        <Button variant="outline" size="sm" onClick={onClose}>
          Cancel
        </Button>
        <Button size="sm" onClick={handleSubmit} disabled={isSaving}>
          {isSaving ? "Saving..." : editing ? "Save changes" : "Create rule"}
        </Button>
      </div>
    </>
  )
}

export function RecurringTransactionSheet({
  open,
  onOpenChange,
  editing,
  defaultType = "expense",
}: RecurringTransactionSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="flex max-h-[90vh] flex-col overflow-hidden rounded-t-[10px]"
        showCloseButton={false}
      >
        {open && (
          <RecurringFormContent
            key={editing ? editing._id : "new"}
            editing={editing}
            defaultType={defaultType}
            onClose={() => onOpenChange(false)}
          />
        )}
      </SheetContent>
    </Sheet>
  )
}

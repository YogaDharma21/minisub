import { useMemo, useState } from "react"
import { useMutation, useQuery } from "convex/react"
import { useAuth } from "@clerk/clerk-react"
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
  mapSubscriptionCategoryToFinanceCategory,
  todayKey,
} from "@/lib/finance"

interface AddTransactionSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  defaultType?: TransactionType
}

export function AddTransactionSheet({
  open,
  onOpenChange,
  defaultType = "expense",
}: AddTransactionSheetProps) {
  const { isSignedIn } = useAuth()
  const create = useMutation(api.transactions.create)
  const accounts = useQuery(api.accounts.list, isSignedIn && open ? {} : "skip")
  const subscriptions = useQuery(api.subscriptions.list, isSignedIn && open ? {} : "skip")

  const [type, setType] = useState<TransactionType>(defaultType)
  const [amount, setAmount] = useState("")
  const [category, setCategory] = useState("food")
  const [date, setDate] = useState(todayKey())
  const [note, setNote] = useState("")
  const [accountId, setAccountId] = useState("")
  const [toAccountId, setToAccountId] = useState("")
  const [subscriptionId, setSubscriptionId] = useState("")
  const [isSaving, setIsSaving] = useState(false)

  const categoryOptions = type === "income" ? incomeCategories : expenseCategories
  const activeCategory = useMemo(
    () => financeCategoryMeta(type === "transfer" ? "transfer" : category),
    [category, type]
  )

  const resetForm = () => {
    setType(defaultType)
    setAmount("")
    setCategory("food")
    setDate(todayKey())
    setNote("")
    setAccountId("")
    setToAccountId("")
    setSubscriptionId("")
  }

  const handleTypeChange = (next: TransactionType) => {
    setType(next)
    if (next === "income" && !incomeCategories.some((c) => c.value === category)) {
      setCategory("salary")
    }
    if (next === "expense" && !expenseCategories.some((c) => c.value === category)) {
      setCategory("food")
    }
  }

  const handleSelectSubscription = (subId: string) => {
    setSubscriptionId(subId)
    if (subId) {
      const s = subscriptions?.find((sub) => sub._id === subId)
      if (s) {
        if (!note) setNote(s.name)
        if (s.accountId && !accountId) setAccountId(s.accountId)
        if (s.price && !amount) setAmount(String(s.price))
        setCategory(mapSubscriptionCategoryToFinanceCategory(s.category))
      }
    }
  }

  const handleSubmit = async () => {
    const parsed = parseFloat(amount)
    if (isNaN(parsed) || parsed <= 0) {
      toast.error("Enter a valid amount")
      return
    }
    if (!date) {
      toast.error("Select a date")
      return
    }
    if (!accountId) {
      toast.error("Select an account")
      return
    }
    if (type === "transfer" && (!toAccountId || accountId === toAccountId)) {
      toast.error("Select two different accounts")
      return
    }
    setIsSaving(true)
    try {
      const accountCurrency =
        accounts?.find((a) => a._id === accountId)?.currency || currencies[0]?.value || "IDR"
      await create({
        type,
        amount: parsed,
        currency: accountCurrency,
        category: type === "transfer" ? "transfer" : category,
        date,
        note: note || undefined,
        accountId: accountId as Id<"accounts">,
        toAccountId: type === "transfer" ? (toAccountId as Id<"accounts">) : undefined,
        subscriptionId: subscriptionId ? (subscriptionId as Id<"subscriptions">) : undefined,
        icon: activeCategory.icon,
        color: activeCategory.color,
      })
      toast.success(
        type === "income" ? "Income saved" : type === "transfer" ? "Transfer saved" : "Expense saved"
      )
      resetForm()
      onOpenChange(false)
    } catch {
      toast.error("Failed to save entry")
    } finally {
      setIsSaving(false)
    }
  }

  const types: Array<{ value: TransactionType; label: string }> = [
    { value: "expense", label: "Expense" },
    { value: "income", label: "Income" },
    { value: "transfer", label: "Transfer" },
  ]

  return (
    <Sheet
      open={open}
      onOpenChange={(o) => {
        if (!o) resetForm()
        onOpenChange(o)
      }}
    >
      <SheetContent className="flex flex-col p-0">
        <SheetHeader className="mb-0 flex-row items-center justify-between px-5 py-4">
          <SheetTitle>New entry</SheetTitle>
          <button
            type="button"
            aria-label="Close panel"
            onClick={() => {
              resetForm()
              onOpenChange(false)
            }}
            className="flex size-8 cursor-pointer items-center justify-center rounded-[6px] text-[var(--fg-muted)] hover:bg-[var(--surface)] hover:text-[var(--fg)]"
          >
            <X className="size-4" strokeWidth={1.5} />
          </button>
        </SheetHeader>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 flex flex-col gap-4">
          <div className="flex items-center gap-4">
            {types.map((t) => (
              <button
                key={t.value}
                type="button"
                onClick={() => handleTypeChange(t.value)}
                aria-pressed={type === t.value}
                className="inline-tab"
              >
                {t.label}
              </button>
            ))}
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] text-[var(--fg-muted)]">
              Amount {accounts?.find((a) => a._id === accountId)?.currency || "IDR"}
            </span>
            <Input
              type="text"
              inputMode="decimal"
              placeholder="85000"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="mono"
            />
          </label>

          {type !== "transfer" && (
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] text-[var(--fg-muted)]">Category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="flex h-9 w-full rounded-[6px] border-0 bg-[var(--bg-well)] px-3 text-[13px] text-[var(--fg)]"
              >
                {categoryOptions.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>
          )}

          <div className={cn("grid gap-3", type === "transfer" ? "grid-cols-2" : "grid-cols-1")}>
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] text-[var(--fg-muted)]">
                {type === "transfer" ? "From account" : "Account"}
              </span>
              <select
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="flex h-9 w-full rounded-[6px] border-0 bg-[var(--bg-well)] px-3 text-[13px] text-[var(--fg)]"
              >
                <option value="">Select account</option>
                {accounts?.map((a) => (
                  <option key={a._id} value={a._id}>
                    {a.name} {a.currency}
                  </option>
                ))}
              </select>
            </label>

            {type === "transfer" && (
              <label className="flex flex-col gap-1.5">
                <span className="text-[12px] text-[var(--fg-muted)]">To account</span>
                <select
                  value={toAccountId}
                  onChange={(e) => setToAccountId(e.target.value)}
                  className="flex h-9 w-full rounded-[6px] border-0 bg-[var(--bg-well)] px-3 text-[13px] text-[var(--fg)]"
                >
                  <option value="">Select destination</option>
                  {accounts
                    ?.filter((a) => a._id !== accountId)
                    .map((a) => (
                      <option key={a._id} value={a._id}>
                        {a.name} {a.currency}
                      </option>
                    ))}
                </select>
              </label>
            )}
          </div>

          {type === "expense" && subscriptions && subscriptions.length > 0 && (
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] text-[var(--fg-muted)]">Link bill</span>
              <select
                value={subscriptionId}
                onChange={(e) => handleSelectSubscription(e.target.value)}
                className="flex h-9 w-full rounded-[6px] border-0 bg-[var(--bg-well)] px-3 text-[13px] text-[var(--fg)]"
              >
                <option value="">None</option>
                {subscriptions.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name} {s.currency} {s.price}
                  </option>
                ))}
              </select>
            </label>
          )}

          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] text-[var(--fg-muted)]">Date</span>
              <Input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="mono"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] text-[var(--fg-muted)]">Note</span>
              <Input
                placeholder="Warung lunch"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </label>
          </div>
        </div>

        <div className="shrink-0 border-t border-[var(--border-subtle)] px-5 py-4">
          <Button
            className="w-full"
            onClick={handleSubmit}
            disabled={isSaving || !amount || !date || !accountId || (type === "transfer" && !toAccountId)}
          >
            {isSaving ? "Saving" : "Save entry"}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}

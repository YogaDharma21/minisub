import { useMemo, useState } from "react"
import { useMutation, useQuery } from "convex/react"
import { useAuth } from "@clerk/clerk-react"
import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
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
  financeCategoryMeta,
  currentMonthKey,
  shiftMonth,
} from "@/lib/finance"
import { cn } from "@/lib/utils"
import { toast } from "sonner"

interface BudgetsViewProps {
  onNavigate?: (view: string) => void
  onAddBudget?: () => void
}

export function BudgetsView({ onNavigate, onAddBudget }: BudgetsViewProps) {
  const { isSignedIn } = useAuth()
  const [month, setMonth] = useState(currentMonthKey())

  const budgets = useQuery(api.budgets.list, isSignedIn ? { month } : "skip")
  const transactions = useQuery(api.transactions.list, isSignedIn ? { month } : "skip")
  const removeMutation = useMutation(api.budgets.remove)

  const { primaryCurrency, rates } = usePrimaryCurrency()
  const [deleteId, setDeleteId] = useState<string | null>(null)

  const rows = useMemo(() => {
    const txns = transactions || []
    return (budgets || [])
      .map((b) => {
        const meta = financeCategoryMeta(b.category)
        const spentNative = txns
          .filter((t) => t.type === "expense" && t.category === b.category)
          .reduce((s, t) => s + t.amount, 0)
        const spent = convertCurrency(spentNative, b.currency, primaryCurrency, rates)
        const cap = convertCurrency(b.amount, b.currency, primaryCurrency, rates)
        const pct = cap > 0 ? Math.round((spent / cap) * 100) : 0
        return { budget: b, meta, spent, cap, pct }
      })
      .sort((a, b) => b.pct - a.pct)
  }, [budgets, transactions, primaryCurrency, rates])

  const totals = useMemo(() => {
    const cap = rows.reduce((s, r) => s + r.cap, 0)
    const spent = rows.reduce((s, r) => s + r.spent, 0)
    return { cap, spent, pct: cap > 0 ? Math.min(100, Math.round((spent / cap) * 100)) : 0 }
  }, [rows])

  const handleDelete = async () => {
    if (!deleteId) return
    try {
      await removeMutation({ id: deleteId as Id<"budgets"> })
      toast.success("Budget removed")
      setDeleteId(null)
    } catch {
      toast.error("Failed to remove budget")
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-[880px] flex-col gap-9 pb-16">
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <div className="flex flex-wrap items-baseline gap-5">
          <h1 className="page-title">Insights</h1>
          <div className="flex items-center gap-4">
            {onNavigate && (
              <button
                type="button"
                className="inline-tab"
                onClick={() => onNavigate("stats")}
              >
                Trends
              </button>
            )}
            <button
              type="button"
              className="inline-tab"
              aria-current="true"
              onClick={() => onNavigate?.("budgets")}
            >
              Budgets
            </button>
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
          <span className="mono whitespace-nowrap text-[12px] text-[var(--fg-muted)]">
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

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <div className="balance-lg">
            {formatCurrencyAmount(totals.spent, primaryCurrency)}
          </div>
          <div className="mono text-[13px] text-[var(--fg-muted)]">
            of {formatCurrencyAmount(totals.cap, primaryCurrency)}
          </div>
        </div>
        <div className="h-[4px] w-full overflow-hidden rounded-[2px] bg-[var(--active)]">
          <div
            className={cn(
              "h-full rounded-[2px] transition-all duration-150",
              totals.spent > totals.cap && totals.cap > 0
                ? "bg-[var(--err)]"
                : "bg-[var(--signal)]"
            )}
            style={{ width: `${totals.pct}%` }}
          />
        </div>
      </section>

      {budgets === undefined || transactions === undefined ? (
        <div className="flex flex-col gap-2">
          <div className="h-14 animate-pulse rounded-[6px] bg-[var(--surface)]" />
          <div className="h-14 animate-pulse rounded-[6px] bg-[var(--surface)]" />
        </div>
      ) : rows.length === 0 ? (
        <p className="py-2 text-[13px] text-[var(--fg-subtle)]">
          No budgets for {month}
        </p>
      ) : (
        <div className="flex flex-col">
          {rows.map(({ budget, meta, spent, cap, pct }) => {
            const clamped = Math.min(100, pct)
            return (
              <div
                key={budget._id}
                className="zen-row flex-col items-stretch gap-2"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[14px] text-[var(--fg)]">{meta.label}</span>
                  <div className="flex items-center gap-4">
                    <span className="mono whitespace-nowrap text-[12px] text-[var(--fg-muted)]">
                      {formatCurrencyAmount(spent, primaryCurrency)} of{" "}
                      {formatCurrencyAmount(cap, primaryCurrency)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setDeleteId(budget._id)}
                      className="cursor-pointer text-[12px] text-[var(--fg-subtle)] hover:text-[var(--err)]"
                    >
                      Remove
                    </button>
                  </div>
                </div>
                <div className="h-[3px] w-full overflow-hidden rounded-[2px] bg-[var(--active)]">
                  <div
                    className={cn(
                      "h-full rounded-[2px]",
                      pct > 90
                        ? "bg-[var(--err)]"
                        : pct > 75
                          ? "bg-[var(--warn)]"
                          : "bg-[var(--signal)]"
                    )}
                    style={{ width: `${clamped}%` }}
                  />
                </div>
              </div>
            )
          })}
        </div>
      )}

      {onAddBudget && (
        <div>
          <button
            type="button"
            onClick={onAddBudget}
            className="cursor-pointer text-[12px] text-[var(--fg-muted)] transition-colors hover:text-[var(--fg)]"
          >
            Add budget
          </button>
        </div>
      )}

      <Dialog open={!!deleteId} onOpenChange={(o) => !o && setDeleteId(null)}>
        <DialogContent className="max-w-sm" onClose={() => setDeleteId(null)}>
          <DialogHeader>
            <DialogTitle>Remove budget</DialogTitle>
            <DialogDescription>
              This removes the monthly cap for this category.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" size="sm" onClick={() => setDeleteId(null)}>
              Cancel
            </Button>
            <Button variant="destructive" size="sm" onClick={handleDelete}>
              Remove
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

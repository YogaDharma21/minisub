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
import { insightTabs } from "@/lib/navigation"
import {
  currentMonthKey,
  financeCategoryMeta,
  shiftMonth,
} from "@/lib/finance"
import { openAddBudgetSheet } from "@/lib/add-budget-event"
import { cn } from "@/lib/utils"
import { toast } from "sonner"

export default function BudgetsPage() {
  useDocumentTitle("Budgets")
  const { isSignedIn } = useAuth()
  const [month, setMonth] = useState(currentMonthKey())

  const budgets = useQuery(api.budgets.list, isSignedIn ? { month } : "skip")
  const transactions = useQuery(
    api.transactions.list,
    isSignedIn ? { month } : "skip"
  )
  const removeMutation = useMutation(api.budgets.remove)

  const { primaryCurrency, rates } = usePrimaryCurrency()
  const [deleteId, setDeleteId] = useState<string | null>(null)

  const rows = useMemo(() => {
    const txns = transactions || []
    return (budgets || [])
      .map((b) => {
        const meta = financeCategoryMeta(b.category)
        const spent = txns
          .filter((t) => t.type === "expense" && t.category === b.category)
          .reduce(
            (s, t) =>
              s + convertCurrency(t.amount, t.currency, primaryCurrency, rates),
            0
          )
        const cap = convertCurrency(
          b.amount,
          b.currency,
          primaryCurrency,
          rates
        )
        const pct = cap > 0 ? Math.round((spent / cap) * 100) : 0
        return { budget: b, meta, spent, cap, pct }
      })
      .sort((a, b) => b.pct - a.pct)
  }, [budgets, transactions, primaryCurrency, rates])

  const totals = useMemo(() => {
    const cap = rows.reduce((s, r) => s + r.cap, 0)
    const spent = rows.reduce((s, r) => s + r.spent, 0)
    return {
      cap,
      spent,
      pct: cap > 0 ? Math.min(100, Math.round((spent / cap) * 100)) : 0,
    }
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
    <div className="flex flex-col gap-9">
      <SectionHeader
        title="Insights"
        tabs={insightTabs}
        action={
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
        }
      />

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <p className="numeral text-[clamp(24px,3vw,32px)] font-normal leading-[1.1] tracking-[-0.025em] text-fg">
            {formatCurrencyAmount(totals.spent, primaryCurrency)}
          </p>
          <p className="numeral text-[13px] text-fg-muted">
            of {formatCurrencyAmount(totals.cap, primaryCurrency)}
          </p>
        </div>
        <div className="h-1 w-full overflow-hidden rounded-[2px] bg-active">
          <div
            className={cn(
              "h-full rounded-[2px] transition-all duration-150",
              totals.spent > totals.cap && totals.cap > 0
                ? "bg-err"
                : "bg-signal"
            )}
            style={{ width: `${totals.pct}%` }}
          />
        </div>
      </section>

      {budgets === undefined || transactions === undefined ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-14 w-full rounded-[6px]" />
          <Skeleton className="h-14 w-full rounded-[6px]" />
        </div>
      ) : rows.length === 0 ? (
        <p className="py-4 text-[13px] text-fg-subtle">
          No budgets set for this month.
        </p>
      ) : (
        <div className="flex flex-col">
          {rows.map(({ budget, meta, spent, cap, pct }) => (
            <div
              key={budget._id}
              className="flex flex-col gap-2 border-b border-border-subtle py-3.5"
            >
              <div className="flex items-baseline justify-between gap-3">
                <span className="truncate text-[14px] text-fg">
                  {meta.label}
                </span>
                <div className="flex items-baseline gap-4 shrink-0">
                  <span className="numeral whitespace-nowrap text-[13px] text-fg-muted">
                    {formatCurrencyAmount(spent, primaryCurrency)} of{" "}
                    {formatCurrencyAmount(cap, primaryCurrency)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setDeleteId(budget._id)}
                    className="text-[12px] text-fg-subtle transition-colors hover:text-err"
                  >
                    Remove
                  </button>
                </div>
              </div>
              <div className="h-[3px] w-full overflow-hidden rounded-[2px] bg-active">
                <div
                  className={cn(
                    "h-full rounded-[2px] transition-all duration-150",
                    pct > 90
                      ? "bg-err"
                      : pct > 75
                        ? "bg-warn"
                        : "bg-signal"
                  )}
                  style={{ width: `${Math.min(100, pct)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      <div>
        <button
          type="button"
          onClick={openAddBudgetSheet}
          className="text-[12px] text-fg-muted transition-colors hover:text-fg"
        >
          Add budget
        </button>
      </div>

      <Dialog open={!!deleteId} onOpenChange={(o) => !o && setDeleteId(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader className="text-left">
            <DialogTitle>Remove budget</DialogTitle>
            <DialogDescription>
              This removes the cap for this category and month. Transactions are kept.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setDeleteId(null)}
            >
              Cancel
            </Button>
            <Button variant="destructive" size="sm" onClick={handleDelete}>
              Remove
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

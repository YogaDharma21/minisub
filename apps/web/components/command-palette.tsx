"use client"

import { useState, useEffect, useMemo, useRef, useCallback } from "react"
import { useRouter } from "next/navigation"
import { useQuery } from "convex/react"
import { useAuth } from "@clerk/nextjs"
import { api } from "@/convex/_generated/api"
import { Search, X } from "lucide-react"
import { usePrimaryCurrency } from "@/hooks/use-primary-currency"
import { convertAndFormat } from "@/lib/currency"
import { financeCategoryMeta } from "@/lib/finance"
import { currencies } from "@/lib/constants"
import { cn } from "@/lib/utils"

interface CommandPaletteProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onAddSubscription?: () => void
  onAddTransaction?: () => void
  onAddBudget?: () => void
  onOpenPaymentMethods?: () => void
}

export function CommandPalette({
  open,
  onOpenChange,
  onAddSubscription,
  onAddTransaction,
  onAddBudget,
  onOpenPaymentMethods,
}: CommandPaletteProps) {
  const router = useRouter()
  const { isSignedIn } = useAuth()
  const { primaryCurrency, setPrimaryCurrency, rates } = usePrimaryCurrency()
  const subscriptions = useQuery(
    api.subscriptions.list,
    isSignedIn ? {} : "skip"
  )
  const transactions = useQuery(
    api.transactions.list,
    isSignedIn ? { limit: 50 } : "skip"
  )

  const [query, setQuery] = useState("")
  const [selectedIndex, setSelectedIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) {
      const timer = requestAnimationFrame(() => {
        inputRef.current?.focus()
      })
      return () => cancelAnimationFrame(timer)
    }
  }, [open])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        onOpenChange(!open)
      } else if (open && e.key === "Escape") {
        e.preventDefault()
        onOpenChange(false)
      }
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [open, onOpenChange])

  const filteredSubs = useMemo(() => {
    if (!subscriptions) return []
    const q = query.trim().toLowerCase()
    if (!q) return subscriptions.slice(0, 4)
    return subscriptions
      .filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.category.toLowerCase().includes(q) ||
          (s.account && s.account.toLowerCase().includes(q))
      )
      .slice(0, 5)
  }, [subscriptions, query])

  const filteredTxns = useMemo(() => {
    if (!transactions) return []
    const q = query.trim().toLowerCase()
    if (!q) return transactions.slice(0, 3)
    return transactions
      .filter((t) => {
        const meta = financeCategoryMeta(t.category)
        return (
          (t.note || "").toLowerCase().includes(q) ||
          meta.label.toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q)
        )
      })
      .slice(0, 4)
  }, [transactions, query])

  const quickActions = useMemo(() => {
    const q = query.trim().toLowerCase()
    const actions = [
      {
        id: "add-txn",
        label: "Add entry",
        detail: "Money",
        run: () => {
          onOpenChange(false)
          onAddTransaction?.()
        },
      },
      {
        id: "add-bill",
        label: "Add bill",
        detail: "Bills",
        run: () => {
          onOpenChange(false)
          onAddSubscription?.()
        },
      },
      {
        id: "add-budget",
        label: "Set budget",
        detail: "Insights",
        run: () => {
          onOpenChange(false)
          onAddBudget?.()
        },
      },
      {
        id: "cards",
        label: "Card vault",
        detail: "Settings",
        run: () => {
          onOpenChange(false)
          onOpenPaymentMethods?.()
        },
      },
      {
        id: "nav-home",
        label: "Home",
        detail: "route",
        run: () => {
          onOpenChange(false)
          router.push("/")
        },
      },
      {
        id: "nav-txns",
        label: "Ledger",
        detail: "Money",
        run: () => {
          onOpenChange(false)
          router.push("/transactions")
        },
      },
      {
        id: "nav-accounts",
        label: "Accounts",
        detail: "Money",
        run: () => {
          onOpenChange(false)
          router.push("/accounts")
        },
      },
      {
        id: "nav-subs",
        label: "Bills",
        detail: "route",
        run: () => {
          onOpenChange(false)
          router.push("/subscriptions")
        },
      },
      {
        id: "nav-calendar",
        label: "Calendar",
        detail: "Bills",
        run: () => {
          onOpenChange(false)
          router.push("/calendar")
        },
      },
      {
        id: "nav-stats",
        label: "Trends",
        detail: "Insights",
        run: () => {
          onOpenChange(false)
          router.push("/stats")
        },
      },
      {
        id: "nav-budgets",
        label: "Budgets",
        detail: "Insights",
        run: () => {
          onOpenChange(false)
          router.push("/budgets")
        },
      },
      {
        id: "nav-more",
        label: "Settings",
        detail: "route",
        run: () => {
          onOpenChange(false)
          router.push("/more")
        },
      },
    ]

    if (!q) return actions
    return actions.filter(
      (a) =>
        a.label.toLowerCase().includes(q) || a.detail.toLowerCase().includes(q)
    )
  }, [
    query,
    router,
    onOpenChange,
    onAddTransaction,
    onAddSubscription,
    onAddBudget,
    onOpenPaymentMethods,
  ])

  const currencyActions = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (
      !q.startsWith("curr") &&
      !q.includes("usd") &&
      !q.includes("eur") &&
      !q.includes("idr") &&
      !q.includes("gbp")
    ) {
      return []
    }
    return currencies
      .filter(
        (c) =>
          c.label.toLowerCase().includes(q) || c.value.toLowerCase().includes(q)
      )
      .slice(0, 4)
      .map((c) => ({
        id: `currency-${c.value}`,
        label: `Currency ${c.label}`,
        detail: c.value,
        run: () => {
          setPrimaryCurrency(c.value)
          onOpenChange(false)
        },
      }))
  }, [query, setPrimaryCurrency, onOpenChange])

  const allItems = useMemo(() => {
    const items: Array<{
      id: string
      label: string
      meta: string
      action: () => void
    }> = []

    quickActions.forEach((qa) => {
      items.push({ id: qa.id, label: qa.label, meta: qa.detail, action: qa.run })
    })

    filteredSubs.forEach((sub) => {
      items.push({
        id: `sub-${sub._id}`,
        label: sub.name,
        meta: convertAndFormat(sub.price, sub.currency, primaryCurrency, rates),
        action: () => {
          onOpenChange(false)
          router.push(`/subscriptions/${sub._id}`)
        },
      })
    })

    filteredTxns.forEach((txn) => {
      const meta = financeCategoryMeta(txn.category)
      items.push({
        id: `txn-${txn._id}`,
        label: txn.note || meta.label,
        meta: convertAndFormat(txn.amount, txn.currency, primaryCurrency, rates),
        action: () => {
          onOpenChange(false)
          router.push("/transactions")
        },
      })
    })

    currencyActions.forEach((ca) => {
      items.push({ id: ca.id, label: ca.label, meta: ca.detail, action: ca.run })
    })

    return items
  }, [
    quickActions,
    filteredSubs,
    filteredTxns,
    currencyActions,
    primaryCurrency,
    rates,
    router,
    onOpenChange,
  ])

  const handleInputKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "ArrowDown") {
        e.preventDefault()
        setSelectedIndex((prev) => (prev + 1) % (allItems.length || 1))
      } else if (e.key === "ArrowUp") {
        e.preventDefault()
        setSelectedIndex((prev) =>
          prev <= 0 ? (allItems.length || 1) - 1 : prev - 1
        )
      } else if (e.key === "Enter") {
        e.preventDefault()
        if (allItems[selectedIndex]) {
          allItems[selectedIndex].action()
        }
      }
    },
    [allItems, selectedIndex]
  )

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#0a0a0f]/75 px-4 pt-16 pb-6"
      onClick={() => onOpenChange(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search"
        className="w-full max-w-[500px] overflow-hidden rounded-[10px] border border-border bg-card shadow-[0_18px_36px_-18px_rgba(0,0,0,0.72)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-border-subtle px-5 py-4">
          <h2 className="text-[15px] font-medium text-fg">Search</h2>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Close"
            className="inline-flex size-8 items-center justify-center rounded-[6px] text-fg-muted transition-colors hover:bg-surface hover:text-fg"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="flex flex-col gap-4 p-5">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-fg-subtle" />
            <input
              ref={inputRef}
              type="text"
              placeholder="Jump to route, bill, or entry"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setSelectedIndex(0)
              }}
              onKeyDown={handleInputKeyDown}
              className="h-[38px] w-full rounded-[6px] border-0 bg-bg-well pr-3 pl-9 text-[13px] text-fg placeholder:text-fg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            />
          </div>

          <div className="max-h-[50vh] overflow-y-auto">
            {allItems.length === 0 ? (
              <p className="py-6 text-center text-[13px] text-fg-subtle">
                No results for {query}
              </p>
            ) : (
              <div className="flex flex-col">
                {allItems.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={item.action}
                    onMouseEnter={() => setSelectedIndex(idx)}
                    className={cn(
                      "flex min-h-[44px] w-full items-center justify-between gap-4 border-b border-border-subtle px-2 py-2.5 text-left text-[13px] transition-colors last:border-b-0",
                      selectedIndex === idx
                        ? "bg-surface/60 text-fg"
                        : "text-fg hover:bg-surface/40"
                    )}
                  >
                    <span className="truncate">{item.label}</span>
                    <span className="numeral shrink-0 text-[11px] text-fg-subtle">
                      {item.meta}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
